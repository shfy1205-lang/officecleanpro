// ═══ 배차 보드 + 지도 ═══
// 날짜를 고르면 그날 청소 일정(요일·격주·대신근무 반영)을 담당자별로 묶어 보여주고,
// 카카오맵에 담당자 색 번호 핀과 방문 순서 선을 그린다.
// PC: 왼쪽 배차 보드 + 오른쪽 지도 / 휴대폰: 지도 전체 화면 + 아래에서 끌어올리는 패널

var KAKAO_JS_KEY = 'f523d07870044ef5042a95d484f54a01'; // 도메인 제한 키 (officecleanpro.com)
var DISPATCH_COLORS = ['#e6194b', '#3cb44b', '#4363d8', '#f58231', '#911eb4', '#0fa3b1', '#f032e6',
  '#9a6324', '#469990', '#1f2a7a', '#808000', '#d4a017', '#6b7280', '#c2410c'];
var DAYS_KO = ['일', '월', '화', '수', '목', '금', '토'];

var _dp = { date: null, worker: '', mode: 'day', sheet: 'mid', map: null, overlays: [], lines: [], data: null };

// ─── 카카오맵 SDK ───
function _loadKakao() {
  if (window.kakao && window.kakao.maps && window.kakao.maps.LatLng) return Promise.resolve();
  if (window._kakaoPromise) return window._kakaoPromise;
  window._kakaoPromise = new Promise(function(resolve, reject) {
    var s = document.createElement('script');
    s.src = 'https://dapi.kakao.com/v2/maps/sdk.js?appkey=' + KAKAO_JS_KEY + '&autoload=false';
    s.onload = function() { window.kakao.maps.load(function() { resolve(); }); };
    s.onerror = function() { window._kakaoPromise = null; reject(new Error('카카오맵을 불러오지 못했습니다')); };
    document.head.appendChild(s);
  });
  return window._kakaoPromise;
}

// ─── 데이터 ───
function _dpYmd(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function _dpParse(s) { var p = s.split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); }

function _dpWorkerColor(wid) {
  var ws = (adminData.workers || []).slice().sort(function(a, b) { return (a.name || '').localeCompare(b.name || ''); });
  var i = ws.findIndex(function(w) { return w.id === wid; });
  return i < 0 ? '#475569' : DISPATCH_COLORS[i % DISPATCH_COLORS.length];
}
function _dpColorOf(k) { return k === '__none' || k === '__boss' ? '#475569' : _dpWorkerColor(k); }

function _dpPrimaryWorker(companyId, month) {
  var a = (adminData.assignments || []).filter(function(x) { return x.company_id === companyId && x.month === month; });
  a.sort(function(x, y) { return (y.is_primary ? 1 : 0) - (x.is_primary ? 1 : 0); });
  return a.length ? a[0].worker_id : '';
}

function _dpOccursOn(s, dateStr) {
  var d = _dpParse(dateStr);
  if (s.is_active === false || Number(s.weekday) !== d.getDay()) return false;
  if (s.frequency === 'biweekly') {
    if (!s.anchor_date) return true;
    var diff = Math.round((d - _dpParse(String(s.anchor_date).slice(0, 10))) / 86400000);
    return ((Math.floor(diff / 7) % 2) + 2) % 2 === 0;
  }
  return true;
}

// 하루 일정(또는 전체 거래처)을 담당자별로 묶음
function _dpBuild() {
  var dateStr = _dp.date, month = dateStr.slice(0, 7);
  var companies = (adminData.companies || []).filter(function(c) { return c.status === 'active'; });
  var jobs = [];
  companies.forEach(function(c) {
    var w = _dpPrimaryWorker(c.id, month);
    if (_dp.mode === 'all') { jobs.push({ c: c, worker: w, time: '', sub: null }); return; }
    (adminData.schedules || []).filter(function(s) { return s.company_id === c.id && _dpOccursOn(s, dateStr); }).forEach(function(s) {
      var sub = (adminData.substitutions || []).find(function(x) { return x.company_id === c.id && String(x.work_date).slice(0, 10) === dateStr; });
      jobs.push({ c: c, worker: sub ? (sub.substitute_worker_id || '__boss') : w, time: s.start_time ? String(s.start_time).slice(0, 5) : '', sub: sub || null });
    });
  });
  var groups = {};
  jobs.forEach(function(j) { (groups[j.worker || '__none'] = groups[j.worker || '__none'] || []).push(j); });
  Object.keys(groups).forEach(function(k) {
    groups[k].sort(function(a, b) {
      var ta = a.time || '99', tb = b.time || '99';
      return ta < tb ? -1 : ta > tb ? 1 : (a.c.name || '').localeCompare(b.c.name || '');
    });
  });
  // 시작 시간이 없는 현장이 있으면 이동 거리가 가장 짧은 순서로 추천
  var rec = {};
  if (_dp.mode === 'day') Object.keys(groups).forEach(function(k) {
    var g = groups[k];
    if (g.length > 2 && g.some(function(j) { return !j.time; }) && g.every(function(j) { return j.c.lat != null; })) {
      groups[k] = _dpShortestOrder(g); rec[k] = true;
    }
  });
  var order = Object.keys(groups).sort(function(a, b) { return groups[b].length - groups[a].length; });
  return { groups: groups, order: order, total: jobs.length, rec: rec };
}

