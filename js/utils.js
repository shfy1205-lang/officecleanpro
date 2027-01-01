/**
 * utils.js - 공통 유틸리티 함수
 * admin.js와 staff.js에서 중복되던 함수들을 통합
 */

const WEEKDAY_NAMES = ['일', '월', '화', '수', '목', '금', '토'];

const LEAD_STATUS_MAP = {
  new:        { label: '신규', badge: 'badge-area' },
  contacted:  { label: '연락중', badge: 'badge-today' },
  visit_plan: { label: '방문예정', badge: 'badge-day' },
  visit_done: { label: '방문완료', badge: 'badge-done' },
  proposal:   { label: '견적제출', badge: 'badge-day' },
  won:        { label: '성공', badge: 'badge-done' },
  lost:       { label: '실패', badge: 'badge-warn' },
};

const BILLING_STATUS_MAP = {
  pending: { label: '대기', badge: 'badge-area' },
  billed:  { label: '발행완료', badge: 'badge-today' },
  paid:    { label: '입금완료', badge: 'badge-done' },
  overdue: { label: '연체', badge: 'badge-warn' },
};

/** 월 선택 버튼 HTML 생성 (admin/staff 공통) */
function monthSelectorHTML(current, onChange) {
  const now = new Date();
  const months = [];
  for (let i = -2; i <= 1; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
    const val = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = `${d.getMonth() + 1}월`;
    months.push({ val, label });
  }
  return `<div class="month-selector">${months.map(m =>
    `<button class="month-btn${m.val === current ? ' active' : ''}"
       onclick="${onChange}('${m.val}')">${m.label}</button>`
  ).join('')}</div>`;
}

/** 날짜 포맷 (MM/DD HH:MM) */
function formatDate(dateStr) {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  return `${mm}/${dd} ${hh}:${mi}`;
}

/** 날짜 포맷 짧은 버전 (YYYY-MM-DD) */
function formatDateShort(dateStr) {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

/** 만료 여부 체크 */
function isExpired(expiresAt) {
  if (!expiresAt) return false;
  return new Date(expiresAt) < new Date();
}

/**
 * 공지 대상 파싱 ([직원:이름], [구역:이름], [전체])
 * @param {string} title - 공지 제목
 * @returns {{ type: string, target: string, cleanTitle: string }}
 */
function parseNoticeTarget(title) {
  if (!title) return { type: 'all', target: '', cleanTitle: '' };

  const match = title.match(/^\[(전체|직원|구역):?([^\]]*)\]\s*/);
  if (!match) return { type: 'all', target: '', cleanTitle: title };

  const prefix = match[1];
  const target = match[2] || '';
  const cleanTitle = title.slice(match[0].length);

  if (prefix === '전체') return { type: 'all', target: '', cleanTitle };
  if (prefix === '직원') return { type: 'worker', target, cleanTitle };
  if (prefix === '구역') return { type: 'area', target, cleanTitle };

  return { type: 'all', target: '', cleanTitle };
}

/** 모달 닫기 (공통) */
function closeModal() {
  const modal = $('detailModal');
  const body = $('modalBody');
  if (modal) modal.classList.remove('show');
  if (body) { body.classList.remove('modal-wide'); body.style.maxWidth = ''; }
}

/**
 * 급여 공제 계산 (공통)
 * 모든 화면에서 동일한 공제 계산을 사용하도록 통일
 *
 * ★ 공제는 2단계로 적용된다.
 *   1차: 총급여 × 10%                        (기본 공제)
 *   2차: (총급여 - 1차공제) × 3.3%           (원천징수 · 2027-01 급여월부터 2.2%)
 *   실지급액 = 총급여 - (1차 + 2차)
 *
 * ★ 2차 원천징수는 급여월 기준으로 적용된다.
 *   과거 급여월의 명세서가 소급 변경되지 않도록,
 *   시작월(TAX_WITHHOLD_START_MONTH) 이전 급여는 1차 공제만 적용한다.
 */
