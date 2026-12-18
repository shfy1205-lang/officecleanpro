/**
 * admin-gosiwon.js - 고시원 견적 계산 탭
 *
 * 고시원 공용공간 정기청소 견적 기준표(2026-12)를 그대로 계산한다.
 *  - 방 개수로 규모를 정하고 주당 횟수로 기본 월 금액 결정 (공급가액, VAT 별도, 한 달 4주 기준)
 *  - 층수·화장실 수가 규모별 기준 범위를 넘으면 회당 추가 금액
 *  - 고쏠 회원이면 첫 달 10% 할인과 소개 수수료를 함께 표시 (gosolCalc)
 * 금액을 바꾸려면 아래 GOSIWON_TIERS / GOSIWON_EXTRA 만 고치면 된다.
 */

const GOSIWON_TIERS = [
  { key: 'S',  label: '소형',   maxRooms: 20,       floors: 1, baths: 2, hours: '약 1시간',        monthly: { 1: 200000, 2: 360000, 3: 500000 } },
  { key: 'M',  label: '중형',   maxRooms: 40,       floors: 2, baths: 3, hours: '약 1시간 30분',   monthly: { 1: 280000, 2: 500000, 3: 700000 } },
  { key: 'L',  label: '대형',   maxRooms: 60,       floors: 3, baths: 4, hours: '약 2시간',        monthly: { 1: 360000, 2: 650000, 3: 900000 } },
  { key: 'XL', label: '초대형', maxRooms: Infinity, floors: 4, baths: 5, hours: '2시간 30분 이상', monthly: { 1: 450000, 2: 800000, 3: 1100000 }, siteVisit: true },
];

const GOSIWON_EXTRA = {
  bathPerVisit: 5000,    // 기준을 넘는 화장실·샤워실 1곳당 회당
  floorPerVisit: 5000,   // 기준을 넘는 층 1개당 회당
  trashPerVisit: 5000,   // 쓰레기 배출 대행 회당
  noElevatorRate: 0.1,   // 엘리베이터 없는 3층 이상: 월 금액 +10%
  firstDeepRate: 0.5,    // 첫 방문 묵은 때 청소: 월 금액의 50% (1회)
  minPerVisit: 40000,    // 회당 하한선
  weeksPerMonth: 4,
};

const _gosiwon = {
  name: '', address: '',
  rooms: 30, floors: 2, baths: 3, freq: 1,
  noElevator: false, trash: false, firstDeep: false, gosol: true,
};

function gosiwonTier(rooms) {
  const n = Math.max(1, Math.round(Number(rooms) || 0));
  return GOSIWON_TIERS.find(t => n <= t.maxRooms) || GOSIWON_TIERS[GOSIWON_TIERS.length - 1];
}

/** 견적 계산 (DOM 과 분리). 모든 금액은 공급가액(VAT 별도). */
function gosiwonCalc(input) {
  const X = GOSIWON_EXTRA;
  const freq = [1, 2, 3].includes(Number(input.freq)) ? Number(input.freq) : 1;
  const rooms = Math.max(1, Math.round(Number(input.rooms) || 0));
  const floors = Math.max(1, Math.round(Number(input.floors) || 1));
  const baths = Math.max(0, Math.round(Number(input.baths) || 0));
  const tier = gosiwonTier(rooms);
  const visits = freq * X.weeksPerMonth;

  const lines = [];
  const base = tier.monthly[freq];
  lines.push({ label: `기본 금액 (${tier.label} · 주 ${freq}회)`, amount: base });

  const extraBaths = Math.max(0, baths - tier.baths);
  if (extraBaths) lines.push({ label: `화장실·샤워실 추가 ${extraBaths}곳 × ${visits}회`, amount: extraBaths * X.bathPerVisit * visits });
  const extraFloors = Math.max(0, floors - tier.floors);
  if (extraFloors) lines.push({ label: `층 추가 ${extraFloors}개 층 × ${visits}회`, amount: extraFloors * X.floorPerVisit * visits });
  if (input.trash) lines.push({ label: `쓰레기 배출 대행 × ${visits}회`, amount: X.trashPerVisit * visits });

  let subtotal = lines.reduce((s, l) => s + l.amount, 0);
  if (input.noElevator && floors >= 3) {
    const add = Math.round(subtotal * X.noElevatorRate);
    lines.push({ label: '엘리베이터 없는 3층 이상 (+10%)', amount: add });
    subtotal += add;
  }

  const monthly = subtotal;
  const perVisit = Math.round(monthly / visits);
  const tax = quoteTaxOf(monthly);
  const firstDeep = input.firstDeep ? Math.round(monthly * X.firstDeepRate) : 0;

  const warnings = [];
  if (tier.siteVisit) warnings.push('61실 이상은 최소 금액입니다. 현장을 보고 작업 시간으로 다시 견적하세요.');
  if (perVisit < X.minPerVisit) warnings.push(`회당 ${fmt(perVisit)}원으로 하한선(${fmt(X.minPerVisit)}원)보다 낮습니다.`);
  if (input.noElevator && floors < 3) warnings.push('엘리베이터 가산은 3층 이상일 때만 적용됩니다.');

  return {
    tier, freq, rooms, floors, baths, visits, lines,
    monthly, perVisit, tax, total: monthly + tax, firstDeep, warnings,
    gosol: input.gosol ? gosolCalc(monthly) : null,
  };
}

