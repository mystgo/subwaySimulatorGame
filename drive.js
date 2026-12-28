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
  T.stn = trip.idx.map(j => every[j]); T.trip = trip;
  T.pass = [...every.filter((_, j) => !stopAt.has(j)), ...r.p.map(([n, d]) => ({ n, d: dir ? r.len - d : d }))].map(s => ({ ...s, pass: true })).sort((a, b) => a.d - b.d);
  T.all = [...T.stn, ...T.pass].sort((a, b) => a.d - b.d);
  // 역이 없는 중간 길이 교량은 강 위로 본다
  for (let i = 0; i < n;) { let k = i; while (k < n && F[k] === F[i]) k++; const L = (k - i) * STEP, d0 = i * STEP - EXT; if (F[i] === 2 && L > 160 && L < 2200 && !T.all.some(s => s.d > d0 - 100 && s.d < d0 + L + 100)) F.fill(3, i + 3, k - 3); i = k; }
  T.half = r.sp.L / 2 + 6;
  T.W = new Float32Array(n).fill(4.6); T.ST = new Int16Array(n).fill(-1);
  T.all.forEach((s, q) => { for (let i = Math.floor((s.d - T.half + EXT) / STEP); i <= Math.ceil((s.d + T.half + EXT) / STEP); i++) if (i >= 0 && i < n) { T.W[i] = 9.6; T.ST[i] = q; if (F[i] === 3) F[i] = 2; } });
  // 지면 높이(교량 아래로 꺼짐)
  let G = Float64Array.from(F, f => f > 1 ? -11 : -.75); T.G = box3(G, 2);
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
const Fat = (T, d) => T.F[clamp(Math.round((d + EXT) / STEP), 0, T.n - 1)];
const limAt = (T, d) => T.L[clamp(Math.floor((d + EXT) / STEP), 0, T.n - 1)];

// ---------- 소리 ----------
const Snd = {
  on: true, start() { if (this.c) return this.c.resume(); try { const c = this.c = new (window.AudioContext || webkitAudioContext)(); const m = this.m = c.createGain(); m.gain.value = this.on ? .5 : 0; m.connect(c.destination);
    const nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), q = nb.getChannelData(0); let l = 0; for (let i = 0; i < q.length; i++) q[i] = l = l * .96 + (Math.random() * 2 - 1) * .3; const s = c.createBufferSource(); s.buffer = nb; s.loop = true; this.nf = c.createBiquadFilter(); this.nf.type = 'lowpass'; this.ng = c.createGain(); this.ng.gain.value = 0; s.connect(this.nf); this.nf.connect(this.ng); this.ng.connect(m); s.start();
    this.o = c.createOscillator(); this.o.type = 'sawtooth'; this.of = c.createBiquadFilter(); this.of.type = 'bandpass'; this.of.Q.value = 1.2; this.og = c.createGain(); this.og.gain.value = 0; this.o.connect(this.of); this.of.connect(this.og); this.og.connect(m); this.o.start();
    this.o2 = c.createOscillator(); this.o2.type = 'square'; this.o2.connect(this.of); this.o2.start(); // 제동 마찰음, 송풍, 빗소리, 터널 울림
    const loopN = (type, f, q) => { const a = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); a.buffer = this.white = this.white || (() => { const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), z = b.getChannelData(0); for (let i = 0; i < z.length; i++) z[i] = Math.random() * 2 - 1; return b; })(); a.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.value = 0; a.connect(fl); fl.connect(g); g.connect(m); a.start(); return g; }; this.sq = loopN('bandpass', 2900, 18); this.fan = loopN('lowpass', 420, .5); this.fan.gain.value = .035; this.rn = loopN('highpass', 2600, .4); this.wind = loopN('bandpass', 700, .6);
    const ir = c.createBuffer(2, c.sampleRate * 1.6, c.sampleRate); for (let k = 0; k < 2; k++) { const z = ir.getChannelData(k); for (let i = 0; i < z.length; i++) z[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / z.length, 3.2); } const cv = c.createConvolver(); cv.buffer = ir; this.rev = c.createGain(); this.rev.gain.value = 0; this.ng.connect(cv); this.og.connect(cv); cv.connect(this.rev); this.rev.connect(m); } catch (e) { this.c = null; } },
  tone(f, t, d, type = 'sine', g = .25) { if (!this.c) return; const c = this.c, o = c.createOscillator(), a = c.createGain(), s = c.currentTime + t; o.type = type; o.frequency.value = f; a.gain.setValueAtTime(0, s); a.gain.linearRampToValueAtTime(g, s + .02); a.gain.setValueAtTime(g, s + d * .7); a.gain.linearRampToValueAtTime(0, s + d); o.connect(a); a.connect(this.m); o.start(s); o.stop(s + d + .05); },
  chime() { [659, 523, 587, 392].forEach((f, i) => this.tone(f, i * .28, .5, 'triangle', .22)); }, door() { [880, 698, 880, 698].forEach((f, i) => this.tone(f, i * .22, .2, 'sine', .2)); }, warn() { this.tone(1250, 0, .12, 'square', .09); }, horn(main) { (main ? [311, 370] : [349, 440]).forEach(f => this.tone(f, 0, 1.1, 'sawtooth', .16)); },
  say(t) { if (!this.on || !window.speechSynthesis) return; try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = 'ko-KR'; u.rate = 1.02; speechSynthesis.speak(u); } catch (e) {} },
  setRain(w) { this.wet = w ? .05 : 0; },
  burst(f, g, len, q = 1, at = 0) { if (!this.c) return; const c = this.c, a = c.createBufferSource(), fl = c.createBiquadFilter(), e = c.createGain(), t = c.currentTime + at; a.buffer = this.white; fl.type = 'bandpass'; fl.frequency.value = f; fl.Q.value = q; e.gain.setValueAtTime(g, t); e.gain.exponentialRampToValueAtTime(.0005, t + len); a.connect(fl); fl.connect(e); e.connect(this.m); if (this.rev) e.connect(this.rev); a.start(t, Math.random()); a.stop(t + len); },
  air() { this.burst(3400, .3, .9, .5); this.burst(1800, .14, .5, .6, .5); },
  run(v, pw, main, tun, acc = 0, d = 0) { if (!this.c) return; const t = this.c.currentTime, k = v * 3.6, S = (p, x, q = .08) => p.setTargetAtTime(x, t, q);
    S(this.ng.gain, Math.min(.5, k / 210) * (tun ? 1.35 : .85), .1); S(this.nf.frequency, 160 + k * 8, .1); S(this.rev.gain, tun ? .5 : 0, .25); S(this.wind.gain, Math.min(.12, (k / 300) ** 2 * .16), .2); S(this.rn.gain, tun ? 0 : this.wet || 0, .2);
    // 인버터 음: 저속은 계단식, 고속은 비례
    const f = main ? 95 + k * 3 : k < 6 ? 262 : k < 10 ? 294 : k < 14 ? 330 : k < 18 ? 392 : k < 24 ? 440 : k < 42 ? 150 + k * 7.5 : 70 + k * 6.4; S(this.o.frequency, f, .03); S(this.o2.frequency, f * 2.02, .03); S(this.of.frequency, f * 2.4, .05); S(this.og.gain, pw && v > .1 ? (main ? .035 : .05) : 0, .08);
    S(this.sq.gain, acc < -.25 && k > .8 && k < 24 ? .10 * (1 - k / 24) : 0, .12); // 정차 직전 제동음
    const J = main ? 25 : 20, j = Math.floor(d / J); if (this.j !== undefined && j > this.j && v > 1.5) { const g = Math.min(.34, .07 + k / 420) * (main ? 1 : .55), gap = Math.min(.35, 2.1 / v); this.burst(210, g, .09, 1.4); this.burst(190, g * .85, .09, 1.4, gap); } this.j = j; },
  mute(b) { this.on = !b; if (this.m) this.m.gain.value = b ? 0 : .5; if (b && window.speechSynthesis) speechSynthesis.cancel(); }, stop() { if (this.c) this.c.suspend(); if (window.speechSynthesis) speechSynthesis.cancel(); }
};