// ★ 공제 요율 단일 소스 — 요율 변경은 이 블록만 수정
var BASE_DEDUCT_RATE = 0.10;                 // 1차: 기본 공제 10%
var TAX_WITHHOLD_RATE = 0.033;               // 2차: 원천징수 3.3% (2026-07 ~ 2026-12 급여월)
var TAX_WITHHOLD_START_MONTH = '2026-07';    // 2차 공제 시작 급여월

/** 해당 급여월(YYYY-MM)에 적용할 2차 원천징수 요율 (시작월 이전은 0) */
// ★ 급여월별 2차 요율 변경 이력 — 해당 급여월부터 새 요율 적용 (이전 급여월 명세서는 그대로)
var TAX_WITHHOLD_CHANGES = [
  { from: '2027-01', rate: 0.022 },          // 2027년 1월 급여부터 2.2%
];
function taxWithholdRate(month) {
  if (!month) month = (typeof currentMonth === 'function') ? currentMonth() : '';
  if (month && String(month) < TAX_WITHHOLD_START_MONTH) return 0;
  var rate = TAX_WITHHOLD_RATE;
  TAX_WITHHOLD_CHANGES.forEach(function(c) { if (String(month) >= c.from) rate = c.rate; });
  return rate;
}

/** 1차 기본 공제 표기용 요율 문자열 (예: '10%') */
function baseDeductLabel() {
  return (Math.round(BASE_DEDUCT_RATE * 10000) / 100) + '%';
}

/** 2차 원천징수 표기용 요율 문자열 (예: '3.3%') */
function taxWithholdLabel(month) {
  const pct = taxWithholdRate(month) * 100;
  return (Math.round(pct * 100) / 100) + '%';
}

/**
 * 해당 월에 정산·집계 대상인 업체인지 판정 (공통 헬퍼)
 *
 * - active     : 항상 포함
 * - paused 등  : 제외
 * - terminated : 해지일이 속한 달까지 포함, 다음 달부터 제외
 *   ★ 단, 해지 당월인데 그 달 금액(계약·에코·OCP·급여)이 전부 0이면 제외한다.
 *     월 중간에 새 업체 레코드로 이관한 경우(예: 구 레코드 7/12 해지 →
 *     신 레코드 7/13 시작) 이관월에 같은 업체가 두 줄로 보이는 것을 막는다.
 *     재무 행 자체가 없으면 기존 동작대로 포함한다.
 * - 계약기간 : 계약 시작월 이전 / 계약 종료월 이후는 상태와 무관하게 제외.
 *     (예: 2026-08-03 계약 시작 업체는 7월 정산·수익 목록에 나오지 않는다.
 *      업체를 미리 등록하면서 실수로 이전 달에 금액을 넣어도 그 달에는 잡히지 않음)
 */
function isCompanyInMonth(c, month, fins) {
  if (!c || !month) return false;
  // 계약 시작 전 / 종료 후인 달은 제외
  if (c.contract_start_date && c.contract_start_date.substring(0, 7) > month) return false;
  if (c.contract_end_date && c.contract_end_date.substring(0, 7) < month) return false;
  if (c.status === 'active') return true;
  if (c.status !== 'terminated' || !c.terminated_at) return false;
  const termMonth = c.terminated_at.substring(0, 7);
  if (month > termMonth) return false;
  if (month === termMonth) {
    const list = fins
      || ((typeof adminData !== 'undefined' && adminData && Array.isArray(adminData.financials))
            ? adminData.financials : null);
    if (list) {
      const f = list.find(x => x.company_id === c.id && x.month === month);
      if (f && !((f.contract_amount || 0) + (f.eco_amount || 0)
               + (f.ocp_amount || 0) + (f.worker_pay_total || 0))) return false;
    }
  }
  return true;
}

/**
 * 세금계산서 발행 사업자 직원 여부 (workers.is_business)
 *
 * ★ 사업자로 지정된 직원은 급여에서 기본 공제(10%)와 원천징수(3.3%)를
 *   모두 적용하지 않고 총급여 전액을 지급한다.
 *   수취한 세금계산서는 부가세 신고 시 매입세액으로 처리한다.
 *
 * 관리자 화면은 adminData.workers, 직원 화면은 currentWorker에서 조회한다.
 * 컬럼이 없거나 조회 실패 시 false(일반 공제 대상)로 안전하게 처리한다.
 */
