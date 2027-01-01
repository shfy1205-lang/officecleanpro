/**
 * admin-deposit.js - 재무 · 입금 매칭
 *  1) 은행 입금내역을 붙여 넣으면 미입금 청구와 자동으로 맞춘다 (확인 후 입금 처리)
 *  2) 입금자 이름이 업체명과 다르면 '이름 기억'으로 등록해 다음부터 자동 매칭
 *  3) 거래처별 결제 조건(선납·월말·다음 달 10일·3개월 후) 관리 → 미수금(연체) 판단에 반영
 */

var _dep = { raw: '', rows: [], aliases: [], aliasLoaded: false, showTerms: false, termQuery: '' };

var PAY_TERMS = {
  '': '다음 달 10일 (기본)',
  month_end: '당월 말',
  prepaid: '선납',
  net90: '3개월 후',
};

function _depNorm(s) {
  return String(s || '')
    .replace(/주식회사|유한회사|\(주\)|（주）|㈜|주\)|주）|\(유\)/g, '')
    .replace(/[\s()（）\[\]·.,\-_]/g, '')
    .toLowerCase();
}

async function _depLoadAliases(force) {
  if (_dep.aliasLoaded && !force) return;
  var res = await sb.from('company_payer_aliases').select('*').order('created_at');
  if (res.error) { console.error('aliases load error:', res.error); _dep.aliases = []; }
  else _dep.aliases = res.data || [];
  _dep.aliasLoaded = true;
}

/** 붙여 넣은 글에서 입금 줄을 뽑는다: [{date, amount, name}] */
function _depParse(text) {
  var out = [];
  var yearNow = new Date().getFullYear();
  String(text || '').split(/\r?\n/).forEach(function(line) {
    var m = line.match(/(\d{4})[-./](\d{1,2})[-./](\d{1,2})/);
    var date = null, rest = line;
    if (m) {
      date = m[1] + '-' + String(m[2]).padStart(2, '0') + '-' + String(m[3]).padStart(2, '0');
      rest = line.slice(line.indexOf(m[0]) + m[0].length);
    } else {
      var m2 = line.match(/(^|\s)(\d{1,2})[-./](\d{1,2})(?=\s)/);
      if (!m2) return;
      date = yearNow + '-' + String(m2[2]).padStart(2, '0') + '-' + String(m2[3]).padStart(2, '0');
      if (date > today()) date = (yearNow - 1) + date.slice(4);   // 연도 없는 날짜가 미래면 작년으로
      rest = line.slice(line.indexOf(m2[0]) + m2[0].length);
    }
    rest = rest.replace(/^\s*\d{1,2}:\d{2}(:\d{2})?/, ' ');
    var tokens = rest.split(/\t+|\s{2,}/).map(function(t) { return t.trim(); }).filter(Boolean);
    var loose = tokens.length <= 1;   // 칸 구분 없이 한 칸 띄어쓰기로만 된 줄
    if (loose) tokens = rest.trim().split(/\s+/);
    var nums = [], name = '';
    for (var i = 0; i < tokens.length; i++) {
      var t = tokens[i];
      if (/^\d[\d-]{8,}$/.test(t) && t.indexOf('-') !== -1) continue;           // 계좌번호
      if (/^[\d,]+원?$/.test(t)) { if (name) break; nums.push(parseInt(t.replace(/[^\d]/g, ''), 10) || 0); continue; }
      if (!name) { name = t; if (!loose) break; continue; }
      if (/은행$|증권$|금고$|우체국|농협|수협|신협|뱅크$/.test(t)) break;
      name += ' ' + t;
    }
    // 기업은행 표: 출금, 입금, 잔액 순 → 입금은 두 번째. 숫자가 2개면(입금, 잔액) 첫 번째.
    var amount = nums.length >= 3 ? nums[1] : (nums[0] || 0);
    if (!amount || !name) return;
    out.push({ date: date, amount: amount, name: name });
  });
  return out;
}