// 가까운 곳부터 잇기(모든 출발점 시도) + 2-opt 개선
function _dpShortestOrder(list) {
  var n = list.length, d = [];
  for (var i = 0; i < n; i++) { d[i] = []; for (var j = 0; j < n; j++) d[i][j] = _dpKm([list[i], list[j]]); }
  var cost = function(r) { var t = 0; for (var i = 1; i < r.length; i++) t += d[r[i - 1]][r[i]]; return t; };
  var best = null;
  for (var s = 0; s < n; s++) {
    var r = [s], used = {}; used[s] = 1;
    while (r.length < n) {
      var last = r[r.length - 1], nx = -1;
      for (var j = 0; j < n; j++) if (!used[j] && (nx < 0 || d[last][j] < d[last][nx])) nx = j;
      r.push(nx); used[nx] = 1;
    }
    var improved = true;
    while (improved) {
      improved = false;
      for (var a = 0; a < n - 2; a++) for (var b = a + 2; b < n; b++) {
        var r2 = r.slice(0, a + 1).concat(r.slice(a + 1, b + 1).reverse(), r.slice(b + 1));
        if (cost(r2) + 1e-9 < cost(r)) { r = r2; improved = true; }
      }
    }
    if (!best || cost(r) < cost(best)) best = r;
  }
  return best.map(function(i) { return list[i]; });
}

function _dpWorkerLabel(k) {
  if (k === '__none') return '담당 미정';
  if (k === '__boss') return '대표';
  return getWorkerName(k);
}

function _dpKm(list) {
  var km = 0;
  for (var i = 1; i < list.length; i++) {
    var a = list[i - 1].c, b = list[i].c;
    if (a.lat == null || b.lat == null) continue;
    var R = 6371, dLat = (b.lat - a.lat) * Math.PI / 180, dLng = (b.lng - a.lng) * Math.PI / 180;
    var h = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(a.lat * Math.PI / 180) * Math.cos(b.lat * Math.PI / 180) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    km += 2 * R * Math.asin(Math.sqrt(h));
  }
  return km;
}

// ─── 화면 ───
function renderSiteMap() {
  if (!_dp.date) _dp.date = _dpYmd(new Date());
  document.body.classList.add('dp-on');
  _dp.map = null; _dp.overlays = []; _dp.lines = [];
  var el = $('mainContent');
  el.innerHTML = '<style>' + _dpCss() + '</style>' +
    '<div class="dp">' +
      '<section class="dp-panel" id="dpPanel" data-sheet="' + _dp.sheet + '">' +
        '<div class="dp-handle" onclick="dpToggleSheet()"><span></span></div>' +
        '<div class="dp-head">' +
          '<div class="dp-seg"><button id="dpModeDay" onclick="dpSetMode(\'day\')">날짜별 일정</button><button id="dpModeAll" onclick="dpSetMode(\'all\')">전체 거래처</button></div>' +
          '<div class="dp-date" id="dpDateBox">' +
            '<button onclick="dpShiftDate(-1)" aria-label="이전 날">‹</button>' +
            '<input type="date" id="dpDate" onchange="dpSetDate(this.value)">' +
            '<button onclick="dpShiftDate(1)" aria-label="다음 날">›</button>' +
            '<button class="dp-today" onclick="dpSetDate(\'' + _dpYmd(new Date()) + '\')">오늘</button>' +
          '</div>' +
        '</div>' +
        '<div class="dp-sum" id="dpSum"></div>' +
        '<div class="dp-body" id="dpBody"></div>' +
      '</section>' +
      '<section class="dp-mapwrap"><div id="dpMap" class="dp-map"></div><div class="dp-card" id="dpCard"></div></section>' +
    '</div>';
  _dpRenderPanel();
  _dpFit();
  if (!window._dpResizeBound) { window._dpResizeBound = true; window.addEventListener('resize', function() { if ($('dpPanel')) { _dpFit(); if (_dp.map) _dp.map.relayout(); } }); }
  _loadKakao().then(function() { _dpInitMap(); _dpDrawMap(true); })
    .catch(function(e) { $('dpMap').innerHTML = '<div class="dp-err">' + escapeHtml(e.message) + '<br><small>officecleanpro.com 주소에서만 지도가 열려요.</small></div>'; });
}

