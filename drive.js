// 3D 운전 모드. 좌표: X=동, Y=위, Z=남. 열차 머리 위치를 원점으로 삼아 장거리에서도 떨리지 않는다.
const STEP = 10, CH = 100, EXT = 1500;
let D = null; // 현재 운행
let GLX = null; // 렌더러, 재질 등 한 번만 만드는 것
const rnd = s => { let x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// ---------- 선로 준비 ----------
function box3(a, w) { // 이동 평균을 세 번 돌려 부드러운 곡선으로
  for (let k = 0; k < 3; k++) { const n = a.length, o = new Float64Array(n + 1); for (let i = 0; i < n; i++) o[i + 1] = o[i] + a[i]; const b = new Float64Array(n); for (let i = 0; i < n; i++) { const r = Math.min(w, i, n - 1 - i); b[i] = (o[i + r + 1] - o[i - r]) / (2 * r + 1); } a = b; }
  return a;
}
function makeTrack(r, dir, trip = r.tt[dir]) {
  const n = Math.ceil((r.len + 2 * EXT) / STEP) + 1, X = new Float64Array(n), Y = new Float64Array(n);
  const A = at(r, 0), B = at(r, r.len);
  let j = 0; const cu = r.cum, p = r.xy;
  for (let i = 0; i < n; i++) {
    const d = i * STEP - EXT; let x, y;
    if (d <= 0) { x = A.x + Math.cos(A.a) * d; y = A.y + Math.sin(A.a) * d; } else if (d >= r.len) { x = B.x + Math.cos(B.a) * (d - r.len); y = B.y + Math.sin(B.a) * (d - r.len); }
    else { while (j < cu.length - 2 && cu[j + 1] < d) j++; const f = (d - cu[j]) / (cu[j + 1] - cu[j]); x = p[2 * j] + (p[2 * j + 2] - p[2 * j]) * f; y = p[2 * j + 1] + (p[2 * j + 3] - p[2 * j + 1]) * f; }
    X[i] = x; Y[i] = y;
  }
  const w = r.main && Math.max(...r.v) >= 200 ? 9 : r.main ? 5 : 3;
  let sx = box3(X, w), sy = box3(Y, w);
  // 터널(1)·교량(2)
  const F = new Uint8Array(n); for (let i = 0; i < n; i++) { const d = clamp(i * STEP - EXT, 0, r.len - 1); let k = 0; while (k + 2 < r.f.length && r.f[k + 2] <= d) k += 2; F[i] = r.f[k + 1]; }
  if (dir) { sx = sx.slice().reverse(); sy = sy.slice().reverse(); F.reverse(); }
  const T = { r, dir, n, X: sx, Y: sy, F, len: r.len };
  const every = r.s.map((_, j) => ({ n: stopName(r, dir, j), d: r.tt[dir].st[j] })), stopAt = new Set(trip.idx);
  T.g2 = r.main ? 2.3 : 2.05; T.s0 = r.main || LEFT.has(r.k) ? -1 : 1; T.trip = trip;
  every.forEach((s, j) => { const q = dir ? r.s.length - 1 - j : j; s.y = r.y && r.y[q]; s.real = [r.e && r.e[q], r.b && r.b[q]]; }); T.stn = trip.idx.map(j => every[j]);
  T.pass = [...every.filter((_, j) => !stopAt.has(j)), ...r.p.map(([n, d], j) => ({ n, d: dir ? r.len - d : d, y: r.y && r.y[r.s.length + j], real: [r.e && r.e[r.s.length + j], r.b && r.b[r.s.length + j]] }))].map(s => ({ ...s, pass: true })).sort((a, b) => a.d - b.d);
  T.all = [...T.stn, ...T.pass].sort((a, b) => a.d - b.d);
  // 실제로 물 위인 교량(r.z 강과 하천, r.zs 바다)만 3이다
  T.sea = new Uint8Array(n); [r.z, r.zs].forEach((z, q) => { for (let i = 0; z && i < z.length; i += 2) { const a = dir ? r.len - z[i + 1] : z[i], b = dir ? r.len - z[i] : z[i + 1]; for (let k = Math.max(0, Math.floor((a + EXT) / STEP)); k < Math.min(n, (b + EXT) / STEP); k++) if (F[k] > 1) { F[k] = 3; if (q) T.sea[k] = 1; } } });
  // 승강장 길이: 지도에서 잰 값(r.q), 없으면 열차 길이에 맞춘 값. 서는 역은 열차보다 짧지 않게, 이웃 역과 겹치지 않게
  T.half = r.sp.L / 2 + 6; const std = { 9: 82.5 }[r.k] || T.half, qs = new Map([...r.s.map((s, j) => [r.tt[dir].st[dir ? r.s.length - 1 - j : j], j]), ...r.p.map((p, j) => [dir ? r.len - p[1] : p[1], r.s.length + j])]);
  T.all.forEach((s, i) => { const q = (r.q && r.q[qs.get(s.d)] || 0) / 2, gap = Math.min(i ? s.d - T.all[i - 1].d : 1e4, i < T.all.length - 1 ? T.all[i + 1].d - s.d : 1e4); s.half = Math.max(s.pass && q ? 25 : T.half, Math.min(q || std, gap / 2 - 45)); });
  T.W = new Float32Array(n).fill(4.6); T.ST = new Int16Array(n).fill(-1);
  T.all.forEach((s, q) => { for (let i = Math.floor((s.d - s.half + EXT) / STEP); i <= Math.ceil((s.d + s.half + EXT) / STEP); i++) if (i >= 0 && i < n) { T.W[i] = 9.6; T.ST[i] = q; if (F[i] === 3) F[i] = 2; } }); layYard(T, dir);
  // 도로·하천과 엇갈리는 곳(r.x): 1 철교 2 굴다리·지하차도 3 하천 철교 4 고가도로 5 육교. T.xs = {d, k, w, st 강철 거더}
  T.xs = []; for (let i = 0, x = r.x || []; i < x.length; i += 3) { const d = dir ? r.len - x[i] : x[i], k = x[i + 1], w = x[i + 2]; if (F[clamp(Math.round((d + EXT) / STEP), 0, n - 1)] === 0 && !(k > 3 && T.all.some(s => Math.abs(s.d - d) < s.half + w / 2 + 14))) T.xs.push({ d, k, w: Math.max(k > 3 ? 3 : 5, w), st: k === 1 || k === 3 || k === 2 && w >= 12 }); } T.xs.sort((a, b) => a.d - b.d);
  // 철로가 둘레 땅보다 높은 곳(r.u: 거리, 높이×10). 둑이나 옹벽 위를 달린다. T.H 높이, T.G 레일에서 잰 땅 높이(교량 아래로 꺼짐)
  T.H = new Float32Array(n); if (r.u && r.u.length) for (let k = 0, z = 0, u = r.u; k < n; k++) { const d = clamp(k * STEP - EXT, 0, r.len); while (z + 4 < u.length && u[z + 2] <= d) z += 2; const f = clamp((d - u[z]) / (u[z + 2] - u[z]), 0, 1); T.H[dir ? n - 1 - k : k] = (u[z + 1] + (u[z + 3] - u[z + 1]) * f) / 10; }
  for (let i = 0; i < n; i++) if (F[i] === 1 || T.H[i] < .3) T.H[i] = 0;
  // 평지에서 지하로 드는 입구(r.m): 그 앞은 옹벽 사이로 내려간다. T.cut 레일이 땅보다 낮은 깊이, T.flt 위가 산이 아니라 평지인 터널
  T.cut = new Float32Array(n); T.flt = new Uint8Array(n); T.cd = r.main || r.n.includes('광명') ? 9.2 : 6.7; for (const m of r.m || []) { const p0 = Math.round(((dir ? r.len - m : m) + EXT) / STEP); let p = -1; for (const e of [0, 1, -1, 2, -2, 3, -3]) { const i = p0 + e; if (i > 0 && i < n && (F[i] === 1) !== (F[i - 1] === 1)) { p = i; break; } } if (p < 0) continue;
    const s = F[p] === 1 ? -1 : 1, o = j => s < 0 ? p - 1 - j : p + j, q = j => s < 0 ? p + j : p - 1 - j; let L = 0; while (F[o(L)] === 0) L++; const pit = [...r.s, ...r.p].some(q => { const k = Math.round(((dir ? r.len - q[1] : q[1]) + EXT) / STEP); return HALL[q[0]] && k >= Math.min(o(0), o(L - 1)) && k <= Math.max(o(0), o(L - 1)); }), shut = pit || F[o(L)] === 1 && L * STEP < 900 && r.m.some(x => Math.abs((dir ? r.len - x : x) + EXT - o(L) * STEP) < 40); if (!shut && L < 8) continue; let R = Math.min(r.main ? 30 : 22, L); if (!shut) { const q = o(0) * STEP - EXT; for (const z of [...r.s, ...r.p]) { const x = ((dir ? r.len - z[1] : z[1]) - q) * s, h = 130; if (x > -h && x < R * STEP + h) R = Math.min(R, Math.floor((x - h) / STEP)); } } if (R < 8) continue; for (let j = 0; j < (shut ? L : R); j++) { const z = 1 - j / R; T.cut[o(j)] = Math.max(T.cut[o(j)], shut ? T.cd : T.cd * z * z * (3 - 2 * z)); } for (let j = 0; j < 60 && j < L; j++) T.H[o(j)] = Math.min(T.H[o(j)], j < 45 ? 0 : (j - 45) * .4); for (let j = 0; j < 30 && F[q(j)] === 1; j++) T.flt[q(j)] = 1; }
  // 짧은 터널인데 한쪽이 그대로 땅 위로 나오면 지하로 드는 길이 아니라 언덕을 뚫은 터널이다
  for (let i = 0; i < n;) { let k = i; while (k < n && (F[k] === 1) === (F[i] === 1)) k++; if (F[i] === 1 && i && k < n && k - i <= 60 && (T.flt[i] || T.flt[k - 1]) && (F[i - 1] === 0 && T.cut[i - 1] < 1.5 || F[k] === 0 && T.cut[k] < 1.5 || F[i - 1] > 1 || F[k] > 1)) { T.hillN = (T.hillN || 0) + 1; T.flt.fill(0, i, k); for (let j = i - 1; j >= 0 && T.cut[j]; j--) T.cut[j] = 0; for (let j = k; j < n && T.cut[j]; j++) T.cut[j] = 0; } i = k; }
  const G = new Float64Array(n); for (let i = 0; i < n;) { let k = i; while (k < n && (F[k] > 1) === (F[i] > 1)) k++; if (F[i] < 2) for (let j = i; j < k; j++) G[j] = -.75 - T.H[j] + (T.flt[j] ? T.cd : T.cut[j]); else { const h = Math.max(T.H[i], T.H[k - 1]); G.fill((k - i) * STEP < 260 && h > 1.5 ? -.75 - Math.max(5.6, h) : -11, i, k); } i = k; } // 둑 사이 짧은 다리는 길 하나 높이
  T.G = box3(G, 2); T.xs = T.xs.filter(c => c.k > 3 ? T.cut[clamp(Math.round((c.d + EXT) / STEP), 0, n - 1)] < 1.5 : [-1, 0, 1].every(e => { const i = clamp(Math.round((c.d + e * c.w / 2 + EXT) / STEP), 0, n - 1); return F[i] === 0 && Math.abs(T.G[i] + .75 + T.H[i]) < .6; }));
  // 도시화 정도
  T.U = new Float32Array(Math.ceil(n * STEP / CH) + 1);
  for (let c = 0; c < T.U.length; c++) { const i = Math.min(n - 1, c * CH / STEP), x = sx[i], y = sy[i]; let u = 0; for (const s of URB) { const q = 1 - Math.hypot(s.x - x, s.y - y) / s.r; if (q > 0) u += q * s.w; } T.U[c] = Math.min(1, u); }
  // 곡선 제한 속도
  const lim = T.L = new Float32Array(n), lv = dir ? [...r.v].reverse() : r.v, full = r.tt[dir].st; let q = 0; const qz = r.main ? 10 : 5;
  for (let i = 0; i < n; i++) {
    const d = i * STEP - EXT; while (q < lv.length - 1 && full[q + 1] < d) q++;
    const a = Math.max(0, i - 4), b = Math.min(n - 1, i + 4), m = i, h1 = Math.atan2(sy[m] - sy[a], sx[m] - sx[a]), h2 = Math.atan2(sy[b] - sy[m], sx[b] - sx[m]);
    const dh = Math.abs(Math.atan2(Math.sin(h2 - h1), Math.cos(h2 - h1))), R = 40 / Math.max(dh, 1e-5);
    lim[i] = Math.min(lv[q], Math.max(r.main ? 60 : 45, Math.floor(4.6 * Math.sqrt(R) / qz) * qz));
  }
  const er = r.main ? 12 : 6, o = Float32Array.from(lim); for (let i = 0; i < n; i++) for (let k = Math.max(0, i - er); k <= Math.min(n - 1, i + er); k++) if (lim[k] < o[i]) o[i] = lim[k];
  const minRun = (r.main ? 1500 : 350) / STEP; // 짧은 가속 구간은 합친다
  for (let i = 0; i < n;) { let k = i; while (k < n && o[k] === o[i]) k++; const l = i ? o[i - 1] : 0, z = k < n ? o[k] : 0; if (k - i < minRun && l && z && o[i] > Math.max(l, z)) o.fill(Math.max(l, z), i, k); i = k; }
  T.L = o; T.stW = i => T.ST[clamp(i, 0, n - 1)] >= 0;
  T.lims = []; for (let i = 1; i < n; i++) if (o[i] !== o[i - 1] && i * STEP > EXT) T.lims.push({ d: i * STEP - EXT, v: o[i] });
  T.sigs = T.stn.map((s, i) => ({ d: s.d + r.sp.L / 2 + 14, home: i })); const gap = r.main ? 1200 : 450; for (let d = 200; d < r.len; d += gap) if (!T.stW(Math.floor((d + EXT) / STEP)) && !T.sigs.some(s => s.home != null && Math.abs(s.d - d) < 120)) T.sigs.push({ d });
  Object.defineProperty(T, 'side', { get: () => sideAt(T, !D || D.T !== T ? null : D.st === 'run' && !(D.ev && D.ev.st === 'stop') ? T.stn[Math.min(D.i + 1, T.stn.length - 1)] : T.stn[D.i]) }); // 지금 문이 열리는(열릴) 쪽
  return T;
}
const URB = [];
function prepUrban() {
  for (const s of STN) URB.push({ x: s.x, y: s.y, r: s.lines.size && ![...s.lines].every(isMain) ? 2300 : 900, w: .55 });
  const c = { 서울: 11000, 대전: 7000, 동대구: 8500, 부산: 7000, 부전: 7500, 광주송정: 5000, 태화강: 6000, 전주: 4500, 천안: 4000, 구미: 4000, 청주: 4500, 창원: 6000, 포항: 4000, 수원: 6000, 강릉: 2500, 원주: 3000, 순천: 3000, 목포: 3000, 익산: 3000, 춘천: 3000 };
  for (const n in c) { const s = STN.find(q => q.n === n); if (s) URB.push({ x: s.x, y: s.y, r: c[n], w: 1.6 }); }
}
function P(T, d) { // 거리 → 위치와 방향 단위벡터
  const u = clamp((d + EXT) / STEP, 1, T.n - 3), i = Math.floor(u), f = u - i, X = T.X, Y = T.Y;
  const x = X[i] + (X[i + 1] - X[i]) * f, y = Y[i] + (Y[i + 1] - Y[i]) * f;
  let dx = (X[i + 1] - X[i - 1]) * (1 - f) + (X[i + 2] - X[i]) * f, dy = (Y[i + 1] - Y[i - 1]) * (1 - f) + (Y[i + 2] - Y[i]) * f; const l = Math.hypot(dx, dy) || 1;
  return { x, y, dx: dx / l, dy: dy / l };
}
// ---------- 역의 선로 배치 ----------
// 글자는 노선 방향 왼쪽부터 o 우리 노선의 두 선로, t 다른 선로, P 승강장. 두 o 사이에 P가 있으면 섬식(승강장 양쪽에 선로)
// 승강장 위의 자리는 어느 역이든 [선로 중심에서 바깥으로 잰 거리]로 적고, LX가 실제 옆 자리로 옮긴다
const GAP = 4.3, YW = 8.4, QUAD = new Set('가산디지털단지 독산 금천구청 석수 관악 안양 명학 금정 군포 당정 의왕 성균관대 화서 수원 세류 병점 세마 오산대 오산 진위 송탄 서정리 평택지제 평택 성환 직산'.split(' '));
// 승강장 높이: 전철은 레일 위 1.1m의 고상, 일반 열차는 0.5m의 저상이라 차 안 계단으로 오르내린다(ITX-청춘은 고상을 쓴다). 자료에 높이가 없어 그 역에 서는 열차 종류로 정한다
const lowY = y => y <= 0 ? y : y < 1.08 ? y * .463 : y < 3.3 ? y - .58 : y < 4.4 ? 2.72 + (y - 3.3) * 1.527 : y; // 고상 기준 높이를 저상 승강장의 높이로. 지붕은 그대로 둔다
const pfY = (T, d, lat, y) => stationAt(T, d).low ? y + (lowY(y) - y) * clamp((Math.abs(lat) - T.g2 - 1.3) / .45, 0, 1) : y; // 문 앞에서는 계단을 오른다
const LOWS = {}, stopsOf = () => { if (!LOWS.m) { LOWS.m = new Set(); LOWS.t = new Set(); for (const r of ROUTES) for (const s of r.s) if (!r.n.includes('청춘')) LOWS[r.main ? 'm' : 't'].add(s[0]); } return LOWS; };
function platLow(T, s) { // s.low 우리 승강장, r.low 옆 승강장
  const { m, t } = stopsOf(), mn = m.has(s.n); s.low = T.r.main && !T.r.n.includes('청춘') && (!s.pass || mn); for (const x of s.x) for (const r of x.R) if (r.P) r.low = r.h ? s.low : mn; if (!mn || !t.has(s.n)) return;
  if (T.r.main) { const x = s.x[s.x[1].R.filter(r => r.P && !r.h).length > s.x[0].R.filter(r => r.P && !r.h).length ? 1 : 0], L = x.R.filter(r => r.P && !r.h); if (L.length) L[L.length - 1].low = false; } else if (/^(용산|영등포)$/.test(s.n)) for (const x of s.x) { const r = x.R.find(r => r.P && !r.h); if (r) r.low = false; } }
function layYard(T, dir) {
  const G = T.g2, n = T.n; T.K = new Float32Array(n).fill(G); T.E = [-1, 1].map(() => new Float32Array(n).fill(4.6)); T.V = [-1, 1].map(() => new Float32Array(n).fill(G)); // K 선로 간격의 절반, E 구조물 끝, V 가장 바깥 선로
  // 역 사이의 선로 수. 100 단선, 그 밖은 십의 자리가 왼쪽, 일의 자리가 오른쪽에 더 있는 선로
  T.Q = [0, 1].map(() => new Uint8Array(n)); const one = new Float32Array(n), l = T.r.l || []; for (let k = 0, z = 0; l.length && k < n; k++) { const d = clamp(k * STEP - EXT, 0, T.r.len - 1); while (z + 2 < l.length && l[z + 2] <= d) z += 2; const c = l[z + 1], i = dir ? n - 1 - k : k; if (c === 100) one[i] = 1; else { const a = c / 10 | 0, b = c % 10; T.Q[0][i] = dir ? b : a; T.Q[1][i] = dir ? a : b; } if (T.F[i] === 1) T.Q[0][i] = T.Q[1][i] = 0; } T.one = one;
  // 옆 선로까지의 실제 거리(T.O[쪽][몇째 - 1], 노선 중심에서 m). 재지 못한 곳은 4.3m 간격. 8m 넘게 떨어진 선로는 노반과 다리가 따로다
  T.O = [0, 1].map(() => Array.from({ length: 8 }, (_, m) => new Float32Array(n).fill(G + GAP * (m + 1))));
  for (const [a0, nl, nr, ...v] of T.r.w || []) { const c = nl + nr, N = v.length / c; for (let k = 0; k < n; k++) { const f = clamp((k * STEP - EXT) / 100 - a0 - .5, -3, N + 2); if (f <= -3 || f >= N + 2) continue; const g = clamp(f, 0, N - 1), i = Math.min(N - 1, Math.floor(g)), j = Math.min(N - 1, i + 1), z = dir ? n - 1 - k : k; for (let q = 0; q < c; q++) { const e = q < nl ? 0 : 1, m = q < nl ? q : q - nl; T.O[dir ? 1 - e : e][m][z] = (v[i * c + q] + (v[j * c + q] - v[i * c + q]) * (g - i)) / 2; } } }
  T.O = T.O.map(O => O.map(o => Float32Array.from(box3(o, 3)))); const off = (e, m, k) => m ? T.O[e][m - 1][k] : G, join = (e, k) => { let m = 0; while (m < T.Q[e][k] && off(e, m + 1, k) - off(e, m, k) <= 8) m++; return m; }; T.join = join; T.B = [0, 1].map(e => { const b = new Float32Array(n).fill(4.6); for (let k = 0; k < n; k++) if (T.Q[e][k]) b[k] = off(e, T.Q[e][k], k) + 2.6; return b; });
  // 경부선 가산디지털단지~직산은 네 줄이다: 바깥 두 줄이 1호선, 가운데 두 줄이 KTX와 일반열차. T.ex: 1호선 두 선로가 평소보다 더 벌어진 거리
  T.ex = new Float32Array(n); if (T.r.k === '1' || T.r.main) { const Z = T.all.filter(s => QUAD.has(s.n)), g = Z.find(s => s.n === '가산디지털단지'); if (g) { const z = Z.reduce((a, b) => Math.abs(b.d - g.d) > Math.abs(a.d - g.d) ? b : a), w = z.d > g.d ? 1 : -1, last = z.n === '직산' ? 700 : 350, a = g.d - w * 450, b = z.d + w * last, lo = Math.min(a, b), hi = Math.max(a, b); for (let k = 0; k < n; k++) { const d = k * STEP - EXT; if (d < lo || d > hi || T.F[k] === 1) continue; if (T.r.main) { T.Q[0][k] = T.Q[1][k] = 1; T.O[0][0][k] = T.O[1][0][k] = G + GAP; for (const e of [0, 1]) T.B[e][k] = G + GAP + 2.6; } else { const u = clamp(Math.min(d - lo, hi - d) / 180, 0, 1), x = GAP * u * u * (3 - 2 * u); T.ex[k] = x; T.Q[0][k] = T.Q[1][k] = 0; T.K[k] = G + x; for (const e of [0, 1]) { T.E[e][k] = 4.6 + x; T.V[e][k] = G + x; T.B[e][k] = 4.6 + x; } } } } }
  T.all.forEach((s, i) => { const tun = Fat(T, s.d) === 1, far = tun ? 9.6 : G + 5.82; let y = s.y || 'oo'; /* '-': 바로 옆에 승강장이 없다 */ if (dir) y = [...y].reverse().join(''); const a = y.indexOf('o'), b = y.lastIndexOf('o'), mid = y.slice(a + 1, b); s.one = a === b ? y.includes('P') && y[0] === 'P' ? -1 : 1 : 0; /* 외길 역은 승강장이 한쪽뿐이다 */ s.isl = mid.includes('P'); s.mid = s.isl ? 0 : mid.length; s.ctr = s.isl && mid.includes('t') ? 1.72 : 0; s.md = null; if (/t/.test(mid) && /P/.test(mid) && mid.length % 2 === 0) { /* 두 선로 사이에 다른 선로와 승강장이 더 있는 역: 가운데에서 바깥으로 차례로 놓는다 */ const q = [...mid.slice(mid.length / 2)], A = []; let x = 0, p = 0; q.forEach((c, j) => { if (c === 't') { x = !j ? G : x + (p ? 1.62 : GAP); A.push({ t: x }); p = 0; } else { const a0 = x + 1.62, half = j === q.length - 1; A.push({ P: 1, a: a0, b: a0 + (half ? 4.2 : YW), mh: half }); x = a0 + YW; p = 1; } }); s.md = A; s.isl = !!p; s.mid = 0; s.ctr = p ? x + 1.62 - far + G : 0; s.mg = p ? 0 : x + GAP; } // ctr: 두 승강장 사이로 선로가 하나 더 지난다
   
    const gp = Math.min(i ? s.d - T.all[i - 1].d : 1e4, i < T.all.length - 1 ? T.all[i + 1].d - s.d : 1e4); let tn = 1e4; if (!tun) for (const e of [-1, 1]) for (let z = 0; z < 430; z += STEP) if (Fat(T, s.d + e * (s.half + z)) === 1) { tn = Math.min(tn, z - 5); break; } s.ramp = clamp(Math.min((gp - 2 * s.half) / 2 - 12, tn), 30, 420); // 옆 선로는 다음 역이나 터널에 닿기 전에 모인다
    s.g = s.mg || (s.isl ? far - G + s.ctr : G + s.mid * GAP / 2); if (s.one) s.g = 0; s.h = s.isl ? -far - s.ctr : s.g - G;
    const cap = Math.min(tun ? 27 : 46, s.ramp * .4 + 6) + (s.md ? s.g - G : 0); s.x = [-1, 1].map(e => { const off1 = s.one && e !== s.one; let x = off1 ? 0 : s.isl ? s.g : far + s.h, on = !s.isl && !off1, W = s.isl ? s.g + (tun ? 2.5 : 4.2) : far + s.h, V = s.g; const R = [], q = e < 0 ? [...y.slice(0, a)].reverse() : [...y.slice(b + 1)], bare = q[0] === '-'; if (bare) { q.shift(); on = false; x = s.g; W = s.g + 2.6; if (q[0] === 'P') x += 3.5; } // on: 바로 앞이 승강장
      for (let j = 0; j < q.length; j++) { const c = q[j]; if (c === 'P' && on) continue; if (c === 't') { const half = on && !R.length ? (tun ? 3.6 : 4.2) : 0, X = x + (on ? half + 1.62 : GAP); if (X > cap) break; if (half) R.push({ P: 1, a: x, b: x + half, h: 1 }); R.push({ t: X }); x = X; on = false; W = X + (tun ? 2.5 : 4.2); V = X; } else { const A = x + 1.62, more = q.slice(j + 1).includes('t'), w = more ? YW : YW * .6; if (A + w > cap + 6) break; R.push({ P: 1, a: A, b: A + w, end: !more }); x = A + w; on = true; W = x; } }
      if (s.one && !R.some(r => r.t)) { R.length = 0; V = 0; if (off1) W = 3; } return { R, W, V, bare }; }); platLow(T, s);
    const L = Math.max(tn < 60 ? 30 : 60, Math.min(s.ramp, Math.max(s.x[0].V, s.x[1].V) * 9)); s.L = L; const lo = Math.max(0, Math.floor((s.d - s.half - L + EXT) / STEP)), hi = Math.min(n - 1, Math.ceil((s.d + s.half + L + EXT) / STEP));
    s.lo = lo; s.hi = hi; for (let k = lo; k <= hi; k++) { const u = rampAt(T, s, k * STEP - EXT); one[k] = s.one ? 1 : 0; if (!s.one) T.K[k] += (s.g - G - T.ex[k]) * u; for (const e of [0, 1]) if (u > .999) T.E[e][k] = Math.max(T.E[e][k], s.one ? 5 : 0, s.x[e].W); } });
  T.near = d => T.all.some(s => Math.abs(d - s.d) < s.half + s.L - 1);
  // 한강철교: 용산 쪽은 판형교, 노량진 쪽 628m는 트러스교. T.tr는 트러스가 서는 구간
  { const y = T.all.find(s => s.n === '용산'), r = T.all.find(s => s.n === '노량진'); if (y && r) { let a = null, b = null; for (let d = Math.min(y.d, r.d) + 300; d < Math.max(y.d, r.d) - 100; d += STEP) if (Fat(T, d) >= 2) { a ??= d; b = d; } if (a != null) T.tr = r.d > y.d ? [b - 628, b] : [a, a + 628]; } }
  for (let k = 0; k < n;) { if (!one[k]) { k++; continue; } let j = k; while (j < n && one[j]) j++; if (j - k < 25 && !T.all.some(s => s.one && s.d > k * STEP - EXT && s.d < j * STEP - EXT)) one.fill(0, k, j); k = j; } T.runs1 = []; for (let k = 0; k < n; k++) if (one[k] && !one[k - 1]) { let j = k; while (one[j]) j++; T.runs1.push([k * STEP - EXT, j * STEP - EXT]); }
  if (T.runs1.length) { const w = box3(one, 3); for (let k = 0; k < n; k++) if (w[k] > 0) { const z = Math.min(1, w[k]); T.K[k] -= G * z * (T.K[k] < G + .5 ? 1 : 0); for (const e of [0, 1]) if (T.E[e][k] < 5) T.E[e][k] = Math.min(T.E[e][k], 4.6 - 1.6 * z); } }
  // 4호선: 서울 구간은 오른쪽, 선바위부터 오이도까지(과천선·안산선)는 왼쪽 통행이다. 남태령과 선바위 사이 지하에서 두 선로가 엇갈린다
  const na = T.all.find(s => s.n === '남태령'), sb = T.all.find(s => s.n === '선바위'); if (T.r.k === '4' && sb) { if (!na) T.s0 = -1; else { const c = Math.round(((na.d + sb.d) / 2 + EXT) / STEP); T.xc = c * STEP - EXT; if (sb.d < na.d) T.s0 = -1; for (let k = 0; k < n; k++) { const z = clamp(Math.abs(k - c) * STEP / 110, 0, 1); T.K[k] *= z * z * (3 - 2 * z); } } }
  sideTracks(T); }
// 옆 선로를 하나하나 끝까지 이어서 만든다. T.S[쪽] = [{ a 첫 칸, x 칸마다 노선 중심에서의 거리 }], T.sl[쪽][칸] = 그 칸을 지나는 선로들의 거리(가까운 것부터)
// 50m마다의 줄(지도에서 잰 T.O)과 역 안의 줄(s.x)을 차례로 짝지어 잇고, 새로 생기거나 없어지는 선로는 분기기처럼 이웃 선로에서 갈라지고 합쳐진다
function sideTracks(T) {
  const n = T.n, F = T.F, G = T.g2, near = new Uint8Array(n), sm = u => u * u * (3 - 2 * u); for (const s of T.all) for (let k = Math.max(0, s.lo); k <= Math.min(n - 1, s.hi); k++) near[k] = 1;
  T.S = [0, 1].map(e => { const cols = [], all = []; let live = [], pk = -1;
    for (const s of T.all) { const L = s.x[e].R.filter(r => r.t).map(r => r.t), z = s.half + 4; cols.push({ k: clamp(Math.floor((s.d - z + EXT) / STEP), 0, n - 1), L, st: 1 }, { k: clamp(Math.ceil((s.d + z + EXT) / STEP), 0, n - 1), L, st: 2 }); }
    for (let k = 0; k < n; k++) if (!near[k] && (k % 5 === 0 || k === n - 1 || near[k - 1] || near[k + 1])) cols.push({ k, L: F[k] === 1 ? [] : Array.from({ length: T.Q[e][k] }, (_, m) => T.O[e][m][k]), tn: F[k] === 1 }); cols.sort((a, b) => a.k - b.k || (a.st || 0) - (b.st || 0));
    for (const c of cols) { if (c.k <= pk) { if (pk < 0) pk = c.k; else continue; } const X = live.map(t => t.x[t.x.length - 1]), Y = c.L, dk = c.k - pk, pen = Math.max(3.2, Math.min(11, dk * .4)), I = X.length, J = Y.length, W = Array.from({ length: I + 1 }, () => new Float64Array(J + 1)); // 차례를 지키는 짝짓기
      for (let i = 0; i <= I; i++) for (let j = 0; j <= J; j++) W[i][j] = !i && !j ? 0 : Math.min(i ? W[i - 1][j] + pen : 1e9, j ? W[i][j - 1] + pen : 1e9, i && j ? W[i - 1][j - 1] + Math.abs(X[i - 1] - Y[j - 1]) : 1e9); const next = []; let i = I, j = J;
      while (i || j) { if (i && j && Math.abs(W[i][j] - W[i - 1][j - 1] - Math.abs(X[i - 1] - Y[j - 1])) < 1e-7) { const t = live[i - 1], p = X[i - 1]; for (let q = 1; q <= dk; q++) t.x.push(p + (Y[j - 1] - p) * (dk > 6 ? sm(q / dk) : q / dk)); next.unshift(t); i--; j--; } else if (j && Math.abs(W[i][j] - W[i][j - 1] - pen) < 1e-7) { const t = { a: c.k, x: [Y[j - 1]], st: c.st }; all.push(t); next.unshift(t); j--; } else i--; }
      live = next; if (c.st) for (const t of live) t.st = 1; pk = c.k; }
    const end = t => t.a + t.x.length - 1; let S = all.sort((p, q) => p.a - q.a); // 잠깐 끊긴 같은 선로는 잇는다
    for (const t of S) { if (t.gone) continue; for (let z = 1; z;) { z = 0; const k = end(t), v = t.x[t.x.length - 1], q = S.filter(q => !q.gone && q !== t && q.a > k && q.a - k <= 30 && Math.abs(q.x[0] - v) < 3.6).sort((p, q) => p.a - q.a)[0]; if (q) { let ok = 1; for (let i = k; i <= q.a; i++) if (F[i] === 1) ok = 0; if (ok) { const m = q.a - k; for (let i = 1; i < m; i++) t.x.push(v + (q.x[0] - v) * i / m); t.x.push(...q.x); t.st = t.st || q.st; q.gone = 1; z = 1; } } } }
    S = S.filter(t => !t.gone && (t.st || t.x.length >= 16)); const raw = S.map(t => ({ a: t.a, b: end(t), x: t.x.slice() })), val = (r, k) => r ? r.x[k - r.a] : T.K[k];
    for (const s of [1, -1]) { const ev = i => s > 0 ? raw[i].x[raw[i].x.length - 1] : raw[i].x[0]; for (const i of S.map((_, i) => i).sort((p, q) => ev(p) - ev(q))) { const t = S[i], k0 = s > 0 ? raw[i].b : raw[i].a, v = s > 0 ? raw[i].x[raw[i].x.length - 1] : raw[i].x[0]; if (k0 < 4 || k0 > n - 5) continue; // 끝: 이웃 선로로 합친다
        const pick = (len, dir) => { let g = null, w = 1e9; for (const r of [null, ...raw]) { if (r === raw[i]) continue; const k1 = k0 + dir * len; if (r && (r.a > Math.min(k0, k1) || r.b < Math.max(k0, k1))) continue; const z = Math.abs(val(r, k0) - v); if (z < w - .01) { w = z; g = r; } } return [g, w]; };
        let room = 0; while (room < 42 && F[k0 + s * (room + 1)] !== 1 && k0 + s * (room + 1) > 1 && k0 + s * (room + 1) < n - 2) room++; // 터널 앞에서는 안쪽으로 당겨 합친다
        let len = 8, tg = null; for (let q = 0; q < 3; q++) { const [g, w] = pick(len, s); tg = g; len = clamp(Math.ceil(w * .85), 6, 42); } tg = pick(len, s)[0];
        if (room >= len) { const add = []; for (let q = 1; q <= len; q++) add.push(v + (val(tg, k0 + s * q) - v) * sm(q / len)); if (s > 0) t.x.push(...add); else { t.x.unshift(...add.reverse()); t.a -= len; } }
        else { len = Math.min(len, t.x.length - 1); const o = k0 - t.a, lo = Math.min(k0, k0 - s * len), hi = Math.max(k0, k0 - s * len); let g = null, w = v - T.K[k0]; for (const r of S) if (r !== t && r.a <= lo && end(r) >= hi) { const z = v - r.x[k0 - r.a]; if (z > -.6 && r.x[k0 - s * len - r.a] < t.x[o - s * len] && z < w) { w = z; g = r; } } /* 안쪽 선로는 이미 자리를 잡았다 */ for (let q = 0; q <= len; q++) { const k = k0 - s * q; t.x[o - s * q] += ((g ? g.x[k - g.a] : T.K[k]) - t.x[o - s * q]) * sm(1 - q / len); } } } }
    // 마지막 확인: 아직 떠 있는 끝은 가장 가까운 선로에 다시 붙이고, 그래도 안 되면 그 선로를 뺀다
    const val2 = (r, k) => r ? r.x[k - r.a] : T.K[k], nb = (t, k, v) => { let g = null, w = Math.abs(v - T.K[k]); for (const r of S) if (r !== t && r.a <= k && end(r) >= k) { const z = Math.abs(r.x[k - r.a] - v); if (z < w) { w = z; g = r; } } return [g, w]; };
    for (let round = 0; round < 12; round++) { let bad = 0; for (const t of S.slice()) for (const s of [1, -1]) { const k0 = s > 0 ? end(t) : t.a; if (k0 < 5 || k0 > n - 6 || !S.includes(t)) continue; const o = k0 - t.a, v = t.x[o], [g, w] = nb(t, k0, v); if (w <= .5) continue; bad++; const len = clamp(Math.ceil(w * 1.2), 8, 42);
        if (round > 7 || t.x.length < len * 2 || g && (s > 0 ? g.a > k0 - len : end(g) < k0 + len)) { S.splice(S.indexOf(t), 1); continue; }
        const dv = val2(g, k0) - v; for (let q = 0; q <= len; q++) t.x[o - s * q] += dv * sm(1 - q / len); } if (!bad) break; }
    for (const t of S) { const x = t.x, m = x.length; t.x = Float32Array.from(x, (v, i) => i < 1 || i > m - 2 ? v : (x[i - 1] + 2 * v + x[i + 1]) / 4); } return S; });
  T.sl = T.S.map(S => { const o = Array.from({ length: n }, () => []); for (const t of S) t.x.forEach((v, i) => o[t.a + i] && o[t.a + i].push(v)); for (const l of o) l.sort((a, b) => a - b); return o; });
  for (const e of [0, 1]) for (let k = 0; k < n; k++) { const l = T.sl[e][k]; let v = T.K[k]; for (const x of l) { if (x - v > 8 && !near[k]) break; v = Math.max(v, x); } T.V[e][k] = v; if (v > T.K[k] + .3) T.E[e][k] = Math.max(T.E[e][k], v + 2.4); else if (T.K[k] > G + .5) T.E[e][k] = Math.max(T.E[e][k], v + 2.4); T.B[e][k] = Math.max(4.6, T.E[e][k], l.length ? l[l.length - 1] + 2.6 : 0); } // V 이어진 노반의 가장 바깥 선로, E 구조물 끝, B 풍경이 비켜 줄 폭
}
function rampAt(T, s, d) { const z = clamp((Math.abs(d - s.d) - s.half - 4) / (s.L - 4), 0, 1); return 1 - z * z * (3 - 2 * z); }
const arr = (A, d) => { const f = clamp((d + EXT) / STEP, 0, A.length - 1.001), i = Math.floor(f); return A[i] + (A[i + 1] - A[i]) * (f - i); };
// 왼쪽으로 달리는 노선(한국철도와 공항철도, 신분당선). 나머지 지하철과 경전철은 오른쪽으로 달린다
const LEFT = new Set(['1', '경의·중앙', '공항철도', '수인·분당', '신분당', '경춘', '경강', '서해', 'GTX-A']);
const TK = (T, d) => arr(T.K, d); // 노선 중심에서 우리 선로까지
const oppAt = (T, i, hd) => { // 단선에서는 마주 오는 열차가 앞 역에서 기다렸다가 우리가 지나간 뒤에 떠난다
  const H = D.opp || (D.opp = {}); if (!T.runs1.length) return hd; if (H[i] != null) { if (D.d - D.sp.L > H[i] + D.sp.L * 1.6 + 200) { delete H[i]; return -9e3; } return H[i]; } if (hd < D.d - D.sp.L) return T.runs1.some(([a, b]) => hd > a - 60 && hd < b && D.d - D.sp.L - 900 < b) ? -9e3 : hd; const r = T.runs1.find(([a, b]) => b > D.d && a < hd + D.sp.L); if (!r) return hd; const s = T.all.find(s => s.d > r[1] - 5 || s.d + s.half > hd && s.d > D.d && s.d > r[0]); if (!s) return -9e3; return H[i] = s.d - D.sp.L / 2; };
const LX = (T, d, l) => { const s = stationAt(T, d); return Math.abs(d - s.d) < s.half + 12 ? l + Math.sign(l) * s.h : l; };
const hAt = (T, d) => T.xc != null && d > T.xc ? -T.s0 : T.s0, OT = (T, d) => hAt(T, d) * TK(T, d); // 통행 방향(1 오른쪽, -1 왼쪽), 노선 중심에서 우리 선로까지(부호 있음)
const sideAt = (T, s) => !s ? T.s0 : s.one || (s.isl ? -1 : 1) * hAt(T, s.d); // 그 역에서 문이 열리는 쪽
const Fat = (T, d) => T.F[clamp(Math.round((d + EXT) / STEP), 0, T.n - 1)];
const xAt = (T, d, m = 0, low = 0) => T.xs.find(c => Math.abs(d - c.d) < c.w / 2 + m && (!low || c.k < 4)); // 그 자리의 철교, 고가도로
const limAt = (T, d) => T.L[clamp(Math.floor((d + EXT) / STEP), 0, T.n - 1)];

// ---------- 소리 ----------
const Snd = { vs: [],
  on: true, start() { if (this.c) return this.c.resume(); try { const c = this.c = new (window.AudioContext || webkitAudioContext)(); const m = this.m = c.createGain(); m.gain.value = this.on ? .5 : 0; m.connect(c.destination);
    const nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), q = nb.getChannelData(0); let l = 0; for (let i = 0; i < q.length; i++) q[i] = l = l * .96 + (Math.random() * 2 - 1) * .3; const s = c.createBufferSource(); s.buffer = nb; s.loop = true; this.nf = c.createBiquadFilter(); this.nf.type = 'lowpass'; this.ng = c.createGain(); this.ng.gain.value = 0; s.connect(this.nf); this.nf.connect(this.ng); this.ng.connect(m); s.start();
    this.o = c.createOscillator(); this.o.type = 'sawtooth'; this.of = c.createBiquadFilter(); this.of.type = 'bandpass'; this.of.Q.value = 1.2; this.og = c.createGain(); this.og.gain.value = 0; this.o.connect(this.of); this.of.connect(this.og); this.og.connect(m); this.o.start();
    this.o2 = c.createOscillator(); this.o2.type = 'square'; this.o2.connect(this.of); this.o2.start(); // 제동 마찰음, 송풍, 빗소리, 터널 울림
    const loopN = (type, f, q) => { const a = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); a.buffer = this.white = this.white || (() => { const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), z = b.getChannelData(0); for (let i = 0; i < z.length; i++) z[i] = Math.random() * 2 - 1; return b; })(); a.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.value = 0; a.connect(fl); fl.connect(g); g.connect(m); a.start(); return g; }; this.sq = loopN('bandpass', 2900, 5); this.fan = loopN('lowpass', 420, .5); this.fan.gain.value = .035; this.rn = loopN('highpass', 2600, .4); this.wind = loopN('bandpass', 700, .6);
    const ir = c.createBuffer(2, c.sampleRate * .7, c.sampleRate); for (let k = 0; k < 2; k++) { const z = ir.getChannelData(k); for (let i = 0; i < z.length; i++) z[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / z.length, 3.2); } const cv = this.conv = c.createConvolver(); cv.buffer = ir; this.rev = c.createGain(); this.rev.gain.value = 0; this.ng.connect(cv); this.og.connect(cv); cv.connect(this.rev); this.rev.connect(m); } catch (e) { this.c = null; } },
  tone(f, t, d, type = 'sine', g = .25) { if (!this.c) return; const c = this.c, o = c.createOscillator(), a = c.createGain(), s = c.currentTime + t; o.type = type; o.frequency.value = f; a.gain.setValueAtTime(0, s); a.gain.linearRampToValueAtTime(g, s + .02); a.gain.setValueAtTime(g, s + d * .7); a.gain.linearRampToValueAtTime(0, s + d); o.connect(a); a.connect(this.m); o.start(s); o.stop(s + d + .05); },
  warn() { this.tone(1250, 0, .12, 'square', .09); }, horn(main) { (main ? [311, 370] : [349, 440]).forEach(f => this.tone(f, 0, 1.1, 'sawtooth', .16)); },
  // 안내 방송: 녹음해 둔 문장을 이어서 튼다. 녹음이 없으면 기기의 음성 읽기를 쓴다
  vox(k, raw) { const id = raw ? k : [...k].map(c => c.codePointAt(0).toString(16)).join('-'); this.vp = this.vp || {}; return this.vp[id] = this.vp[id] || new Promise(ok => { const s = document.createElement('script'); s.src = `voice/b/${id}.js`; s.onload = () => ok(1); s.onerror = () => { delete this.vp[id]; s.remove(); ok(0); }; document.head.appendChild(s); }); },
  speaker() { // 객실 천장 스피커: 낮은 소리를 덜고, 말소리 대역을 살리고, 짧게 울린다
    const c = this.c, F = (t, f, q, g) => { const a = c.createBiquadFilter(); a.type = t; a.frequency.value = f; a.Q.value = q; if (g) a.gain.value = g; return a; }, i = c.createGain(), h = F('highpass', 210, .6), p = F('peaking', 2600, .8, 3.5), l = F('lowpass', 8200, .6), cp = c.createDynamicsCompressor(), o = c.createGain(), dl = c.createDelay(.1), w = c.createGain(), fb = c.createGain(); i.gain.value = 1.9; cp.threshold.value = -20; cp.ratio.value = 3; dl.delayTime.value = .031; w.gain.value = .07; fb.gain.value = .15;
    i.connect(h); h.connect(p); p.connect(l); l.connect(cp); cp.connect(o); o.connect(this.m); cp.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(w); w.connect(this.m); return i; },
  hush() { this.vn = (this.vn || 0) + 1; (this.vs || []).forEach(a => { try { a.stop(); } catch (e) {} }); this.vs = []; if (window.speechSynthesis) speechSynthesis.cancel(); },
  async say(q, k, pre) { // pre: 먼저 울릴 알림음 이름이나 기다릴 시간(초)
    this.hush(); if (!this.on) return; const me = this.vn; await Promise.all([this.vox('all'), this.vox(k), q.some(t => /^L:/.test(t) || BYE.includes(t) || t === LASTOUT) ? this.vox('last', 1) : 0]); if (me !== this.vn) return; const V = window.VOX || {}, c = this.c; q = q.flatMap(t => { if (!/^L:/.test(t)) return [t]; const b = t.slice(2), h = b[0] === '이' ? 'L:S' : 'L:M'; return V[h] && V[b] && (window.LCUT || {})[b] != null ? [h, b + '\n'] : [lastSay(t)]; }); /* 종착역: 앞마디를 바꾸고 역 이름은 있던 녹음을 잘라 잇는다 */ const has = t => V[t.trim()]; q = q.filter(t => has(t) || !/^E[NM]:/.test(t)); const lead = () => pre > 0 ? pre : pre && this[pre]() || 0; if (!c || !q.every(has)) { const w = lead(); return setTimeout(() => me === this.vn && this.tts(q.filter(t => !/^E[NM]:/.test(t)).join(' ')), w * 1000); }
    try { const B = await Promise.all(q.map(t => { const s = atob(has(t)), u = new Uint8Array(s.length); for (let i = 0; i < u.length; i++) u[i] = s.charCodeAt(i); return new Promise((y, n) => c.decodeAudioData(u.buffer, y, n)); })); if (me !== this.vn) return; let at = c.currentTime + .05 + lead(); const pa = this.pa || (this.pa = this.speaker()); B.forEach((b, i) => { const a = c.createBufferSource(), o = /\n$/.test(q[i]) ? LCUT[q[i].trim()] : 0; a.buffer = b; a.connect(pa); a.start(at, o); at += b.duration - o + (/^L:/.test(q[i]) ? .12 : .5); this.vs.push(a); }); this.vt = at; } catch (e) { this.tts(q.filter(t => !/^E[NM]:/.test(t)).join(' ')); } },
  tts(t) { if (!this.on || !window.speechSynthesis) return; try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = 'ko-KR'; u.rate = 1.02; speechSynthesis.speak(u); } catch (e) {} },
  setRain(w) { this.wet = w ? .05 : 0; },
  burst(f, g, len, q = 1, at = 0) { if (!this.c) return; const c = this.c, a = c.createBufferSource(), fl = c.createBiquadFilter(), e = c.createGain(), t = c.currentTime + at; a.buffer = this.white; fl.type = 'bandpass'; fl.frequency.value = f; fl.Q.value = q; e.gain.setValueAtTime(g, t); e.gain.exponentialRampToValueAtTime(.0005, t + len); a.connect(fl); fl.connect(e); e.connect(this.m); if (this.rev) e.connect(this.rev); a.start(t, Math.random()); a.stop(t + len); },
  radio() { if (!this.c) return; for (const [t, f] of [[0, 1500], [.13, 1900]]) { const o = this.c.createOscillator(), g = this.c.createGain(), z = this.c.currentTime + t; o.frequency.value = f; g.gain.setValueAtTime(.09, z); g.gain.exponentialRampToValueAtTime(.001, z + .1); o.connect(g); g.connect(this.m); o.start(z); o.stop(z + .11); } this.burst(1700, .1, .35, .7, .27); }, // 무전기
  air() { this.burst(3400, .3, .9, .5); this.burst(1800, .14, .5, .6, .5); },
  mute(b) { this.on = !b; if (this.m) this.m.gain.value = b ? 0 : .5; if (b) this.hush(); }, stop() { if (this.c) this.c.suspend(); this.hush(); }
};

