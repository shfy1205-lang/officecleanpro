/**
 * admin-flyer.js - 전단 동선 탭 (영등포 · 가산 · 덕은)
 *
 * 코스별로 건물 순서, 도착 예상 시간, 전단지 장수를 보여준다.
 * 우리 거래처(active)와 견적 진행 중인 호실은 업체관리·견적관리 주소에서 실시간으로 찾아
 * "돌리지 않는 호실"로 표시한다. 거래처가 늘거나 빠지면 자동으로 바뀐다.
 *
 * 건물 추가: FLYER_COURSES 의 stops 에 한 줄 추가.
 *  - re   : 공백을 뺀 주소에서 이 건물을 찾는 정규식 (숫자로 끝나면 (?!\d) 필수)
 *  - mins : 건물 안에서 쓰는 시간(분). 1분에 1장으로 잡아 장수로도 쓴다. (추정치)
 * 날짜 변경·완료 체크는 이 기기(localStorage)에만 저장된다.
 */

const FLYER_COURSES = [
  { id: 'ydp-seonyudo', region: '영등포', name: '선유도역', date: '2027-01-06', start: '13:00', from: '9호선 선유도역', stops: [
    { name: '투웨니퍼스트밸리', addr: '양평로 157', re: /양평로157(?!\d)/, lat: 37.53908, lng: 126.89027, mins: 25 },
    { name: '우림라이온스밸리 A동', addr: '양평로 149', re: /양평로149(?!\d)/, lat: 37.53865, lng: 126.89140, mins: 35 },
    { name: '우림라이온스밸리 B동', addr: '양평로21가길 19', re: /양평로21가길19(?!\d)/, lat: 37.53808, lng: 126.89155, mins: 30 },
    { name: '아이에스비즈타워 1차', addr: '양평로21길 26', re: /양평로21길26(?!\d)/, lat: 37.53602, lng: 126.89187, mins: 45 },
    { name: '아이에스비즈타워 2차', addr: '선유로49길 23', re: /선유로49길23(?!\d)/, lat: 37.53618, lng: 126.89491, mins: 35 },
    { name: '선유도 코오롱디지털타워', addr: '양평로22길 21', re: /양평로22길21(?!\d)/, lat: 37.53993, lng: 126.89428, mins: 40 },
  ] },
  { id: 'ydp-yangpyeong', region: '영등포', name: '양평동3가', date: '2027-01-13', start: '13:00', from: '5호선 양평역·영등포구청역 사이', stops: [
    { name: '이앤씨드림타워', addr: '선유로 146', re: /선유로146(?!\d)/, lat: 37.52683, lng: 126.89191, mins: 30 },
    { name: '에이스하이테크시티3', addr: '선유로 130', re: /선유로130(?!\d)/, lat: 37.52549, lng: 126.89135, mins: 35 },
    { name: '리드원센터', addr: '양산로 91', re: /양산로91(?!\d)/, lat: 37.52469, lng: 126.89279, mins: 25 },
    { name: '양평 자이비즈타워', addr: '선유로 114', re: /선유로114(?!\d)/, lat: 37.52409, lng: 126.89085, mins: 25 },
    { name: '이노플렉스', addr: '양산로 57-5', re: /양산로57-5(?!\d)/, lat: 37.52544, lng: 126.88933, mins: 25 },
    { name: '월드메르디앙비즈센터', addr: '양산로 53', re: /양산로53(?!\d)/, lat: 37.52559, lng: 126.88891, mins: 30 },
    { name: '우림이비지센타', addr: '양산로 43', re: /양산로43(?!\d)/, lat: 37.52570, lng: 126.88773, mins: 25 },
    { name: '에이스테크노타워 (양평)', addr: '선유로33길 15', re: /선유로33길15(?!\d)/, lat: 37.52654, lng: 126.88883, mins: 25 },
  ] },
  { id: 'ydp-dangsan', region: '영등포', name: '당산·영등포시장', date: '2027-01-08', start: '13:00', from: '2·9호선 당산역', stops: [
    { name: '당산역 SK V1 타워', addr: '선유동2로 70', re: /선유동2로70(?!\d)/, lat: 37.53322, lng: 126.90056, mins: 30 },
    { name: '당산 SK V1 center', addr: '당산로41길 11', re: /당산로41길11(?!\d)/, lat: 37.53086, lng: 126.89830, mins: 40 },
    { name: '금강펜테리움IT타워', addr: '당산로 171', re: /당산로171(?!\d)/, lat: 37.52990, lng: 126.89812, mins: 25 },
    { name: '생각공장 당산', addr: '영등포로 150', re: /영등포로150(?!\d)/, lat: 37.51990, lng: 126.89828, mins: 40 },
    { name: '반도아이비밸리', addr: '영신로 166', re: /영신로166(?!\d)/, lat: 37.52251, lng: 126.90212, mins: 25 },
    { name: 'KnK디지털타워', addr: '영신로 220', re: /영신로220(?!\d)/, lat: 37.52655, lng: 126.90430, mins: 30 },
    { name: 'KLK유윈시티', addr: '국회대로 632', re: /국회대로632(?!\d)/, lat: 37.52544, lng: 126.90426, mins: 20 },
  ] },
  { id: 'ydp-mullae', region: '영등포', name: '문래동', date: '2027-01-22', start: '13:00', from: '2호선 문래역', stops: [
    { name: '우리벤처타운2', addr: '선유로 70', re: /선유로70(?!\d)/, lat: 37.52023, lng: 126.89013, mins: 25 },
    { name: '에이스엔에스타워', addr: '문래북로 8', re: /문래북로8(?!\d)/, lat: 37.52134, lng: 126.88570, mins: 25 },
    { name: '에이스하이테크시티2', addr: '선유로13길 25', re: /선유로13길25(?!\d)/, lat: 37.51898, lng: 126.88627, mins: 30 },
    { name: '문래 SK V1 center', addr: '선유로9길 10', re: /선유로9길10(?!\d)|문래SKV1/i, lat: 37.51791, lng: 126.88721, mins: 40 },
    { name: '벽산디지털밸리', addr: '경인로71길 70', re: /경인로71길70(?!\d)/, lat: 37.51505, lng: 126.88608, mins: 25 },
    { name: '에이스테크노타워 (문래)', addr: '당산로2길 12', re: /당산로2길12(?!\d)/, lat: 37.51507, lng: 126.89542, mins: 20 },
    { name: '에이스하이테크시티', addr: '경인로 775', re: /경인로775(?!\d)|문래동3가55-20(?!\d)/, lat: 37.51475, lng: 126.89895, mins: 45 },
  ] },
  { id: 'gasan-north', region: '가산', name: '가산디지털단지역 북쪽', date: '2027-01-15', start: '13:00', from: '1·7호선 가산디지털단지역 (끝나는 곳도 역 앞)', stops: [
    { name: '벽산디지털밸리 6차', addr: '가산디지털1로 219', re: /가산디지털(?:로)?1로219(?!\d)/, lat: 37.48444, lng: 126.87897, mins: 30 },
    { name: '코오롱디지털타워 애스턴', addr: '가산디지털1로 212', re: /가산디지털(?:로)?1로212(?!\d)/, lat: 37.48432, lng: 126.88052, mins: 25 },
    { name: 'SH드림타워', addr: '가산디지털1로 205-15', re: /가산디지털(?:로)?1로205-15(?!\d)/, lat: 37.48302, lng: 126.87946, mins: 25 },
    { name: '가산W센터', addr: '가산디지털1로 181', re: /가산디지털(?:로)?1로181(?!\d)/, lat: 37.48142, lng: 126.88039, mins: 45, firms: 290 },
    { name: '가산 SK V1 센터', addr: '가산디지털1로 171', re: /가산디지털(?:로)?1로171(?!\d)/, lat: 37.48073, lng: 126.88070, mins: 40 },
    { name: '가산비즈니스센터', addr: '가산디지털1로 165', re: /가산디지털(?:로)?1로165(?!\d)/, lat: 37.48013, lng: 126.88104, mins: 25, firms: 96 },
    { name: '우림라이온스밸리 (가산)', addr: '가산디지털1로 168', re: /가산디지털(?:로)?1로168(?!\d)/, lat: 37.48079, lng: 126.88209, mins: 40 },
  ] },
  { id: 'gasan-south', region: '가산', name: '가산디지털단지역 남쪽', date: '2027-01-20', start: '13:00', from: '1·7호선 가산디지털단지역', stops: [
    { name: '더스카이밸리', addr: '가산디지털1로 142', re: /가산디지털(?:로)?1로142(?!\d)/, lat: 37.47834, lng: 126.88325, mins: 45, firms: 327 },
    { name: '에이스하이엔드타워 3차', addr: '가산디지털1로 145', re: /가산디지털(?:로)?1로145(?!\d)/, lat: 37.47798, lng: 126.88147, mins: 35 },
    { name: '에이스가산타워', addr: '디지털로 121', re: /(?:^|구|동)디지털로121(?!\d)/, lat: 37.47602, lng: 126.88011, mins: 25 },
    { name: 'STX V타워', addr: '가산디지털1로 128', re: /가산디지털(?:로)?1로128(?!\d)/, lat: 37.47716, lng: 126.88373, mins: 35 },
    { name: '벽산디지털밸리 5차', addr: '벚꽃로 244', re: /벚꽃로244(?!\d)/, lat: 37.47670, lng: 126.88578, mins: 25 },
    { name: '에이스하이엔드타워 6차', addr: '벚꽃로 234', re: /벚꽃로234(?!\d)/, lat: 37.47581, lng: 126.88576, mins: 30 },
    { name: '파트너스타워 1차', addr: '가산디지털1로 83', re: /가산디지털(?:로)?1로83(?!\d)/, lat: 37.47317, lng: 126.88424, mins: 25 },
  ] },
  { id: 'deogeun', region: '덕은', name: '덕은지구 한강변', date: '2026-12-30', start: '13:00', from: '9호선 가양역에서 버스, 또는 차로 가양대교 건너기',
    tip: '새로 들어오는 회사가 있는 지역이라 입주청소도 같이 권하세요. 빈 호실이 있을 수 있어 장수를 넉넉히 남길 수 있습니다.', stops: [
    { name: '덕은 리버워크', addr: '고양시 덕양구 청초로 66', re: /청초로66(?!\d)/, lat: 37.57794, lng: 126.86254, mins: 40 },
    { name: '아이에스비즈타워 한강', addr: '고양시 덕양구 으뜸로 50', re: /으뜸로50(?!\d)/, lat: 37.57939, lng: 126.86074, mins: 60, rooms: 871 },
    { name: '아이에스비즈타워 센트럴 2차', addr: '고양시 덕양구 청초로 19', re: /청초로19(?!\d)/, lat: 37.58099, lng: 126.85838, mins: 40 },
    { name: 'GL메트로시티 한강', addr: '고양시 덕양구 청초로 10', re: /청초로10(?!\d)/, lat: 37.58071, lng: 126.85706, mins: 60, rooms: 832 },
    { name: '아이에스비즈타워 센트럴 1차', addr: '고양시 덕양구 으뜸로 8', re: /으뜸로8(?!\d)/, lat: 37.58108, lng: 126.85677, mins: 30, rooms: 329 },
  ] },
];