// ---------- 운행 ----------
let threeP; const loadThree = () => threeP || (threeP = new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'three.min.js'; s.onload = ok; s.onerror = () => { threeP = null; no(new Error('three')); }; document.head.append(s); }));
async function startDrive({ r, dir, from, to, clock, auto = false, trip = r.tt[dir], wx = 'clear', lesson = false }) {
  $('#wait').hidden = false; const pct = f => { $('#wait b').textContent = Math.round(f * 100) + '%'; }; pct(0); await Promise.all([loadThree(), loadAssets(pct)]); await new Promise(q => setTimeout(q, 30)); await (document.fonts ? document.fonts.load('700 20px "IBM Plex Sans KR"', '역') : 0);
  $('#drive').hidden = false; $('#modal').hidden = true;
  if (!GLX) initGL(); $('#wait').hidden = true;
  { const h = clock / 3600 % 24; GLX.night0 = h < 6.5 || h > 18.3 ? 1 : wx === 'clear' ? 0 : .5; } clearWorld(); const T = makeTrack(r, dir, trip); T.g2 = r.main ? 2.3 : 2.05; T.side = r.main || r.k === '1' ? -1 : 1; // 한국철도는 좌측, 서울 지하철은 우측 통행
  const sp = r.sp; D = { r, dir, T, sp, from, to, i: from, d: T.stn[from].d + sp.L / 2, v: 0, acc: 0, n: -5, st: 'dwell', wait: 8, t: clock, auto, fast: 1, cam: 0, log: [], jerk: 0, over: 0, eb: 0, shown: -1, wx, open: 1, openT: 0, bank: 0, pitch: 0, wipe: 0, drops: [], warnT: 0, msg: '', msgT: 0, orbit: { a: .5, e: .22, z: 1 } };
  D.big = null; D.pv = null; D.pc = firstCar(); D.car = r.main ? 2 : Math.min(3, sp.cars - 1); D.dash = dashOf(r); { const e = $('#drive').style; e.setProperty('--dk', D.dash.d); e.setProperty('--ac', D.dash.a); e.setProperty('--c', r.c); } $('#drive').dataset.s = D.dash.s; cabFrame(r); $('#tools').classList.remove('open');
  planLeg(); D.dep = D.t + 20; GLX.model = getTrain(r); resizeGL(); buildLever(); hud(true); say(`${lineName(r.k)}${trip.exp ? ' 급행' : ''} ${dest(r, dir, trip)} 열차입니다. 출입문을 닫고 출발하세요.`, false); Snd.setRain(WX[wx].wet); GLX.dark = undefined;
  $('#lesson').hidden = true; if (!auto && (lesson || !gset.done)) { D.lesson = {}; if (lesson) gset.on = 1; } D.pip = gset.pip ?? !D.lesson; hud();
  $('#sign').style.setProperty('--c', r.c); D.last = performance.now();
}
function clearWorld() { if (!GLX) return; for (const g of GLX.chunks.values()) dropChunk(g); GLX.chunks.clear(); for (const k in GLX.trains) for (const s of [GLX.trains[k].own, ...GLX.trains[k].other]) s.forEach(o => o.visible = false); }
function dropChunk(g) { GLX.root.remove(g); g.traverse(o => { if (o.isInstancedMesh) o.dispose(); else if (o.geometry) o.geometry.dispose(); }); }
function endDrive() { if (!D) return; D = null; endHold(); Snd.stop(); clearWorld(); $('#drive').hidden = true; resizeMap(); }
const target = () => D.T.stn[D.i + 1].d + D.sp.L / 2;
function planLeg() { // 이 구간의 목표 속도 곡선과 계획 시간
  if (D.i >= D.to) return; const { T, sp } = D, i0 = Math.floor((D.d + EXT) / STEP), S = target(), i1 = Math.ceil((S + EXT) / STEP), n = i1 - i0 + 1, V = new Float64Array(n), b = sp.b * .55; D.p0 = i0;
  for (let k = n - 1; k >= 0; k--) { const l = T.L[Math.min(T.n - 1, i0 + k)] / 3.6 - .8; V[k] = k === n - 1 ? 0 : Math.min(l, Math.sqrt(V[k + 1] ** 2 + 2 * b * STEP)); }
  let v = 0, t = 0; for (let k = 0; k < n - 1; k++) { const nv = Math.min(V[k + 1] || 1, Math.sqrt(v * v + 2 * accel(v, 5) * STEP)); t += STEP / Math.max(1, (v + nv) / 2); v = nv; }
  D.prof = V; D.plan = t * 1.05 + 6;
}
const accel = (v, n) => { const { a, vmax } = D.sp, vb = vmax / 3.6 * .42; return a * n / 5 * (v < vb ? 1 : vb / v * (v > vmax / 3.6 * 1.03 ? 0 : 1)); };
function say(t, voice = true) { D.msg = t; D.msgT = Math.max(5, t.length * .11); if (voice) Snd.say(t); }
function announce() { // 이번 역, 내리실 문, 갈아타는 곳
  const s = D.T.stn[D.i + 1], p = P(D.T, s.d), side = D.T.side < 0 ? '왼쪽' : '오른쪽', tr = new Set(); for (const q of STN) if (Math.hypot(q.x - p.x, q.y - p.y) < 420) for (const k of q.lines) if (k !== D.r.k && !isMain(k)) tr.add(lineName(k));
  const last = D.i + 1 >= D.T.stn.length - 1, w = [...tr].slice(0, 4); return D.r.main ? `우리 열차는 잠시 후 ${s.n}역에 도착하겠습니다. 내리실 문은 ${side}입니다.` : `이번 역은 ${last ? '이 열차의 종착역인 ' : ''}${s.n}, ${s.n}역입니다. 내리실 문은 ${side}입니다.${w.length ? ` ${w.join(', ')}${/선$/.test(w[w.length - 1]) ? '으로' : ' 노선으로'} 갈아타실 분은 이번 역에서 내리시기 바랍니다.` : ''}`;
}
function doorAction() {
  if (!D) return; const S = D.i < D.to ? target() : 0;
  if (D.st === 'dwell') { if (D.i >= D.to) return finishDrive(); if (D.wait > 0) return say('승객이 타고 내리는 중입니다.', false); D.st = 'run'; D.dep0 = D.t; D.due = D.dep + D.plan; Snd.door(); D.shown = -1; say('출입문이 닫혔습니다. 출발하세요.', false); return; }
  if (D.v > .05) return say('열차가 완전히 멈춘 뒤에 열 수 있습니다.', false);
  const e = D.d - S;
  if (Math.abs(e) <= D.sp.tol) return arrive(e);
  if (e > 0 && e < D.sp.L) { D.st = 'back'; D.redo = 1; D.n = 0; return say('정차 위치를 지나쳐 후진으로 맞춥니다.', false); }
  say(e < 0 ? `정차 위치까지 ${Math.abs(e).toFixed(0)}m 남았습니다.` : '출입문을 열 수 없습니다.', false);
}
function arrive(e) {
  const late = D.t - D.due, m = D.r.main, a = Math.abs(e);
  const s1 = clamp(40 * (1 - Math.max(0, a - .3) / D.sp.tol), 0, 40) * (D.redo ? .4 : 1), tl = m ? 60 : 15, s2 = clamp(30 * (1 - (Math.max(0, late < 0 ? -late - 45 - D.plan * .08 : late - tl) / (m ? 400 : 90))), 0, 30), s3 = clamp(30 - D.jerk * 3 - D.over * 1.5 - D.eb * 12, 0, 30);
  D.i++; const sc = Math.round(s1 + s2 + s3); D.log.push({ n: D.T.stn[D.i].n, e, late, sc, eb: D.eb, redo: D.redo, jerk: D.jerk, auto: D.usedAuto || D.auto }); D.st = 'dwell'; D.n = -5; D.v = 0; D.openT = 0; Snd.air(); D.wait = Math.min(D.sp.dwell, m ? 25 : 15); D.dep = D.t + D.wait + 8; D.jerk = D.over = D.eb = D.redo = 0; D.usedAuto = false; Snd.door(); planLeg();
  say(D.i >= D.to ? `종착역 ${D.T.stn[D.i].n}에 도착했습니다. ${sc}점` : `${D.T.stn[D.i].n} 정차 ${sc}점 · 오차 ${(a * 100).toFixed(0)}cm`, false); if (D.i >= D.to) { D.wait = 12; D.fast = 1; } // 종착역: 모두 내릴 시간을 준다
}
const saveDrive = () => D && { r: D.r.id, dir: D.dir, from: D.i, to: D.to, clock: D.t, idx: D.T.trip.idx, wx: D.wx };
function finishDrive() { const L = D.log, r = D.r, dir = D.dir, o = { trip: D.T.trip, wx: D.wx }; endDrive(); showResult(r, dir, L, o); }
function step(dt) {
  const { sp, T } = D; D.t += dt;
  if (D.st === 'dwell') { D.wait -= dt; D.v = 0; if (D.auto && D.wait <= 0) { if (D.i >= D.to) return finishDrive(); if (D.t >= D.dep - 3) doorAction(); } return; }
  const S = target(), rem = S - D.d;
  if (D.st === 'back') { D.d -= Math.min(1.4, Math.max(.15, -rem)) * dt; if (D.d <= S + .2) { D.st = 'run'; arrive(D.d - S); } return; }
  let want;
  if (D.auto) D.usedAuto = true; if (D.auto && !D.eb1) { const k = (D.d + EXT) / STEP - D.p0, i = clamp(Math.floor(k), 0, D.prof.length - 2), bb = sp.b * .55, near = Math.sqrt(Math.max(0, 2 * bb * (rem - .02))), look = D.prof[Math.min(D.prof.length - 1, i + 1 + Math.floor(D.v * .4 / STEP))], vt = Math.min(rem < 1200 ? near : 999, D.prof[i], look + (rem < 100 ? 99 : 0)), next = D.prof[i + 1];
    want = clamp((vt - D.v) * 1.1 - (vt < D.prof[i] - .01 || rem < 60 || next < D.prof[i] - .01 ? bb : 0), -sp.b, accel(D.v, 5)); if (rem < .6 && D.v < .8) want = -D.v * 1.5;
    D.n = want > .03 ? clamp(Math.ceil(want / Math.max(.02, accel(D.v, 5)) * 5), 1, 5) : want < -.03 ? -clamp(Math.ceil(-want / sp.b * 7), 1, 7) : 0;
    if (D.v < .12 && rem < 1) { D.v = 0; return doorAction(); }
  } else { const n = D.eb1 ? -8 : D.n; want = n > 0 ? accel(D.v, n) : n === 0 ? 0 : (n === -8 ? -sp.b * 1.35 : sp.b * n / 7) * (WX[D.wx].brake || 1); want -= .004 + D.v * D.v * 6e-6; }
  const pa = D.acc, lag = D.auto && !D.eb1 ? .25 : .55; D.acc += (want - D.acc) * Math.min(1, dt / lag);
  const nv = D.v + D.acc * dt; if (nv <= 0) { if (D.v > .15 || D.v > 0 && Math.abs(D.acc) > .55) D.jerk += Math.abs(D.acc) > .6 ? .8 : 0; D.v = 0; D.acc = 0; if (D.eb1) { D.eb1 = false; D.n = -7; } } else D.v = nv; D.d += D.v * dt;
  if (Math.abs(D.acc - pa) / dt > 1.1 && !D.auto) D.jerk += dt * 1.2;
  // 과속 감시
  const lim = limAt(T, D.d), k = D.v * 3.6; D.lim = lim; if (!D.auto && k > lim + 2) { D.over += dt; if ((D.warnT -= dt) < 0) { Snd.warn(); D.warnT = .5; } if (k > lim + 12 && !D.eb1) { D.eb1 = true; D.eb++; say('과속으로 비상 제동이 걸렸습니다.', false); } }
  const dist = r => r < (D.r.main ? 2500 : 350); if (D.shown !== D.i && dist(rem)) { D.shown = D.i; Snd.chime(); const t = announce(); setTimeout(() => D && say(t), 1300); }
  if (rem < -sp.L) { D.log.push({ n: T.stn[D.i + 1].n, e: null, late: 0, sc: 0 }); D.i++; if (D.i >= D.to) return finishDrive(); say(`${T.stn[D.i].n}을 통과해 버렸습니다. 0점`, false); D.due = D.t + 60; planLeg(); D.due = D.t + D.plan; }
}
function frame(now) {
  if (!D) return; let el = Math.min(.1, (now - D.last) / 1000); D.last = now;
  if (D.fast > 1 && !D.auto && D.i < D.to && (D.st !== 'run' || target() - D.d < (D.r.main ? 5000 : 500))) D.fast = 1;
  let q = D.hold ? 0 : el * (D.auto || D.st === 'run' ? D.fast : 1); while (q > 0 && D) { const h = Math.min(.05, q); step(h); q -= h; } if (!D) return;
  D.msgT -= el; if (D.msgT < 0) D.msg = '';
  pipTick(el); render(el); if ((D.hc = (D.hc || 0) + 1) % 4 === 0) hud(); Snd.run(D.v, D.n > 0 || D.n < 0 && D.v > 3, D.r.main, Fat(D.T, D.d) === 1, D.acc, D.d);
}
function render(el) {
  const { T } = D, X = GLX, W = WX[D.wx], camD = D.cam === 0 ? D.d : D.cam === 1 ? D.d - 8 : D.cam === 2 ? Math.floor(D.d / 260) * 260 + 190 : D.cam >= 4 ? D.d - (D.car + .5) * X_cl() : platPos(), tun = Fat(T, D.d) === 1, camTun = Fat(T, camD) === 1, og = P(T, D.cam === 3 ? camD : D.d); D.vd = camD; D.tunC = camTun; UN.uT.value = (UN.uT.value + el) % 7200;
  // 청크
  const rv = D.pv ?? D.cam, cz = D.pv != null ? D.pz : D.pz = rv === 3 ? camD : D.d, c0 = Math.floor((cz - (rv || D.pip ? 400 : 120)) / CH), c1 = Math.floor((cz + ((X.dark > .9 && (rv === 0 || rv === 3)) ? 700 : Math.min(1400, W.fog + 50))) / CH); let made = 0;
  for (const [i, g] of X.chunks) if (i < c0 - 1 || i > c1 + 2) { dropChunk(g); X.chunks.delete(i); }
  const lo = Math.ceil((-EXT + 100) / CH), hi = Math.floor((T.len + EXT - 200) / CH);
  for (let i = Math.max(lo, c0); i <= Math.min(hi, c1); i++) if (!X.chunks.has(i) && (made < 1 || X.chunks.size < 6 || i < cz / CH + 3)) { const g = buildChunk(T, i); X.root.add(g); X.chunks.set(i, g); made++; X.sigDirty = 1; }
  for (const g of X.chunks.values()) g.position.set(g.userData.x - og.x, 0, -(g.userData.y - og.y));
  for (const [i, g] of X.chunks) { const z = Math.abs((i + .5) * CH - camD) - 50, lv = z < [30, 60, 90][X.q], tv = z < [60, 120, 220][X.q], u = g.userData; if (u.lv === lv && u.tv === tv) continue; u.lv = lv; u.tv = tv; for (const o of g.children) { if (o.userData.sl) o.geometry = lv ? X.sleeper : X.sleeper0; else if (o.userData.tu) o.visible = tv; } }
  // 출입문과 승객
  const dw = D.st === 'dwell'; if (dw) D.openT += el; { const w = Math.min(1, crowdHour(D.t, D.r) * (.55 + .45 * hubOf(T.stn[Math.min(D.i, T.stn.length - 1)].n))); if (D.ld == null) D.ld = w; if (atEnd()) { if (!D.off) planOff(); } else if (dw && D.openT > 2) D.ld += (w - D.ld) * Math.min(1, el * .25); } /* 문이 열려 있는 동안 승객 수가 바뀐다 */ D.open = clamp(D.open + (dw ? 1 : -1) * el * .55, 0, 1); const cur = T.all.indexOf(T.stn[D.i]);
  for (const g of X.chunks.values()) { for (const m of g.userData.doors) moveDoors(m, m.userData.s === cur && m.userData.side === T.side ? D.open : 0); }
  if (X.sigDirty || (D.fc = (D.fc || 0) + 1) % 10 === 0) { X.sigDirty = 0; lightSignals(T); }
  // 열차
  const M = X.model, cp = X.cam.position; X.riders = []; const tile = D.cam === 5 ? cctvNext() : null; if (tile) { const q = P(T, D.d - (tile.car + .5) * M.cl), l = T.side * T.g2; cp.set(q.x + q.dy * l - og.x, 3, -(q.y - q.dx * l - og.y)); } if (D.cam === 0) M.own.forEach(o => o.visible = false); else { placeTrain(M.own, M.cl, T, D.d, T.side, false, og, cp); const k = D.open * D.open * (3 - 2 * D.open); if (Math.abs(k - (M.dk ?? -1)) > .001) { M.dk = k; slideDoors(M.own, T.side, k, M.doorW); } }
  let n = 0; eachTrain(D.r, D.t % 86400, (dir, i, p) => { if (dir === D.dir || n > 1) return; const hd = D.r.len - p.d - D.sp.L / 2; if (hd > camD - 500 && hd < camD + 1450) placeTrain(M.other[n++], M.cl, T, hd, -T.side, true, og, cp); }); for (; n < 2; n++) M.other[n].forEach(o => o.visible = false);
  const hl = .04 + .96 * (X.night || 0); for (const s of [M.own, ...M.other]) { const h = s[0].getObjectByName('hl'); h.material.opacity = hl * .45; h.scale.setScalar(1.2 + 1.6 * hl); }
  // 카메라
  const c = X.cam, G = T.side * T.g2, w = (d, lat, y) => { const q = P(T, d); return new THREE.Vector3(q.x + q.dy * lat - og.x, y, -(q.y - q.dx * lat - og.y)); }; c.up.set(0, 1, 0);
  if (D.cam === 0) { // 운전실: 곡선에서 기울고 제동에 쏠리며 레일 이음매에 흔들린다
    const a = P(T, D.d - 20), b = P(T, D.d + 20), cv = Math.atan2(a.dx * b.dy - a.dy * b.dx, a.dx * b.dx + a.dy * b.dy) / 40, g = clamp(D.v * D.v * cv / 9.8, -.09, .09), k = Math.min(1, el * 2.2); D.bank += (g - D.bank) * k; D.pitch += (D.acc * .012 - D.pitch) * Math.min(1, el * 3.5);
    const s = Math.min(1, D.v / 28), jt = Math.exp(-((D.d % 25) / 2.2)) * s, sway = matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 1; c.position.copy(w(D.d - .6, G + T.side * -.42 + Math.sin(D.d * .043) * .018 * s * sway, 2.62 + (Math.sin(D.d * .31) * .006 * s - jt * .012) * sway));
    c.lookAt(w(D.d + 42, G * (1 - .02), 2.05 + D.pitch * 42)); c.rotateZ(D.bank * .55 + Math.sin(D.d * .06) * .0016 * s * sway); c.fov = innerWidth < innerHeight ? 76 : 58;
  } else if (D.cam === 1) { const z = D.orbit.z; if (tun) { c.position.copy(w(D.d + 24, G + T.side * -3.4, 3.1)); c.lookAt(w(D.d - 6, G, 2)); } else { const e = D.orbit.e, R = 34 * z, q = P(T, D.d - 12), an = Math.atan2(q.dy, q.dx) + D.orbit.a * T.side * -1, o = w(D.d - 12, G, 2.2); c.position.set(o.x + Math.cos(an) * R * Math.cos(e), Math.max(1.6, 2.2 + R * Math.sin(e)), o.z - Math.sin(an) * R * Math.cos(e)); c.lookAt(o); } c.fov = 46; }
  else if (D.cam === 3) { const G2 = T.side * (T.g2 + 1.62), ap = clamp(Math.abs(D.d - 30 - camD) / 60, 0, 1), o = D.orbit, a = (D.pa ?? 0); c.position.copy(w(camD, G2 + T.side * 2.55, 1.08 + 1.62)); const tg = w(camD - 17 * Math.cos(a), G2 + T.side * (1.15 - 17 * Math.sin(a)), 1.08 + 1.42); c.lookAt(tg); c.fov = innerWidth < innerHeight ? 72 : 54; }
  else if (D.cam === 4) { // 객실: 차 안에 서서 둘러본다
    const o = M.own[D.car], f = o.rev ? -1 : 1, s = Math.min(1, D.v / 28), y = D.ya ?? (D.ya = .16), cy = Math.cos(D.pb || 0); lcdScreen(); c.position.set((D.r.main ? 0 : -.1) + Math.sin(D.d * .043) * .012 * s, 2.72 + Math.sin(D.d * .31) * .004 * s, -M.cl * (D.car === 0 ? .36 : .33)); const tg = new THREE.Vector3(Math.sin(y) * cy * 5 + c.position.x, c.position.y + Math.sin(D.pb || 0) * 5 - .35, c.position.z + Math.cos(y) * cy * 5); o.localToWorld(c.position); o.localToWorld(tg); c.lookAt(tg); c.fov = innerWidth < innerHeight ? 84 : 66; }
  else if (tile) { // 객실 CCTV: 천장 구석에서 내려다본다
    const o = M.own[tile.car], e = tile.end ? 1 : -1; lcdScreen(); c.position.set(tile.end ? -.42 : .42, 3.02, e * M.cl * (e > 0 && (tile.car === 0 || tile.car === D.sp.cars - 1) ? .24 : .34)); const tg = new THREE.Vector3(-c.position.x * .6, 1.3, c.position.z - e * 4.6); o.localToWorld(c.position); o.localToWorld(tg); c.lookAt(tg); c.fov = innerWidth < innerHeight ? 84 : 74; }
  else { c.position.copy(w(camD, camTun ? G - T.side * 3.4 : -T.side * (T.g2 + 4.4), camTun ? 2.8 : 2.3)); c.lookAt(w(D.d - 6, G, 2)); c.fov = clamp(70 - Math.abs(camD - D.d) * .16, 30, 70); }
  { const nr = D.cam >= 4 ? .08 : .3; if (c.near !== nr) { c.near = nr; if (X.tm) X.tm.gls.opacity = D.cam >= 4 ? .08 : .42; } } c.updateProjectionMatrix(); updateLight(el, D.cam >= 2 ? camTun : tun, camTun, c.position, og); moveTraffic(T, el, og); const f = new THREE.Vector3(); c.getWorldDirection(f); f.y = 0; f.normalize(); if (D.cam === 0) f.set(og.dx, 0, -og.dy); updateWeather(el, D.cam >= 4 || (D.cam >= 2 ? camTun : tun), f, c.position);
  drawCrowd(T, og, c.position, T.side, dw ? cur : -1); if (D.pv != null) { pipDraw(c); return; } renderPost(c, X.sunDir, X.night); if (tile) cctvDraw(tile); windshield(el, tun); autoQuality(el);
}
// ---------- 객실 CCTV ----------
const pcCar = () => D.r.main && (LIVERY[trainKey(D.r)] || {}).pc, firstCar = () => D.r.k === '무궁화' || pcCar() ? 1 : 0, carEnd = () => D.sp.cars - (pcCar() ? 1 : 0); // 기관차와 동력차에는 객실이 없다
function cctvTiles() { // 지금 화면에 나오는 카메라들
  if (D.big) return [D.big]; const n = Math.min(4, carEnd() - firstCar()), s = clamp(D.car, firstCar(), carEnd() - n); return Array.from({ length: Math.min(4, n * 2) }, (_, i) => ({ car: s + i % n, end: i < n ? 0 : 1 })); }
