/**
 * admin-datacheck.js - 관리 · 데이터 점검 (읽기 전용)
 * 서로 어긋난 데이터를 한 화면에서 찾는다. 여기서는 아무것도 고치지 않는다.
 */

var _dc = { loading: false, tasks: [], open: {} };

function _dcMonthAdd(month, n) {
  var p = month.split('-').map(Number);
  var d = new Date(p[0], p[1] - 1 + n, 1);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
}

async function renderDataCheck() {
  var mc = $('mainContent');
  mc.innerHTML = '<div class="section-title">데이터 점검</div><p class="text-muted">확인하는 중…</p>';
  var cur = currentMonth(), next = _dcMonthAdd(cur, 1);
  var d = new Date(); d.setDate(d.getDate() - 14);
  var from = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  var lastNext = new Date(Number(next.slice(0, 4)), Number(next.slice(5)), 0).getDate();
  var res = await sb.from('tasks').select('id, company_id, worker_id, task_date, status')
    .gte('task_date', from).lte('task_date', next + '-' + String(lastNext).padStart(2, '0')).limit(5000);
  if (res.error) { mc.innerHTML = '<p class="text-muted">작업을 불러오지 못했어요: ' + escapeHtml(res.error.message) + '</p>'; return; }
  _dc.tasks = res.data || [];
  mc.innerHTML = _dcHTML(_dcRun(cur, next));
}
window.renderDataCheck = renderDataCheck;

function _dcRun(cur, next) {
  var companies = adminData.companies || [];
  var cmap = {}; companies.forEach(function(c) { cmap[c.id] = c; });
  var active = companies.filter(function(c) { return c.status === 'active'; });
  var scheds = (adminData.schedules || []).filter(function(s) { return s.is_active; });
  var assigns = adminData.assignments || [];
  var billings = adminData.billings || [];
  var td = today();
  var checks = [];
  var hasAssign = function(cid, month, wid) {
    return assigns.some(function(a) { return a.company_id === cid && a.month === month && (!wid || a.worker_id === wid); });
  };

  // 1. 지난 2주 동안 완료 처리가 안 된 작업
  var missed = _dc.tasks.filter(function(t) { return t.status === 'scheduled' && t.task_date < td; })
    .sort(function(a, b) { return b.task_date.localeCompare(a.task_date); });
  checks.push({ key: 'missed', title: '완료 체크가 안 된 지난 작업 (최근 2주)', level: 'warn',
    hint: '청소는 했는데 직원이 완료를 안 눌렀거나, 실제로 빠진 날이에요.',
    items: missed.map(function(t) { return t.task_date.slice(5).replace('-', '/') + ' · ' + getCompanyName(t.company_id) + ' · ' + getWorkerName(t.worker_id); }) });

  // 2. 작업은 배정돼 있는데 그 달 급여(월 배정) 행이 없는 경우
  var seen = {}, noPay = [];
  _dc.tasks.forEach(function(t) {
    if (t.status === 'cancelled' || !t.worker_id) return;
    var m = t.task_date.slice(0, 7);
    if (m !== cur && m !== next) return;
    var k = t.company_id + '|' + t.worker_id + '|' + m;
    if (seen[k]) return; seen[k] = true;
    if (!hasAssign(t.company_id, m, t.worker_id)) {
      var isSub = (adminData.substitutions || []).some(function(s) { return s.company_id === t.company_id && s.substitute_worker_id === t.worker_id && String(s.work_date).slice(0, 7) === m; });
      if (!isSub) noPay.push(m.slice(5) + '월 · ' + getCompanyName(t.company_id) + ' · ' + getWorkerName(t.worker_id) + ' (작업은 있는데 급여 행 없음)');
    }
  });
  checks.push({ key: 'nopay', title: '작업 담당자와 급여 배정이 다른 곳', level: 'error',
    hint: '이 직원 이름으로 작업이 잡혀 있지만 그 달 급여 배정에는 없어요. 담당 변경이 한쪽만 반영됐을 수 있어요.', items: noPay });

  // 3. 운영 중인데 이번 달 담당자가 없는 업체
  checks.push({ key: 'noworker', title: '이번 달 담당자가 없는 운영 업체', level: 'error',
    hint: '담당자가 없으면 일정이 자동으로 만들어지지 않아요.',
    items: active.filter(function(c) { return scheds.some(function(s) { return s.company_id === c.id; }) && !hasAssign(c.id, cur); })
      .map(function(c) { return c.name; }) });

  // 4. 운영 중인데 청소 요일이 없는 업체
  checks.push({ key: 'nosched', title: '청소 요일이 없는 운영 업체', level: 'warn',
    hint: '요일이 없으면 일정이 만들어지지 않아요. 비정기 업체라면 그대로 두셔도 돼요.',
    items: active.filter(function(c) { return !scheds.some(function(s) { return s.company_id === c.id; }); }).map(function(c) { return c.name; }) });

  // 5. 해지 후에도 남아 있는 일정·청구
  var term = [];
  companies.filter(function(c) { return c.status === 'terminated' && c.terminated_at; }).forEach(function(c) {
    var n = _dc.tasks.filter(function(t) { return t.company_id === c.id && t.status === 'scheduled' && t.task_date > c.terminated_at; }).length;
    if (n) term.push(c.name + ' · 해지일(' + c.terminated_at + ') 뒤 예정 작업 ' + n + '건');
    billings.filter(function(b) { return b.company_id === c.id && b.status !== 'paid' && b.month > String(c.terminated_at).slice(0, 7); })
      .forEach(function(b) { term.push(c.name + ' · 해지 뒤 ' + b.month + ' 청구 ' + fmt(b.billed_amount || 0) + '원이 남아 있음'); });
  });
  companies.filter(function(c) { return c.status !== 'active'; }).forEach(function(c) {
    if (scheds.some(function(s) { return s.company_id === c.id; })) term.push(c.name + ' · 운영 중이 아닌데 청소 요일이 켜져 있음');
  });
  checks.push({ key: 'term', title: '해지했는데 남아 있는 일정·청구', level: 'error', hint: '해지 처리가 덜 된 곳이에요.', items: term });

  // 6. 이번 달 청구가 없는 직영 업체
  checks.push({ key: 'nobill', title: '이번 달 청구가 없는 직영 업체', level: 'warn',
    hint: '계약 금액이 0원이거나 청구 생성이 빠졌을 수 있어요.',
    items: active.filter(function(c) { return c.subcontract_from !== '에코오피스클린' && !billings.some(function(b) { return b.company_id === c.id && b.month === cur; }); })
      .map(function(c) { return c.name; }) });

  // 7. 지난달 이전인데 세금계산서 발행일이 없는 청구
  checks.push({ key: 'nobilled', title: '지난 달 청구인데 발행일이 비어 있는 곳', level: 'warn',
    hint: '세금계산서를 발행했다면 발행일을 넣어 주세요.',
    items: billings.filter(function(b) { return b.month < cur && !b.billed_at && (b.billed_amount || 0) > 0 && cmap[b.company_id] && cmap[b.company_id].subcontract_from !== '에코오피스클린'; })
      .sort(function(a, b) { return a.month.localeCompare(b.month); })
      .map(function(b) { return b.month + ' · ' + getCompanyName(b.company_id) + ' · ' + fmt(b.billed_amount) + '원' + (b.paid_at ? ' (입금은 됨)' : ''); }) });

  // 8. 청구 금액보다 많이 들어왔거나 일부만 들어온 곳
  checks.push({ key: 'partial', title: '입금액이 청구액과 다른 곳', level: 'warn', hint: '일부만 들어왔거나 더 들어온 건이에요.',
    items: billings.filter(function(b) { return (b.paid_amount || 0) > 0 && (b.paid_amount || 0) !== (b.billed_amount || 0); })
      .map(function(b) { return b.month + ' · ' + getCompanyName(b.company_id) + ' · 청구 ' + fmt(b.billed_amount || 0) + ' / 입금 ' + fmt(b.paid_amount || 0); }) });

  // 9. 지도 좌표가 없는 운영 업체
  checks.push({ key: 'nogeo', title: '지도 위치가 없는 운영 업체', level: 'info', hint: '배차·지도와 전단 동선에 나오지 않아요.',
    items: active.filter(function(c) { return c.lat == null || c.lng == null; }).map(function(c) { return c.name; }) });

  return checks;
}