function isBusinessWorker(workerId) {
  if (!workerId) return false;
  if (typeof adminData !== 'undefined' && adminData && Array.isArray(adminData.workers)) {
    const w = adminData.workers.find(x => x.id === workerId);
    if (w) return w.is_business === true;
  }
  if (typeof currentWorker !== 'undefined' && currentWorker && currentWorker.id === workerId) {
    return currentWorker.is_business === true;
  }
  return false;
}

/** 전체 공제 표기용 라벨 (예: '10% + 3.3%', '10%', '공제 없음') */
function deductionRateLabel(month, isBusiness) {
  if (isBusiness) return '공제 없음';
  return taxWithholdRate(month) > 0
    ? baseDeductLabel() + ' + ' + taxWithholdLabel(month)
    : baseDeductLabel();
}

/**
 * 2단계 공제 계산
 * @param {number}  totalPay   총급여
 * @param {string}  month      급여월 'YYYY-MM'
 * @param {boolean} isBusiness 세금계산서 발행 사업자 여부 (true면 공제 없음)
 * @returns {{deduction, netPay, baseDeduction, afterBase, withholding, withholdRate, rate, isBusiness}}
 *   deduction  = 총 공제액 (1차 + 2차)
 *   netPay     = 실지급액
 */
function calcDeduction(totalPay, month, isBusiness) {
  // ★ 세금계산서 발행 사업자: 기본 공제·원천징수 모두 미적용 (전액 지급)
  if (isBusiness) {
    return {
      deduction: 0, netPay: totalPay, baseDeduction: 0, afterBase: totalPay,
      withholding: 0, withholdRate: 0, rate: 0, isBusiness: true,
    };
  }
  const baseDeduction = Math.round(totalPay * BASE_DEDUCT_RATE);   // 1차 10%
  const afterBase = totalPay - baseDeduction;
  const withholdRate = taxWithholdRate(month);
  const withholding = Math.round(afterBase * withholdRate);        // 2차 3.3%
  const deduction = baseDeduction + withholding;
  const netPay = totalPay - deduction;
  return { deduction, netPay, baseDeduction, afterBase, withholding, withholdRate, rate: BASE_DEDUCT_RATE, isBusiness: false };
}

/**
 * 단일 배정(assignment)의 최종 지급액 계산 (공통)
 * 관리자/직원/수익/엑셀 모든 화면에서 동일한 결과를 보장
 *
 * 계산 로직:
 *  1) company_financials 데이터가 있고, share(배분율)이 설정된 경우:
 *     workerPool = contract_amount - ocp_amount - eco_amount
 *     calcPay = workerPool × share / 100
 *  2) 그 외: calcPay = pay_amount
 *  3) 최종값: pay_amount가 있으면 pay_amount 사용(수동 override), 없으면 calcPay 사용
 *
 * @param {Object} a - company_workers row (assignment)
 * @param {Object} finMap - { company_id: company_financials row } (없으면 null)
 * @returns {number} 최종 지급액
 */
function calcAssignmentFinalPay(a, finMap) {
  const fin = finMap ? finMap[a.company_id] : null;

  // share 기반 자동계산: share가 설정되어 있고 financial 데이터가 있으면 자동 계산
  if (fin && a.share && a.share > 0) {
    const contract = fin.contract_amount || 0;
    const ocp = fin.ocp_amount || 0;
    const eco = fin.eco_amount || 0;
    const workerPool = contract - ocp - eco;
    const sharePay = Math.round(workerPool * a.share / 100);
    // pay_amount가 명시적으로 설정되었으면(0포함) 수동 오버라이드, null이면 share 자동계산값 사용
    return (a.pay_amount != null) ? a.pay_amount : sharePay;
  }

  // share 미설정 시 pay_amount 사용
  return a.pay_amount ?? 0;
}

