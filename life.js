// 사람들의 행동: 앉고 선 사람의 버릇, 이야기, 뛰어오는 승객과 놓친 승객, 승무원과 통로를 오가는 사람
// ---------- 버릇 ----------
const SITS = { metro: [['sitphone', .46], ['doze', .13], ['sitlook', .11], ['sitwait', .08], ['sit', .07], ['sitrelax', .07], ['sitface', .05], ['sityawn', .03]], main: [['sitphone', .32], ['doze', .22], ['sitrelax', .15], ['sitlook', .12], ['sitwait', .08], ['sit', .05], ['sitface', .03], ['sityawn', .03]] };
const STANDS = { in: [['strap', .30], ['phone', .38], ['look', .09], ['idle', .08], ['wait', .07], ['call', .02], ['scratch', .03], ['yawn', .03]], jam: [['phone', .46], ['strap', .22], ['look', .18], ['wait', .14]], out: [['phone', .40], ['look', .16], ['idle', .14], ['wait', .13], ['call', .07], ['scratch', .05], ['yawn', .05]] };
const isSit = k => k === 'slump' || k[0] === 's' && k[1] === 'i' || k === 'doze', draw1 = (L, r) => { for (const [k, w] of L) if ((r -= w) <= 0) return k; return L[0][0]; };
function habit(p, k, where) { // 사람마다 주로 하는 행동이 있고, 이따금 다른 행동을 한다
  const seat = k === 'sit'; if (seat && p.dr) return 'slump'; if (!seat && k !== 'idle' && k !== 'look' && k !== 'phone') return k; const t = UN.uT.value;
  if (p.gaze) return seat ? 'sitlook' : 'look'; if (where === 'out' && k !== 'sit' && !p.staff && lateNight() && (p.q * 977) % 1 < .035) return 'drunk'; if (p.staff) return (t / 9 + p.q * 9) % 3 < 2 ? 'look' : 'idle'; if (p.next != null && t < p.next && t > p.next - 60 && p.hk === k) return p.hab; p.hk = k; p.hn = (p.hn || 0) + 1; const r = Math.random(), L = seat ? SITS[D.r.main ? 'main' : 'metro'] : STANDS[where === 'in' && D.ld > .95 && !D.r.main ? 'jam' : where], own = draw1(L, (p.q * 7.31 + p.c * .137) % 1);
  if (p.mate) { const me = (p.hn + p.turn) % 2; p.hab = seat ? (me ? p.mate > 0 ? 'sittalkL' : 'sittalkR' : p.mate > 0 ? 'sittalkL' : 'sittalkR') : me ? 'talk' : 'listen'; p.next = t + 7; return p.hab; }
  p.hab = r < .68 ? own : draw1(L, Math.random()); p.next = t + (p.hab === 'doze' ? 26 : /yawn|scratch|face/.test(p.hab) ? 5 : 9) * (.8 + Math.random() * .6); return p.hab; }
function pairUp(L, main) { // 나란히 앉거나 마주 선 사람 가운데 일부는 일행이다
  for (const p of L) { p.mate = 0; p.face = null; p.next = null; } const S = L.filter(p => !p.mv); for (const p of S) { if (p.mate) continue; const sit = p.stand === 'sit', q = S.find(q => q !== p && !q.mate && q.stand === 'sit' === sit && Math.hypot(q.x - p.x, q.z - p.z) < (sit ? .6 : .85) && (sit || Math.hypot(q.x - p.x, q.z - p.z) > .5)); if (!q || (p.q * 13.7 + q.q * 5.1) % 1 > (sit ? .26 : .2)) continue;
    p.turn = 0; q.turn = 1; if (sit) { p.mate = Math.sign((q.x - p.x) * Math.cos(p.r) - (q.z - p.z) * Math.sin(p.r)) || 1; q.mate = -p.mate; } else { p.mate = q.mate = 1; p.face = Math.atan2(q.x - p.x, q.z - p.z); q.face = p.face + Math.PI; } } }

// ---------- 문이 닫힌 뒤의 승강장 ----------
// 탄 사람은 사라지고, 문 앞에서 놓친 사람은 아쉬워하다가 다음 열차를 기다린다. o: 문이 열려 있던 시간, c: 닫힌 뒤 지난 시간
function missPose(c, q) { return c < 1.9 ? 'miss' : c < 9 + q * 4 ? 'sad' : 'look'; }
function leftBehind(p, now) {
  if (p.gone) return { hide: 1 }; const o = D.openT, c = D.shutT; if (!p.path || o <= p.t0) { const near = p.path && Math.abs(p.lat) < D.T.g2 + 3.4; return { d: p.d, lat: p.lat, r: p.r, k: near && p.q < .6 ? missPose(c - p.q, p.q) : p.stand, y: p.y }; }
  const a = personAt(p, now, o), edge = D.T.g2 + 1.62; if (a.hide || Math.abs(a.lat) < edge + .1) { p.gone = 1; return { hide: 1 }; } return { ...a, lat: Math.sign(a.lat) * Math.max(Math.abs(a.lat), edge + .75), r: Math.sign(a.lat) * -Math.PI / 2, k: missPose(c, p.q) }; }