document.addEventListener('visibilitychange', () => { if (Snd.c) document.hidden ? Snd.c.suspend() : D && D.hold !== 'pause' && Snd.c.resume(); if (document.hidden && D && !D.lesson) pauseOn(1); }); // 화면을 벗어나면 마지막 소리가 이어지지 않게 멈춘다
// ---------- 운행 ----------
let threeP; const loadThree = () => threeP || (threeP = new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'three.min.js'; s.onload = ok; s.onerror = () => { threeP = null; no(new Error('three')); }; document.head.append(s); }));
async function startDrive({ r, dir, from, to, clock, auto = false, trip = r.tt[dir], wx = 'clear', lesson = false, mi = null, res = null, form = null, evm = null, wk = null }) {
  $('#wait').hidden = false; const pct = f => { $('#wait b').textContent = Math.round(f * 100) + '%'; }; pct(0); await Promise.all([loadThree(), loadAssets(pct)]); await new Promise(q => setTimeout(q, 30)); await (document.fonts ? document.fonts.load('700 20px "IBM Plex Sans KR"', '역') : 0);
  $('#drive').hidden = false; $('#modal').hidden = true;
  if (!GLX) initGL();
  { const h = clock / 3600 % 24; GLX.night0 = h < 6.5 || h > 18.3 ? 1 : wx === 'clear' ? 0 : .5; } setForm(r, form); clearWorld(); const T = makeTrack(r, dir, trip); await twStart(T, T.stn[from].d); if (mi) misSlow(T, mi, res ? res.from : from);
  const sp = r.sp; D = { r, dir, T, sp, from, to, i: from, d: T.stn[from].d + sp.L / 2, v: 0, acc: 0, n: -5, st: 'dwell', wait: 8, t: clock, auto, fast: 1, cam: 0, log: [], jerk: 0, over: 0, eb: 0, shown: -1, wx, wk, open: 1, openT: 0, shutT: 0, mt: 0, evm, bank: 0, pitch: 0, mi: mi && { m: mi, res }, wipe: 0, drops: [], warnT: 0, msg: '', msgT: 0, orbit: { a: .5, e: .22, z: 1 } };
  D.big = null; D.pv = null; D.pc = firstCar(); D.car = r.main ? 2 : Math.min(3, sp.cars - 1); D.dash = dashOf(r); { const e = $('#drive').style; e.setProperty('--dk', D.dash.d); e.setProperty('--ac', D.dash.a); e.setProperty('--c', r.c); } $('#drive').dataset.s = D.dash.s; cabFrame(r); $('#tools').classList.remove('open');
  $('#wait').hidden = true; planLeg(); D.dep = D.t + 20; GLX.model = getTrain(r); yardPlan(T); resizeGL(); buildLever(); hud(true); say(`${lineName(r.k)}${trip.exp ? ' 급행' : ''} ${dest(r, dir, trip)} 열차입니다. 출입문을 닫고 출발하세요.${gset.look ? '' : gset.rd === 1 ? ' ' + dkSay() : ' 화면을 옆으로 밀면 운전실을 둘러볼 수 있습니다.'}`, false); Snd.setRain(WX[wx].wet); GLX.dark = undefined; Snd.vox('all'); Snd.vox(r.k);
  $('#lesson').hidden = true; if (!auto && !mi && (lesson || !gset.done)) { D.lesson = {}; if (lesson) gset.on = 1; } D.pip = mi ? false : gset.pip ?? !D.lesson; if (mi) { if (res) { D.from = res.from; D.log = res.log; } misInit(mi); } hud();
  $('#sign').style.setProperty('--c', r.c); D.last = performance.now();
}
function clearWorld() { if (!GLX) return; dropYard(); fltClear(); for (const g of GLX.chunks.values()) dropChunk(g); GLX.chunks.clear(); for (const k in GLX.trains) for (const s of [GLX.trains[k].own, ...GLX.trains[k].other]) s.forEach(o => o.visible = false); }
function dropChunk(g) { GLX.root.remove(g); g.traverse(o => { if (o.isInstancedMesh) o.dispose(); else if (o.geometry) o.geometry.dispose(); }); }
function endDrive() { if (!D) return; D = null; $('#pause').hidden = true; endHold(); Snd.stop(); clearWorld(); $('#drive').hidden = true; resizeMap(); }
const target = () => D.T.stn[D.i + 1].d + D.sp.L / 2;
function planLeg() { // 이 구간의 목표 속도 곡선과 계획 시간
  if (D.i >= D.to) return; const { T, sp } = D, i0 = Math.floor((D.d + EXT) / STEP), S = target(), i1 = Math.ceil((S + EXT) / STEP), n = i1 - i0 + 1, V = new Float64Array(n), b = sp.b * .55; D.p0 = i0;
  for (let k = n - 1; k >= 0; k--) { const l = T.L[Math.min(T.n - 1, i0 + k)] / 3.6 - .8; V[k] = k === n - 1 ? 0 : Math.min(l, Math.sqrt(V[k + 1] ** 2 + 2 * b * STEP)); }
  let v = 0, t = 0; for (let k = 0; k < n - 1; k++) { const nv = Math.min(V[k + 1] || 1, Math.sqrt(v * v + 2 * accel(v, 5) * STEP)); t += STEP / Math.max(1, (v + nv) / 2); v = nv; }
  D.prof = V; D.plan = t * 1.05 + 6;
}
const accel = (v, n) => { const { a, vmax } = D.sp, vb = vmax / 3.6 * .42; return a * n / 5 * (v < vb ? 1 : vb / v * (v > vmax / 3.6 * 1.03 ? 0 : 1)); };
function say(t, voice = true, pre) { /* 자막. 역 안내방송은 소리로만 내보낸다 */ const q = [].concat(t); t = q.filter(s => !/^E[NM]:/.test(s)).join(' '); D.msg = t; D.msgT = Math.max(5, t.length * .11); if (voice) Snd.say(q, D.r.k, pre); }
const BYE = ['두고 내리시는 물건이 없는지 다시 한번 살펴보시기 바랍니다.', '오늘도 저희 열차를 이용해 주셔서 감사합니다. 안녕히 가십시오.'], LASTOUT = '우리 열차의 종착역입니다. 한 분도 빠짐없이 모두 내려 주시기 바랍니다.';
const lastSay = t => t.replace(/^L:이번 역은 /, '이번 역은 우리 열차의 종착역인 ').replace(/^L:우리 열차는 잠시 후 /, '잠시 후 우리 열차의 종착역인 ');
function announce() { // 이번 역, 내리실 문, 갈아타는 곳. 문장마다 녹음 파일(voice/)이 따로 있어 배열로 돌려준다
  const s = D.T.stn[D.i + 1], p = P(D.T, s.d), ds = sideAt(D.T, s), side = ds < 0 ? '왼쪽' : '오른쪽', tr = new Set(); for (const q of STN) if (Math.hypot(q.x - p.x, q.y - p.y) < 420) for (const k of q.lines) if (k !== D.r.k && !isMain(k)) tr.add(lineName(k));
  const last = D.i + 1 >= D.to, w = [...tr].slice(0, 4); return [(last ? 'L:' : '') + (D.r.main ? `우리 열차는 잠시 후 ${s.n}역에 도착하겠습니다.` : `이번 역은 ${s.n}, ${s.n}역입니다.`), `내리실 문은 ${side}입니다.`, ...(!D.r.main && w.length ? [`${w.join(', ')}${/선$/.test(w[w.length - 1]) ? '으로' : ' 노선으로'} 갈아타실 분은 이번 역에서 내리시기 바랍니다.`] : []), ...(last ? BYE : []), `${D.r.main ? 'EM' : 'EN'}:${s.n}`, ...(last ? ['EN:last'] : []), `EN:${ds < 0 ? 'left' : 'right'}`];
}
function doorAction() {
  if (!D) return; const S = D.i < D.to ? target() : 0;
  if (D.st === 'dwell') { if (D.i >= D.to) return finishDrive(); if (trapHeld()) return trapOpen(); if (D.wait > 0) return say(D.ev && D.ev.k === 'fix' && D.ev.st === 'stop' ? '정비 직원이 점검하고 있습니다. 끝날 때까지 기다리세요.' : '승객이 타고 내리는 중입니다.', false); if (fltDoor() || snag()) return; D.st = 'run'; D.dep0 = D.t; D.due = D.dep + D.plan; Snd.door(); Snd.say(['출입문을 닫겠습니다.'], D.r.k, 1); D.shown = -1; say('출입문이 닫혔습니다. 출발하세요.', false); return; }
  if (D.v > .05) return say('열차가 완전히 멈춘 뒤에 열 수 있습니다.', false);
  const e = D.d - S;
  if (Math.abs(e) <= D.sp.tol) return arrive(e);
  if (e > 0 && e < D.sp.L) { D.st = 'back'; D.redo = 1; D.n = 0; return say('정차 위치를 지나쳐 후진으로 맞춥니다.', false); }
  say(e < 0 ? `정차 위치까지 ${Math.abs(e).toFixed(0)}m 남았습니다.` : '출입문을 열 수 없습니다.', false);
}
function arrive(e) {
  const late = D.t - D.due, m = D.r.main, a = Math.abs(e);
  const s1 = clamp(40 * (1 - Math.max(0, a - .3) / D.sp.tol), 0, 40) * (D.redo ? .4 : 1), tl = m ? 60 : 15, s2 = clamp(30 * (1 - (Math.max(0, late < 0 ? -late - 45 - D.plan * .08 : late - tl) / (m ? 400 : 90))), 0, 30), s3 = clamp(30 - D.jerk * 3 - D.over * 1.5 - D.eb * 12, 0, 30);
  D.i++; const ea = evScore(), en = D.evn, sc = clamp(Math.round(s1 + s2 + s3) + ea, 0, 100); D.log.push({ ea, en, over: D.over, n: D.T.stn[D.i].n, e, late, sc, eb: D.eb, redo: D.redo, jerk: D.jerk, auto: D.usedAuto || D.auto }); D.st = 'dwell'; D.n = -5; D.v = 0; D.openT = D.shutT = 0; Snd.air(); D.wait = Math.min(D.sp.dwell, m ? 25 : 15); D.dep = D.t + D.wait + 8; D.jerk = D.over = D.eb = D.redo = 0; D.usedAuto = false; Snd.door(); planLeg();
  say(D.i >= D.to ? `종착역 ${D.T.stn[D.i].n}에 도착했습니다. ${sc}점` : `${D.T.stn[D.i].n} 정차 ${sc}점 · 오차 ${(a * 100).toFixed(0)}cm${en ? ` · ${en} ${ea > 0 ? '+' : ''}${ea}점` : ''}`, false); if (D.i >= D.to) { D.wait = 12; D.fast = 1; setTimeout(() => D && D.st === 'dwell' && D.i >= D.to && Snd.say([LASTOUT], D.r.k, 'ding'), 1600); } /* 종착역: 모두 내릴 시간을 준다 */ if (D.occ) { D.ld = loadNow(); fltPre(); planEvent(); planStop(); planRunners(); eventArrive(); fltArrive(); }
}
const loadNow = () => Math.min(D.r.main ? 1 : 1.25, crowdHour(D.t, D.r) * (.55 + .45 * hubOf(D.T.stn[Math.min(D.i, D.T.stn.length - 1)].n)));
const saveDrive = () => D && { r: D.r.id, dir: D.dir, from: D.i, to: D.to, clock: D.t, idx: D.T.trip.idx, wx: D.wx };
function finishDrive() { const L = D.log, r = D.r, dir = D.dir, o = { trip: D.T.trip, wx: D.wx }, mi = D.mi; endDrive(); mi ? misResult(r, L, mi) : showResult(r, dir, L, o); }
function step(dt) {
  const { sp, T } = D; D.t += dt; D.mt += dt; if (D.mi) misStep(dt);
  if (D.st === 'run' && !(D.i - D.hud < (D.r.main ? 3 : 6)) && D.v > 7 && D.i < D.to && D.fast <= 2 && !(D.ev && D.ev.st !== 'done') && !D.rd && target() - D.d > (D.r.main ? 4500 : 560) && !(Snd.c && Snd.vt > Snd.c.currentTime)) { D.hud = D.i; Snd.depart(); } /* 출발한 뒤 행선지 방송: 처음 한 번, 그 뒤로는 지하철 여섯 역, 기차 세 역마다 */
  if (D.st === 'dwell') { D.wait -= dt; D.v = 0; if (D.hur !== D.i && D.i < D.to && D.fast <= 2 && !(D.ev && D.ev.st !== 'done') && !D.trap && (D.i === D.from || D.r.main) && (D.i === D.from ? D.t >= D.dep - 18.5 : D.wait <= 6) && !(Snd.c && Snd.vt > Snd.c.currentTime)) { D.hur = D.i; Snd.plat(); } /* 출발 전 승강장 방송 */ if (D.auto && D.wait <= 0) { if (D.i >= D.to) return finishDrive(); if (D.t >= D.dep - 3) doorAction(); } return; }
  const S = target(), rem = S - D.d;
  if (D.st === 'back') { D.d -= Math.min(4, Math.max(.15, -rem * .4)) * dt; if (D.d <= S + .2) { D.st = 'run'; arrive(D.d - S); } return; }
  let want;
  if (D.auto) D.usedAuto = true; if (D.auto && !D.eb1) { const k = (D.d + EXT) / STEP - D.p0, i = clamp(Math.floor(k), 0, D.prof.length - 2), bb = sp.b * .55, near = Math.sqrt(Math.max(0, 2 * bb * (rem - .02))), look = D.prof[Math.min(D.prof.length - 1, i + 1 + Math.floor(D.v * .4 / STEP))], vt = Math.min(rem < 1200 ? near : 999, D.prof[i], look + (rem < 100 ? 99 : 0)), next = D.prof[i + 1];
    want = clamp((vt - D.v) * 1.1 - (vt < D.prof[i] - .01 || rem < 60 || next < D.prof[i] - .01 ? bb : 0), -sp.b * (D.v * D.v / (2 * Math.max(.5, rem)) > sp.b * .9 ? 1.35 : 1) /* 늦게 켜서 모자라면 비상 제동만큼 세게 */, accel(D.v, 5)); if (rem < .8 && D.v < 1 && D.v > .02) want = -D.v * D.v / (2 * Math.max(.01, rem)); /* 마지막 걸음은 정지선에서 꼭 0이 되게 줄인다 */
    D.n = want > .03 ? clamp(Math.ceil(want / Math.max(.02, accel(D.v, 5)) * 5), 1, 5) : want < -.03 ? -clamp(Math.ceil(-want / sp.b * 7), 1, 7) : 0;
    if (D.v < (rem < .05 ? .12 : .02) && rem < .3) { D.v = 0; return doorAction(); } if (D.v < .05 && rem >= .3) want = Math.max(want, .12);
  } else { const n = D.eb1 ? -8 : D.n; want = n > 0 ? accel(D.v, n) : n === 0 ? 0 : (n === -8 ? -sp.b * 1.35 : sp.b * n / 7) * (WX[D.wx].brake || 1) * (D.mi && D.mi.m.brk || 1); want -= .004 + D.v * D.v * 6e-6; } want = fltDrive(want);
  const pa = D.acc, lag = D.auto && !D.eb1 ? .25 : .55; D.acc += (want - D.acc) * Math.min(1, dt / lag);
  const nv = D.v + D.acc * dt; if (nv <= 0) { if (D.v > .15 || D.v > 0 && Math.abs(D.acc) > .55) D.jerk += Math.abs(D.acc) > .6 ? .8 : 0; D.v = 0; D.acc = 0; if (D.eb1) { D.eb1 = false; D.n = -7; } } else D.v = nv; D.d += D.v * dt;
  if (Math.abs(D.acc - pa) / dt > 1.1 && !D.auto) D.jerk += dt * 1.2;
  // 과속 감시
  const lim = limAt(T, D.d), k = D.v * 3.6; D.lim = lim; if (k <= lim + 2) D.ebr = 0; if (!D.auto && k > lim + 2) { D.over += dt; if ((D.warnT -= dt) < 0) { Snd.warn(); D.warnT = .5; } if (k > lim + 12 && !D.eb1 && !(D.ebr && D.n < -2)) { D.eb1 = true; D.ebT = performance.now(); D.eb++; say('과속으로 비상 제동이 걸렸습니다.', false); } }
  const dist = r => r < (D.r.main ? 2500 : D.i + 1 >= D.to ? 500 : 350); if (D.shown !== D.i && dist(rem)) { D.shown = D.i; const t = announce(), hub = !D.r.main && t.some(s => /갈아타실/.test(s)); const pl = '지금 열차가 들어오고 있습니다. 한 걸음 물러서 주시기 바랍니다.'; if (D.cam === 3 && window.VOX && VOX[pl]) Snd.say([pl], D.r.k, 'coming'); else Snd.say(t, D.r.k, hub ? 'transfer' : 'chime'); }
  if (rem < -sp.L) { D.log.push({ n: T.stn[D.i + 1].n, e: null, late: 0, sc: 0 }); D.i++; if (D.i >= D.to) return finishDrive(); say(`${T.stn[D.i].n}을 통과해 버렸습니다. 0점`, false); D.due = D.t + 60; planLeg(); D.due = D.t + D.plan; }
}
function frame(now) {
  if (!D) return; let el = Math.min(.1, (now - D.last) / 1000); D.last = now; if (D.hold === 'pause') el = 0;
  if (D.fast > 1 && !D.auto && D.i < D.to && (D.st !== 'run' || target() - D.d < (D.r.main ? 5000 : 500))) D.fast = 1;
  let q = D.hold ? 0 : el * (D.auto || D.st === 'run' ? D.fast : 1); while (q > 0 && D) { const h = Math.min(.05, q); step(h); q -= h; } if (!D) return;
  D.msgT -= el; if (D.msgT < 0) D.msg = '';
  camStep(el); radioTick(el); pipTick(el); render(el); if (D.dq) paintDash(el); if ((D.hc = (D.hc || 0) + 1) % 4 === 0) hud(); Snd.run(D.hold ? 0 : D.v, D.n > 0 && !(D.fx && !D.fx.pw) || D.n < 0 && D.v > 3, D.r.main, Fat(D.T, D.d) === 1, D.acc, D.d);
}
function render(el) {
  let nr = .3; const { T } = D, X = GLX, W = WX[D.wx], camD = D.cam === 0 ? D.d : D.cam === 1 ? D.d - 8 : D.cam === 2 ? Math.floor(D.d / 260) * 260 + 190 : D.cam >= 4 ? D.d - (D.car + .5) * X_cl() : platPos(), tun = Fat(T, D.d) === 1, camTun = Fat(T, camD) === 1, og = P(T, D.cam === 3 ? camD : D.d); D.vd = camD; D.tunC = camTun; UN.uT.value = (UN.uT.value + el) % 7200;
  // 청크
  const rv = D.pv ?? D.cam, cz = D.pv != null ? D.pz : D.pz = rv === 3 ? camD : D.d, c0 = Math.floor((cz - (rv || D.pip ? 400 : 120)) / CH), c1 = Math.floor((cz + ((X.dark > .9 && (rv === 0 || rv === 3)) ? 700 : Math.min(1400, W.fog + 50))) / CH); let made = 0;
  for (const [i, g] of X.chunks) if (i < c0 - 1 || i > c1 + 2) { dropChunk(g); X.chunks.delete(i); }
  const lo = Math.ceil((-EXT + 100) / CH), hi = Math.floor((T.len + EXT - 200) / CH);
  for (let i = Math.max(lo, c0); i <= Math.min(hi, c1); i++) if (!X.chunks.has(i) && (made < 1 || X.chunks.size < 6 || i < cz / CH + 3)) { const g = buildChunk(T, i); X.root.add(g); X.chunks.set(i, g); made++; X.sigDirty = 1; }
  twStep(T, cz); if (T.tw && (X.twc = (X.twc || 0) + 1) % 30 === 0) { twWant(T, cz); for (const [i, g] of X.chunks) if (!g.userData.tw && i * CH > cz + 150 && twReady(T, i, 1)) { dropChunk(g); X.chunks.delete(i); break; } }
  for (const g of X.chunks.values()) g.position.set(g.userData.x - og.x, 0, -(g.userData.y - og.y));
  for (const [i, g] of X.chunks) { const z = Math.abs((i + .5) * CH - camD) - 50, lv = z < [30, 60, 90][X.q], tv = z < [60, 120, 220][X.q], u = g.userData; if (u.lv === lv && u.tv === tv) continue; u.lv = lv; u.tv = tv; for (const o of g.children) { if (o.userData.sl) o.geometry = lv ? X.sleeper : X.sleeper0; else if (o.userData.tu) o.visible = tv; } }
  // 출입문과 승객
  const dw = D.st === 'dwell'; if (dw && !fltShut()) D.openT += el; else if (dw || D.st === 'run') D.shutT += el; if (D.pv == null) { moveWalkers(el * (D.fast || 1)); eventTick(el); } if (!D.occ) { D.ld = loadNow(); initRiders(); } D.open = clamp(D.open + doorWant(dw) * el * .55, 0, 1); const cur = T.all.indexOf(T.stn[D.i]);
  for (const g of X.chunks.values()) { for (const m of g.userData.doors) moveDoors(m, m.userData.s === cur && m.userData.side === sideAt(T, T.stn[D.i]) ? D.open : 0, fltShut() && D.ev.ph !== 'ok' ? D.ev.d0 : D.bad && dw && D.bad.side === T.side ? -(D.d - (D.bad.car + .5) * X_cl() + D.bad.z) : null); }
  if (X.sigDirty || (D.fc = (D.fc || 0) + 1) % 10 === 0) { X.sigDirty = 0; lightSignals(T); }
  // 열차
  const M = X.model, cp = X.cam.position; X.riders = []; const tile = D.cam === 5 ? cctvNext() : null; if (tile) { const q = P(T, D.d - (tile.car + .5) * M.cl), l = OT(T, D.d - (tile.car + .5) * M.cl); cp.set(q.x + q.dy * l - og.x, 3, -(q.y - q.dx * l - og.y)); } if (D.cam === 0) M.own.forEach(o => o.visible = false); else { placeTrain(M.own, M.cl, T, D.d, T.s0, false, og, cp); const k = D.open * D.open * (3 - 2 * D.open); if (Math.abs(k - (M.dk ?? -1)) > .001) { M.dk = k; slideDoors(M.own, sideAt(T, T.stn[D.i]), k, M.doorW); } }
  let n = 0; eachTrain(D.r, D.t % 86400, (dir, i, p) => { if (dir === D.dir || n > 1) return; const hd = oppAt(T, i, D.r.len - p.d - D.sp.L / 2); if (hd > camD - 500 && hd < camD + 1450) placeTrain(M.other[n++], M.cl, T, hd, -T.s0, true, og, cp); }); for (; n < 2; n++) M.other[n].forEach(o => o.visible = false);
  const hl = .04 + .96 * (X.night || 0); for (const s of [M.own, ...M.other]) { const h = s[0].getObjectByName('hl'); h.material.opacity = hl * .45; h.scale.setScalar(1.2 + 1.6 * hl); }
  yardTick(T, og);
  X.og = og; // 카메라
  const c = X.cam, S0 = hAt(T, D.d), G = OT(T, D.d), w = (d, lat, y) => { const q = P(T, d); return new THREE.Vector3(q.x + q.dy * lat - og.x, y, -(q.y - q.dx * lat - og.y)); }, wl = (d, lat, y) => w(d, LX(T, d, lat), y); c.up.set(0, 1, 0); cabTick(el, w, G, S0);
  if (D.cam === 0) { // 운전실: 곡선에서 기울고 제동에 쏠리며 레일 이음매에 흔들린다
    const a = P(T, D.d - 20), b = P(T, D.d + 20), cv = Math.atan2(a.dx * b.dy - a.dy * b.dx, a.dx * b.dx + a.dy * b.dy) / 40, g = clamp(D.v * D.v * cv / 9.8, -.09, .09), k = Math.min(1, el * 2.2); D.bank += (g - D.bank) * k; D.pitch += (D.acc * .012 - D.pitch) * Math.min(1, el * 3.5);
    const s = Math.min(1, D.v / 28), jt = Math.exp(-((D.d % 25) / 2.2)) * s, sway = matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 1; c.position.copy(w(D.d - 1.2, G + (X.cab ? X.cab.ex : 0) + Math.sin(D.d * .043) * .012 * s * sway, 2.62 + (Math.sin(D.d * .31) * .006 * s - jt * .012) * sway));
    { const tg = w(D.d + 42, OT(T, D.d + 42) * .98, 2.05 + D.pitch * 42); if (dkReal()) { const p0 = w(D.d - 1.2, G, 0), p1 = w(D.d + 3, OT(T, D.d + 3), 0), f = p1.sub(p0).setY(0).normalize().multiplyScalar(43).add(c.position); tg.lerp(f.setY(tg.y), innerWidth < innerHeight ? .8 : .45); } c.lookAt(tg); } // 굽은 길에서 운전대가 화면 밖으로 밀리지 않게 차 앞쪽을 함께 본다
     c.rotateZ(D.bank * .55 + Math.sin(D.d * .06) * .0016 * s * sway); const real = dkReal(), pt = innerWidth < innerHeight; c.fov = pt ? 76 : real ? 64 : short.matches ? 50 : 58; /* 눕힌 휴대폰은 화면이 낮으니 앞 유리에 다가앉아 본다(cabTick) */ if (real) { const ju = D.jr = (D.jr || 0) + (D.acc - (D.jr || 0)) * Math.min(1, el * 2.6); c.position.add(new THREE.Vector3(0, -Math.abs(ju) * .003, ju * .016 * sway).applyQuaternion(c.quaternion)); c.rotateX((pt ? -.07 : -.25) + ju * .006 * sway); } cabLook(c, el);
  } else if (D.cam === 1) { const z = D.orbit.z; if (tun) { c.position.copy(w(D.d + 24, S0 * (TK(T, D.d + 24) - 3.4), 3.1)); c.lookAt(w(D.d - 6, OT(T, D.d - 6), 2)); } else { const e = D.orbit.e, R = 34 * z, q = P(T, D.d - 12), an = Math.atan2(q.dy, q.dx) + D.orbit.a * S0 * -1, o = w(D.d - 12, G, 2.2); c.position.set(o.x + Math.cos(an) * R * Math.cos(e), Math.max(1.6, 2.2 + R * Math.sin(e)), o.z - Math.sin(an) * R * Math.cos(e)); c.lookAt(o); nr = clamp((c.position.y - 2) * .75, .3, 14); { const cu = T.cut[clamp(Math.round((D.d - 12 + EXT) / STEP), 0, T.n - 1)]; if (cu > .1) { /* 옹벽에 가리지 않게 가까이 위에서 */ const f = Math.min(1, cu / 6), x = c.position.x - o.x, y = c.position.z - o.z, l = Math.hypot(x, y) || 1, hl = HALL[stationAt(T, D.d - 12).n] && cu > 8, m = hl ? 9 : l + (Math.min(l, 17) - l) * f; c.position.set(o.x + x / l * m, hl ? 7 : Math.max(c.position.y, 2.2 + m * .85 * f, cu + 1.6), o.z + y / l * m); c.lookAt(o); nr = .5; } } } c.fov = 46; }
  else if (D.cam === 3 && D.look != null && evOut()) { const d = D.ev.d0, tn = Fat(T, d + 9) === 1, p = sidePos(d + (tn ? 9 : 10.5), tn ? 2.75 : 4.6) /* 터널에서는 벽 안쪽에서 */, q = sidePos(d + 1.5, 1.7); c.position.copy(w(p[0], T.side * p[1], 2.5)); c.lookAt(w(q[0], T.side * q[1], 1.5)); c.fov = innerWidth < innerHeight ? 74 : 58; }
  else if (D.cam === 3 && D.look != null) evCam(c, wl, T.side * T.g2, el);
  else if (D.cam === 3) { const S3 = sideAt(T, stationAt(T, camD)), G2 = S3 * (T.g2 + 1.62), ap = clamp(Math.abs(D.d - 30 - camD) / 60, 0, 1), o = D.orbit, a = (D.pa ?? 0); const lf = stationAt(T, camD).low ? .58 : 0; c.position.copy(wl(camD, G2 + S3 * 2.55, 1.08 + 1.62 - lf)); const tg = wl(camD - 17 * Math.cos(a), G2 + S3 * (1.15 - 17 * Math.sin(a)), 1.08 + 1.42 - lf * .7); c.lookAt(tg); c.fov = innerWidth < innerHeight ? 72 : 54; }
  else if (D.cam === 4) { // 객실: 차 안에 서서 둘러본다
    strollCabin(el); const o = M.own[D.car], s = Math.min(1, D.v / 28), y = D.ya ?? (D.ya = .16), cy = Math.cos(D.pb || 0); lcdScreen(); c.position.set((D.r.main ? 0 : -.1) + Math.sin(D.d * .043) * .012 * s, 2.72 + Math.sin(D.d * .31) * .004 * s, D.wz); c.position.y += Math.sin((D.bob || 0) * 8.2) * .018 * Math.min(1, Math.abs(D.wv || 0)); const tg = new THREE.Vector3(Math.sin(y) * cy * 5 + c.position.x, c.position.y + Math.sin(D.pb || 0) * 5 - .35, c.position.z + Math.cos(y) * cy * 5); o.localToWorld(c.position); o.localToWorld(tg); c.lookAt(tg); c.fov = innerWidth < innerHeight ? 84 : 66; }
  else if (tile) { // 객실 CCTV: 천장 구석에서 내려다본다
    const o = M.own[tile.car], mid = tile.end === 1, e = tile.end === 2 ? 1 : -1; lcdScreen(); c.position.set(tile.end ? -.42 : .42, 3.02, mid ? M.cl * .02 : e * M.cl * (e > 0 && tile.car % unitLen() === 0 || e < 0 && tile.car % unitLen() === unitLen() - 1 ? .24 : .34)); const tg = new THREE.Vector3(-c.position.x * .6, 1.3, c.position.z - e * 4.6); o.localToWorld(c.position); o.localToWorld(tg); c.lookAt(tg); c.fov = innerWidth < innerHeight ? 84 : 74; evTile(c, o, tile); }
  else { c.position.copy(w(camD, S0 * (camTun ? TK(T, camD) - 3.4 : -TK(T, camD) - 4.4), camTun ? 2.8 : 2.3)); c.lookAt(w(D.d - 6, OT(T, D.d - 6), 2)); c.fov = clamp(70 - Math.abs(camD - D.d) * .16, 30, 70); }
  { if (D.cam >= 4) nr = .08; else if (D.pv != null) nr = .3; if (c.near !== nr) { c.near = nr; if (X.tm) X.tm.gls.opacity = D.cam >= 4 ? .08 : .42; } } c.updateProjectionMatrix(); updateLight(el, D.cam >= 2 ? camTun : tun, camTun, c.position, og); moveTraffic(T, el, og); twHills(T, el, og, !camTun && X.dark < .98); streetTick(T, el, og, !camTun && X.dark < .9); const f = new THREE.Vector3(); c.getWorldDirection(f); f.y = 0; f.normalize(); if (D.cam === 0) f.set(og.dx, 0, -og.dy); updateWeather(el, D.cam >= 4 || (D.cam >= 2 ? camTun : tun), f, c.position);
  fltLight(); propReset(); drawCrowd(T, og, c.position, sideAt(T, T.stn[D.i]), dw ? cur : -1); fltDraw(T, og); if (D.pv != null) { pipDraw(c); return; } renderPost(c, X.sunDir, X.night); if (tile) cctvDraw(tile); windshield(el, tun); autoQuality(el);
}
// ---------- 객실 CCTV ----------
const CAMN = ['뒤쪽', '가운데', '앞쪽']; // 칸마다 카메라가 셋
const pcCar = () => D.r.main && (LIVERY[trainKey(D.r)] || {}).pc, unitLen = () => D.sp.unit || D.sp.cars, unitAt = c => Math.floor((c ?? D.car ?? 0) / unitLen()) * unitLen(), firstCar = c => unitAt(c) + (D.r.k === '무궁화' || pcCar() ? 1 : 0), carEnd = c => unitAt(c) + unitLen() - (pcCar() ? 1 : 0), cabCars = () => { const L = []; for (let u = 0; u < D.sp.cars; u += unitLen()) for (let i = firstCar(u); i < carEnd(u); i++) L.push(i); return L; }; // 이어 붙인 편성은 가운데에 앞머리끼리 만나 오갈 수 없다. // 기관차와 동력차에는 객실이 없다
function cctvTiles() { // 지금 화면에 나오는 카메라들
  if (D.big) return [D.big]; return Array.from({ length: Math.min(4, camAll()) }, (_, i) => camAt((D.cw || 0) + i)); }