/**
 * 월별 financial 맵 생성 (공통)
 * @param {Array} financials - company_financials 배열
 * @param {string} month - 'YYYY-MM' 형식
 * @returns {Object} { company_id: financial_row }
 */
function buildFinMap(financials, month) {
  const map = {};
  if (!financials) return map;
  financials.filter(f => f.month === month).forEach(f => { map[f.company_id] = f; });
  return map;
}

// ════════════════════════════════════════════════════
// 격주 매칭 판별 (공통)
// ════════════════════════════════════════════════════

/**
 * 격주(biweekly) 스케줄에서 특정 날짜가 매칭되는지 판별
 * anchor 날짜 기준으로 2주 간격에 해당하는 주인지 계산
 *
 * @param {string} anchorDate - 기준일 ('YYYY-MM-DD')
 * @param {string} targetDateStr - 판별 대상일 ('YYYY-MM-DD')
 * @returns {boolean} 매칭 여부
 */
function isBiweeklyMatch(anchorDate, targetDateStr) {
  if (!anchorDate) return true;
  const anchor = new Date(anchorDate + 'T00:00:00');
  const target = new Date(targetDateStr + 'T00:00:00');
  const diffMs = target.getTime() - anchor.getTime();
  const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));
  const diffWeeks = Math.floor(diffDays / 7);
  return (Math.abs(diffWeeks) % 2) === 0;
}

// ════════════════════════════════════════════════════
// 한글 IME 조합 방지 검색 헬퍼 (공통)
// ════════════════════════════════════════════════════

/**
 * 검색 입력란에 한글 IME 조합 방지 이벤트를 바인딩
 * compositionstart/compositionend로 조합 중 검색 실행을 방지하고
 * 조합 완료 후에만 콜백을 실행한다.
 *
 * @param {string} inputId - input 요소의 id
 * @param {Function} callback - 검색 실행 콜백 (value를 인자로 받음)
 */
function bindSearchInput(inputId, callback) {
  const el = document.getElementById(inputId);
  if (!el) return;

  let isComposing = false;

  el.addEventListener('compositionstart', () => { isComposing = true; });
  el.addEventListener('compositionend', () => {
    isComposing = false;
    // 조합 완료 후 즉시 콜백 실행
    callback(el.value);
  });
  el.addEventListener('input', () => {
    // IME 조합 중이면 무시 (영문/숫자는 isComposing=false이므로 즉시 실행)
    if (!isComposing) {
      callback(el.value);
    }
  });
}

// ════════════════════════════════════════════════════
// 변경 이력 로그 (공통)
// ════════════════════════════════════════════════════

/**
 * 변경 이력을 change_logs 테이블에 기록
 * @param {string} entityType - 대상 테이블명 (company_workers, billing_records 등)
 * @param {string} entityId   - 대상 레코드 ID
 * @param {string} actionType - 작업 유형 (update, delete, insert)
 * @param {Array}  changes    - [{field, oldVal, newVal}] 변경 필드 배열
 * @param {string} note       - 추가 참조 정보 (업체명, 직원명 등)
 */
async function logChange(entityType, entityId, actionType, changes, note) {
  try {
    const rows = changes.map(c => ({
      entity_type: entityType,
      entity_id:   String(entityId),
      action_type: actionType,
      field_name:  c.field,
      old_value:   c.oldVal != null ? String(c.oldVal) : null,
      new_value:   c.newVal != null ? String(c.newVal) : null,
      changed_by:  currentWorker?.id || null,
      note:        note || null,
    }));

    if (rows.length > 0) {
      await sb.from('change_logs').insert(rows);
    }
  } catch (e) {
    console.error('logChange error:', e);
  }
}

// ════════════════════════════════════════════════════
// 사무실 비밀번호 열람 (보안 강화: 별도 조회 + 로그)
// ════════════════════════════════════════════════════

/**
 * 사무실 비밀번호를 DB에서 별도 조회하고 열람 로그를 남긴 후 표시
 * 초기 로드 시 office_password를 가져오지 않고, 열람 시에만 가져옴
 *
 * @param {string} companyId - 업체 ID
 * @param {string} noteId - company_notes 레코드 ID
 */