const FLYER_OPEN_LEAD = { new: '신규 문의', visit_plan: '방문 예정', proposal: '견적 제출' };
const FLYER_STORE_KEY = 'ocp_flyer_v1';
const _flyer = { course: null, skipOwn: false };

function _flyerStore() {
  try { return JSON.parse(localStorage.getItem(FLYER_STORE_KEY)) || {}; } catch (e) { return {}; }
}
function _flyerSave(patch) {
  try { localStorage.setItem(FLYER_STORE_KEY, JSON.stringify(Object.assign(_flyerStore(), patch))); } catch (e) { /* 저장 불가 환경 */ }
}

// 숫자와 숫자 사이 공백은 _ 로 남긴다 ("205-15 2층" 이 "205-152층" 으로 붙지 않게)
const _flyerNorm = s => String(s || '').trim().replace(/(\d)\s+(?=\d)/g, '$1_').replace(/\s+/g, '');

/** 주소에서 동·호실만 뽑기. 못 찾으면 '' */
function flyerUnit(location, re) {
  const s = _flyerNorm(location)
    .replace(/\([^)]*\)?/g, ' ').replace(re, ' ')
    .replace(/더블유(?=\d)/g, 'W동').replace(/에이동/g, 'A동').replace(/비동/g, 'B동')
    .replace(/\d+층/g, ' ');
  const rooms = s.match(/\d{3,4}(?:~\d{3,4})?(?!\d)/g);
  if (!rooms) return '';
  const dong = s.match(/([A-Z]|\d)동/) || s.match(/([A-Z])(?=\d{3})/);
  return (dong ? dong[1] + '동 ' : '') + Array.from(new Set(rooms)).join('·') + '호';
}