// 모든 카메라를 차례로: 1호차부터 끝 칸까지 비추고, 다음 바퀴에는 칸마다 다른 카메라로 넘어간다
const camAll = () => cabCars().length * 3;
function camAt(i) { const C = cabCars(), n = C.length, k = (i % (n * 3) + n * 3) % (n * 3); return { car: C[k % n], end: (Math.floor(k / n) + k % n) % 3 }; }
function camStep(el) { // 4초(벽 화면은 6초)마다 다음 카메라. 손으로 고르면 잠시 기다린다
  if (D.big || D.ev && D.ev.st === 'on' && D.cam !== 5) return; if (D.chold > 0) { D.chold -= el; return; } if ((D.cst = (D.cst || 0) + el) < (D.cam === 5 ? 6 : 4)) return; D.cst = 0;
  if (D.cam === 5) { const n = Math.min(4, camAll()); D.cw = ((D.cw || 0) + n) % camAll(); D.ct = -1; } else if (pipOn()) { D.cq = ((D.cq || 0) + 1) % camAll(); const c = camAt(D.cq); D.pc = c.car; D.pe = c.end; D.pt = 9; } else return; cctvHud(); }
function cctvNext() { if (D.pv != null) return { car: D.pc, end: pipEnd(), ev: evIn(D.pc) }; const L = cctvTiles(); D.ct = ((D.ct ?? -1) + 1) % L.length; return { ...L[D.ct], i: D.ct, n: L.length }; } // 한 번에 한 대씩 돌아가며 그린다
function cctvDraw(t) {
  const cv = $('#cctv canvas'), g = cv.getContext('2d'), src = GLX.ren.domElement, dp = Math.min(devicePixelRatio || 1, 1.5), W = Math.round(cv.clientWidth * dp), H = Math.round(cv.clientHeight * dp); if (!W || !H) return; if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  const cols = t.n > 1 ? 2 : 1, rows = t.n > 2 ? 2 : 1, tw = W / cols, th = H / rows, x = t.i % cols * tw, y = (t.i / cols | 0) * th, vis = src.height * (1 - (short.matches ? 0 : $('#desk').offsetHeight / innerHeight)), k = Math.min(src.width / tw, vis / th), sw = tw * k, sh = th * k;
  g.drawImage(src, (src.width - sw) / 2, (vis - sh) / 2, sw, sh, x + 1, y + 1, tw - 2, th - 2); g.fillStyle = 'rgba(0,0,0,.1)'; for (let q = y; q < y + th; q += 4) g.fillRect(x, q, tw, 1.3); // 주사선
}
const pipEnd = () => D.ev && D.ev.st === 'on' && D.pc === D.ev.car ? D.ev.end : D.pe || 0; // 일이 벌어진 칸이면 그쪽 카메라
const pipOn = () => D.pip && D.cam !== 5 && D.cam !== 4;
function pipTick(el) { // 운전 화면 구석의 작은 모니터: 1초에 몇 번만 새로 그린다
  if (!pipOn()) return; D.pt = (D.pt ?? 9) + el; D.ema = (D.ema ?? .03) * .95 + el * .05; if (D.pt < clamp(D.ema * 4, .12, .8)) return; D.pt = 0; const X = GLX, main = X.cam, car = D.car, c = X.pipCam || (X.pipCam = new THREE.PerspectiveCamera(74, 1.5, .08, 7000));
  D.pv = D.cam; D.cam = 5; D.car = D.pc; X.cam = c; try { render(0); } finally { X.cam = main; D.cam = D.pv; D.pv = null; D.car = car; } }