function _dpRenderPanel() {
  if (!$('dpDate')) return; // 다른 탭으로 이동한 뒤 호출된 경우
  _dp.data = _dpBuild();
  var d = _dpParse(_dp.date), D = _dp.data;
  $('dpDate').value = _dp.date;
  $('dpModeDay').classList.toggle('on', _dp.mode === 'day');
  $('dpModeAll').classList.toggle('on', _dp.mode === 'all');
  $('dpDateBox').style.display = _dp.mode === 'day' ? '' : 'none';
  $('dpSum').innerHTML = _dp.mode === 'day'
    ? '<b>' + (d.getMonth() + 1) + '/' + d.getDate() + ' (' + DAYS_KO[d.getDay()] + ')</b> · 현장 ' + D.total + '곳 · 작업자 ' + D.order.filter(function(k) { return k !== '__none'; }).length + '명'
    : '<b>활성 거래처 ' + D.total + '곳</b> · 핀 색은 담당자';
  if (!D.total) { $('dpBody').innerHTML = '<div class="dp-empty">이 날은 잡힌 청소 일정이 없어요.</div>'; return; }
  $('dpBody').innerHTML = D.order.map(function(k) {
    var list = D.groups[k], color = _dpColorOf(k);
    var sel = _dp.worker === k, dim = _dp.worker && !sel;
    var km = _dp.mode === 'day' ? _dpKm(list) : 0;
    return '<div class="dp-w' + (sel ? ' sel' : '') + (dim ? ' dim' : '') + '">' +
      '<button class="dp-wh" onclick="dpPickWorker(\'' + k + '\')">' +
        '<span class="dp-dot" style="background:' + color + '"></span>' +
        '<span class="dp-wn">' + escapeHtml(_dpWorkerLabel(k)) + '</span>' +
        '<span class="dp-wc">' + list.length + '곳' + (km > 0.3 ? ' · 직선 ' + km.toFixed(1) + 'km' : '') + (D.rec && D.rec[k] ? ' · <b class="dp-rec">추천순서</b>' : '') + '</span>' +
        '<span class="dp-chev">' + (sel ? '▾' : '▸') + '</span>' +
      '</button>' +
      (sel || D.order.length === 1 ? '<ol class="dp-jobs">' + list.map(function(j, i) {
        return '<li onclick="dpFocusCompany(\'' + j.c.id + '\')">' +
          '<span class="dp-n" style="background:' + color + '">' + (_dp.mode === 'day' ? i + 1 : '•') + '</span>' +
          '<span class="dp-jt"><b>' + escapeHtml(j.c.name) + '</b>' +
          '<small>' + (j.time ? j.time + ' · ' : '') + escapeHtml(j.c.site_building || j.c.location || '') +
          (j.sub ? ' · <em>대신근무</em>' : '') + (j.c.lat == null ? ' · <em>좌표 없음</em>' : '') + '</small></span></li>';
      }).join('') + '</ol>' : '') +
    '</div>';
  }).join('');
}

function _dpInitMap() {
  var box = $('dpMap');
  if (!box) return;
  _dp.map = new kakao.maps.Map(box, { center: new kakao.maps.LatLng(37.535, 126.96), level: 8 });
  if (window.innerWidth > 820) _dp.map.addControl(new kakao.maps.ZoomControl(), kakao.maps.ControlPosition.RIGHT);
  kakao.maps.event.addListener(_dp.map, 'click', function() { $('dpCard').classList.remove('show'); });
}