function _depUnpaidList() {
  return (adminData.billings || []).filter(function(b) {
    return b.status !== 'paid' && billingUnpaidAmount(b) > 0 && isDirectBilling(b);
  });
}

/** 입금 줄마다 업체·청구를 찾는다 */
function _depMatch() {
  var used = {};
  var unpaid = _depUnpaidList();
  var companies = adminData.companies || [];
  var keyOf = {};
  companies.forEach(function(c) { keyOf[c.id] = _depNorm(c.name); });

  // 오래된 입금부터 오래된 청구에 맞춘다 (화면 순서는 그대로)
  _dep.rows.slice().sort(function(x, y) { return x.date.localeCompare(y.date); }).forEach(function(r) {
    var n = _depNorm(r.name);
    var companyId = r.forceCompanyId || null;
    var how = companyId ? '직접 선택' : '';
    if (!companyId) {
      var al = _dep.aliases.find(function(a) {
        var an = _depNorm(a.alias);
        return an && (an === n || (an.length >= 3 && (n.indexOf(an) === 0 || an.indexOf(n) === 0)));
      });
      if (al) { companyId = al.company_id; how = '등록된 이름'; }
    }
    if (!companyId && n.length >= 2) {
      var pre = n.slice(0, Math.min(4, n.length));
      var cands = companies.filter(function(c) {
        var k = keyOf[c.id]; if (!k) return false;
        var kp = k.slice(0, Math.min(4, k.length));
        return k.indexOf(pre) !== -1 || n.indexOf(kp) !== -1;
      });
      // 후보가 여럿이면 같은 금액의 미입금 청구가 있는 업체를 우선
      if (cands.length > 1) {
        var byAmt = cands.filter(function(c) {
          return unpaid.some(function(b) { return b.company_id === c.id && billingUnpaidAmount(b) === r.amount; });
        });
        if (byAmt.length === 1) cands = byAmt;
      }
      if (cands.length === 1) { companyId = cands[0].id; how = '업체명'; }
      else if (cands.length > 1) { r.note = '비슷한 업체 ' + cands.length + '곳'; }
    }
    r.companyId = companyId; r.how = how; r.billing = null; r.state = 'unknown';
    if (!companyId) return;
    // 같은 날짜·같은 금액으로 이미 입금 처리된 청구가 있으면 중복으로 본다
    var dup = (adminData.billings || []).find(function(b) {
      return b.company_id === companyId && b.paid_at === r.date && (b.paid_amount || 0) === r.amount;
    });
    if (dup) { r.billing = dup; r.state = 'dup'; r.checked = false; return; }
    var list = unpaid.filter(function(b) { return b.company_id === companyId && !used[b.id]; })
      .sort(function(a, b) { return a.month.localeCompare(b.month); });
    var exact = list.find(function(b) { return billingUnpaidAmount(b) === r.amount; });
    if (exact) { r.billing = exact; r.state = 'ok'; used[exact.id] = true; if (r.checked === undefined) r.checked = true; }
    else if (list.length) { r.billing = list[0]; r.state = 'amount'; r.checked = false; }
    else { r.state = 'nobill'; r.checked = false; }
  });
}

async function renderDeposit() {
  var mc = $('mainContent');
  mc.innerHTML = '<p class="text-muted">불러오는 중…</p>';
  await _depLoadAliases();
  _depMatch();
  mc.innerHTML = _depHTML();
}
window.renderDeposit = renderDeposit;

