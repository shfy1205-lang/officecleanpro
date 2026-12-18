/**
 * admin-gosol.js - 고쏠(큐브온코드) 제휴 정산 탭
 *
 * 계약 조건 (고쏠 멤버스 업무제휴계약서)
 *  - 고쏠 회원 첫 달 정기청소비 10% 할인
 *  - 할인 후 첫 달 공급가액의 10% 소개 수수료, 신규 계약당 1회 (VAT 별도)
 *  - 첫 작업과 첫 달 대금 수령을 모두 마친 달에 정산 (제1조)
 *  - 월말에 고시원명, 작업일, 첫 달 청소비, 할인액, 결제 여부를 공유 (제3조)
 *
 * 데이터: leads.source = 'gosol' 인 건의 leads.partner (jsonb)
 *  { first_work_date, normal_amount, paid_at, fee_paid_at, memo }
 * 금액 계산은 admin-leads.js 의 gosolCalc() 를 그대로 사용.
 */

const GOSOL_INQUIRY_URL = 'https://officecleanpro.com/gosol.html';

const _gosol = {
  month: null,   // 'YYYY-MM' 정산 월
  saving: false,
};

function gosolMonthNow() {
  return today().slice(0, 7);
}

/** 견적 한 건의 정산 상태 (DOM 과 분리 — 계산만) */
function gosolSettleInfo(l) {
  const p = (l && l.partner) || {};
  const normal = Number(p.normal_amount) || leadSupplyAmount(l);
  const g = gosolCalc(normal);
  const firstWork = p.first_work_date || '';
  const paidAt = p.paid_at || '';
  const feePaidAt = p.fee_paid_at || '';
  // 정산 대상 월: 첫 작업과 첫 달 입금이 모두 끝난 달 (둘 중 늦은 날짜의 달)
  const ready = !!(firstWork && paidAt);
  const settleMonth = ready ? (firstWork > paidAt ? firstWork : paidAt).slice(0, 7) : '';
  return Object.assign({ firstWork, paidAt, feePaidAt, ready, settleMonth, memo: p.memo || '' }, g);
}

function gosolLeads() {
  return (adminData.leads || []).filter(leadIsGosol);
}

function setGosolMonth(m) {
  _gosol.month = /^\d{4}-\d{2}$/.test(m) ? m : gosolMonthNow();
  renderGosol();
}

function gosolMonthLabel(m) {
  return `${m.slice(0, 4)}년 ${parseInt(m.slice(5), 10)}월`;
}

