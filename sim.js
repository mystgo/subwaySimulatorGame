// 노선 데이터, 운행 시각 계산, 지도 그리기
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const MAIN = ['KTX', 'SRT', 'ITX-새마을', '무궁화'];
const LINE_NAME = { '1':'1호선','2':'2호선','3':'3호선','4':'4호선','5':'5호선','6':'6호선','7':'7호선','8':'8호선','9':'9호선','경의·중앙':'경의중앙','수인·분당':'수인분당','GTX-A':'GTX-A','I2':'인천2','인천1':'인천1','W':'우이신설','Silim':'신림선','김포 골드라인':'김포골드','U':'의정부','용인':'에버라인','ITX-새마을':'새마을·ITX' };
const lineName = k => LINE_NAME[k] || k;

// 차량 성능: 가속 a, 감속 b (m/s²), 편성 길이 L, 량수, 정차 시간, 최고 속도(km/h)
const metroSpec = { a: .85, b: .95, L: 200, cars: 10, dwell: 30, vmax: 80, tol: 3 };
const SPEC = {
  KTX: { a: .45, b: .75, L: 200, cars: 8, dwell: 90, vmax: 300, tol: 6 }, SRT: { a: .45, b: .75, L: 200, cars: 8, dwell: 90, vmax: 300, tol: 6 },
  'ITX-새마을': { a: .5, b: .75, L: 144, cars: 6, dwell: 60, vmax: 160, tol: 6 }, '무궁화': { a: .33, b: .65, L: 161, cars: 7, dwell: 60, vmax: 130, tol: 6 },
  '9': { ...metroSpec, L: 120, cars: 6 }, '8': { ...metroSpec, L: 120, cars: 6 }, '5': { ...metroSpec, L: 160, cars: 8 }, '6': { ...metroSpec, L: 160, cars: 8 }, '7': { ...metroSpec, L: 160, cars: 8 }, '인천1': { ...metroSpec, L: 160, cars: 8 },
  '경의·중앙': { ...metroSpec, L: 160, cars: 8, vmax: 100 }, '경춘': { ...metroSpec, L: 160, cars: 8, vmax: 110 }, '경강': { ...metroSpec, L: 80, cars: 4, vmax: 110 }, '서해': { ...metroSpec, L: 80, cars: 4 }, '수인·분당': { ...metroSpec, L: 120, cars: 6 },
  '신분당': { ...metroSpec, L: 120, cars: 6, vmax: 90 }, '공항철도': { ...metroSpec, L: 120, cars: 6, vmax: 110 }, 'GTX-A': { ...metroSpec, L: 160, cars: 8, vmax: 180, a: .8 }
};
for (const k of ['I2', 'W', 'Silim', '김포 골드라인', 'U', '용인']) SPEC[k] = { ...metroSpec, L: 40, cars: 2, vmax: 70 };
const spec = k => SPEC[k] || metroSpec;
// 편성: 이름, 길이(m), 량수. unit이 있으면 그 량수짜리 둘 이상을 이어 붙인 연결 운행(중련)이고 key는 차량 모형
const FORMS = {
  KTX1: { n: 'KTX 20량 (객차 18량)', L: 388, cars: 20, key: 'KTX1' }, S1: { n: 'KTX-산천 10량 (객차 8량)', L: 201, cars: 10, key: 'KTX' }, S2: { n: 'KTX-산천 연결 20량 (객차 16량)', L: 402, cars: 20, unit: 10, key: 'KTX' },
  R1: { n: 'SRT 10량 (객차 8량)', L: 201, cars: 10 }, R2: { n: 'SRT 연결 20량 (객차 16량)', L: 402, cars: 20, unit: 10 }, E1: { n: 'KTX-이음 6량', L: 150, cars: 6 }, E2: { n: 'KTX-이음 연결 12량', L: 300, cars: 12, unit: 6 }, C1: { n: 'ITX-청춘 8량', L: 180, cars: 8 } };
const formsOf = r => (r.k === 'SRT' ? ['R1', 'R2'] : r.k === 'KTX' ? r.n.includes('이음') ? ['E1', 'E2'] : /^(경부|호남)선/.test(r.n) ? ['KTX1', 'S1', 'S2'] : ['S1', 'S2', 'KTX1'] : r.n.includes('청춘') ? ['C1'] : []).map(k => ({ id: k, ...FORMS[k] }));
function setForm(r, id) { const L = formsOf(r), f = L.find(x => x.id === id) || L[0]; r.form = f || null; r.sp = f ? { ...spec(r.k), L: f.L, cars: f.cars, unit: f.unit } : spec(r.k); }
const isMain = k => MAIN.includes(k);