function cctvNext() { if (D.pv != null) return { car: D.pc, end: 0 }; const L = cctvTiles(); D.ct = ((D.ct ?? -1) + 1) % L.length; return { ...L[D.ct], i: D.ct, n: L.length }; } // 한 번에 한 대씩 돌아가며 그린다
function cctvDraw(t) {
  const cv = $('#cctv canvas'), g = cv.getContext('2d'), src = GLX.ren.domElement, dp = Math.min(devicePixelRatio || 1, 1.5), W = Math.round(cv.clientWidth * dp), H = Math.round(cv.clientHeight * dp); if (!W || !H) return; if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  const cols = t.n > 1 ? 2 : 1, rows = t.n > 2 ? 2 : 1, tw = W / cols, th = H / rows, x = t.i % cols * tw, y = (t.i / cols | 0) * th, vis = src.height * (1 - (short.matches ? 0 : $('#desk').offsetHeight / innerHeight)), k = Math.min(src.width / tw, vis / th), sw = tw * k, sh = th * k;
  g.drawImage(src, (src.width - sw) / 2, (vis - sh) / 2, sw, sh, x + 1, y + 1, tw - 2, th - 2); g.fillStyle = 'rgba(0,0,0,.1)'; for (let q = y; q < y + th; q += 4) g.fillRect(x, q, tw, 1.3); // 주사선
}
const pipOn = () => D.pip && D.cam !== 5 && D.cam !== 4;
function pipTick(el) { // 운전 화면 구석의 작은 모니터: 1초에 몇 번만 새로 그린다
  if (!pipOn()) return; D.pt = (D.pt ?? 9) + el; D.ema = (D.ema ?? .03) * .95 + el * .05; if (D.pt < clamp(D.ema * 4, .12, .8)) return; D.pt = 0; const X = GLX, main = X.cam, car = D.car, c = X.pipCam || (X.pipCam = new THREE.PerspectiveCamera(74, 1.5, .08, 7000));
  D.pv = D.cam; D.cam = 5; D.car = D.pc; X.cam = c; try { render(0); } finally { X.cam = main; D.cam = D.pv; D.pv = null; D.car = car; } }