/** 이 건물에서 돌리지 않을 곳: 우리 거래처 + 견적 진행 중 */
function flyerExclusions(stop) {
  const own = (adminData.companies || [])
    .filter(c => c.status === 'active' && stop.re.test(_flyerNorm(c.location)))
    .map(c => ({ name: c.name, unit: flyerUnit(c.location, stop.re) }));
  const taken = new Set(own.map(o => o.unit).filter(Boolean));
  const leads = (adminData.leads || [])
    .filter(l => FLYER_OPEN_LEAD[l.status] && stop.re.test(_flyerNorm(l.location)))
    .map(l => ({ name: l.company_name, unit: flyerUnit(l.location, stop.re), status: FLYER_OPEN_LEAD[l.status] }))
    .filter(l => !taken.has(l.unit));
  return { own, leads };
}

function _flyerDist(a, b) {
  const r = Math.PI / 180, x = (b.lng - a.lng) * r * Math.cos((a.lat + b.lat) / 2 * r), y = (b.lat - a.lat) * r;
  return Math.sqrt(x * x + y * y) * 6371000;
}

/** 코스 시간표. 걷는 시간 = 직선거리 × 1.3 ÷ 분당 67m + 3분(출입·엘리베이터) */
function flyerPlan(course, skipOwn) {
  const list = course.stops.map(s => Object.assign({}, s, flyerExclusions(s)));
  const go = list.filter(s => !(skipOwn && s.own.length));
  const p = course.start.split(':').map(Number);
  let t = p[0] * 60 + p[1], walkM = 0;
  go.forEach((s, i) => {
    s.no = i + 1;
    if (i) {
      const m = _flyerDist(go[i - 1], s) * 1.3;
      s.walkM = Math.round(m / 10) * 10; s.walkMin = Math.ceil(m / 67) + 3;
      walkM += m; t += s.walkMin;
    }
    s.arrive = t; t += s.mins; s.leave = t;
  });
  return { list, go, end: t, walkM, sheets: go.reduce((n, s) => n + s.mins, 0) };
}