// ---------- 뛰어오는 승객 ----------
function planRunners() { // 계단이나 출구에서 뛰어와 문이 닫힐 무렵 도착한다
  D.runs = []; if (atEnd()) return; const T = D.T, s = T.stn[D.i], X = exitsOf(T, s).filter(e => Math.abs(e - s.d) < T.half + 10), side = T.side, G = T.g2, M = GLX.model, busy = crowdHour(D.t, D.r) * hubOf(s.n), n = Math.round(1 + busy * 3 + Math.random() * 1.5); if (!X.length) return;
  const doors = []; M.own.forEach((o, i) => { if (o.riders.length) for (const z of dzIn(o, i)) doors.push([D.d - (i + .5) * M.cl + z, i, z]); });
  for (let j = 0; j < n; j++) { const e = X[Math.floor(Math.random() * X.length)], near = doors.filter(q => Math.abs(q[0] - e) < 24 && Math.abs(q[0] - e) > 5); if (!near.length) continue; const [d, car, z] = near[Math.floor(Math.random() * near.length)], l = lane(T, s, Math.random());
    const Q = route(T, [...stairPts(T, s, e, Math.random()).reverse(), [...clearSpot(T, d + Math.sign(e - d) * 1.5, l), 1.08], [d, G + 2.5, 1.08]]), v = 2.7 + Math.random() * .6; let len = 0; for (let i = 1; i < Q.length; i++) len += Math.hypot(Q[i][0] - Q[i - 1][0], Q[i][1] - Q[i - 1][1]); const at = D.wait - 4 + j * 3.2 + Math.random() * 2.5;
    D.runs.push({ c: pax(), s: .96 + Math.random() * .06, q: Math.random(), Q, wv: v, t0: Math.max(.5, at - len / v), at: Math.max(.5 + len / v, at), d, car, z, side }); } }