function pipDraw(c) { const cv = $('#pip canvas'), k = Math.min(devicePixelRatio || 1, 1.5), src = GLX.ren.domElement, w = Math.min(src.width, Math.round((cv.clientWidth || 180) * k)), h = Math.min(src.height, Math.round((cv.clientHeight || 120) * k)); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } renderPip(c, w, h); const g = cv.getContext('2d'); g.drawImage(src, 0, src.height - h, w, h, 0, 0, w, h); g.fillStyle = 'rgba(0,0,0,.1)'; for (let y = 0; y < h; y += 4) g.fillRect(0, y, w, 1.3); }
function cctvHud() {
  $('#pip').hidden = !pipOn(); if (pipOn()) { const r = GLX && GLX.model ? aboard(D.pc) : 0; $('#pip b').textContent = `${D.pc + 1}호차 ${CAMN[pipEnd()]}`; $('#pip span').innerHTML = `${r}명<br>${loadName(D.pc)}`; }
  const on = D.cam === 5, box = $('#cctv'); box.hidden = !on; $('#drive').dataset.cam = D.cam; if (!on) return; const L = cctvTiles(); box.dataset.n = L.length; [...box.querySelectorAll('button')].forEach((b, i) => { const t = L[i]; b.hidden = !t; if (!t) return; const r = aboard(t.car); b.children[0].textContent = `${t.car + 1}호차 ${CAMN[t.end]}`; b.children[1].textContent = `${hms(D.t)} · 승객 ${r}명 · ${loadName(t.car)}`; b.setAttribute('aria-label', `${t.car + 1}호차 ${D.big ? '작게' : '크게'} 보기`); }); }
