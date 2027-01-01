// 승강장의 길: 기둥, 의자, 자판기, 계단 같은 장애물의 자리와 그것을 돌아가는 길
// 좌표는 [노선 거리, 선로 중심에서 옆으로 떨어진 거리(양수), 높이]. 양쪽 승강장이 같은 모양이라 한 벌로 쓴다
const STU = { n: 20, len: 6, w: 2.1 }, STG = { n: 23, len: 6.9, w: 1.7 }; // 계단: 지하역, 지상역
const stairOf = tun => tun ? STU : STG, stairLat = (T, s, tun) => tun ? wallOf(T, s) - 1.25 : T.g2 + 1.62 + 3.3;
const wallOf = (T, s) => 9.6;
const exitsOf = (T, s) => { if (s.ex) return s.ex; const L0 = s.d - T.r.sp.L / 2, tun = Fat(T, s.d) === 1, R = []; if (s.real && s.real[0] && s.real[0].length) { /* 지도에 있는 실제 계단 자리 */ for (const a of (T.dir ? s.real[0].map(v => -v).reverse() : s.real[0])) { const d = s.d + a - 3; if (d > s.d - s.half + 2 && d < s.d + s.half - 8.5 && (!R.length || d - R[R.length - 1] > 17)) R.push(d); } if (R.length) return s.ex = R; } for (let j = -4; j < 8; j++) { const d = L0 + (tun ? 32 : 46.5) + 75 * j; if (d > s.d - s.half + 2 && d < s.d + s.half - (tun ? 6.5 : 8.5)) R.push(d); } return s.ex = R; };
const benchAt = (T, s, d) => !exitsOf(T, s).some(e => d + 3.3 > e - .8 && d - 3.1 < e + 7.4); // 계단과 겹치는 자리에는 의자를 두지 않는다
const stationAt = (T, d) => { const A = T.all; let a = 0, b = A.length - 1; while (b - a > 1) { const m = a + b >> 1; if (A[m].d <= d) a = m; else b = m; } return Math.abs(A[b].d - d) < Math.abs(A[a].d - d) ? A[b] : A[a]; };
function obstacles(T, s) {
  if (s.obs) return s.obs; const e0 = T.g2 + 1.62, tun = Fat(T, s.d) === 1, W = wallOf(T, s), L0 = s.d - T.r.sp.L / 2, a = s.d - s.half, b = s.d + s.half, R = [], X = (step, off, fn) => { for (let j = Math.ceil((a - L0 - off) / step); L0 + off + j * step < b; j++) fn(L0 + off + j * step, j); }, add = (d1, d2, l1, l2, way) => R.push({ d1, d2, l1, l2, way });
  if (tun) X(10, 7.5, d => add(d - .33, d + .33, e0 + 3.02, e0 + 3.68)); else { const h = typeof HALL !== 'undefined' && HALL[s.n], l = h ? e0 + 2.3 : dressCol(s, e0); X(10, h ? 0 : 7.5, d => add(d - .28, d + .28, l - .28, l + .28)); }
  const S = stairOf(tun), x = stairLat(T, s, tun); for (const e of exitsOf(T, s)) add(e - .15, e + S.len + .35, x - S.w / 2 - .1, (tun ? W : e0 + 4.2) + 1, 1);
  const pp = s.pass && T.r.main ? 3 : 1; X(20, 12.5, (d, j) => { if (!((j + 90) % pp) && benchAt(T, s, d)) add(d - 2.95, d + 3.15, tun ? W - .85 : e0 + 3.17, (tun ? W : e0 + 4.2) + 1); });
  return s.obs = { R, lo: e0 + 1, hi: tun ? W - .32 : e0 + 3.9, a: a + .6, b: b - .6 }; }
const inBox = (o, d, l, r) => d > o.d1 - r && d < o.d2 + r && l > o.l1 - r && l < o.l2 + r;
function crosses(o, a, b, r) { let t0 = 0, t1 = 1; for (const [p, q, lo, hi] of [[a[0], b[0], o.d1 - r, o.d2 + r], [a[1], b[1], o.l1 - r, o.l2 + r]]) { const v = q - p; if (Math.abs(v) < 1e-9) { if (p <= lo || p >= hi) return false; continue; } let u = (lo - p) / v, w = (hi - p) / v; if (u > w) [u, w] = [w, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, w); if (t0 >= t1 - 1e-9) return false; } return true; }
function clearSpot(T, d, l, r = .28) { // 장애물에 겹친 자리는 가장 가까운 빈 곳으로 옮긴다
  const O = obstacles(T, stationAt(T, d)); for (let n = 0; n < 4; n++) { const o = O.R.find(o => inBox(o, d, l, r)); if (!o) break; const C = [[o.d1 - r - .01, l], [o.d2 + r + .01, l], [d, o.l1 - r - .01], [d, o.l2 + r + .01]].filter(c => c[1] >= O.lo && c[1] <= O.hi && c[0] >= O.a && c[0] <= O.b).sort((a, b) => Math.hypot(a[0] - d, a[1] - l) - Math.hypot(b[0] - d, b[1] - l)); if (!C.length) break; [d, l] = C[0]; } return [d, l]; }