async function viewOfficePassword(companyId, noteId) {
  const container = document.getElementById('pwBox_' + companyId);
  if (!container) return;

  // 이미 표시 중이면 토글 (숨기기)
  if (container.dataset.revealed === 'true') {
    container.innerHTML = `<button class="btn-pw-view" onclick="viewOfficePassword('${escapeHtml(companyId)}', '${escapeHtml(noteId)}')">🔑 비밀번호 보기</button>`;
    container.dataset.revealed = 'false';
    return;
  }

  container.innerHTML = '<span class="text-muted">조회 중...</span>';

  try {
    // DB에서 office_password만 별도 조회
    const { data, error } = await sb.from('company_notes')
      .select('office_password')
      .eq('id', noteId)
      .single();

    if (error || !data || !data.office_password) {
      container.innerHTML = '<span class="text-muted">비밀번호 없음</span>';
      return;
    }

    // 열람 로그 기록
    const workerName = typeof currentWorker !== 'undefined' ? currentWorker.name : 'unknown';
    const companyName = typeof getCompanyName === 'function' ? getCompanyName(companyId)
                      : (typeof getCompanyById === 'function' ? getCompanyById(companyId)?.name : companyId);

    await logChange('company_notes', noteId, 'view_password', [
      { field: 'office_password', oldVal: null, newVal: '열람' }
    ], `${workerName} → ${companyName}`);

    // 비밀번호 표시 (HTML 이스케이프 적용)
    const escaped = escapeHtml(data.office_password);
    container.innerHTML = `
      <div class="pw-revealed" onclick="viewOfficePassword('${escapeHtml(companyId)}', '${escapeHtml(noteId)}')">
        <span class="pw-text-visible">${escaped}</span>
        <span class="pw-tap-hint">탭하여 숨기기</span>
      </div>
    `;
    container.dataset.revealed = 'true';
  } catch (e) {
    console.error('viewOfficePassword error:', e);
    container.innerHTML = '<span class="text-muted">조회 실패</span>';
  }
}



// ════════════════════════════════════════════════════
// 레이아웃 헬퍼: PC/모바일 조건부 렌더링 (공통)
// ════════════════════════════════════════════════════

/** 현재 뷰포트가 모바일인지 판별 (768px 기준) */
function isMobileView() {
  return window.innerWidth < 768;
}

/**
 * PC 테이블과 모바일 카드 중 현재 뷰포트에 맞는 것만 렌더링
 * @param {string} pcHTML - PC용 테이블 HTML
 * @param {string} mobileHTML - 모바일용 카드 HTML
 * @returns {string} 현재 뷰포트에 맞는 HTML
 */
function dualLayout(pcHTML, mobileHTML) {
  return isMobileView() ? mobileHTML : pcHTML;
}

// 현재 활성 탭 (뷰포트 변경 시 재렌더용)
let currentTab = '';

// 뷰포트 breakpoint(768px) 교차 시 현재 탭 재렌더
let _lastMobileState = typeof window !== 'undefined' && window.innerWidth < 768;
window.addEventListener('resize', function() {
  var nowMobile = window.innerWidth < 768;
  if (nowMobile !== _lastMobileState) {
    _lastMobileState = nowMobile;
    if (typeof currentTab !== 'undefined' && typeof switchTab === 'function') {
      var tabEl = document.querySelector('.tab.active');
      if (tabEl) switchTab(currentTab, tabEl);
    }
  }
});

/**
 * HTML 이스케이프 (XSS 방지)
 */
// ════════════════════════════════════════════════════
// 전역 비동기 에러 핸들러 (안전망)
// ════════════════════════════════════════════════════
/**
 * 모든 미처리 Promise rejection을 잡아서 에러 토스트를 표시
 * 개별 try/catch가 없는 async 함수에서 발생한 에러도 처리
 */
window.addEventListener('unhandledrejection', function(event) {
  console.error('Unhandled async error:', event.reason);
  if (typeof toast === 'function') {
    toast('오류가 발생했습니다. 잠시 후 다시 시도해주세요.', 'error');
  }
  event.preventDefault();
});