// ---------- 승객의 타고 내림 ----------
// D.occ[칸] = 지금 탄 사람들. 사람마다 자리(sl)가 있고, 움직이는 동안만 mv(언제, 어느 길로)를 갖는다. 시계는 D.mt(운행 시간)
const atEnd = () => D.st === 'dwell' && D.i >= D.to, WALK = 1.2;
const frontOf = p => p.stand === 'sit' ? [p.x + Math.sin(p.r) * (D.r.main ? .28 : .42), p.z + Math.cos(p.r) * (D.r.main ? .28 : .42)] : [p.x, p.z];
const spotOf = p => ({ x: p.x, z: p.z, r: p.r, y: p.y, stand: p.stand });
const pathLen = Q => Q.reduce((a, q, i) => i ? a + Math.hypot(q[0] - Q[i - 1][0], q[1] - Q[i - 1][1]) : 0, 0);
function initRiders() { planEvent(); D.occ = GLX.model.own.map((o, i) => o.riders.slice(0, Math.round(riderCount(o, i) * (D.r.main ? .6 : D.ld > .9 ? .94 : .8))).map(s => ({ ...s, clip: null, sl: s })).filter(p => !inZone(i, p))); planStop(1); planRunners(); initWalkers(); }
function planStop(first) { // 이번 역에서 누가 내리고, 누가 빈자리로 옮겨 앉고, 누가 타는지 정한다
  const last = atEnd(), t = D.mt, main = D.r.main, s = -D.T.side, lim = last ? 1e9 : D.wait - 1.2, gap = last ? (main ? .5 : .32) : main ? .5 : .5 - .22 * (D.ld || 0), hub = hubOf(D.T.stn[D.i].n), mid = x => main ? 0 : clamp(x * .5, -.35, .35); let mx = 0;
  GLX.model.own.forEach((o, i) => { const out1 = last || !!(D.ev && D.ev.out && D.ev.out.includes(i)); let L = D.occ[i] = D.occ[i].filter(p => !p.mv || p.mv.k !== 'out'); L.forEach(p => { p.mv = null; }); if (!o.riders.length) return;
    const dz = o.dz.length > 1 && D.ev && D.ev.st === 'on' && !D.ev.f && D.ev.car === i ? o.dz.filter(z => z !== D.ev.z0) : dzOf(o, i), near = z => dz.reduce((a, b) => Math.abs(b - z) < Math.abs(a - z) ? b : a, dz[0]), line = new Map(), used = new Set(L.map(p => p.sl)), n1 = out1 ? 0 : riderCount(o, i), n0 = L.length, room = Math.max(4, (lim - 1.5) / gap * dz.length), al = out1 ? n0 : first ? 0 : Math.max(n0 - n1, Math.min(room * .45, Math.round(n0 * (.15 + .35 * hub * Math.random())))), freed = []; let gone = 0;
    const pool = out1 ? L.slice() : L.slice().sort(() => Math.random() - .5).slice(0, al); if (!out1) for (const p of L) if (inZone(i, p) && !pool.includes(p)) pool.push(p); pool.sort((a, b) => Math.abs(near(a.z) - a.z) - Math.abs(near(b.z) - b.z));
    for (const p of pool) { const z = near(p.z), k = line.get(z) || { t: 1.4, n: 0 }, f = frontOf(p), a = mid(f[0]), w = z + (k.n % 2 - .5) * .5, Q = [f, [a, f[1]], [a, w], [s * 1.75, w]], up = p.stand === 'sit' ? .7 : .15, need = up + pathLen(Q) / WALK, out = Math.max(k.t + gap, 1.6 + need * (out1 ? 1 : .6)); if (out > (out1 ? 1e9 : lim)) continue;
      line.set(z, { t: out, n: k.n + 1 }); p.mv = { k: 'out', a: spotOf(p), Q, up, t0: t + Math.max(0, out - need), cross: t + Math.max(out, need), O: wayOut(D.d - (i + .5) * GLX.model.cl + w, p.q) }; mx = Math.max(mx, p.mv.cross - t); used.delete(p.sl); gone++; if (p.stand === 'sit') freed.push(p); }
    if (out1) return;
    if (!main) for (const v of freed) { if (Math.random() > .75) continue; const p = L.filter(q => !q.mv && q.stand !== 'sit' && Math.abs(q.z - v.z) < 2.6).sort((a, b) => Math.abs(a.z - v.z) - Math.abs(b.z - v.z))[0]; if (!p) continue; const a = spotOf(p), A = frontOf(p); used.delete(p.sl); used.add(v.sl); take(p, v.sl); const F = frontOf(p), c = mid(F[0]); p.mv = { k: 'shift', a, Q: [A, [c, A[1]], [c, F[1]], F], up: .15, t0: v.mv.t0 + 1.5 + Math.random() }; }
    const nb = n1 - (n0 - gone), free = o.riders.filter(q => !used.has(q) && !inZone(i, q)).slice(0, Math.max(0, nb)).sort((a, b) => Math.abs(near(b.z) - b.z) - Math.abs(near(a.z) - a.z)); // 먼 자리로 갈 사람이 먼저 탄다
    for (const sl of free) { const z = near(sl.z), k = line.get(z) || { t: first ? .3 : 2, n: 0 }, tb = k.t + gap; if (tb > lim) continue; line.set(z, { t: tb, n: k.n + 1 }); const p = { ...sl, clip: null, c: pax(), q: Math.random(), s: .93 + Math.random() * .05 }; take(p, sl); p.dr = p.stand === 'sit' && lateNight() && Math.random() < .06; const F = frontOf(p), c = mid(F[0]), w = z + (k.n % 2 - .5) * .5; p.mv = { k: 'in', Q: [[s * 1.75, w], [c, w], [c, F[1]], F], up: 0, t0: t + tb }; L.push(p); } });
  D.occ.forEach(L => pairUp(L)); if (last) D.wait = Math.max(3, Math.min(30, mx + 1)); }