function _dpDrawMap(fit) {
  if (!_dp.map || !$('dpMap')) return;
  _dp.overlays.forEach(function(o) { o.setMap(null); });
  _dp.lines.forEach(function(l) { l.setMap(null); });
  _dp.overlays = []; _dp.lines = [];
  var D = _dp.data, bounds = new kakao.maps.LatLngBounds(), any = 0;
  var numbered = _dp.mode === 'day' && (_dp.worker || D.order.length === 1);
  var stack = {};
  // 선택 안 된 담당자를 먼저 그려서 선택된 핀이 위에 오게
  var keys = D.order.slice().sort(function(a, b) { return (a === _dp.worker) - (b === _dp.worker); });
  keys.forEach(function(k) {
    var list = D.groups[k], color = _dpColorOf(k);
    var dim = !!(_dp.worker && _dp.worker !== k);
    var path = [];
    list.forEach(function(j, i) {
      if (j.c.lat == null) return;
      var key = Number(j.c.lat).toFixed(5) + ',' + Number(j.c.lng).toFixed(5);
      var n = stack[key] = (stack[key] || 0) + 1;
      var pos = new kakao.maps.LatLng(j.c.lat, j.c.lng);
      path.push(pos);
      if (!dim) { bounds.extend(pos); any++; }
      var el = document.createElement('div');
      el.className = 'dp-pin' + (dim ? ' dim' : '') + (numbered ? '' : ' dot');
      el.style.background = color;
      el.style.marginLeft = ((n - 1) * 16) + 'px';
      el.textContent = numbered ? String(i + 1) : '';
      el.title = j.c.name;
      el.onclick = function(ev) { ev.stopPropagation(); _dpShowCard(j, k, i); };
      var ov = new kakao.maps.CustomOverlay({ position: pos, content: el, yAnchor: 0.5, zIndex: dim ? 1 : 3 });
      ov.setMap(_dp.map);
      _dp.overlays.push(ov);
    });
    if (numbered && path.length > 1 && !dim) {
      var line = new kakao.maps.Polyline({ path: path, strokeWeight: 4, strokeColor: color, strokeOpacity: 0.8, strokeStyle: 'shortdash' });
      line.setMap(_dp.map);
      _dp.lines.push(line);
    }
  });
  if (fit && any) {
    var mobile = window.innerWidth <= 820, panel = $('dpPanel');
    var padB = mobile && panel ? panel.offsetHeight + 24 : 50;
    if (any === 1) { _dp.map.setLevel(5); _dp.map.setCenter(bounds.getCenter ? bounds.getCenter() : bounds.getSouthWest()); }
    else _dp.map.setBounds(bounds, mobile ? 40 : 50, 40, padB, 40);
  }
}

function _dpShowCard(j, k, i) {
  var c = j.c;
  var note = (adminData.notes || []).find(function(n) { return n.company_id === c.id; }) || {};
  var sch = (adminData.schedules || []).filter(function(s) { return s.company_id === c.id && s.is_active !== false; })
    .map(function(s) { return DAYS_KO[s.weekday] + (s.frequency === 'biweekly' ? '(격주)' : '') + (s.start_time ? ' ' + String(s.start_time).slice(0, 5) : ''); }).join(', ');
  var row = function(label, v) { return v ? '<div class="r"><span>' + label + '</span><div>' + escapeHtml(v) + '</div></div>' : ''; };
  var card = $('dpCard');
  card.innerHTML =
    '<button class="x" onclick="document.getElementById(\'dpCard\').classList.remove(\'show\')">×</button>' +
    '<div class="t">' + (_dp.mode === 'day' ? '<span class="dp-n" style="background:' + _dpColorOf(k) + '">' + (i + 1) + '</span>' : '') +
      '<b>' + escapeHtml(c.name) + '</b></div>' +
    row('건물', (c.site_building || '') + (c.geo_approx ? ' (위치 대략)' : '')) +
    row('주소', c.location) +
    row('담당', _dpWorkerLabel(k) + (j.sub ? ' · 대신근무' : '')) +
    row('일정', sch) +
    row('주차', note.parking_info) +
    row('분리수거', note.recycling_location) +
    row('특이사항', note.special_notes) +
    (c.lat != null ? '<a class="go" target="_blank" rel="noopener" href="https://map.kakao.com/link/to/' +
      encodeURIComponent(c.site_building || c.name) + ',' + c.lat + ',' + c.lng + '">카카오맵 길찾기</a>' : '');
  card.classList.add('show');
}