function escapeHtml(text) {
  if (!text) return '';
  const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' };
  return String(text).replace(/[&<>"']/g, m => map[m]);
}

// ════════════════════════════════════════════════════
// 급여 이미지 생성 (Canvas 기반)
// ════════════════════════════════════════════════════

/**
 * 직원별 급여 명세 이미지를 Canvas로 생성하여 PNG 다운로드
 * 현장별 지급금액 + 원천징수 공제 내역을 깔끔한 이미지로 표시
 *
 * @param {Object} params
 * @param {string} params.workerName - 직원명
 * @param {string} params.month - 'YYYY-MM'
 * @param {Array}  params.companies - [{companyName, finalPay}]
 * @param {number} params.totalPay - 총급여
 */
function generatePayImage(params) {
  const { workerName, month, companies, totalPay, isBusiness } = params;
  const { deduction, netPay, baseDeduction, withholding } = calcDeduction(totalPay, month, isBusiness);
  const monthLabel = month.replace('-', '년 ') + '월';

  // 캔버스 크기 계산
  const padding = 40;
  const headerH = 100;
  const rowH = 44;
  const summaryH = 140 + (withholding > 0 ? 30 : 0);
  const footerH = 30;
  const width = 600;
  const height = headerH + (companies.length * rowH) + summaryH + footerH + padding * 2;

  const canvas = document.createElement('canvas');
  canvas.width = width * 2;  // Retina 대응
  canvas.height = height * 2;
  const ctx = canvas.getContext('2d');
  ctx.scale(2, 2);

  // 배경
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  // 상단 헤더 배경
  const grad = ctx.createLinearGradient(0, 0, width, 0);
  grad.addColorStop(0, '#1a73e8');
  grad.addColorStop(1, '#4285f4');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, headerH);

  // 헤더 텍스트
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(`${workerName} 급여명세서`, padding, 42);
  ctx.font = '14px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(`${monthLabel} | 오피스클린프로`, padding, 70);

  let y = headerH + padding;

  // 업체별 내역 헤더
  ctx.fillStyle = '#f8f9fa';
  ctx.fillRect(padding - 10, y - 10, width - (padding - 10) * 2, 32);
  ctx.fillStyle = '#5f6368';
  ctx.font = 'bold 12px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText('현장명', padding, y + 10);
  ctx.textAlign = 'right';
  ctx.fillText('지급금액', width - padding, y + 10);
  ctx.textAlign = 'left';
  y += 36;

  // 업체별 행
  companies.forEach((c, i) => {
    // 짝수 행 배경
    if (i % 2 === 0) {
      ctx.fillStyle = '#fafbfc';
      ctx.fillRect(padding - 10, y - 10, width - (padding - 10) * 2, rowH);
    }

    ctx.fillStyle = '#202124';
    ctx.font = '14px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillText(c.companyName, padding, y + 14);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#1a73e8';
    ctx.font = 'bold 14px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillText(fmt(c.finalPay) + '원', width - padding, y + 14);
    ctx.textAlign = 'left';

    // 구분선
    ctx.strokeStyle = '#e8eaed';
    ctx.beginPath();
    ctx.moveTo(padding - 10, y + rowH - 12);
    ctx.lineTo(width - padding + 10, y + rowH - 12);
    ctx.stroke();

    y += rowH;
  });

  y += 10;

  // 요약 박스
  const boxY = y;
  const boxH = summaryH - 20;
  ctx.fillStyle = '#f1f8ff';
  ctx.strokeStyle = '#1a73e8';
  ctx.lineWidth = 1.5;
  roundRect(ctx, padding - 10, boxY, width - (padding - 10) * 2, boxH, 10);
  ctx.fill();
  ctx.stroke();

  y = boxY + 28;
  const col2X = width - padding;

  // 총급여
  ctx.fillStyle = '#5f6368';
  ctx.font = '13px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText('총급여', padding + 10, y);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#202124';
  ctx.font = 'bold 14px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(fmt(totalPay) + '원', col2X - 10, y);
  ctx.textAlign = 'left';
  y += 30;

  // 1차 공제 (기본 10%) — 세금계산서 발행 사업자는 공제 없음
  ctx.fillStyle = '#5f6368';
  ctx.font = '13px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(isBusiness ? '세금계산서 발행 (공제 없음)' : baseDeductLabel() + ' 공제액', padding + 10, y);
  ctx.textAlign = 'right';
  ctx.fillStyle = isBusiness ? '#5f6368' : '#d93025';
  ctx.font = 'bold 14px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(isBusiness ? '0원' : '-' + fmt(baseDeduction) + '원', col2X - 10, y);
  ctx.textAlign = 'left';
  y += 30;

  // 2차 공제 (원천징수) — 시행월부터
  if (withholding > 0) {
    ctx.fillStyle = '#5f6368';
    ctx.font = '13px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillText('원천징수 ' + taxWithholdLabel(month) + ' 공제액', padding + 10, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#d93025';
    ctx.font = 'bold 14px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillText('-' + fmt(withholding) + '원', col2X - 10, y);
    ctx.textAlign = 'left';
    y += 30;
  }

  // 실지급액 (강조)
  ctx.fillStyle = '#1a73e8';
  ctx.font = 'bold 14px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText('실지급액', padding + 10, y);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#1a73e8';
  ctx.font = 'bold 20px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(fmt(netPay) + '원', col2X - 10, y);
  ctx.textAlign = 'left';

  // 하단 워터마크
  y = height - footerH;
  ctx.fillStyle = '#9aa0a6';
  ctx.font = '10px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText('officecleanpro.com', padding, y);
  ctx.textAlign = 'right';
  ctx.fillText(new Date().toLocaleDateString('ko-KR'), width - padding, y);
  ctx.textAlign = 'left';

  // PNG 저장 (모바일 공유 시트 / Blob 다운로드 / iOS 새 탭 폴백)
  saveCanvasAsPng(canvas, `급여명세_${workerName}_${month}.png`);
}

/**
 * Canvas를 PNG 파일로 저장한다.
 * - 기존 방식(toDataURL + 미부착 <a>.click())은 iOS Safari·카카오/인스타 인앱 브라우저에서
 *   download 속성이 무시되거나 data: URL이 차단돼 아무 일도 일어나지 않는 문제가 있었다.
 * - 모바일에서 Web Share API(파일 공유)가 되면 공유 시트를 띄워 "이미지 저장"으로 바로 저장하게 하고,
 *   그 외에는 Blob URL을 DOM에 붙인 <a>로 다운로드한다. iOS에서 download 미지원이면 새 탭으로 연다.
 */
function saveCanvasAsPng(canvas, filename) {
  canvas.toBlob((blob) => {
    if (!blob) { if (typeof toast === 'function') toast('이미지 생성에 실패했습니다', 'error'); return; }
    saveBlobAsFile(blob, filename);
  }, 'image/png');
}

/**
 * Blob을 파일로 저장한다 (saveCanvasAsPng·saveImageFromUrl 공용).
 * 모바일: 공유 시트(사진 앱 저장/카톡 전송) → 실패 시 다운로드 → 구형 iOS는 새 탭.
 */
async function saveBlobAsFile(blob, filename) {
  const ua = navigator.userAgent || '';
  const isMobile = /Android|iPhone|iPad|iPod/i.test(ua);
  const isIOS = /iPhone|iPad|iPod/i.test(ua);
  const say = (msg, type) => { if (typeof toast === 'function') toast(msg, type); };

  if (isMobile && navigator.canShare) {
    try {
      const file = new File([blob], filename, { type: blob.type || 'application/octet-stream' });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: filename });
        return true;
      }
    } catch (e) {
      if (e && e.name === 'AbortError') return false;   // 사용자가 취소
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.appendChild(a);
  if (isIOS && !('download' in HTMLAnchorElement.prototype)) {
    window.open(url, '_blank');
  } else {
    a.click();
  }
  setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 2000);
  say(`${filename} 저장됨`);
  return true;
}