function pipDraw(c) { const cv = $('#pip canvas'), k = Math.min(devicePixelRatio || 1, 1.5), src = GLX.ren.domElement, w = Math.min(src.width, Math.round((cv.clientWidth || 180) * k)), h = Math.min(src.height, Math.round((cv.clientHeight || 120) * k)); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } renderPip(c, w, h); const g = cv.getContext('2d'); g.drawImage(src, 0, src.height - h, w, h, 0, 0, w, h); g.fillStyle = 'rgba(0,0,0,.1)'; for (let y = 0; y < h; y += 4) g.fillRect(0, y, w, 1.3); }
function cctvHud() {
  $('#pip').hidden = !pipOn(); if (pipOn()) { const r = GLX && GLX.model ? aboard(D.pc) : 0; $('#pip b').textContent = `${D.pc + 1}호차`; $('#pip span').innerHTML = `${r}명<br>${loadName(D.pc)}`; }
  const on = D.cam === 5, box = $('#cctv'); box.hidden = !on; $('#drive').dataset.cam = D.cam; if (!on) return; const L = cctvTiles(); box.dataset.n = L.length; [...box.querySelectorAll('button')].forEach((b, i) => { const t = L[i]; b.hidden = !t; if (!t) return; const r = aboard(t.car); b.children[0].textContent = `${t.car + 1}호차 카메라 ${t.end + 1}`; b.children[1].textContent = `${hms(D.t)} · 승객 ${r}명 · ${loadName(t.car)}`; b.setAttribute('aria-label', `${t.car + 1}호차 ${D.big ? '작게' : '크게'} 보기`); }); }