function around(O, a, b, r) { // 두 점 사이의 가장 짧은 길(모서리를 잇는 최단 경로)
  const R = O.R.filter(o => !inBox(o, a[0], a[1], r) && !inBox(o, b[0], b[1], r)), hit = (p, q) => R.some(o => crosses(o, p, q, r)); if (!hit(a, b)) return [a, b];
  const lo = Math.min(a[0], b[0]) - 9, hi = Math.max(a[0], b[0]) + 9, N = [a, b], k = r + .04; for (const o of R) if (o.d2 > lo && o.d1 < hi) for (const p of [[o.d1 - k, o.l1 - k], [o.d2 + k, o.l1 - k], [o.d1 - k, o.l2 + k], [o.d2 + k, o.l2 + k]]) if (p[1] >= O.lo && p[1] <= O.hi && p[0] > O.a && p[0] < O.b && !R.some(q => inBox(q, p[0], p[1], r))) N.push(p);
  const g = N.map(() => 1e9), from = N.map(() => -1), done = N.map(() => 0), l = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]); g[0] = 0;
  for (;;) { let i = -1, m = 1e8; N.forEach((p, j) => { if (!done[j] && g[j] + l(p, b) < m) { m = g[j] + l(p, b); i = j; } }); if (i < 0) return [a, b]; if (i === 1) break; done[i] = 1; for (let j = 1; j < N.length; j++) if (!done[j]) { const c = g[i] + l(N[i], N[j]); if (c < g[j] - 1e-6 && !hit(N[i], N[j])) { g[j] = c; from[j] = i; } } }
  const Q = []; for (let i = 1; i >= 0; i = from[i]) Q.unshift(N[i]); return Q; }
function route(T, Q, r = .28) { // 이어진 점들 사이를 장애물을 피해 잇는다. 높이가 바뀌는 구간(계단)은 그대로 둔다
  const O = obstacles(T, stationAt(T, Q[0][0])), R = [Q[0]]; for (let i = 1; i < Q.length; i++) { const a = Q[i - 1], b = Q[i]; if (Math.abs((a[2] ?? 1.08) - (b[2] ?? 1.08)) > .2) { R.push(b); continue; } const P = around(O, a, b, r); for (let k = 1; k < P.length - 1; k++) R.push([...P[k], a[2] ?? 1.08]); R.push(b); } return R; }
// 내린 뒤의 길. 열차가 떠나도 제자리에 있도록 노선 좌표로 둔다. 계단을 끝까지 올라 천장(지붕) 위로 사라진다
function stairPts(T, s, e, q) { const tun = Fat(T, s.d) === 1, S = stairOf(tun), x = stairLat(T, s, tun) + (q - .5) * (S.w - .8), L = S.len - .3; return [[e - .62, x, 1.08], [e - .3, x, 1.08], [e + L, x, 1.08 + (L + .3) * .567]]; }
function lane(T, s, q) { const e0 = T.g2 + 1.62; return Fat(T, s.d) === 1 ? e0 + 1.6 + q * .95 : q < .5 ? e0 + 1.12 + q * .7 : e0 + 2.7 + (q - .5) * .3; }
function wayPts(d, q) { const T = D.T, s = T.stn[D.i], X = exitsOf(T, s), Y = 1.08, a = s.d - s.half + 2, b = s.d + s.half - 2, in2 = v => clamp(v, a, b), l = lane(T, s, q), O = [[d, T.g2 + 1.75, Y]], to = v => [...clearSpot(T, in2(v), l), Y];
  if (!X.length) return [...O, to(d + (q - .5) * 9)]; const e = X.reduce((u, v) => Math.abs(v - d) < Math.abs(u - d) ? v : u), P = stairPts(T, s, e, q); O.push(to(d + Math.sign(e - d) * .8)); if (Math.abs(e - d) > 3) O.push(to(e - Math.sign(e - d) * 1.6)); O.push(...P); O.gone = 1; return O; }
function wayOut(d, q) { const O = wayPts(d, q), R = route(D.T, O); if (O.gone) R.gone = 1; return R; }
function aimDoor(p) { // 줄 선 사람은 실제로 선 열차의 가장 가까운 문으로 탄다. 가까운 문이 없으면 타지 않는다
  p.aim = 1; if (!p.path) return; const M = GLX.model, T = D.T, G = T.g2, s = Math.sign(p.lat); let b = null; M.own.forEach((o, i) => { if (o.riders.length) for (const z of dzIn(o, i)) { const d = D.d - (i + .5) * M.cl + z; if (b == null || Math.abs(d - p.d) < Math.abs(b - p.d)) b = d; } });
  if (b == null || Math.abs(b - p.d) > (T.r.main ? 14 : 2.2)) { p.path = null; return; } const w = b + clamp((p.d - b) * .3, -.22, .22); p.path = [...route(T, [[p.d, Math.abs(p.lat), 1.08], [w, G + 2.2, 1.08]]), [w, G + .75, 1.08]].map(q => [q[0], s * q[1]]); }
