// ═══ 거래처 지도 (3D) ═══
// 활성 거래처를 건물 단위로 묶어 3D 지도에 표시. 담당자별 색, 요일 필터, 담당자+요일 선택 시 방문 순서 동선.
// 지도: MapLibre GL + OpenFreeMap(무료 벡터 타일, 3D 건물 포함). 좌표는 companies.lat/lng.

var _siteMap = null;
var _siteMapMarkers = [];
var _siteMapState = { worker: '', day: '' };
var SITE_MAP_DAYS = ['일', '월', '화', '수', '목', '금', '토'];
var SITE_MAP_COLORS = ['#2563eb', '#16a34a', '#ea580c', '#9333ea', '#db2777', '#0891b2', '#ca8a04', '#4f46e5', '#dc2626', '#0d9488', '#7c3aed', '#65a30d'];

function _loadMapLibre() {
  if (window.maplibregl) return Promise.resolve();
  if (window._mapLibrePromise) return window._mapLibrePromise;
  window._mapLibrePromise = new Promise(function(resolve, reject) {
    var css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = 'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css';
    document.head.appendChild(css);
    var s = document.createElement('script');
    s.src = 'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js';
    s.onload = function() { resolve(); };
    s.onerror = function() { window._mapLibrePromise = null; reject(new Error('지도 라이브러리를 불러오지 못했습니다')); };
    document.head.appendChild(s);
  });
  return window._mapLibrePromise;
}

// 업체별 지도용 정보(담당자, 일정, 메모)
function _siteMapCompanyInfo(c) {
  var month = currentMonth();
  var asg = (adminData.assignments || []).filter(function(a) { return a.company_id === c.id && a.month === month; });
  asg.sort(function(a, b) { return (b.is_primary ? 1 : 0) - (a.is_primary ? 1 : 0); });
  var workerIds = asg.map(function(a) { return a.worker_id; });
  var sch = (adminData.schedules || []).filter(function(s) { return s.company_id === c.id && s.is_active !== false; });
  var note = (adminData.notes || []).find(function(n) { return n.company_id === c.id; }) || {};
  var fin = (adminData.financials || []).find(function(f) { return f.company_id === c.id && f.month === month; });
  return {
    c: c,
    workerIds: workerIds,
    primary: workerIds[0] || '',
    schedules: sch,
    note: note,
    amount: fin ? (fin.contract_amount || 0) : (c.contract_amount || 0)
  };
}

function _siteMapSchedText(sch) {
  if (!sch.length) return '일정 없음';
  return sch.map(function(s) {
    var t = s.start_time ? String(s.start_time).slice(0, 5) : '';
    return SITE_MAP_DAYS[s.weekday] + (s.frequency === 'biweekly' ? '(격주)' : '') + (t ? ' ' + t : '');
  }).join(', ');
}

function _siteMapWorkerColor(workerId) {
  var ws = (adminData.workers || []).filter(function(w) { return w.status !== 'inactive'; });
  var idx = ws.findIndex(function(w) { return w.id === workerId; });
  return idx < 0 ? '#64748b' : SITE_MAP_COLORS[idx % SITE_MAP_COLORS.length];
}

// 건물 단위로 묶기
function _siteMapBuildings() {
  var active = (adminData.companies || []).filter(function(c) { return c.status === 'active'; });
  var groups = {};
  var noGeo = [];
  active.forEach(function(c) {
    var info = _siteMapCompanyInfo(c);
    if (c.lat == null || c.lng == null) { noGeo.push(info); return; }
    var key = Number(c.lat).toFixed(5) + ',' + Number(c.lng).toFixed(5);
    if (!groups[key]) groups[key] = { key: key, lat: Number(c.lat), lng: Number(c.lng), name: c.site_building || c.location || '', approx: false, items: [] };
    groups[key].items.push(info);
    if (c.geo_approx) groups[key].approx = true;
  });
  return { buildings: Object.values(groups), noGeo: noGeo };
}

function _siteMapFilterItem(info) {
  var st = _siteMapState;
  if (st.worker && info.workerIds.indexOf(st.worker) < 0) return false;
  if (st.day !== '' && !info.schedules.some(function(s) { return String(s.weekday) === String(st.day); })) return false;
  return true;
}