// 휴대폰: 상단바 아래 남은 화면을 지도가 꽉 채우도록 높이 계산
function _dpFit() {
  var box = document.querySelector('.dp');
  if (!box) return;
  if (window.innerWidth > 820) { box.style.height = ''; box.style.margin = ''; return; }
  box.style.margin = '-14px -12px';
  var top = box.getBoundingClientRect().top + window.scrollY;
  box.style.height = Math.max(420, window.innerHeight - top) + 'px';
}

// ─── 조작 ───
function dpSetDate(v) { if (!v) return; _dp.date = v; _dp.worker = ''; _dpRenderPanel(); _dpDrawMap(true); }
function dpShiftDate(n) { var d = _dpParse(_dp.date); d.setDate(d.getDate() + n); dpSetDate(_dpYmd(d)); }
function dpSetMode(m) { _dp.mode = m; _dp.worker = ''; _dpRenderPanel(); _dpDrawMap(true); }
function dpPickWorker(k) {
  _dp.worker = _dp.worker === k ? '' : k;
  _dpRenderPanel(); _dpDrawMap(true);
}
function dpFocusCompany(id) {
  var D = _dp.data;
  for (var k in D.groups) {
    var i = D.groups[k].findIndex(function(j) { return j.c.id === id; });
    if (i < 0) continue;
    var j = D.groups[k][i];
    if (_dp.map && j.c.lat != null) { _dp.map.setLevel(4); _dp.map.panTo(new kakao.maps.LatLng(j.c.lat, j.c.lng)); }
    _dpShowCard(j, k, i);
    if (window.innerWidth <= 820) dpToggleSheet('low');
    return;
  }
}
function dpToggleSheet(to) {
  var p = $('dpPanel'); if (!p) return;
  var order = ['low', 'mid', 'high'];
  _dp.sheet = to || order[(order.indexOf(_dp.sheet) + 1) % 3];
  p.setAttribute('data-sheet', _dp.sheet);
  setTimeout(function() { if (_dp.map) _dp.map.relayout(); }, 260);
}