// ---------- 종착역 하차 ----------
const atEnd = () => D.st === 'dwell' && D.i >= D.to;
function planOff() { // 가까운 문으로 줄을 서서 내리는 차례를 정한다
  D.off = []; let mx = 0; const gap = D.r.main ? .55 : .7, s = -D.T.side; GLX.model.own.forEach((o, i) => { const n = riderCount(o, i), q = new Map(); D.off[i] = o.riders.slice(0, n).map(p => { const z = o.dz.reduce((a, b) => Math.abs(b - p.z) < Math.abs(a - p.z) ? b : a, o.dz[0]); return { p, z, l: Math.abs(z - p.z) }; }).sort((a, b) => a.l - b.l).map(e => { const { p, z } = e, k = q.get(z) || 0, g = p.q < .5 ? -1 : 1; q.set(z, k + 1); const side = (k % 2 - .5) * .5, Q = [[p.x, p.z], [clamp(p.x, -.3, .3), p.z], [side * .8, z + side], [s * 1.75, z + side], [s * (2.7 + p.q * .7), z + side + g * .8], [s * (2.7 + p.q * .7), z + side + g * 26]]; let len = 0; for (let j = 0; j < 3; j++) len += Math.hypot(Q[j + 1][0] - Q[j][0], Q[j + 1][1] - Q[j][1]); const v = 1.15, out = Math.max(1.6 + k * gap, 1.6 + len / v); p.off = { Q, v, t0: out - len / v, out }; mx = Math.max(mx, out); return p; }); });
  D.wait = Math.max(D.wait, Math.min(30, mx + 1 - D.openT)); }