function _depHTML() {
  var rows = _dep.rows;
  var ok = rows.filter(function(r) { return r.state === 'ok'; });
  var sel = rows.filter(function(r) { return r.state === 'ok' && r.checked; });
  var selSum = sel.reduce(function(s, r) { return s + r.amount; }, 0);
  var total = rows.reduce(function(s, r) { return s + r.amount; }, 0);
  var companyOpts = (adminData.companies || []).filter(function(c) { return c.status === 'active' || _depUnpaidList().some(function(b) { return b.company_id === c.id; }); })
    .map(function(c) { return '<option value="' + c.id + '">' + escapeHtml(c.name) + '</option>'; }).join('');

  var stateBadge = function(r) {
    if (r.state === 'ok') return '<span class="badge badge-done">' + r.billing.month.slice(5) + '월분</span>';
    if (r.state === 'amount') return '<span class="badge badge-warn" title="청구 잔액 ' + fmt(billingUnpaidAmount(r.billing)) + '원">금액 다름 (' + r.billing.month.slice(5) + '월분 ' + fmt(billingUnpaidAmount(r.billing)) + ')</span>';
    if (r.state === 'dup') return '<span class="badge" style="background:var(--bg2);color:var(--text2)">이미 처리됨 (' + r.billing.month.slice(5) + '월분)</span>';
    if (r.state === 'nobill') return '<span class="badge" style="background:var(--bg2);color:var(--text2)">미입금 청구 없음</span>';
    return '<span class="badge badge-warn">업체 모름' + (r.note ? ' · ' + escapeHtml(r.note) : '') + '</span>';
  };

  var table = rows.length ? '<div class="table-wrap"><table>'
    + '<thead><tr><th></th><th>입금일</th><th>입금자</th><th>금액</th><th>업체</th><th>맞춘 청구</th></tr></thead><tbody>'
    + rows.map(function(r, i) {
      var companyCell = r.companyId
        ? escapeHtml(getCompanyName(r.companyId)) + ' <span class="text-muted" style="font-size:11px">' + escapeHtml(r.how) + '</span>'
          + (r.how === '직접 선택' ? ' <button class="btn-sm" style="font-size:11px;padding:3px 8px" onclick="depRememberAlias(' + i + ')">이 이름 기억</button>' : '')
        : '<select onchange="depPickCompany(' + i + ',this.value)" style="max-width:170px"><option value="">업체 선택…</option>' + companyOpts + '</select>';
      return '<tr>'
        + '<td>' + (r.state === 'ok' ? '<input type="checkbox" ' + (r.checked ? 'checked' : '') + ' onchange="depToggle(' + i + ',this.checked)">' : '') + '</td>'
        + '<td>' + r.date.slice(5).replace('-', '/') + '</td>'
        + '<td>' + escapeHtml(r.name) + '</td>'
        + '<td>' + fmt(r.amount) + '</td>'
        + '<td>' + companyCell + '</td>'
        + '<td>' + stateBadge(r) + '</td></tr>';
    }).join('') + '</tbody></table></div>' : '';

  return ''
    + '<div class="section-title" style="display:flex;justify-content:space-between;align-items:center">입금 매칭'
    + '<button class="btn-sm" style="border:1px solid var(--border);background:transparent;color:var(--text2)" onclick="depToggleTerms()">' + (_dep.showTerms ? '입금 매칭으로' : '결제 조건·입금자 이름 관리') + '</button></div>'
    + (_dep.showTerms ? _depTermsHTML() : (
      '<p class="text-muted" style="font-size:12px;margin-bottom:8px">은행 거래내역 표를 그대로 복사해 붙여 넣으세요. 날짜·금액·입금자만 읽고, 확인을 누르기 전에는 아무것도 바뀌지 않아요.</p>'
      + '<textarea id="depRaw" style="width:100%;min-height:110px;font-size:12px" placeholder="예) 2027-01-15 10:30:00   0   220,000   1,000,000   주식회사 가나다   국민은행&#10;또는) 01-15 220,000 가나다">' + escapeHtml(_dep.raw) + '</textarea>'
      + '<div style="display:flex;gap:8px;margin:8px 0 14px"><button class="btn-sm btn-blue" onclick="depRun()">읽고 맞추기</button>'
      + (rows.length ? '<button class="btn-sm" style="border:1px solid var(--border);background:transparent;color:var(--text2)" onclick="depClear()">지우기</button>' : '') + '</div>'
      + (rows.length ? '<p style="font-size:13px;margin-bottom:8px">읽은 입금 <b>' + rows.length + '건 ' + fmt(total) + '원</b> · 자동으로 맞춘 것 <b>' + ok.length + '건</b> · 확인 필요 <b>' + (rows.length - ok.length) + '건</b></p>' : '')
      + table
      + (sel.length ? '<div style="margin-top:12px"><button class="btn-sm btn-green" onclick="depApply()">선택한 ' + sel.length + '건 ' + fmt(selSum) + '원 입금 처리</button></div>' : '')
    ));
}