function runnerAt(p) { const now = D.openT + D.shutT, t = now - p.t0; if (p.gone || t < 0) return null; const Q = p.Q;
  if (now >= p.at) { if (D.st === 'dwell' && !fltShut() || D.openT >= p.at) { p.gone = 1; hopOn(p); return null; } const c = now - Math.max(p.at, D.openT); return { d: p.d, lat: p.side * (D.T.g2 + 2.5), y: 1.08, h: p.side * -Math.PI / 2, stand: missPose(c, p.q) }; }
  let u = t * p.wv; for (let i = 0; i < Q.length - 1; i++) { const a = Q[i], b = Q[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (u < l) { const f = u / l; return { d: a[0] + (b[0] - a[0]) * f, lat: p.side * (a[1] + (b[1] - a[1]) * f), y: a[2] + (b[2] - a[2]) * f, h: Math.atan2(p.side * (b[1] - a[1]), b[0] - a[0]), stand: 'run' }; } u -= l; } return { d: p.d, lat: p.side * (D.T.g2 + 2.5), y: 1.08, h: p.side * -Math.PI / 2, stand: 'run' }; }
function hopOn(p) { // 간신히 탄 사람은 빈자리를 찾아간다
  const L = D.occ && D.occ[p.car], o = GLX.model.own[p.car]; if (!L) return; const used = new Set(L.filter(q => !(q.mv && q.mv.k === 'out')).map(q => q.sl)), free = o.riders.filter(q => !used.has(q)).sort((a, b) => Math.abs(a.z - p.z) - Math.abs(b.z - p.z)); const sl = free[0]; if (!sl) return;
  const r = { ...sl, clip: null, c: p.c, q: p.q, s: p.s }; take(r, sl); const F = frontOf(r), c = D.r.main ? 0 : clamp(F[0] * .5, -.35, .35), s = -D.T.side; r.mv = { k: 'in', Q: [[s * 1.75, p.z], [c, p.z], [c, F[1]], F], up: 0, t0: D.mt }; L.push(r); }

// ---------- 열차 안을 오가는 사람 ----------
// 열차 앞에서 뒤로 잰 거리 u를 따라 여러 칸을 오간다. 승무원은 칸마다 멈춰 살핀다
function initWalkers() { D.walk = []; for (let u = 0; u < D.sp.cars; u += unitLen()) unitWalkers(u); }
function unitWalkers(u0) { const N = unitLen(), cl = GLX.model.cl, a = (firstCar(u0) + .12) * cl, b = (carEnd(u0) - .12) * cl, L = b - a, main = D.r.main; if (L < 15) return; const add = (c, v, stop, x) => D.walk.push({ c, s: 1, q: Math.random(), wv: v, u: a + Math.random() * L, dir: Math.random() < .5 ? 1 : -1, a, b, stop, x, w: 0 });
  if (main) { add(14, .85, 1, .04); add(15, .85, 1, -.04); if (N > 5) add(14, .85, 1, 0); for (let i = 0; i < Math.round(N * .6); i++) add(pax(), 1 + Math.random() * .3, 0, (Math.random() - .5) * .1); } else for (let i = 0; i < Math.round(N * .3); i++) add(pax(), 1 + Math.random() * .2, 0, (Math.random() - .5) * .3); }
function moveWalkers(el) { if (!D.walk) return; slideEnds(el); const cl = GLX.model.cl; for (const p of D.walk) { if (p.w > 0) { p.w -= el; if (p.w <= 0 && p.turn) { p.dir *= -1; p.turn = 0; } continue; } if (D.st === 'dwell' && !p.stop) continue; if (D.ev && D.ev.st === 'on') { const g = (D.ev.car + .5) * cl - D.ev.zc - p.u; if (Math.abs(g) < 5.5 && g * p.dir > 0) { p.dir *= -1; p.w = 1.5; p.look = 'look'; continue; } } const k = Math.floor(p.u / (cl / 2)); p.u += p.dir * p.wv * el; if (p.u <= p.a || p.u >= p.b) { p.u = clamp(p.u, p.a, p.b); p.turn = 1; p.w = p.stop ? 5 : 12 + Math.random() * 25; p.hide = !p.stop; continue; } p.hide = 0; if (p.stop && Math.floor(p.u / (cl / 2)) !== k) { p.w = 2.5 + Math.random() * 4; p.look = Math.random() < .5 ? 'show' : 'look'; } }
  if (D.r.main && D.st === 'run' && D.v > 8 && (target() - D.d) / D.v > 90 && (D.tripT = (D.tripT || 0) - el) < 0) { // 기차에서는 가끔 자리에서 일어나 화장실에 다녀온다
    D.tripT = 5 + Math.random() * 6; const i = Math.random() < .5 && D.cam >= 4 ? D.car : firstCar() + Math.floor(Math.random() * (carEnd() - firstCar())), L = (D.occ[i] || []).filter(p => !p.mv && !p.gaze && !p.dr && p.hab !== 'doze'), p = L[Math.floor(Math.random() * L.length)]; if (p) { const f = frontOf(p), z = GLX.model.own[i].dz.reduce((a, b) => Math.abs(b - p.z) < Math.abs(a - p.z) ? b : a), Q = [f, [0, f[1]], [0, z]], T = pathLen(Q) / WALK; p.mv = { k: 'trip', a: spotOf(p), Q, up: .7, t0: D.mt, back: .7 + T + 14 + Math.random() * 14 }; } } }
function tripAt(p) { const m = p.mv, t = D.mt - m.t0, T = pathLen(m.Q) / WALK; if (t < m.up + T) return null; if (t < m.back) return { hide: 1 }; const f = m.Q[0]; p.mv = { k: 'in', Q: [m.Q[2], m.Q[1], f], up: 0, t0: D.mt }; return riderAt(p); }
function walkerAt(p) { const cl = GLX.model.cl, i = Math.floor(p.u / cl); return p.hide || !D.r.main && !p.stop && D.ld > .55 ? null : { i, x: p.x, z: (i + .5) * cl - p.u, y: FL, r: p.dir < 0 ? 0 : Math.PI, k: p.w > 0 ? p.look || 'look' : 'walk' }; }

// ---------- 객실 걷기 ----------
function strollCabin(el) { // 객실 시점에서 바라보는 쪽으로 걷는다. 칸 끝을 지나면 옆 칸으로 넘어간다
  const M = GLX.model, H = M.cl / 2; if (D.wz == null || D.wcar !== D.car) { D.wz = -M.cl * (D.car % unitLen() === 0 ? .36 : .33); D.wcar = D.car; } const g = D.step || 0; D.wv = (D.wv || 0) + (g * 1.7 - (D.wv || 0)) * Math.min(1, el * 6); if (Math.abs(D.wv) < .02) return; D.wz += D.wv * (Math.cos(D.ya || 0) >= 0 ? 1 : -1) * el; D.bob = (D.bob || 0) + Math.abs(D.wv) * el;
  const lo = firstCar(), hi = carEnd() - 1; if (D.wz > H - .35) { if (D.car > lo) { D.car--; D.wz = -H + .4; } else D.wz = H - .35; } if (D.wz < -H + .35) { if (D.car < hi) { D.car++; D.wz = H - .4; } else D.wz = -H + .35; } if (D.car % unitLen() === 0) D.wz = Math.min(D.wz, H - 3.4); if (D.car % unitLen() === unitLen() - 1) D.wz = Math.max(D.wz, -H + 3.4); D.wcar = D.car; }