function renderSiteMap() {
  var el = $('mainContent');
  var workers = (adminData.workers || []).filter(function(w) {
    return w.status !== 'inactive' && (adminData.assignments || []).some(function(a) { return a.worker_id === w.id && a.month === currentMonth(); });
  });
  var st = _siteMapState;
  var chip = function(on, label, onclick, color) {
    return '<button class="sm-chip' + (on ? ' on' : '') + '" onclick="' + onclick + '">' +
      (color ? '<span class="sm-dot" style="background:' + color + '"></span>' : '') + label + '</button>';
  };
  el.innerHTML =
    '<style>' +
    '.sm-wrap{display:flex;gap:12px;height:calc(100vh - 130px);min-height:520px}' +
    '.sm-side{width:310px;flex-shrink:0;display:flex;flex-direction:column;gap:10px;min-height:0}' +
    '.sm-box{background:var(--card,#fff);border:1px solid var(--border,#e5e7eb);border-radius:10px;padding:10px 12px}' +
    '.sm-box h4{margin:0 0 6px;font-size:12px;color:var(--text-muted,#6b7280);font-weight:600}' +
    '.sm-chips{display:flex;flex-wrap:wrap;gap:5px}' +
    '.sm-chip{border:1px solid var(--border,#e5e7eb);background:#fff;border-radius:999px;padding:4px 10px;font-size:12px;cursor:pointer;display:inline-flex;align-items:center;gap:5px}' +
    '.sm-chip.on{background:#111827;color:#fff;border-color:#111827}' +
    '.sm-dot{width:9px;height:9px;border-radius:50%;display:inline-block}' +
    '.sm-list{flex:1;overflow:auto;padding:0}' +
    '.sm-bld{padding:8px 12px;border-bottom:1px solid var(--border,#eef0f3);cursor:pointer;font-size:12.5px}' +
    '.sm-bld:hover{background:#f8fafc}' +
    '.sm-bld b{font-size:13px}' +
    '.sm-bld .sub{color:var(--text-muted,#6b7280);font-size:11.5px;margin-top:2px}' +
    '.sm-map{flex:1;border-radius:10px;overflow:hidden;border:1px solid var(--border,#e5e7eb);position:relative;min-width:0}' +
    '#siteMapEl{position:absolute;inset:0}' +
    '.sm-mk{min-width:26px;height:26px;padding:0 7px;border-radius:13px;color:#fff;font-size:12px;font-weight:700;display:flex;align-items:center;justify-content:center;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.35);cursor:pointer;white-space:nowrap}' +
    '.sm-mk.order{border-radius:50%;padding:0;width:28px;height:28px;font-size:13px}' +
    '.sm-pop{font-size:12.5px;line-height:1.45;max-width:280px}' +
    '.sm-pop h5{margin:0 0 4px;font-size:13.5px}' +
    '.sm-pop .co{padding:5px 0;border-top:1px solid #eee}' +
    '.sm-pop .mu{color:#6b7280;font-size:11.5px}' +
    '.sm-legend{position:absolute;left:10px;bottom:10px;max-width:calc(100% - 150px);background:rgba(255,255,255,.95);border-radius:8px;padding:6px 10px;font-size:11.5px;box-shadow:0 1px 4px rgba(0,0,0,.15)}' +
    '.sm-tog{position:absolute;right:10px;top:10px;z-index:2;background:#fff;border:1px solid #ddd;border-radius:6px;padding:5px 10px;font-size:12px;cursor:pointer;box-shadow:0 1px 3px rgba(0,0,0,.12)}' +
    '@media(max-width:820px){.sm-wrap{flex-direction:column;height:auto;min-height:0;gap:8px}.sm-side{display:contents}' +
    '.sm-box{padding:8px 10px}.sm-chips{flex-wrap:nowrap;overflow-x:auto;-webkit-overflow-scrolling:touch;padding-bottom:2px}.sm-chip{flex-shrink:0}' +
    '.sm-side>.sm-box:nth-child(1){order:1}.sm-side>.sm-box:nth-child(2){order:2}.sm-map{order:3;flex:none;height:62vh;min-height:360px}.sm-list{order:4;flex:none;max-height:none}' +
    '.sm-legend{font-size:10.5px;right:10px;line-height:1.6}}' +
    '</style>' +
    '<div class="sm-wrap">' +
      '<div class="sm-side">' +
        '<div class="sm-box"><h4>담당자</h4><div class="sm-chips">' +
          chip(!st.worker, '전체', "siteMapSet('worker','')") +
          workers.map(function(w) { return chip(st.worker === w.id, escapeHtml(w.name), "siteMapSet('worker','" + w.id + "')", _siteMapWorkerColor(w.id)); }).join('') +
        '</div></div>' +
        '<div class="sm-box"><h4>요일</h4><div class="sm-chips">' +
          chip(st.day === '', '전체', "siteMapSet('day','')") +
          [1, 2, 3, 4, 5, 6, 0].map(function(d) { return chip(String(st.day) === String(d), SITE_MAP_DAYS[d], "siteMapSet('day','" + d + "')"); }).join('') +
        '</div><div id="siteMapHint" style="font-size:11.5px;color:var(--text-muted,#6b7280);margin-top:6px"></div></div>' +
        '<div class="sm-box sm-list" id="siteMapList"></div>' +
      '</div>' +
      '<div class="sm-map"><div id="siteMapEl"></div><button class="sm-tog" id="siteMapTog" onclick="siteMapToggle3D()">2D로 보기</button>' +
        '<div class="sm-legend" id="siteMapLegend"></div></div>' +
    '</div>';

  _loadMapLibre().then(function() {
    _siteMapInit();
  }).catch(function(e) {
    $('siteMapEl').innerHTML = '<div style="padding:20px">' + escapeHtml(e.message) + '</div>';
  });
}