const _flyerHm = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
function _flyerDateLabel(ymd) {
  const p = ymd.split('-').map(Number);
  return `${p[1]}/${p[2]}(${'일월화수목금토'[new Date(p[0], p[1] - 1, p[2]).getDay()]})`;
}
const _flyerDate = c => (_flyerStore().dates || {})[c.id] || c.date;

function renderFlyer() {
  if (!_flyer.course) {
    const done = _flyerStore().done || {};
    const next = FLYER_COURSES.slice().sort((a, b) => _flyerDate(a).localeCompare(_flyerDate(b)))
      .find(c => c.stops.some(s => !done[c.id + '|' + s.addr]));
    _flyer.course = (next || FLYER_COURSES[0]).id;
  }
  const course = FLYER_COURSES.find(c => c.id === _flyer.course);
  const plan = flyerPlan(course, _flyer.skipOwn);
  const done = _flyerStore().done || {};
  const regions = Array.from(new Set(FLYER_COURSES.map(c => c.region)));
  const chip = c => {
    const n = c.stops.filter(s => done[c.id + '|' + s.addr]).length;
    return `<button class="month-btn" onclick="flyerPick('${c.id}')" style="${c.id === course.id ? 'background:var(--accent);color:#fff;border-color:var(--accent)' : ''}">${escapeHtml(c.name)} <small>${_flyerDateLabel(_flyerDate(c))}${n ? ` · ${n}/${c.stops.length}` : ''}</small></button>`;
  };

  const stopHtml = s => {
    const skipped = !s.no;
    const key = course.id + '|' + s.addr;
    const isDone = !!done[key];
    const li = (x, extra) => `<div style="padding:3px 0"><b>${escapeHtml(x.unit || '호실 확인 필요')}</b> ${escapeHtml(x.name || '')}${extra || ''}</div>`;
    const size = s.firms ? `등록 업체 약 ${s.firms}곳` : s.rooms ? `지식산업센터 ${s.rooms}실` : '';
    return `
      ${s.walkMin ? `<div class="text-muted" style="font-size:12px;padding:0 0 8px 18px">↓ 걸어서 약 ${s.walkMin}분 (${s.walkM}m)</div>` : ''}
      <div class="card" data-flyer-stop style="${skipped || isDone ? 'opacity:.6' : ''}">
        <div style="display:flex;gap:10px;align-items:flex-start">
          <span style="flex:none;width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:14px;color:#fff;background:${skipped ? '#98a1b3' : 'var(--accent)'}">${skipped ? '–' : s.no}</span>
          <div style="flex:1;min-width:0">
            <div style="font-weight:700">${escapeHtml(s.name)}</div>
            <div class="text-muted" style="font-size:12.5px">${escapeHtml(s.addr)}${size ? ' · ' + size : ''}</div>
            <div style="font-size:13.5px;margin-top:4px">${skipped ? '우리 현장이 있어 이번 동선에서 뺐습니다' : `${_flyerHm(s.arrive)} ~ ${_flyerHm(s.leave)} · 전단지 ${s.mins}장`}</div>
          </div>
        </div>
        ${s.own.length ? `<div style="margin-top:10px;padding:8px 12px;border-radius:9px;background:var(--red-soft);font-size:13.5px"><div style="color:var(--red);font-weight:700">⛔ 돌리지 않기: 우리가 청소하는 곳 ${s.own.length}</div>${s.own.map(o => li(o)).join('')}</div>` : ''}
        ${s.leads.length ? `<div style="margin-top:8px;padding:8px 12px;border-radius:9px;background:var(--yellow-soft);font-size:13.5px"><div style="color:var(--yellow);font-weight:700">📞 전단지 대신 연락: 견적 진행 중 ${s.leads.length}</div>${s.leads.map(l => li(l, ` · ${l.status}`)).join('')}</div>` : ''}
        ${skipped ? '' : `<div style="display:flex;gap:8px;margin-top:10px">
          <button class="btn-sm ${isDone ? 'btn-green' : 'btn-gray'}" onclick="flyerToggle('${key}')">${isDone ? '✅ 다 돌았음' : '완료 체크'}</button>
          <a class="btn-sm btn-gray" style="text-decoration:none" target="_blank" rel="noopener" href="https://map.kakao.com/link/to/${encodeURIComponent(s.name.replace(/,/g, ' '))},${s.lat},${s.lng}">길찾기</a>
        </div>`}
      </div>`;
  };

  const ownN = plan.list.reduce((n, s) => n + s.own.length, 0);
  $('mainContent').innerHTML = `
    <div class="section-title"><span>전단 동선</span></div>
    ${regions.map(r => `<div style="margin-bottom:10px"><div class="text-muted" style="font-size:12.5px;font-weight:700;margin-bottom:5px">${r}</div><div style="display:flex;flex-wrap:wrap;gap:6px">${FLYER_COURSES.filter(c => c.region === r).map(chip).join('')}</div></div>`).join('')}
    <div class="card">
      <strong>${escapeHtml(course.region)} · ${escapeHtml(course.name)}</strong>
      <div style="font-size:14px;margin-top:6px">건물 ${plan.go.length}곳 · ${course.start} ~ ${_flyerHm(plan.end)} · 전단지 ${plan.sheets}장 · 걷기 ${(plan.walkM / 1000).toFixed(1)}km</div>
      <div class="text-muted" style="font-size:13px;margin-top:4px">출발: ${escapeHtml(course.from)}</div>
      ${course.tip ? `<div style="font-size:13px;margin-top:6px">💡 ${escapeHtml(course.tip)}</div>` : ''}
      <div style="display:flex;flex-wrap:wrap;gap:12px;align-items:center;margin-top:10px">
        <label style="display:flex;gap:6px;align-items:center;font-size:13.5px">도는 날 <input type="date" value="${_flyerDate(course)}" onchange="flyerSetDate(this.value)" style="width:auto"></label>
        <label style="display:flex;gap:6px;align-items:center;font-size:13.5px;cursor:pointer"><input type="checkbox" style="width:auto" ${_flyer.skipOwn ? 'checked' : ''} onchange="flyerSkipOwn(this.checked)">우리 현장 있는 건물은 통째로 빼기</label>
      </div>
      <div class="text-muted" style="font-size:12px;margin-top:8px">이 코스에서 우리가 청소하는 곳 ${ownN}곳은 호실로 표시했습니다. 시간과 장수는 1분에 1장으로 잡은 예상치입니다. 전단지를 막는 건물이 있으니 관리실에 먼저 확인하세요.</div>
    </div>
    <div id="flyerMap" style="height:300px;border-radius:12px;border:1px solid var(--border);margin-bottom:12px;overflow:hidden;background:var(--bg3)"></div>
    ${plan.list.map(stopHtml).join('')}
  `;
  _flyerDrawMap(plan.go);
}