function depRun() {
  _dep.raw = $('depRaw').value;
  _dep.rows = _depParse(_dep.raw);
  if (!_dep.rows.length) toast('입금 줄을 찾지 못했어요. 날짜와 금액이 있는 줄인지 확인해 주세요', 'error');
  renderDeposit();
}
function depClear() { _dep.raw = ''; _dep.rows = []; renderDeposit(); }
function depToggle(i, v) { _dep.rows[i].checked = v; $('mainContent').innerHTML = _depHTML(); }
function depPickCompany(i, companyId) { _dep.rows[i].forceCompanyId = companyId || null; _dep.rows[i].checked = undefined; renderDeposit(); }
function depToggleTerms() { if (!_dep.showTerms && $('depRaw')) _dep.raw = $('depRaw').value; _dep.showTerms = !_dep.showTerms; renderDeposit(); }

async function depRememberAlias(i) {
  var r = _dep.rows[i];
  if (!r || !r.companyId) return;
  var res = await sb.from('company_payer_aliases').insert({ company_id: r.companyId, alias: r.name }).select();
  if (res.error && res.error.code !== '23505') return toast('저장 실패: ' + res.error.message, 'error');
  await _depLoadAliases(true);
  r.forceCompanyId = null;
  toast('"' + r.name + '" → ' + getCompanyName(r.companyId) + ' 기억했어요');
  renderDeposit();
}

async function depApply() {
  var sel = _dep.rows.filter(function(r) { return r.state === 'ok' && r.checked; });
  if (!sel.length) return;
  var sum = sel.reduce(function(s, r) { return s + r.amount; }, 0);
  if (!confirm(sel.length + '건 ' + fmt(sum) + '원을 입금완료로 처리할까요?')) return;
  var done = 0, failed = 0;
  for (var k = 0; k < sel.length; k++) {
    var r = sel[k], b = r.billing;
    var payload = { paid_amount: b.billed_amount || 0, paid_at: r.date, status: 'paid' };
    var res = await sb.from('billing_records').update(payload).eq('id', b.id).neq('status', 'paid');
    if (res.error) { failed++; console.error('depApply error:', res.error); continue; }
    await logChange('billing_records', b.id, 'update', [
      { field: 'paid_at', oldVal: b.paid_at || '없음', newVal: r.date },
      { field: 'paid_amount', oldVal: b.paid_amount || 0, newVal: payload.paid_amount },
      { field: 'status', oldVal: b.status, newVal: 'paid' },
    ], getCompanyName(b.company_id) + ' ' + b.month + ' 입금 매칭 (' + r.name + ')');
    Object.assign(b, payload);
    r.applied = true; done++;
  }
  _dep.rows = _dep.rows.filter(function(r) { return !r.applied; });
  toast(done + '건 입금 처리했어요' + (failed ? ' · 실패 ' + failed + '건' : ''), failed ? 'error' : 'success');
  renderDeposit();
}