let ROUTES = [], STN = [], MAP = null;

function undelta(g, m = 1) {
  const n = g.length / 2, o = new Float64Array(g.length); let x = 0, y = 0;
  for (let i = 0; i < n; i++) { x += g[2 * i]; y += g[2 * i + 1]; o[2 * i] = x * m; o[2 * i + 1] = y * m; }
  return o;
}
function prepRoute(r, id) {
  r.id = id;  setForm(r); r.main = isMain(r.k);
  const p = r.xy = undelta(r.g), n = p.length / 2, D = r.cum = new Float64Array(n);
  for (let i = 1; i < n; i++) D[i] = D[i - 1] + Math.hypot(p[2 * i] - p[2 * i - 2], p[2 * i + 1] - p[2 * i - 1]);
  r.len = D[n - 1]; r.s[r.s.length - 1][1] = r.len;
  if (!r.main) r.v = r.v.map(() => r.sp.vmax);
  const { a, b, dwell } = r.sp, N = r.s.length;
  // 두 방향의 각역정차 기본 운행. T = 정차 위치 st, 도착 arr, 출발 dep, 구간 leg, 정차역 순번 idx
  r.tt = [0, 1].map(dir => {
    const st = dir ? r.s.map(([, d]) => r.len - d).reverse() : r.s.map(x => x[1]);
    const lim = dir ? [...r.v].reverse() : r.v, arr = [0], dep = [dwell], leg = [];
    for (let i = 0; i < N - 1; i++) {
      const L = st[i + 1] - st[i]; let v = lim[i] / 3.6 * .86; v = Math.min(v, Math.sqrt(2 * L / (1 / a + 1 / b)));
      const t1 = v / a, t3 = v / b, x1 = v * t1 / 2, x3 = v * t3 / 2, t2 = (L - x1 - x3) / v;
      leg.push({ v, t1, t2, t3, x1, L }); arr.push(dep[i] + t1 + t2 + t3); dep.push(arr[i + 1] + dwell);
    }
    return { st, arr, dep, leg, dur: dep[N - 1], idx: st.map((_, i) => i) };
  });
  // 배차: 실제 시간표가 없는 노선은 출퇴근 시간대에 촘촘하게 만든다
  r.trips = [0, 1].map(dir => {
    const o = [], end = (r.main ? 21.5 : 23.7) * 3600; let t = (5 + ((id * 7 + dir * 11) % 13) / 13 * Math.min(r.h, 60) / 60) * 3600;
    while (t < end) { o.push({ t: Math.round(t / 10) * 10, T: r.tt[dir] }); const h = t / 3600, rush = (h >= 7 && h < 9.3) || (h >= 17.5 && h < 20); t += r.h * 60 * (r.main ? 1 : rush ? .7 : h > 22 ? 1.6 : 1.15); }
    return o;
  }); r.maxDur = r.tt.map(T => T.dur);
  const P = r.path = new Path2D(); for (let i = 0; i < n; i++) P[i ? 'lineTo' : 'moveTo'](p[2 * i], -p[2 * i + 1]);
}
// 1~9호선 실제 시간표를 노선에 붙인다. 급행은 통과역이 빠진 정차 목록으로 들어온다.
function applyTimetable(tt, day) {
  const pats = tt.pat.map(([ri, dir, i0, gaps, secs]) => {
    const r = ROUTES[ri], full = r.tt[dir].st, idx = [i0], off = [0], { a, b } = r.sp, c = (1 / a + 1 / b) / 2; gaps.forEach(g => idx.push(idx[idx.length - 1] + g)); secs.forEach(q => off.push(off[off.length - 1] + q * 5));
    const st = idx.map(i => full[i]), arr = [], dep = [], leg = []; off.forEach((o, i) => { dep.push(o); arr.push(i ? o - Math.min(25, (o - off[i - 1]) * .3) : 0); }); dep[dep.length - 1] += 20;
    for (let i = 0; i < st.length - 1; i++) { const L = st[i + 1] - st[i], M = arr[i + 1] - dep[i], q = M * M - 4 * c * L; let v, t1, t3; if (q > 0) { v = (M - Math.sqrt(q)) / (2 * c); t1 = v / a; t3 = v / b; } else { v = 2 * L / M; t1 = t3 = M / 2; } leg.push({ v, t1, t2: Math.max(0, M - t1 - t3), t3, x1: v * t1 / 2, L }); }
    return { r, dir, T: { st, arr, dep, leg, dur: dep[dep.length - 1], idx, exp: gaps.some(g => g > 1) } };
  });
  for (const r of ROUTES) if (/^[1-9]$/.test(r.k)) { r.trips = [[], []]; r.maxDur = [0, 0]; r.expT = [null, null]; }
  const L = tt.day[day]; for (let i = 0; i < L.length; i += 2) { const { r, dir, T } = pats[L[i]]; r.trips[dir].push({ t: L[i + 1], T }); r.maxDur[dir] = Math.max(r.maxDur[dir], T.dur); if (T.exp && (!r.expT[dir] || T.idx.length > r.expT[dir].idx.length)) r.expT[dir] = T; }
}
function at(r, d) { // 거리 → 지도 좌표와 방향
  const D = r.cum, p = r.xy; let lo = 0, hi = D.length - 1; d = Math.max(0, Math.min(r.len, d));
  while (hi - lo > 1) { const m = (lo + hi) >> 1; D[m] <= d ? lo = m : hi = m; }
  const f = (d - D[lo]) / ((D[hi] - D[lo]) || 1), x0 = p[2 * lo], y0 = p[2 * lo + 1], dx = p[2 * hi] - x0, dy = p[2 * hi + 1] - y0;
  return { x: x0 + dx * f, y: y0 + dy * f, a: Math.atan2(dy, dx) };
}
function tripPos(r, T, e) { // 출발 후 e초의 위치(진행 방향 거리), 속도, 다음 정차 순번
  let lo = 0, hi = T.dep.length - 1;
  while (lo < hi) { const m = (lo + hi) >> 1; T.dep[m] >= e ? hi = m : lo = m + 1; }
  if (e >= T.arr[lo]) return { d: T.st[lo], v: 0, i: lo, stop: true };
  const g = T.leg[lo - 1]; let t = e - T.dep[lo - 1], x, v;
  if (t < g.t1) { v = g.v * t / g.t1; x = v * t / 2; } else if (t < g.t1 + g.t2) { v = g.v; x = g.x1 + g.v * (t - g.t1); } else { const q = Math.max(0, g.t1 + g.t2 + g.t3 - t); v = g.v * q / g.t3; x = g.L - v * q / 2; }
  return { d: T.st[lo - 1] + x, v, i: lo, stop: false };
}
function eachTrain(r, now, fn) {
  for (let dir = 0; dir < 2; dir++) {
    const go = r.trips[dir], dur = r.maxDur[dir];
    for (const t of now < 4.5 * 3600 ? [now + 86400] : [now]) {
      let lo = 0, hi = go.length; const min = t - dur; while (lo < hi) { const m = (lo + hi) >> 1; go[m].t < min ? lo = m + 1 : hi = m; }
      for (; lo < go.length && go[lo].t <= t; lo++) { const { T, t: t0 } = go[lo]; if (t - t0 <= T.dur) fn(dir, lo, tripPos(r, T, t - t0), T); }
    }
  }
}
const stopName = (r, dir, i) => r.s[dir ? r.s.length - 1 - i : i][0];
const tStop = (r, dir, T, j) => stopName(r, dir, T.idx[j]);
const dest = (r, dir, T = r.tt[dir]) => r.loop && T.idx[T.idx.length - 1] === r.s.length - 1 ? (dir ? '외선순환' : '내선순환') : tStop(r, dir, T, T.idx.length - 1) + '행';
const trainNo = (r, dir, i) => { const n = (r.main ? (r.id % 9 + 1) * 100 : 2000 + r.id % 7 * 100) + i * 2 + (dir ? 2 : 1); return r.k === 'KTX' && r.n.includes('이음') ? 'KTX-이음 ' + n : r.main ? (r.k === 'ITX-새마을' ? r.n.split(' ').pop() : r.k) + ' ' + n : lineName(r.k) + (r.trips[dir][i]?.T.exp ? ' 급행 ' : ' ') + n; };
const hms = t => { t = ((t % 86400) + 86400) % 86400; return [t / 3600, t / 60 % 60, t % 60].map(v => String(v | 0).padStart(2, '0')).join(':'); };