function renderGosol() {
  const mc = $('mainContent');
  if (!_gosol.month) _gosol.month = gosolMonthNow();
  const month = _gosol.month;

  const all = gosolLeads();
  const won = all.filter(l => l.status === 'won');
  const open = all.filter(l => l.status !== 'won' && l.status !== 'lost');
  const lost = all.filter(l => l.status === 'lost');

  const wonInfo = won.map(l => ({ l, s: gosolSettleInfo(l) }));
  const settle = wonInfo.filter(x => x.s.ready && x.s.settleMonth === month)
    .sort((a, b) => (a.s.firstWork < b.s.firstWork ? -1 : 1));
  const waiting = wonInfo.filter(x => !x.s.ready);
  const unpaidFee = wonInfo.filter(x => x.s.ready && !x.s.feePaidAt);

  const settleFee = settle.reduce((sum, x) => sum + x.s.fee, 0);
  const unpaidFeeSum = unpaidFee.reduce((sum, x) => sum + x.s.fee, 0);

  const th = (t, num) => `<th${num ? ' class="num"' : ''} style="white-space:nowrap">${t}</th>`;
  const settleHTML = settle.length ? `
    <div style="overflow-x:auto">
      <table class="lead-wi-table" style="min-width:640px">
        <thead><tr>
          ${th('고시원명')}${th('첫 작업일')}${th('정상가', 1)}${th('할인액', 1)}${th('첫 달 청소비', 1)}${th('입금일')}${th('수수료', 1)}${th('수수료 지급')}
        </tr></thead>
        <tbody>
          ${settle.map(({ l, s }) => `
            <tr style="cursor:pointer" onclick="openGosolSettle('${l.id}')">
              <td>${escapeHtml(l.company_name || '(이름 없음)')}</td>
              <td>${escapeHtml(s.firstWork)}</td>
              <td class="num">${fmt(s.normal)}</td>
              <td class="num">-${fmt(s.discount)}</td>
              <td class="num">${fmt(s.firstMonth)}</td>
              <td>${escapeHtml(s.paidAt)}</td>
              <td class="num" style="font-weight:700">${fmt(s.fee)}</td>
              <td>${s.feePaidAt
                ? `<span class="badge badge-done">지급 ${escapeHtml(s.feePaidAt.slice(5))}</span>`
                : `<button class="btn-sm btn-green" onclick="event.stopPropagation();markGosolFeePaid('${l.id}')">지급 완료</button>`}</td>
            </tr>`).join('')}
        </tbody>
        <tfoot><tr>
          <td colspan="6" class="num">수수료 합계 (VAT 별도)</td>
          <td class="num total">${fmt(settleFee)}</td>
          <td class="text-muted" style="font-size:12px;white-space:nowrap">VAT 포함 ${fmt(settleFee + Math.round(settleFee * 0.1))}</td>
        </tr></tfoot>
      </table>
    </div>` : `<p class="text-muted" style="padding:8px 0">${gosolMonthLabel(month)}에 정산할 건이 없습니다.</p>`;

  const waitingHTML = waiting.length ? waiting.map(({ l, s }) => {
    const todo = [];
    if (!s.normal) todo.push('견적 금액');
    if (!s.firstWork) todo.push('첫 작업일');
    if (!s.paidAt) todo.push('첫 달 입금일');
    return `
      <div class="card lead-card" onclick="openGosolSettle('${l.id}')">
        <div class="card-header">
          <div style="min-width:0">
            <div class="card-title">${escapeHtml(l.company_name || '(이름 없음)')}</div>
            <div class="card-subtitle">입력 필요: ${todo.join(', ')}</div>
          </div>
          <span class="badge badge-warn">정산 대기</span>
        </div>
        <div class="lead-card-info">
          ${s.normal ? `<span class="info-chip">첫 달 청소비 ${fmt(s.firstMonth)}원</span><span class="info-chip">수수료 ${fmt(s.fee)}원</span>` : ''}
          ${s.firstWork ? `<span class="info-chip">첫 작업 ${escapeHtml(s.firstWork)}</span>` : ''}
        </div>
      </div>`;
  }).join('') : '<p class="text-muted" style="padding:8px 0">대기 중인 건이 없습니다.</p>';

  const openHTML = open.length ? open.map(l => {
    const st = leadStatusInfo(l.status);
    const amount = leadSupplyAmount(l);
    const g = gosolCalc(amount);
    return `
      <div class="card lead-card" onclick="openLeadDetail('${l.id}')">
        <div class="card-header">
          <div style="min-width:0">
            <div class="card-title">${escapeHtml(l.company_name || '(이름 없음)')}</div>
            <div class="card-subtitle">${[escapeHtml(l.contact_name || ''), escapeHtml(l.contact_phone || ''), formatDateShort(l.created_at)].filter(Boolean).join(' · ')}</div>
          </div>
          <span class="badge ${st.badge}">${st.label}</span>
        </div>
        ${amount ? `<div class="lead-card-info">
          <span class="info-chip">정상가 ${fmt(g.normal)}원</span>
          <span class="info-chip">첫 달 ${fmt(g.firstMonth)}원</span>
          <span class="info-chip">수수료 ${fmt(g.fee)}원</span>
        </div>` : ''}
      </div>`;
  }).join('') : '<p class="text-muted" style="padding:8px 0">진행 중인 고쏠 문의가 없습니다.</p>';

  mc.innerHTML = `
    <div class="section-title lead-header">
      <span>고쏠 제휴 정산</span>
      <div class="lead-header-actions">
        <button class="btn-sm btn-gray" onclick="copyGosolLink()">🔗 문의 링크 복사</button>
        <button class="btn-sm btn-blue" onclick="exportGosolSettle()">📥 정산 내역 엑셀</button>
      </div>
    </div>

    <div class="stats-grid lead-kpis">
      <div class="stat-card">
        <div class="stat-label">고쏠 문의 (전체)</div>
        <div class="stat-value blue">${all.length}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">계약 성사 / 실패</div>
        <div class="stat-value">${won.length} <small class="text-muted">/ ${lost.length}</small></div>
      </div>
      <div class="stat-card">
        <div class="stat-label">${gosolMonthLabel(month)} 수수료 (VAT별도)</div>
        <div class="stat-value green">${fmt(settleFee)}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">미지급 수수료 (전체)</div>
        <div class="stat-value${unpaidFeeSum ? ' red' : ''}">${fmt(unpaidFeeSum)}</div>
      </div>
    </div>

    <div class="card" style="margin-bottom:12px">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:8px">
        <strong>${gosolMonthLabel(month)} 정산 대상 (${settle.length}건)</strong>
        <input type="month" class="input" style="width:auto" value="${month}" onchange="setGosolMonth(this.value)">
      </div>
      <p class="text-muted" style="font-size:12px;margin-bottom:8px">첫 작업과 첫 달 입금이 모두 끝난 달에 올라옵니다. 줄을 누르면 수정할 수 있어요.</p>
      ${settleHTML}
    </div>

    <div class="section-title" style="font-size:15px">정산 대기 (계약됨, ${waiting.length}건)</div>
    ${waitingHTML}

    <div class="section-title" style="font-size:15px;margin-top:16px">진행 중인 문의 (${open.length}건)</div>
    ${openHTML}
  `;
}