// ── 결제 조건 · 입금자 이름 관리 ──
function _depTermsHTML() {
  var q = _depNorm(_dep.termQuery);
  var list = (adminData.companies || []).filter(function(c) { return c.status === 'active' && c.subcontract_from !== '에코오피스클린'; })
    .filter(function(c) { return !q || _depNorm(c.name).indexOf(q) !== -1; });
  return '<p class="text-muted" style="font-size:12px;margin-bottom:8px">결제 조건은 미수금(연체) 계산에 쓰여요. 입금자 이름은 업체명과 다른 이름으로 돈이 들어올 때 등록해 두면 자동으로 맞춰져요.</p>'
    + '<input id="depTermQ" placeholder="업체 검색" value="' + escapeHtml(_dep.termQuery) + '" oninput="depTermSearch(this.value)" style="max-width:220px;margin-bottom:8px">'
    + '<div class="table-wrap"><table><thead><tr><th>업체</th><th>결제 조건</th><th>입금자 이름</th></tr></thead><tbody>'
    + list.map(function(c) {
      var al = _dep.aliases.filter(function(a) { return a.company_id === c.id; });
      return '<tr><td>' + escapeHtml(c.name) + '</td>'
        + '<td><select onchange="depSetTerms(\'' + c.id + '\',this.value)">' + Object.keys(PAY_TERMS).map(function(k) {
          return '<option value="' + k + '"' + ((c.pay_terms || '') === k || (k === '' && c.pay_terms === 'next_month') ? ' selected' : '') + '>' + PAY_TERMS[k] + '</option>';
        }).join('') + '</select></td>'
        + '<td>' + al.map(function(a) {
          return '<span class="badge" style="background:var(--bg2);color:var(--text);margin-right:4px">' + escapeHtml(a.alias) + ' <a href="#" onclick="depDelAlias(\'' + a.id + '\');return false" style="color:var(--text3);text-decoration:none">×</a></span>';
        }).join('')
        + '<button class="btn-sm" style="font-size:11px;padding:3px 8px;border:1px solid var(--border);background:transparent;color:var(--text2)" onclick="depAddAlias(\'' + c.id + '\')">+ 추가</button></td></tr>';
    }).join('') + '</tbody></table></div>';
}

var _depTermTimer = null;
function depTermSearch(v) {
  _dep.termQuery = v;
  clearTimeout(_depTermTimer);
  _depTermTimer = setTimeout(function() {
    $('mainContent').innerHTML = _depHTML();
    var el = $('depTermQ'); if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
  }, 250);
}

async function depSetTerms(companyId, value) {
  var c = adminData.companies.find(function(x) { return x.id === companyId; });
  if (!c) return;
  var oldVal = c.pay_terms || null, newVal = value || null;
  var res = await sb.from('companies').update({ pay_terms: newVal }).eq('id', companyId);
  if (res.error) { toast('저장 실패: ' + res.error.message, 'error'); return renderDeposit(); }
  c.pay_terms = newVal;
  await logChange('companies', companyId, 'update', [{ field: 'pay_terms', oldVal: oldVal || '기본', newVal: newVal || '기본' }], c.name + ' 결제 조건 변경');
  toast(c.name + ' 결제 조건: ' + PAY_TERMS[value || '']);
}

async function depAddAlias(companyId) {
  var name = prompt('은행에 찍히는 입금자 이름을 적어 주세요 (예: 홍길동)');
  if (!name || !name.trim()) return;
  var res = await sb.from('company_payer_aliases').insert({ company_id: companyId, alias: name.trim() });
  if (res.error) return toast(res.error.code === '23505' ? '이미 등록된 이름이에요' : '저장 실패: ' + res.error.message, 'error');
  await _depLoadAliases(true);
  renderDeposit();
}

async function depDelAlias(id) {
  if (!confirm('이 입금자 이름을 지울까요?')) return;
  var res = await sb.from('company_payer_aliases').delete().eq('id', id);
  if (res.error) return toast('삭제 실패: ' + res.error.message, 'error');
  await _depLoadAliases(true);
  renderDeposit();
}