function buildStations() {
  const by = new Map();
  ROUTES.forEach(r => r.s.forEach(([n, d], i) => {
    const { x, y } = at(r, d), l = by.get(n) || by.set(n, []).get(n);
    let s = l.find(s => Math.hypot(s.x - x, s.y - y) < 2500);
    if (!s) l.push(s = { n, x, y, on: [], main: 0 });
    if (!s.on.some(o => o.r === r)) s.on.push({ r, i }); if (r.main) s.main += ({ KTX: 5, SRT: 5, 'ITX-새마을': 2 })[r.k] || 1;
  }));
  STN = [...by.values()].flat();
  for (const s of STN) { s.lines = new Set(s.on.map(o => o.r.k)); s.rank = s.main * 3 + s.lines.size * 2 + (s.on.some(o => o.i === 0 || o.i === o.r.s.length - 1) ? 2 : 0) + ({ 서울: 40, 부산: 40, 대전: 20, 동대구: 20, 광주송정: 20, 강릉: 20, 목포: 15, 여수엑스포: 15, 익산: 10, 안동: 8, 포항: 10 }[s.n] || 0); }
  STN.sort((a, b) => b.rank - a.rank);
}

const inkOn = c => { const [r, g, b] = [1, 3, 5].map(i => Math.pow(parseInt(c.substr(i, 2), 16) / 255, 2.2)); return .2126 * r + .7152 * g + .0722 * b > .315 ? '#10181a' : '#fff'; }; // 바탕색에 맞는 글자색
const scripts = {};
function loadScript(u) { // 같은 파일은 한 번만 받고, 실패하면 다음에 다시 받는다
  return scripts[u] || (scripts[u] = new Promise((ok, no) => { const s = document.createElement('script'); s.src = u; s.onload = ok; s.onerror = () => { delete scripts[u]; s.remove(); no(new Error(u + ' 받기 실패')); }; document.head.append(s); })); }