// ─── 정산 정보 입력 ───

function openGosolSettle(leadId) {
  const l = adminData.leads.find(x => x.id === leadId);
  if (!l) return;
  const s = gosolSettleInfo(l);

  $('modalBody').innerHTML = `
    <button class="modal-close" onclick="closeModal()">&times;</button>
    <h3>${gosolBadgeHTML()}${escapeHtml(l.company_name || '(이름 없음)')}</h3>

    <div class="field">
      <label>첫 달 정상가 <small class="text-muted">(공급가액, VAT 별도)</small></label>
      <input id="gsNormal" type="text" inputmode="numeric" value="${s.normal ? fmt(s.normal) : ''}" placeholder="예: 300,000" oninput="fmtInput(this);updateGosolSettlePreview()">
    </div>
    <div id="gsPreview" class="detail-section" style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:10px;padding:12px;font-size:13px"></div>
    <div class="admin-row-2">
      <div class="field">
        <label>첫 작업일</label>
        <input id="gsFirstWork" type="date" value="${escapeHtml(s.firstWork)}">
      </div>
      <div class="field">
        <label>첫 달 입금일</label>
        <input id="gsPaidAt" type="date" value="${escapeHtml(s.paidAt)}">
      </div>
    </div>
    <div class="field">
      <label>수수료 지급일 <small class="text-muted">(큐브온코드에 보낸 날)</small></label>
      <input id="gsFeePaidAt" type="date" value="${escapeHtml(s.feePaidAt)}">
    </div>
    <div class="field">
      <label>메모</label>
      <input id="gsMemo" value="${escapeHtml(s.memo)}" placeholder="예: 일부 환불, 관리번호 등">
    </div>

    <button class="btn" id="gsSaveBtn" onclick="saveGosolSettle('${l.id}')">저장</button>
    <button class="btn" style="margin-top:8px" onclick="openLeadDetail('${l.id}')">견적 상세 보기</button>
  `;
  $('detailModal').classList.add('show');
  updateGosolSettlePreview();
}

function updateGosolSettlePreview() {
  const el = document.getElementById('gsPreview');
  if (!el) return;
  const g = gosolCalc(parseMoney($('gsNormal').value));
  el.innerHTML = g.normal
    ? `첫 달 할인 <strong>-${fmt(g.discount)}원</strong> → 첫 달 청소비 <strong>${fmt(g.firstMonth)}원</strong><br>
       소개 수수료 <strong style="color:#1d4ed8">${fmt(g.fee)}원</strong> <span class="text-muted">(VAT 포함 지급액 ${fmt(g.feeTotal)}원)</span>`
    : '<span class="text-muted">정상가를 넣으면 할인가와 수수료가 계산됩니다.</span>';
}

async function saveGosolPartner(leadId, patch) {
  const l = adminData.leads.find(x => x.id === leadId);
  if (!l) return false;
  const partner = Object.assign({}, l.partner || {}, patch);
  Object.keys(partner).forEach(k => { if (partner[k] === '' || partner[k] == null) delete partner[k]; });
  const { error } = await sb.from('leads').update({ partner }).eq('id', leadId);
  if (error) { toast('저장 실패: ' + error.message, 'error'); return false; }
  l.partner = partner;
  return true;
}