function offPos(p) { // 내리는 승객의 지금 위치. 다 걸어가면 null
  let t = D.openT - p.off.t0; const Q = p.off.Q; if (t <= 0) return { x: p.x, z: p.z, r: p.r, k: p.stand, y: p.y }; for (let i = 0; i < Q.length - 1; i++) { const [a, b] = [Q[i], Q[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), T = l / p.off.v; if (t < T) { const f = t / T; return { x: a[0] + (b[0] - a[0]) * f, z: a[1] + (b[1] - a[1]) * f, r: Math.atan2(b[0] - a[0], b[1] - a[1]), k: 'walk', y: FL - (i > 2 ? .05 : 0) }; } t -= T; } return null; }
const aboard = i => D.off ? D.off[i].filter(p => D.openT < p.off.out).length : riderCount(GLX.model.own[i], i);
const leftOn = () => D.off ? D.off.reduce((a, L, i) => a + aboard(i), 0) : 0;
const loadName = i => { if (!D.off) return crowdName(D.ld ?? .5, D.r.main); const n = aboard(i); return n ? '내리는 중' : '모두 내림'; };
const X_cl = () => D.sp.L / D.sp.cars;
function platPos() { // 승강장 시점: 서 있는 역이거나 곧 들어갈 역
  const T = D.T, h = D.sp.L / 2, near = D.st !== 'run' || D.i >= D.to ? D.i : D.d - (T.stn[D.i].d + h) < 260 ? D.i : D.i + 1; return T.stn[near].d + h - (D.r.main ? 34 : 24); }
function cabFrame(r) { // 앞유리 모양은 차량 앞모습에 맞춘다
  const F = r.main ? null : faceOf(r), k = r.main ? (r.k === '무궁화' ? 'loco' : 'hsr') : F.t, W = { kor: 'M40 600 L58 120 Q64 46 140 42 L860 42 Q936 46 942 120 L960 600Z', smart: 'M48 600 L66 78 Q70 44 106 42 L894 42 Q930 44 934 78 L952 600Z', old: 'M30 600 L44 66 Q46 44 70 42 L640 42 Q656 43 656 58 L664 600Z M716 600 L706 58 Q706 43 722 42 L930 42 Q954 44 956 66 L970 600Z', aero: 'M8 600 Q20 200 120 70 Q142 42 190 40 L810 40 Q858 42 880 70 Q980 200 992 600Z', lrt: 'M16 600 L30 70 Q34 38 72 36 L928 36 Q966 38 970 70 L984 600Z', hsr: 'M60 600 Q70 210 190 110 Q240 74 330 72 L670 72 Q760 74 810 110 Q930 210 940 600Z', loco: 'M34 600 L52 96 Q54 70 80 68 L560 68 Q574 69 574 84 L580 600Z M632 600 L626 84 Q626 69 640 68 L920 68 Q946 70 948 96 L966 600Z' }[k];
  $('#frame').innerHTML = `<path d="M0 0H1000V600H0Z ${W}" fill="url(#tp)" fill-rule="evenodd"/><path d="${W}" fill="none" stroke="#040506" stroke-width="11"/><path d="${W}" fill="none" stroke="#5d6a6d" stroke-width="1.6" opacity=".55"/>${k === 'lrt' || k === 'hsr' ? '' : '<path d="M96 48 H' + (k === 'old' ? 640 : k === 'loco' ? 560 : 904) + ' V104 Q' + (k === 'old' || k === 'loco' ? 340 : 500) + ' 112 90 104Z" fill="url(#sd)"/>'}<path d="M0 578 Q500 540 1000 578 V600 H0Z" fill="url(#cw)"/>`; }
function windshield(el, tun) { // 앞유리 빗방울과 와이퍼
  const on = D.cam === 0; $('#cab').style.display = on ? '' : 'none'; const cv = $('#glass'), W = WX[D.wx], wet = on && (W.wet || W.snow); cv.style.display = wet ? '' : 'none'; $('#wiper').style.display = wet ? '' : 'none'; if (!wet) return;
  const w = cv.clientWidth, h = cv.clientHeight; if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } const g = cv.getContext('2d'), rate = tun ? 0 : (W.snow ? 45 : 130) * (1 + D.v / 30); for (let n = rate * el + Math.random(); n > 1; n--) D.drops.push({ x: Math.random() * w, y: Math.random() * h, r: (W.snow ? 1.4 : .9) + Math.random() * Math.random() * 3.6, v: 0 });
  D.wipe += el * (tun ? .45 : 1); const ph = (D.wipe % 2.2) / 1.5, ang = ph < 1 ? Math.sin(ph * Math.PI) * 104 - 52 : -52, px = w / 2, py = h * 1.05, R = Math.hypot(w * .36, h * .82), pa = D.pw ?? ang; D.pw = ang; $('#wiper').setAttribute('transform', `rotate(${ang} 500 630)`);
  g.clearRect(0, 0, w, h); D.drops = D.drops.filter(p => { p.v += (p.r > 2.6 ? 26 : 0) * el; p.y -= Math.min(D.v * .5, 24) * el * (p.r > 2 ? 1 : .15) - p.v * el; const a = Math.atan2((p.x - px) / w * 1000, (py - p.y) / h * 600) * 57.3; if (p.y < 0 || p.y > h || (Math.hypot(p.x - px, p.y - py) < R && (a - ang) * (a - pa) <= 0)) return false; g.beginPath(); g.ellipse(p.x, p.y, p.r, p.r * 1.25, 0, 0, 7); g.fillStyle = W.snow ? 'rgba(240,246,250,.75)' : 'rgba(175,198,210,.3)'; g.fill(); if (!W.snow && p.r > 1.7) { g.beginPath(); g.arc(p.x - p.r * .3, p.y - p.r * .4, p.r * .32, 0, 7); g.fillStyle = 'rgba(255,255,255,.75)'; g.fill(); } return true; }); if (D.drops.length > 1400) D.drops.splice(0, 200);
}
const short = matchMedia('(max-height:560px)');
function autoQuality(el) { // 느리면 해상도와 그림자를 낮춘다
  const X = GLX; if (document.hidden) return; X.ft += el; if (++X.fn < 70) return; const m = X.ft / X.fn; X.ft = X.fn = 0; if (D.t0q == null) { D.t0q = 1; return; } if (m > .034 && X.q > 0) { X.q--; X.sun.shadow.mapSize.setScalar(X.q ? 1536 : 1024); if (X.sun.shadow.map) { X.sun.shadow.map.dispose(); X.sun.shadow.map = null; } resizeGL(); }
}
function resizeGL() { if (!GLX || $('#drive').hidden) return; const w = innerWidth, h = innerHeight; GLX.ren.setPixelRatio(Math.min(devicePixelRatio || 1, [.85, 1.2, 1.5][GLX.q])); GLX.ren.setSize(w, h, false); GLX.cam.aspect = w / h; const dh = short.matches ? 0 : $('#desk').offsetHeight; GLX.cam.setViewOffset(w, h, 0, dh * .42, w, h); }