function gosiwonReadForm() {
  const v = id => document.getElementById(id);
  if (!v('gwRooms')) return;
  _gosiwon.name = v('gwName').value.trim();
  _gosiwon.address = v('gwAddress').value.trim();
  _gosiwon.rooms = parseInt(v('gwRooms').value) || 0;
  _gosiwon.floors = parseInt(v('gwFloors').value) || 0;
  _gosiwon.baths = parseInt(v('gwBaths').value) || 0;
  _gosiwon.freq = parseInt(v('gwFreq').value) || 1;
  _gosiwon.noElevator = v('gwNoElev').checked;
  _gosiwon.trash = v('gwTrash').checked;
  _gosiwon.firstDeep = v('gwFirstDeep').checked;
  _gosiwon.gosol = v('gwGosol').checked;
}

function renderGosiwon() {
  const mc = $('mainContent');
  const s = _gosiwon;
  const num = (id, label, val, hint) => `
    <div class="field">
      <label for="${id}">${label}</label>
      <input id="${id}" type="number" inputmode="numeric" min="0" value="${val || ''}" oninput="updateGosiwonResult()">
      ${hint ? `<small class="text-muted">${hint}</small>` : ''}
    </div>`;
  const chk = (id, label, on) => `
    <label style="display:flex;align-items:center;gap:8px;cursor:pointer;padding:6px 0">
      <input type="checkbox" id="${id}" style="width:auto"${on ? ' checked' : ''} onchange="updateGosiwonResult()">
      <span>${label}</span>
    </label>`;

  mc.innerHTML = `
    <div class="section-title lead-header">
      <span>고시원 견적 계산</span>
      <div class="lead-header-actions">
        <button class="btn-sm btn-gray" onclick="openGosiwonTable()">📋 기준표 보기</button>
      </div>
    </div>

    <div class="card">
      <div class="admin-row-2">
        <div class="field">
          <label for="gwName">고시원명</label>
          <input id="gwName" value="${escapeHtml(s.name)}" placeholder="예: 행복고시원 당산점" oninput="updateGosiwonResult()">
        </div>
        <div class="field">
          <label for="gwAddress">주소</label>
          <input id="gwAddress" value="${escapeHtml(s.address)}" placeholder="주소" oninput="updateGosiwonResult()">
        </div>
      </div>
      <div class="admin-row-2">
        ${num('gwRooms', '방 개수', s.rooms)}
        <div class="field">
          <label for="gwFreq">주당 횟수</label>
          <select id="gwFreq" onchange="updateGosiwonResult()">
            ${[1, 2, 3].map(f => `<option value="${f}"${s.freq === f ? ' selected' : ''}>주 ${f}회 (월 ${f * GOSIWON_EXTRA.weeksPerMonth}회)</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="admin-row-2">
        ${num('gwFloors', '사용 층수', s.floors)}
        ${num('gwBaths', '화장실·샤워실 수', s.baths)}
      </div>
      ${chk('gwNoElev', '엘리베이터 없음 <small class="text-muted">(3층 이상이면 +10%)</small>', s.noElevator)}
      ${chk('gwTrash', '쓰레기 배출 대행 <small class="text-muted">(회당 +5,000원)</small>', s.trash)}
      ${chk('gwFirstDeep', '첫 방문 묵은 때 청소 <small class="text-muted">(월 금액의 50%, 1회)</small>', s.firstDeep)}
      ${chk('gwGosol', '고쏠 회원 <small class="text-muted">(첫 달 10% 할인 · 소개 수수료)</small>', s.gosol)}
    </div>

    <div id="gosiwonResult"></div>
  `;
  updateGosiwonResult();
}

function updateGosiwonResult() {
  gosiwonReadForm();
  const el = document.getElementById('gosiwonResult');
  if (!el) return;
  const s = _gosiwon;
  if (!s.rooms) {
    el.innerHTML = '<div class="card"><p class="text-muted">방 개수를 넣으면 견적이 계산됩니다.</p></div>';
    return;
  }
  const r = gosiwonCalc(s);
  // 모바일 CSS 가 table 에 min-width 를 주므로 표 대신 flex 줄로 그림
  const row = (label, val, style) => `<div style="display:flex;justify-content:space-between;gap:12px;padding:8px 0;border-bottom:1px solid var(--border-soft);font-size:14px;${style || ''}"><span>${label}</span><span style="white-space:nowrap">${val}</span></div>`;
  const g = r.gosol;

  el.innerHTML = `
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;flex-wrap:wrap">
        <strong>${r.tier.label} · ${r.rooms}실 · 주 ${r.freq}회</strong>
        <span class="text-muted" style="font-size:12px">기준 범위: ${r.tier.floors}개 층, 화장실·샤워실 ${r.tier.baths}곳 · 1회 ${r.tier.hours}</span>
      </div>
      <div style="margin-top:8px">
          ${r.lines.map(l => row(escapeHtml(l.label), fmt(l.amount) + '원')).join('')}
          ${row('월 금액 (공급가액, VAT 별도)', `<span id="gwMonthly" style="color:var(--green);font-size:16px">${fmt(r.monthly)}원</span>`, 'font-weight:700;border-top:2px solid var(--border)')}
          ${row('세액', fmt(r.tax) + '원')}
          ${row('월 합계 (VAT 포함)', fmt(r.total) + '원', 'font-weight:700')}
          ${row('회당 금액 (월 ' + r.visits + '회)', fmt(r.perVisit) + '원')}
          ${r.firstDeep ? row('첫 방문 묵은 때 청소 (1회, 별도)', fmt(r.firstDeep) + '원') : ''}
      </div>
      ${r.warnings.map(w => `<p style="color:var(--red);font-size:13px;margin-top:8px">⚠️ ${escapeHtml(w)}</p>`).join('')}
    </div>

    ${g ? `
    <div class="card" style="background:#eff6ff;border:1px solid #bfdbfe">
      <strong style="color:#1d4ed8">고쏠 회원 첫 달</strong> <small class="text-muted">(VAT 별도)</small>
      <div style="margin-top:6px">
          ${row('첫 달 할인 (10%)', '-' + fmt(g.discount) + '원')}
          ${row('첫 달 청소비', fmt(g.firstMonth) + '원', 'font-weight:700')}
          ${row('소개 수수료 (첫 달의 10%)', '-' + fmt(g.fee) + '원')}
          ${row('첫 달 실수령', fmt(g.firstMonth - g.fee) + '원', 'font-weight:700;color:#1d4ed8')}
      </div>
      <p class="text-muted" style="font-size:12px;margin-top:6px">둘째 달부터는 월 ${fmt(r.monthly)}원 그대로 받습니다.</p>
    </div>` : ''}

    <button class="btn lead-btn-primary" onclick="gosiwonToQuote()">📝 이 금액으로 견적서 만들기</button>
  `;
}

/** 계산한 금액을 견적서 탭으로 넘김 (저장하면 견적관리에 새 건으로 등록됨) */
function gosiwonToQuote() {
  gosiwonReadForm();
  const s = _gosiwon;
  if (!s.rooms) return toast('방 개수를 입력하세요', 'error');
  if (!s.name) return toast('고시원명을 입력하세요', 'error');
  const r = gosiwonCalc(s);
  pendingQuoteLead = {
    id: null,
    status: null,
    clientName: s.name,
    address: s.address,
    amount: r.monthly,
    quoteDate: '',
    frequency: `주${r.freq}회`,
    spec: '공용공간',
    workItems: [],
    quoteWorkItems: null,
    validDays: null,
    etcNote: '',
    isGosol: s.gosol,
    isGosiwon: true,
  };
  switchTab('quote');
}

function openGosiwonTable() {
  const X = GOSIWON_EXTRA;
  $('modalBody').innerHTML = `
    <button class="modal-close" onclick="closeModal()">&times;</button>
    <h3>고시원 견적 기준표</h3>
    <p class="text-muted" style="font-size:12px;margin-bottom:8px">월 금액, 공급가액 기준 (VAT 별도) · 한 달 4주 기준</p>
    <div style="overflow-x:auto">
      <table class="lead-wi-table" style="min-width:460px">
        <thead><tr><th>규모</th><th>기준 범위</th><th class="num">주 1회</th><th class="num">주 2회</th><th class="num">주 3회</th></tr></thead>
        <tbody>
          ${GOSIWON_TIERS.map((t, i) => `
            <tr>
              <td><strong>${t.label}</strong><br><small class="text-muted">${t.maxRooms === Infinity ? (GOSIWON_TIERS[i - 1].maxRooms + 1) + '실 이상' : (i ? (GOSIWON_TIERS[i - 1].maxRooms + 1) + '~' : '') + t.maxRooms + '실' + (i ? '' : ' 이하')}</small></td>
              <td><small>${t.floors}개 층${t.siteVisit ? ' 이상' : ''}<br>화장실 ${t.baths}곳</small></td>
              ${[1, 2, 3].map(f => `<td class="num">${fmt(t.monthly[f])}${t.siteVisit ? '~' : ''}</td>`).join('')}
            </tr>`).join('')}
        </tbody>
      </table>
    </div>
    <div class="detail-section" style="font-size:13px;line-height:1.9;margin-top:12px">
      · 화장실·샤워실 추가: 1곳당 회당 +${fmt(X.bathPerVisit)}원<br>
      · 층 추가: 1개 층당 회당 +${fmt(X.floorPerVisit)}원<br>
      · 엘리베이터 없는 3층 이상: 월 금액 +10%<br>
      · 쓰레기 배출 대행: 회당 +${fmt(X.trashPerVisit)}원<br>
      · 첫 방문 묵은 때 청소: 월 금액의 50% (1회)<br>
      · 방 청소(퇴실 청소): 1실 30,000~50,000원, 정기청소와 별도<br>
      · 회당 하한선: ${fmt(X.minPerVisit)}원
    </div>
  `;
  $('detailModal').classList.add('show');
}