// ---------- 혼잡도 ----------
// 시간대, 노선, 갈아타는 노선 수로 어림한 값. 0 텅 빔, 1 출퇴근 만원
const CROWD = { w: [[0, .12], [4, .04], [5.5, .16], [6.5, .42], [7.3, .8], [8, 1], [8.8, .98], [9.6, .6], [11, .4], [14, .42], [16, .52], [17.4, .84], [18.3, 1], [19.2, .86], [20.5, .56], [22, .42], [23.3, .26], [24, .12]], h: [[0, .14], [4, .03], [6, .08], [8, .2], [10, .36], [12, .5], [15, .6], [18, .62], [20, .46], [22, .34], [24, .14]] };
const LINE_LOAD = { 1: .95, 2: 1.1, 3: .95, 4: 1.05, 5: .9, 6: .75, 7: 1.05, 8: .85, 9: 1.2, '신분당': 1, '김포 골드라인': 1.2, '공항철도': .85, '수인·분당': .95, '경의·중앙': .85, '경춘': .6, '경강': .55, U: .5, '용인': .45, 'GTX-A': .8 };
const crowdDay = () => (D && D.wk) || (dayKind === 'h' ? 'h' : 'w'); // 쉬는 날에도 평일 출퇴근을 골라 볼 수 있다
function crowdHour(t, r, day) { const C = CROWD[day || crowdDay()], h = (t / 3600 % 24 + 24) % 24; let k = 0; while (C[k + 1][0] <= h) k++; const [a, b] = [C[k], C[k + 1]], v = a[1] + (b[1] - a[1]) * (h - a[0]) / (b[0] - a[0]); return r.main ? .3 + v * .6 : v * (LINE_LOAD[r.k] || .7); }
const crowdName = (f, m) => f < .28 ? '여유' : f < .6 ? '보통' : f < .88 ? (m ? '좌석 적음' : '혼잡') : m ? '거의 만석' : '매우 혼잡';
let hubs = null; function hubOf(n) { if (!hubs) { hubs = new Map(); for (const s of STN) hubs.set(s.n, Math.max(hubs.get(s.n) || 0, new Set(s.on.map(o => o.r.k)).size)); } return .72 + .2 * Math.min(4, hubs.get(n) || 1); } // 환승역일수록 붐빈다
async function loadData() { // <script>로 먼저 읽고, 안 되면 fetch로 읽는다
  const N = ['map.json', 'routes.json', 'timetable.json']; try { await loadScript('data.js'); if (window.KRS) return N.map(k => window.KRS[k]); } catch (e) { console.warn(e); }
  return Promise.all(N.map(k => fetch(k).then(r => { if (!r.ok) throw new Error(k + ' ' + r.status); return r.json(); }))); }