function onPlatform(O, t, p) { const side = D.T.side; for (let i = 0; i < O.length - 1; i++) { const a = O[i], b = O[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), T = l / WALK; if (l < .01) continue; if (t < T) { const f = t / T; return { d: a[0] + (b[0] - a[0]) * f, lat: side * (a[1] + (b[1] - a[1]) * f), y: a[2] + (b[2] - a[2]) * f, h: Math.atan2(side * (b[1] - a[1]), b[0] - a[0]), stand: 'walk' }; } t -= T; } if (O.gone) return null; const e = O[O.length - 1]; return { d: e[0], lat: side * e[1], y: e[2], h: 0, stand: 'phone' }; }
function take(p, sl) { p.sl = sl; for (const k of ['x', 'z', 'r', 'y', 'stand']) p[k] = sl[k]; }
const turn = (a, b, f) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * f;
function riderAt(p) { // 지금 위치와 동작. 없으면 null
  const m = p.mv; if (!m) return p; if (m.k === 'trip') { const w = tripAt(p); if (w) return w.hide ? null : w; } let t = D.mt - m.t0; const Q = m.Q; if (t < 0) return m.a || null;
  if (t < m.up) { const f = t / m.up; return { x: m.a.x + (Q[0][0] - m.a.x) * f, z: m.a.z + (Q[0][1] - m.a.z) * f, r: m.a.r, y: m.a.y + (FL - m.a.y) * f, stand: 'idle' }; } t -= m.up; let r = m.a ? m.a.r : 0;
  for (let i = 0; i < Q.length - 1; i++) { const a = Q[i], b = Q[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), T = l / WALK; if (l < .01) continue; const h = Math.atan2(b[0] - a[0], b[1] - a[1]); if (t < T) { const f = t / T; return { x: a[0] + (b[0] - a[0]) * f, z: a[1] + (b[1] - a[1]) * f, r: turn(r, h, Math.min(1, t * 4)), y: FL, stand: 'walk' }; } t -= T; r = h; }
  if (m.k === 'out') return onPlatform(m.O, t, p); const e = Q[Q.length - 1]; if (m.k === 'evac') return { x: e[0], z: e[1], r, y: FL, stand: 'idle' };
  if (t < .5) return { x: e[0], z: e[1], r: turn(r, p.r, t * 2), y: FL, stand: 'idle' }; t = (t - .5) / .5; if (t < 1) return { x: e[0] + (p.x - e[0]) * t, z: e[1] + (p.z - e[1]) * t, r: p.r, y: FL + (p.y - FL) * t, stand: p.stand };
  p.mv = null; return p; }