function _dpCss() {
  return '' +
  '.dp{display:grid;grid-template-columns:360px 1fr;gap:14px;height:calc(100vh - 120px);min-height:560px}' +
  '.dp-panel{background:var(--card,#fff);border:1px solid var(--border,#e4e7ee);border-radius:14px;display:flex;flex-direction:column;min-height:0;overflow:hidden;box-shadow:var(--shadow-sm)}' +
  '.dp-handle{display:none}' +
  '.dp-head{padding:12px 14px 8px;display:flex;flex-direction:column;gap:8px;border-bottom:1px solid var(--border-soft,#eef0f5)}' +
  '.dp-seg{display:flex;background:var(--bg3,#edeff4);border-radius:10px;padding:3px}' +
  '.dp-seg button{flex:1;border:0;background:none;padding:7px 0;border-radius:8px;font:inherit;font-size:13px;font-weight:600;color:var(--text2,#667085);cursor:pointer}' +
  '.dp-seg button.on{background:#fff;color:var(--text,#171b26);box-shadow:0 1px 3px rgba(16,24,40,.12)}' +
  '.dp-date{display:flex;gap:6px;align-items:center}' +
  '.dp-date input{flex:1;min-width:0;border:1px solid var(--border,#e4e7ee);border-radius:8px;padding:6px 8px;font:inherit;font-size:13px;background:#fff;color:var(--text,#171b26)}' +
  '.dp-date button{border:1px solid var(--border,#e4e7ee);background:#fff;border-radius:8px;min-width:32px;height:32px;font:inherit;font-size:16px;cursor:pointer;color:var(--text,#171b26)}' +
  '.dp-date .dp-today{padding:0 10px;font-size:12.5px}' +
  '.dp-sum{padding:8px 14px;font-size:12.5px;color:var(--text2,#667085)}' +
  '.dp-sum b{color:var(--text,#171b26)}' +
  '.dp-body{flex:1;overflow:auto;padding:0 8px 12px;-webkit-overflow-scrolling:touch}' +
  '.dp-empty{padding:30px 10px;text-align:center;color:var(--text3,#98a1b3);font-size:13px}' +
  '.dp-w{border-radius:10px;margin-bottom:2px;transition:opacity .15s}' +
  '.dp-w.dim{opacity:.5}' +
  '.dp-w.sel{background:var(--accent-soft,#eef0fe)}' +
  '.dp-wh{width:100%;display:flex;align-items:center;gap:9px;border:0;background:none;padding:10px 8px;cursor:pointer;text-align:left;font:inherit;color:var(--text,#171b26)}' +
  '.dp-dot{width:12px;height:12px;border-radius:50%;flex-shrink:0}' +
  '.dp-wn{font-weight:700;font-size:14px}' +
  '.dp-wc{margin-left:auto;font-size:12px;color:var(--text2,#667085);white-space:nowrap}' +
  '.dp-rec{color:var(--green,#0f9860);font-weight:700}' +
  '.dp-chev{color:var(--text3,#98a1b3);font-size:11px;width:10px}' +
  '.dp-jobs{list-style:none;margin:0;padding:0 6px 8px 8px}' +
  '.dp-jobs li{display:flex;gap:10px;align-items:flex-start;padding:7px 4px;border-radius:8px;cursor:pointer}' +
  '.dp-jobs li:hover{background:rgba(0,0,0,.04)}' +
  '.dp-n{width:22px;height:22px;border-radius:50%;color:#fff;font-size:11.5px;font-weight:700;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0}' +
  '.dp-jt{display:flex;flex-direction:column;min-width:0}' +
  '.dp-jt b{font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
  '.dp-jt small{font-size:11.5px;color:var(--text2,#667085)}' +
  '.dp-jt em{font-style:normal;color:var(--orange,#ea700d)}' +
  '.dp-mapwrap{position:relative;border-radius:14px;overflow:hidden;border:1px solid var(--border,#e4e7ee);min-height:0;background:#e9eef3}' +
  '.dp-map{position:absolute;inset:0}' +
  '.dp-err{padding:24px;font-size:13px;color:var(--text2,#667085)}' +
  '.dp-pin{width:26px;height:26px;border-radius:50%;color:#fff;font-size:12px;font-weight:800;display:flex;align-items:center;justify-content:center;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.35);cursor:pointer;font-family:inherit}' +
  '.dp-pin.dot{width:16px;height:16px;font-size:0;border-width:2px}' +
  '.dp-pin.dim{opacity:.3;box-shadow:none;width:14px;height:14px;font-size:0}' +
  '.dp-card{position:absolute;left:12px;top:12px;width:300px;max-width:calc(100% - 24px);background:#fff;border-radius:12px;box-shadow:0 6px 24px rgba(16,24,40,.18);padding:12px 14px;font-size:12.5px;display:none;z-index:5;color:var(--text,#171b26)}' +
  '.dp-card.show{display:block}' +
  '.dp-card .x{position:absolute;right:8px;top:4px;border:0;background:none;font-size:22px;color:var(--text3,#98a1b3);cursor:pointer}' +
  '.dp-card .t{display:flex;gap:8px;align-items:center;margin:0 22px 8px 0;font-size:14px}' +
  '.dp-card .r{display:flex;gap:10px;padding:5px 0;border-top:1px solid var(--border-soft,#eef0f5)}' +
  '.dp-card .r span{width:56px;flex-shrink:0;color:var(--text2,#667085)}' +
  '.dp-card .go{display:block;margin-top:10px;text-align:center;background:#fee500;color:#191919;border-radius:8px;padding:10px;font-weight:700;text-decoration:none}' +
  '@media(max-width:820px){' +
    '.dp{display:block;position:relative;min-height:0}' +
    '.dp-mapwrap{position:absolute;inset:0;border-radius:0;border:0}' +
    '.dp-panel{position:absolute;left:0;right:0;bottom:0;z-index:10;border-radius:18px 18px 0 0;border:0;box-shadow:0 -6px 24px rgba(0,0,0,.18);transition:height .25s ease;height:46%}' +
    '.dp-panel[data-sheet=low]{height:150px}' +
    '.dp-panel[data-sheet=high]{height:86%}' +
    '.dp-handle{display:flex;justify-content:center;padding:8px 0 4px;cursor:pointer}' +
    '.dp-handle span{width:40px;height:5px;border-radius:3px;background:#d0d5dd}' +
    '.dp-head{padding:4px 14px 8px}' +
    '.dp-card{left:10px;right:10px;width:auto;top:10px}' +
    'body.dp-on .topbar-filters{display:none!important}' +
  '}';
}