// ---------- 지도 ----------
const view = { x: 0, y: 0, s: .002 }; // s = 1m당 픽셀
const cv = { base: $('#base'), live: $('#live'), text: $('#text'), w: 0, h: 0, dpr: 1, dirty: true };
let focus = null, sel = null, selStn = null, follow = false, simT = 8 * 3600, rate = 1, C = {}, hits = [];
const sx = x => (x - view.x) * view.s + cv.w / 2, sy = y => cv.h / 2 - (y - view.y) * view.s;
function readTheme() {
  const probe = document.createElement('i'); document.body.append(probe);
  for (const k of ['sea', 'land', 'prov', 'sig', 'river', 'ink', 'bg', 'dim']) { probe.style.color = `var(--${k})`; C[k] = getComputedStyle(probe).color; }
  probe.remove(); C.dark = getComputedStyle(document.body).colorScheme.includes('dark') && !(C.ink.match(/\d+/)[0] < 90);
  for (const r of ROUTES) { r.col = r.c; if (C.dark) { const v = [1, 3, 5].map(i => parseInt(r.c.slice(i, i + 2), 16)); const l = v[0] * .3 + v[1] * .59 + v[2] * .11, m = l < 110 ? .38 : .1; r.col = `rgb(${v.map(q => q + (255 - q) * m | 0)})`; } }
  cv.dirty = true;
}
function resizeMap() {
  const b = $('#mapbox').getBoundingClientRect(); if (!b.width) return;
  cv.w = b.width; cv.h = b.height; cv.dpr = Math.min(2, devicePixelRatio || 1);
  for (const c of [cv.base, cv.live, cv.text]) { c.width = cv.w * cv.dpr; c.height = cv.h * cv.dpr; } cv.dirty = true;
}
function goView(v) {
  const m = Math.min(cv.w, cv.h * .8);
  if (v === 'korea') Object.assign(view, { x: 35000, y: -65000, s: Math.min(cv.w / 440000, cv.h / 500000) }); else Object.assign(view, { x: -45000, y: 46000, s: m / 52000 });
  follow = false; cv.dirty = true;
}
const poly = g => { const o = undelta(g, 10), P = new Path2D(); for (let i = 0; i < o.length; i += 2) P[i ? 'lineTo' : 'moveTo'](o[i], -o[i + 1]); return P; };
function prepMap(m) { MAP = {}; for (const k in m) { MAP[k] = new Path2D(); for (const g of m[k]) MAP[k].addPath(poly(g)); } }
function world(c) { const k = view.s * cv.dpr; c.setTransform(k, 0, 0, k, (cv.w / 2 - view.x * view.s) * cv.dpr, (cv.h / 2 + view.y * view.s) * cv.dpr); }
const bold = () => Math.max(.8, Math.min(2.2, 1 + Math.log2(view.s / .01) * .28));
function drawBase() {
  const c = cv.base.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = C.sea; c.fillRect(0, 0, cv.base.width, cv.base.height);
  world(c); const px = 1 / view.s; c.lineJoin = c.lineCap = 'round';
  c.fillStyle = C.land; c.fill(MAP.land);
  if (view.s > .003) { c.strokeStyle = C.sig; c.lineWidth = px; c.stroke(MAP.sig); }
  c.strokeStyle = C.prov; c.lineWidth = px * 1.1; c.stroke(MAP.prov);
  c.fillStyle = C.river; c.fill(MAP.water);
  const z = bold(), order = r => r.main ? MAIN.length - MAIN.indexOf(r.k) : 9;
  for (const r of [...ROUTES].sort((a, b) => order(a) - order(b))) {
    const on = !focus || focus === r.k; c.globalAlpha = on ? 1 : .13;
    const w = (r.main ? { KTX: 3, SRT: 2.2, 'ITX-새마을': 2.2, '무궁화': 3.4 }[r.k] : view.s < .0045 ? 1 : 3.2) * z * (focus && on ? 1.35 : 1);
    if (r.k === 'KTX' || !r.main) { c.strokeStyle = C.land; c.lineWidth = (w + 1.6) * px; c.stroke(r.path); }
    c.strokeStyle = r.col; c.lineWidth = w * px; c.stroke(r.path);
  }
  c.globalAlpha = 1; c.setTransform(cv.dpr, 0, 0, cv.dpr, 0, 0);
  // 역과 이름 (이름은 열차 위 레이어에)
  const t = cv.text.getContext('2d'); t.setTransform(cv.dpr, 0, 0, cv.dpr, 0, 0); t.clearRect(0, 0, cv.w, cv.h); t.textBaseline = 'middle'; t.lineJoin = 'round';
  const boxes = [], small = view.s < .0052; c.textBaseline = 'middle'; c.lineJoin = 'round';
  for (const s of STN) {
    if (focus && !s.lines.has(focus)) continue; if (small && !s.main && !(focus && view.s > .004)) continue; if (view.s < .0035 && s.rank < 9 && !focus) continue;
    const x = sx(s.x), y = sy(s.y); if (x < -40 || y < -20 || x > cv.w + 40 || y > cv.h + 20) continue;
    const big = s.on.length > 1 && s.lines.size > 1, R = (small ? 2.2 : big ? 4 : 3) * Math.min(1.5, z);
    c.beginPath(); c.arc(x, y, R, 0, 7); c.fillStyle = C.bg; c.fill(); c.lineWidth = 1.7; c.strokeStyle = C.ink; c.stroke();
    const fs = s.rank > 45 ? 17 : s.main && small || view.s > .03 ? 14 : 13; c.font = `${s.rank > 12 || big ? 700 : 600} ${fs}px "IBM Plex Sans KR",sans-serif`;
    const w = c.measureText(s.n).width + 6;
    const tries = [[x + R + 4, y], [x - R - w, y], [x - w / 2, y - R - 10], [x - w / 2, y + R + 11]];
    const hit = tries.find(([a, b]) => !boxes.some(q => a < q[2] && a + w > q[0] && b - fs * .6 < q[3] && b + fs * .6 > q[1]));
    boxes.push([x - R, y - R, x + R, y + R]);
    if (!hit) continue; const [a, b] = hit; boxes.push([a, b - fs * .6, a + w, b + fs * .6]);
    t.font = c.font; t.lineWidth = 3.5; t.strokeStyle = C.land; t.strokeText(s.n, a, b); t.fillStyle = C.ink; t.fillText(s.n, a, b);
  }
  cv.dirty = false;
}
function drawLive() {
  const c = cv.live.getContext('2d'); c.setTransform(cv.dpr, 0, 0, cv.dpr, 0, 0); c.clearRect(0, 0, cv.w, cv.h);
  hits = []; let total = 0; const z = bold(), far = view.s < .0052, tz = z * (far ? .8 : 1);
  for (const r of ROUTES) {
    const dim = focus && focus !== r.k;
    eachTrain(r, simT, (dir, i, p) => {
      total++; const isSel = sel && sel.r === r && sel.dir === dir && sel.i === i; if (dim && !isSel) return; if (far && !r.main && !focus && !isSel) return;
      const q = at(r, dir ? r.len - p.d : p.d), x = sx(q.x), y = sy(q.y);
      if (isSel) { sel.p = p; if (follow) { view.x += (q.x - view.x) * .2; view.y += (q.y - view.y) * .2; if (Math.hypot(x - cv.w / 2, y - cv.h / 2) > .5) cv.dirty = true; } }
      if (x < -20 || y < -20 || x > cv.w + 20 || y > cv.h + 20) return;
      hits.push({ r, dir, i, p, x, y });
      const a = -q.a + (dir ? Math.PI : 0), L = (r.main ? 9 : 7) * tz, H = 3.4 * tz;
      c.save(); c.translate(x, y); if (isSel) { c.beginPath(); c.arc(0, 0, 17, 0, 7); c.lineWidth = 4; c.strokeStyle = '#e5342b'; c.stroke(); }
      c.rotate(a); c.translate(0, r.main || r.k === '1' ? -H * .9 : H * .9); // 좌·우측 통행
      c.beginPath(); c.moveTo(-L, -H); c.lineTo(L * .45, -H); c.quadraticCurveTo(L, -H, L, 0); c.quadraticCurveTo(L, H, L * .45, H); c.lineTo(-L, H); c.closePath();
      c.fillStyle = r.col; c.fill(); c.lineWidth = 1.6; c.strokeStyle = C.dark ? '#0a0f0e' : '#fff'; c.stroke();
      c.fillStyle = p.stop ? '#ffd23f' : C.dark ? '#0a0f0e' : '#fff'; c.fillRect(L * .22, -H * .5, L * .3, H); c.restore();
    });
  }
  if (selStn) { c.beginPath(); c.arc(sx(selStn.x), sy(selStn.y), 13, 0, 7); c.lineWidth = 4; c.strokeStyle = '#e5342b'; c.stroke(); }
  return total;
}