function _siteMapInit() {
  if (_siteMap) { try { _siteMap.remove(); } catch (e) {} _siteMap = null; }
  _siteMap = new maplibregl.Map({
    container: 'siteMapEl',
    style: 'https://tiles.openfreemap.org/styles/liberty',
    center: [126.95, 37.535],
    zoom: 11.2,
    pitch: 55,
    bearing: -15,
    antialias: true
  });
  _siteMap.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-left');
  _siteMap.on('load', function() {
    _siteMap.addSource('sm-pillars', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    _siteMap.addLayer({
      id: 'sm-pillars', type: 'fill-extrusion', source: 'sm-pillars',
      paint: {
        'fill-extrusion-color': ['get', 'color'],
        'fill-extrusion-height': ['get', 'h'],
        'fill-extrusion-base': 0,
        'fill-extrusion-opacity': 0.85
      }
    });
    _siteMap.addSource('sm-route', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    _siteMap.addLayer({
      id: 'sm-route', type: 'line', source: 'sm-route',
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: { 'line-color': ['get', 'color'], 'line-width': 4, 'line-dasharray': [2, 1.2] }
    });
    _siteMapDraw(true);
  });
}

function siteMapSet(k, v) {
  _siteMapState[k] = v;
  renderSiteMapKeepMap();
}

// 필터 칩만 다시 그리고 지도는 유지
function renderSiteMapKeepMap() {
  renderSiteMapSideOnly();
  if (_siteMap) _siteMapDraw(true);
}

function renderSiteMapSideOnly() {
  // 칩 상태만 갱신
  document.querySelectorAll('.sm-side .sm-chip').forEach(function(b) {
    var oc = b.getAttribute('onclick') || '';
    var m = oc.match(/siteMapSet\('(\w+)','([^']*)'\)/);
    if (!m) return;
    b.classList.toggle('on', String(_siteMapState[m[1]]) === m[2]);
  });
}

function _siteMapCircle(lng, lat, rMeters) {
  var pts = [];
  var dLat = rMeters / 111320;
  var dLng = rMeters / (111320 * Math.cos(lat * Math.PI / 180));
  for (var i = 0; i <= 24; i++) {
    var a = (i / 24) * Math.PI * 2;
    pts.push([lng + dLng * Math.cos(a), lat + dLat * Math.sin(a)]);
  }
  return [pts];
}

function _siteMapDraw(fit) {
  if (!_siteMap || !_siteMap.getSource('sm-pillars')) return;
  var st = _siteMapState;
  var data = _siteMapBuildings();
  var shown = [];
  data.buildings.forEach(function(b) {
    var items = b.items.filter(_siteMapFilterItem);
    if (items.length) shown.push(Object.assign({}, b, { shownItems: items }));
  });

  // 기둥(3D) — 담당자별 색, 높이는 업체 수
  var feats = shown.map(function(b) {
    var ws = {};
    b.shownItems.forEach(function(i) { if (i.primary) ws[i.primary] = 1; });
    var wk = Object.keys(ws);
    var color = st.worker ? _siteMapWorkerColor(st.worker) : (wk.length === 1 ? _siteMapWorkerColor(wk[0]) : '#334155');
    b.color = color;
    return { type: 'Feature', properties: { color: color, h: 60 + b.shownItems.length * 45 },
      geometry: { type: 'Polygon', coordinates: _siteMapCircle(b.lng, b.lat, 22) } };
  });
  _siteMap.getSource('sm-pillars').setData({ type: 'FeatureCollection', features: feats });

  // 동선: 담당자 + 요일이 모두 선택되면 시작 시간 순으로 연결
  var routeOrder = null;
  if (st.worker && st.day !== '') {
    var stops = [];
    shown.forEach(function(b) {
      var t = '99:99';
      b.shownItems.forEach(function(i) {
        i.schedules.forEach(function(s) {
          if (String(s.weekday) === String(st.day) && s.start_time && String(s.start_time) < t) t = String(s.start_time).slice(0, 5);
        });
      });
      stops.push({ b: b, t: t });
    });
    stops.sort(function(a, b) { return a.t < b.t ? -1 : a.t > b.t ? 1 : 0; });
    routeOrder = stops;
    var coords = stops.map(function(s) { return [s.b.lng, s.b.lat]; });
    _siteMap.getSource('sm-route').setData({ type: 'FeatureCollection', features: coords.length > 1 ? [{
      type: 'Feature', properties: { color: _siteMapWorkerColor(st.worker) }, geometry: { type: 'LineString', coordinates: coords }
    }] : [] });
  } else {
    _siteMap.getSource('sm-route').setData({ type: 'FeatureCollection', features: [] });
  }

  // 마커(라벨)
  _siteMapMarkers.forEach(function(m) { m.remove(); });
  _siteMapMarkers = [];
  var orderIdx = {};
  if (routeOrder) routeOrder.forEach(function(s, i) { orderIdx[s.b.key] = i + 1; });
  shown.forEach(function(b) {
    var el = document.createElement('div');
    var ord = orderIdx[b.key];
    el.className = 'sm-mk' + (ord ? ' order' : '');
    el.style.background = b.color;
    el.textContent = ord ? String(ord) : (b.shownItems.length > 1 ? b.shownItems.length + '곳' : '1');
    el.title = b.name;
    var pop = new maplibregl.Popup({ offset: 18, maxWidth: '300px' }).setHTML(_siteMapPopupHtml(b, ord, routeOrder));
    var mk = new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat([b.lng, b.lat]).setPopup(pop).addTo(_siteMap);
    _siteMapMarkers.push(mk);
    b._marker = mk;
  });

  // 목록
  var list = routeOrder ? routeOrder.map(function(s) { return s.b; }) : shown.slice().sort(function(a, b) { return b.shownItems.length - a.shownItems.length || a.name.localeCompare(b.name); });
  var total = 0, cnt = 0;
  shown.forEach(function(b) { b.shownItems.forEach(function(i) { total += i.amount || 0; cnt++; }); });
  $('siteMapList').innerHTML =
    '<div style="padding:8px 12px;font-size:12px;border-bottom:1px solid var(--border,#eef0f3);position:sticky;top:0;background:var(--card,#fff)"><b>' + list.length + '개 건물 · ' + cnt + '곳</b> · 월 ' + fmt(total) + '원</div>' +
    list.map(function(b, i) {
      return '<div class="sm-bld" onclick="siteMapFocus(\'' + b.key + '\')">' +
        '<b>' + (routeOrder ? (i + 1) + '. ' : '') + escapeHtml(b.name || '(건물명 없음)') + '</b>' + (b.approx ? ' <span style="color:#b45309;font-size:11px">위치 대략</span>' : '') +
        '<div class="sub">' + b.shownItems.map(function(it) { return escapeHtml(it.c.name); }).join(', ') + '</div></div>';
    }).join('') +
    (data.noGeo.length ? '<div style="padding:8px 12px;font-size:11.5px;color:#b45309">좌표 없는 업체 ' + data.noGeo.length + '곳: ' +
      data.noGeo.map(function(i) { return escapeHtml(i.c.name); }).join(', ') + '</div>' : '');

  var hint = $('siteMapHint');
  if (hint) hint.textContent = (st.worker && st.day !== '') ? '번호는 시작 시간 순서예요 (선은 직선 연결).' : '담당자와 요일을 함께 고르면 방문 순서 동선이 그려져요.';

  // 범례
  var legend = $('siteMapLegend');
  if (legend) {
    var ws = {};
    shown.forEach(function(b) { b.shownItems.forEach(function(i) { if (i.primary) ws[i.primary] = (ws[i.primary] || 0) + 1; }); });
    legend.innerHTML = Object.keys(ws).map(function(w) {
      return '<span style="display:inline-flex;align-items:center;gap:4px;margin-right:8px"><span class="sm-dot" style="background:' + _siteMapWorkerColor(w) + '"></span>' + escapeHtml(getWorkerName(w)) + ' ' + ws[w] + '</span>';
    }).join('') + '<span style="display:inline-flex;align-items:center;gap:4px"><span class="sm-dot" style="background:#334155"></span>여러 담당</span>';
  }

  window._siteMapShown = shown;
  if (fit && shown.length) {
    var bounds = new maplibregl.LngLatBounds();
    shown.forEach(function(b) { bounds.extend([b.lng, b.lat]); });
    _siteMap.fitBounds(bounds, { padding: 70, maxZoom: 15.5, pitch: _siteMap.getPitch(), bearing: _siteMap.getBearing(), duration: 700 });
  }
}

function _siteMapPopupHtml(b, ord, routeOrder) {
  var h = '<div class="sm-pop"><h5>' + (ord ? ord + '. ' : '') + escapeHtml(b.name || '') + '</h5>';
  if (b.approx) h += '<div class="mu" style="color:#b45309">위치가 대략적이에요(주소 기준).</div>';
  b.shownItems.forEach(function(i) {
    var c = i.c;
    h += '<div class="co"><b>' + escapeHtml(c.name) + '</b>' +
      '<div class="mu">' + escapeHtml(c.location || '') + '</div>' +
      '<div>담당 ' + escapeHtml(i.workerIds.map(getWorkerName).join(', ') || '-') + ' · ' + escapeHtml(_siteMapSchedText(i.schedules)) + '</div>' +
      '<div>월 ' + fmt(i.amount) + '원</div>' +
      (i.note.parking_info ? '<div class="mu">주차: ' + escapeHtml(i.note.parking_info) + '</div>' : '') +
      (i.note.recycling_location ? '<div class="mu">분리수거: ' + escapeHtml(i.note.recycling_location) + '</div>' : '') +
      (i.note.special_notes ? '<div class="mu">특이: ' + escapeHtml(i.note.special_notes) + '</div>' : '') +
      '</div>';
  });
  h += '<div style="margin-top:6px"><a target="_blank" rel="noopener" href="https://map.kakao.com/link/to/' +
    encodeURIComponent(b.name || '현장') + ',' + b.lat + ',' + b.lng + '">카카오맵 길찾기 ›</a></div></div>';
  return h;
}

function siteMapFocus(key) {
  var b = (window._siteMapShown || []).find(function(x) { return x.key === key; });
  if (!b || !_siteMap) return;
  _siteMap.flyTo({ center: [b.lng, b.lat], zoom: 16.5, pitch: _siteMap.getPitch(), duration: 900 });
  if (b._marker) setTimeout(function() { if (!b._marker.getPopup().isOpen()) b._marker.togglePopup(); }, 950);
}

function siteMapToggle3D() {
  if (!_siteMap) return;
  var is3d = _siteMap.getPitch() > 5;
  _siteMap.easeTo({ pitch: is3d ? 0 : 55, bearing: is3d ? 0 : -15, duration: 600 });
  var t = $('siteMapTog');
  if (t) t.textContent = is3d ? '3D로 보기' : '2D로 보기';
}