const inside = p => !p.mv || (p.mv.k === 'out' ? D.mt < p.mv.cross : p.mv.k === 'in' ? D.mt >= p.mv.t0 : true);
const aboard = i => D.occ && D.occ[i] ? D.occ[i].filter(inside).length : 0, leftOn = () => D.occ ? D.occ.reduce((a, L, i) => a + aboard(i), 0) : 0;
const fullOf = i => { const o = GLX.model.own[i]; return o && o.riders.length ? fillF(o, aboard(i)) : D.ld ?? .5; }; // 그 칸에 실제로 탄 만큼
const loadName = i => atEnd() ? (aboard(i) ? '내리는 중' : '모두 내림') : D.shut === i ? '이용 중지' : crowdName(D.st === 'run' || D.openT > 9 ? fullOf(i) : D.ld ?? .5, D.r.main);
const X_cl = () => D.sp.L / D.sp.cars;
function platPos() { // 승강장 시점: 서 있는 역이거나 곧 들어갈 역
  if (D.look != null) return D.look;
  const T = D.T, h = D.sp.L / 2, near = D.st !== 'run' || D.i >= D.to ? D.i : D.d - (T.stn[D.i].d + h) < 260 ? D.i : D.i + 1; const s = T.stn[near], v = s.d + h - (D.r.main ? 34 : 24), e = exitsOf(T, s).find(e => v > e - 1.5 && v < e + 8.5); return e == null ? v : e - 1.6; } // 계단 벽 속에 서지 않는다
const short = matchMedia('(max-height:560px)');
function autoQuality(el) { // 느리면 해상도와 그림자를 낮춘다
  const X = GLX; if (document.hidden) return; X.ft += el; if (++X.fn < 70) return; const m = X.ft / X.fn; X.ft = X.fn = 0; if (D.t0q == null) { D.t0q = 1; return; } if (m > .034 && X.q > 0) { if (X.q === 1 && !X.noRf) { X.noRf = 1; return; } X.q--; X.sun.shadow.mapSize.setScalar(X.q ? 1536 : 1024); if (X.sun.shadow.map) { X.sun.shadow.map.dispose(); X.sun.shadow.map = null; } resizeGL(); }
}
function resizeGL() { if (!GLX || $('#drive').hidden) return; const w = innerWidth, h = innerHeight; GLX.ren.setPixelRatio(Math.min(devicePixelRatio || 1, [.85, 1.2, 1.5][GLX.q])); GLX.ren.setSize(w, h, false); GLX.cam.aspect = w / h; const dh = short.matches ? 0 : $('#desk').offsetHeight; GLX.cam.setViewOffset(w, h, 0, short.matches ? dkReal() ? 0 : h * .12 : dh * .42, w, h); }