function _dcHTML(checks) {
  var bad = checks.filter(function(c) { return c.items.length; });
  var color = { error: 'var(--red, #d93025)', warn: 'var(--yellow, #b06000)', info: 'var(--text2)' };
  return '<div class="section-title" style="display:flex;justify-content:space-between;align-items:center">데이터 점검'
    + '<button class="btn-sm btn-blue" onclick="renderDataCheck()">다시 확인</button></div>'
    + '<p class="text-muted" style="font-size:12px;margin-bottom:12px">서로 어긋난 데이터를 찾아 보여주기만 해요. 여기서는 아무것도 바뀌지 않아요. '
    + (bad.length ? '확인할 항목 <b>' + bad.length + '개</b>' : '<b>문제를 찾지 못했어요.</b>') + '</p>'
    + checks.map(function(c) {
      var n = c.items.length, open = !!_dc.open[c.key];
      return '<div class="table-wrap" style="padding:12px 14px;margin-bottom:8px">'
        + '<div style="display:flex;justify-content:space-between;align-items:center;cursor:' + (n ? 'pointer' : 'default') + '"' + (n ? ' onclick="dcToggle(\'' + c.key + '\')"' : '') + '>'
        + '<b style="font-size:13.5px">' + (n ? '' : '✓ ') + escapeHtml(c.title) + '</b>'
        + '<span style="font-weight:700;color:' + (n ? color[c.level] : 'var(--green)') + '">' + (n ? n + '건 ' + (open ? '▾' : '▸') : '없음') + '</span></div>'
        + (n && open ? '<p class="text-muted" style="font-size:12px;margin:6px 0">' + escapeHtml(c.hint) + '</p><ul style="margin:0 0 0 18px;font-size:13px;line-height:1.8">'
          + c.items.slice(0, 100).map(function(x) { return '<li>' + escapeHtml(x) + '</li>'; }).join('')
          + (n > 100 ? '<li class="text-muted">… 외 ' + (n - 100) + '건</li>' : '') + '</ul>' : '')
        + '</div>';
    }).join('');
}

function dcToggle(key) { _dc.open[key] = !_dc.open[key]; renderDataCheck(); }