async function saveGosolSettle(leadId) {
  if (_gosol.saving) return;
  const firstWork = $('gsFirstWork').value;
  const paidAt = $('gsPaidAt').value;
  const feePaidAt = $('gsFeePaidAt').value;
  if (feePaidAt && !(firstWork && paidAt)) {
    return toast('수수료 지급일은 첫 작업일과 입금일을 넣은 뒤에 입력하세요', 'error');
  }
  const btn = $('gsSaveBtn');
  _gosol.saving = true;
  if (btn) { btn.disabled = true; btn.textContent = '저장 중...'; }
  try {
    const ok = await saveGosolPartner(leadId, {
      normal_amount: parseMoney($('gsNormal').value) || null,
      first_work_date: firstWork,
      paid_at: paidAt,
      fee_paid_at: feePaidAt,
      memo: $('gsMemo').value.trim(),
    });
    if (!ok) return;
    toast('정산 정보 저장 완료');
    closeModal();
    if (currentTab === 'gosol') renderGosol();
  } catch (e) {
    console.error('saveGosolSettle error:', e);
    toast('오류가 발생했습니다', 'error');
  } finally {
    _gosol.saving = false;
    if (btn && document.body.contains(btn)) { btn.disabled = false; btn.textContent = '저장'; }
  }
}

async function markGosolFeePaid(leadId) {
  const l = adminData.leads.find(x => x.id === leadId);
  if (!l) return;
  const s = gosolSettleInfo(l);
  if (!confirm(`${l.company_name || ''} 소개 수수료 ${fmt(s.fee)}원(VAT 포함 ${fmt(s.feeTotal)}원)을 오늘 지급한 것으로 기록할까요?`)) return;
  try {
    if (await saveGosolPartner(leadId, { fee_paid_at: today() })) {
      toast('수수료 지급 완료로 기록했습니다');
      renderGosol();
    }
  } catch (e) {
    console.error('markGosolFeePaid error:', e);
    toast('오류가 발생했습니다', 'error');
  }
}

// ─── 공유/내보내기 ───

async function copyGosolLink() {
  try {
    await navigator.clipboard.writeText(GOSOL_INQUIRY_URL);
    toast('고쏠 회원 문의 링크를 복사했습니다');
  } catch (e) {
    prompt('아래 링크를 복사하세요', GOSOL_INQUIRY_URL);
  }
}

/** 월말 공유용 정산 내역 (제3조: 고시원명, 작업일, 첫 달 청소비, 할인액, 결제 여부) */
function gosolSettleRows(month) {
  return gosolLeads()
    .filter(l => l.status === 'won')
    .map(l => ({ l, s: gosolSettleInfo(l) }))
    .filter(x => x.s.ready && x.s.settleMonth === month)
    .sort((a, b) => (a.s.firstWork < b.s.firstWork ? -1 : 1));
}

function exportGosolSettle() {
  const month = _gosol.month || gosolMonthNow();
  const rows = gosolSettleRows(month);
  if (!rows.length) return toast(`${gosolMonthLabel(month)}에 정산할 건이 없습니다`, 'error');

  const feeSum = rows.reduce((sum, x) => sum + x.s.fee, 0);
  const feeVat = Math.round(feeSum * 0.1);
  const data = [
    [`고쏠 멤버스 소개 수수료 정산 내역 (${gosolMonthLabel(month)})`],
    ['협력사: 오피스클린프로', '', '', '', '', '', '금액 단위: 원, VAT 별도'],
    [],
    ['No', '고시원명', '첫 작업일', '첫 달 정상가', '할인액', '첫 달 청소비', '결제 여부', '소개 수수료'],
    ...rows.map(({ l, s }, i) => [
      i + 1, l.company_name || '', s.firstWork, s.normal, s.discount, s.firstMonth, `결제 완료 (${s.paidAt})`, s.fee,
    ]),
    [],
    ['', '', '', '', '', '', '수수료 합계', feeSum],
    ['', '', '', '', '', '', '부가세', feeVat],
    ['', '', '', '', '', '', '지급 합계', feeSum + feeVat],
  ];
  const ws = XLSX.utils.aoa_to_sheet(data);
  ws['!cols'] = [{ wch: 5 }, { wch: 26 }, { wch: 12 }, { wch: 13 }, { wch: 11 }, { wch: 13 }, { wch: 24 }, { wch: 13 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, '정산내역');
  XLSX.writeFile(wb, `고쏠_정산내역_${month}.xlsx`);
}