function _flyerDrawMap(stops) {
  const box = document.getElementById('flyerMap');
  if (!stops.length) { box.style.display = 'none'; return; }
  _loadKakao().then(() => {
    if (!box.isConnected) return;
    const pts = stops.map(s => new kakao.maps.LatLng(s.lat, s.lng));
    const map = new kakao.maps.Map(box, { center: pts[0], level: 4 });
    new kakao.maps.Polyline({ map, path: pts, strokeWeight: 4, strokeColor: '#4f46e5', strokeOpacity: .7 });
    const bounds = new kakao.maps.LatLngBounds();
    stops.forEach((s, i) => {
      bounds.extend(pts[i]);
      const el = document.createElement('div');
      el.textContent = s.no;
      el.title = s.name;
      el.style.cssText = `width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:14px;color:#fff;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.4);background:${s.own.length ? '#d92d20' : '#4f46e5'}`;
      new kakao.maps.CustomOverlay({ map, position: pts[i], content: el, yAnchor: 0.5 });
    });
    map.setBounds(bounds, 40, 40, 40, 40);
  }).catch(() => { if (box.isConnected) box.innerHTML = '<p class="text-muted" style="padding:16px">지도를 불러오지 못했습니다. 아래 길찾기 버튼은 그대로 쓸 수 있습니다.</p>'; });
}

function flyerPick(id) { _flyer.course = id; renderFlyer(); }
function flyerSkipOwn(on) { _flyer.skipOwn = on; renderFlyer(); }
function flyerSetDate(v) {
  if (!v) return;
  const dates = Object.assign({}, _flyerStore().dates); dates[_flyer.course] = v;
  _flyerSave({ dates }); renderFlyer();
}
function flyerToggle(key) {
  const done = Object.assign({}, _flyerStore().done);
  if (done[key]) delete done[key]; else done[key] = 1;
  _flyerSave({ done });
  const y = window.scrollY; renderFlyer(); window.scrollTo(0, y);
}