/**
 * 이미지 URL(예: Supabase Storage 공개 파일)을 받아서 파일로 저장한다.
 * 새 탭으로 여는 방식은 폰·인앱 브라우저에서 저장이 안 되는 경우가 많아 Blob으로 받아 저장한다.
 */
async function saveImageFromUrl(url, filename) {
  const say = (msg, type) => { if (typeof toast === 'function') toast(msg, type); };
  try {
    const res = await fetch(url, { mode: 'cors' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const blob = await res.blob();
    const ext = (blob.type.split('/')[1] || 'jpg').replace('jpeg', 'jpg');
    const name = /\.[a-z0-9]{3,4}$/i.test(filename) ? filename : `${filename}.${ext}`;
    return await saveBlobAsFile(blob, name);
  } catch (e) {
    console.error('saveImageFromUrl error:', e);
    say('사진을 불러오지 못했습니다. 새 탭에서 길게 눌러 저장해주세요', 'error');
    window.open(url, '_blank');
    return false;
  }
}

// ════════════════════════════════════════════════════
// 업체(QR) 요청 사진 공용 헬퍼 (admin/staff 양쪽에서 사용)
// ════════════════════════════════════════════════════

/** qr-photos 버킷 공개 URL */
function qrPhotoUrl(path) {
  const base = (localStorage.getItem('supa_url') || (typeof DEFAULT_SUPA_URL !== 'undefined' ? DEFAULT_SUPA_URL : 'https://gcbgzfrffekgcaktspyj.supabase.co')).replace(/\/+$/, '');
  return `${base}/storage/v1/object/public/qr-photos/${encodeURI(path)}`;
}

/** 사진 크게 보기: 라이트박스가 있으면(직원앱) 사용, 없으면(관리자) 새 탭 */
function qrOpenPhoto(url) {
  if (typeof openLightbox === 'function') openLightbox(url, '업체 요청 사진');
  else window.open(url, '_blank', 'noopener');
}

/**
 * 요청 사진 썸네일 + 저장 버튼 HTML.
 * @param photoPath  requests.photo_path (쉼표 구분)
 * @param label      저장 파일명 앞부분 (예: 업체명_요청일)
 * @param size       썸네일 px (기본 84)
 */
function qrPhotoThumbsHtml(photoPath, label, size) {
  const paths = (photoPath || '').split(',').filter(Boolean);
  if (paths.length === 0) return '';
  const px = size || 84;
  const safeLabel = escapeHtml((label || '요청사진').replace(/[\\/:*?"<>|]/g, '_'));
  return `<div class="qr-photo-row" style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px">
    ${paths.map((p, i) => {
      const url = escapeHtml(qrPhotoUrl(p));
      const fname = `${safeLabel}_${i + 1}`;
      return `<div class="qr-photo" style="width:${px}px">
        <div style="width:${px}px;height:${px}px;border-radius:8px;overflow:hidden;cursor:pointer;background:#eee"
             onclick="event.stopPropagation();qrOpenPhoto('${url}')">
          <img src="${url}" alt="업체 요청 사진 ${i + 1}" style="width:100%;height:100%;object-fit:cover" loading="lazy">
        </div>
        <button type="button" class="btn-sm btn-gray qr-photo-save" style="width:100%;margin-top:4px;font-size:11px;padding:4px 0"
                onclick="event.stopPropagation();saveImageFromUrl('${url}','${fname}')">💾 저장</button>
      </div>`;
    }).join('')}
  </div>`;
}

/** Canvas 라운드 사각형 헬퍼 */
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}


/** 금액 입력 필드 실시간 콤마 포맷터 */
function fmtInput(el) {
  const raw = el.value.replace(/[^0-9]/g, '');
  el.value = raw ? parseInt(raw).toLocaleString('ko-KR') : '';
}

/** 콤마 제거 후 숫자 반환 (금액 입력값 파싱용) */
function parseMoney(val) {
  return parseInt((val || '0').replace(/,/g, ''), 10) || 0;
}
