// 무전: 관제, 같은 노선의 앞뒤 열차와 맞은편 열차, 가까운 역을 지나는 다른 노선 열차와 이야기한다.
// 상대는 지도 위에서 실제로 달리고 있는 열차이고, 대답은 그 열차의 지금 위치와 속도로 만든다.
const callName = (r, dir, i) => `${lineName(r.k)} ${trainNo(r, dir, i).split(' ').pop()} 열차`;
// 지금 가장 가까운 역(서지 않고 지나는 역 포함). 이름 녹음은 어느 노선이든 정차역이면 있다. 고속선처럼 3km 안에 역이 없으면 역 사이라고 말한다
let heardP = null; const heard = () => heardP = heardP || new Set(ROUTES.flatMap(r => r.s.map(s => s[0].trim())));
function nearSt(o) { let n = null, w = o.p.stop ? 600 : 3000; for (const s of [...o.r.s, ...o.r.p]) { const z = Math.abs((o.dir ? o.r.len - s[1] : s[1]) - o.p.d); if (z < w && heard().has(s[0].trim())) { w = z; n = s[0].trim(); } } return n; }
function whereIs(o) { const n = o.p.stop ? tStop(o.r, o.dir, o.T, o.p.i).trim() : nearSt(o); return `${n ? n + '역 부근입니다.' : '지금은 역과 역 사이를 달리고 있습니다.'} ${o.p.stop ? '정차 중입니다.' : `시속 ${clamp(Math.round(o.p.v * .36) * 10, 10, 330)}km로 가고 있습니다.`}`; }
function radioNear() { // 지금 부를 수 있는 열차
  const t = D.t % 86400, me = D.d - D.sp.L / 2, L = [], B = {}, best = (k, z, o) => { if (!B[k] || z < B[k].z) B[k] = { ...o, k, z }; };
  eachTrain(D.r, t, (dir, i, p, T) => { const o = { r: D.r, dir, i, p, T }; if (dir === D.dir) { const z = p.d - me; if (z > 300) best('앞', z, o); else if (z < -300) best('뒤', -z, o); } else best('맞은편', Math.abs(D.r.len - p.d - me), o); });
  const N = [D.T.stn[D.i], D.T.stn[Math.min(D.to, D.i + 1)]], h = P(D.T, D.d); for (const s of N) for (const q of STN) if (q.n === s.n && Math.hypot(q.x - h.x, q.y - h.y) < 4000) for (const { r, i: si } of q.on) if (r.k !== D.r.k) eachTrain(r, t, (dir, i, p, T) => { const at = dir ? r.len - r.s[si][1] : r.s[si][1], z = Math.abs(p.d - at); if (z < 9000) best('다른 노선', z, { r, dir, i, p, T, st: s.n }); });
  for (const k of ['앞', '뒤', '맞은편', '다른 노선']) if (B[k]) L.push(B[k]); return L; }
const kmTo = z => { const k = z / 1000; const s = k < 4.75 ? .5 : k < 9.5 ? 1 : k < 47.5 ? 5 : k < 95 ? 10 : 50; return z < 950 ? `${Math.max(100, Math.round(z / 100) * 100)}m` : `${Math.min(450, Math.round(k / s) * s)}km`; }; // 녹음해 둔 거리만 말한다
const ROADSAY = { clear: '시야가 좋고 레일도 말라 있습니다', cloudy: '흐리지만 시야는 괜찮습니다', rain: '비 때문에 레일이 미끄럽습니다. 제동을 일찍 잡으세요', snow: '눈이 쌓여 잘 미끄러집니다. 역 앞에서 미리 줄이세요' };
// 할 말: [단추, 내가 하는 말, 대답(함수)]
function radioTalk(o) {
  if (!o) { const ev = D.ev && D.ev.st === 'on' && !D.ev.rd, late = D.st === 'run' ? D.t - D.due : D.t - D.dep, L = [];
    if (ev && D.ev.f) L.push([`${EV[D.ev.k].n} 보고`, `${EV[D.ev.k].cab ? '' : `${D.ev.car + 1}호차입니다. `}${EV[D.ev.k].rs}`, () => { const e = D.ev; if (!e || !e.f) return '확인했습니다.'; const j = (e.T || []).findIndex((o, i) => /관제에 보고/.test(o[0]) && !e.did[i]); if (j >= 0) { evDo(j); e.rpW = 0; rvStop(); } e.rd = 1; return EV[e.k].rp; }]); else if (ev) L.push(['돌발상황 보고', `${D.ev.car + 1}호차입니다. ${EV[D.ev.k].n} 신고가 있습니다.`, () => { if (D.ev) { D.ev.rd = 1; D.ev.sc = (D.ev.sc || 0) + 2; } return '알겠습니다. 다음 역에 직원을 대기시키겠습니다. 안내방송을 해 주세요.'; }]);
    if (late > 5 && D.st === 'run') L.push(['지연 보고', late > 304 ? '예정보다 5분 넘게 늦습니다.' : `예정보다 ${[10, 20, 30, 60, 120, 180, 240].reduce((a, b) => Math.abs(b - late) < Math.abs(a - late) ? b : a)}초 늦습니다.`, () => { if (D.mi) return '확인했습니다. 무리하지 말고 제한 속도를 지키세요.'; if (D.rdl === D.i) return '이미 조정했습니다. 안전하게 오세요.'; D.rdl = D.i; D.due += 30; return '확인했습니다. 다음 역 도착 시각을 30초 늦춰 두었습니다.'; }]);
    L.push(['앞 상황 묻기', any(TALK.ahead), () => { const a = radioNear().find(x => x.k === '앞'); return `${a ? `앞에 열차가 있습니다. 거리는 약 ${kmTo(a.z)}입니다.` : any(TALK.empty)} ${any(TALK.road[D.wx])}`; }]);
    L.push(['이상 없음 보고', any(TALK.fine), () => any(TALK.good)], ['승강장 혼잡 알림', any(TALK.crowd), () => any(TALK.crowdA)], ['무전 감도 확인', any(TALK.test), () => any(TALK.testA)]); return L; }
  const same = o.r === D.r, h = D.t / 3600 % 24, busy = h > 7 && h < 9.5 || h > 17.5 && h < 20, L = [['위치 묻기', any(TALK.where), () => { const n = radioNear().find(x => x.k === o.k && x.i === o.i && x.r === o.r) || o; return `${whereIs(n)}${n.r === D.r ? ` 거리는 약 ${kmTo(n.z)}입니다.` : ''}`; }]];
  L.push(['선로 상황 묻기', any(TALK.track), () => any(TALK.trackA[D.wx])]);
  if (o.k === '뒤') L.push(['간격 부탁', any(TALK.gap), () => any(TALK.gapA)]); else if (!same) L.push(['환승 승객 알림', any(TALK.xfer), () => any(TALK.xferA)]);
  L.push(['손님 많은지 묻기', any(TALK.load), () => any(busy ? TALK.loadY : TALK.loadN)], ['교대 묻기', any(TALK.shift), () => any(TALK.shiftA)], ['인사', any(TALK.hi), () => any(TALK.hiA)]); return L; }
// 같은 말이 잇달아 나오지 않게 고른다
const usedT = new Map(), any = L => { const k = L[0], u = usedT.get(k), c = L.filter(t => t !== u), t = (c.length ? c : L)[Math.floor(Math.random() * (c.length || L.length))]; usedT.set(k, t); return t; };
const TALK = {
  // 내가 하는 말
  ahead: ['관제, 앞 구간 상황 좀 알려 주세요.', '관제, 앞에 열차 있습니까?', '관제, 앞쪽에 특이사항 있으면 알려 주세요.'], fine: ['관제, 현재까지 이상 없습니다.', '관제, 여기 이상 없이 잘 가고 있습니다.', '관제, 정상 운행 중입니다.'],
  crowd: ['관제, 승강장에 손님이 많습니다.', '관제, 손님이 많아서 문 닫는 데 시간이 좀 걸립니다.'], test: ['관제, 무전 감도 확인 부탁드립니다.', '관제, 제 목소리 잘 들립니까?'],
  where: ['지금 어디쯤 가고 계세요?', '기관사님, 지금 위치가 어디십니까?', '혹시 지금 어디 지나고 계십니까?'], track: ['그쪽 선로는 좀 어때요?', '지나오신 길에 특이사항 있습니까?', '거기 레일 상태 괜찮습니까?'],
  gap: ['간격 조금만 벌려 주세요, 부탁드립니다.', '저희가 좀 천천히 가니까, 여유 있게 따라와 주세요.'], xfer: ['이번 역에 갈아타는 손님이 많네요, 참고하세요.', '저희 쪽에서 손님이 많이 넘어갈 것 같습니다.'],
  load: ['오늘 손님 많습니까?', '그쪽은 좀 붐빕니까?'], shift: ['교대 언제 하세요?', '오늘 몇 번 더 도세요?'], hi: ['수고 많으십니다, 안전 운행하세요.', '고생하십니다, 조심히 가세요.', '오늘도 수고하세요.'],
  // 관제의 대답
  empty: ['앞쪽 가까이에는 열차가 없습니다, 그대로 가시면 됩니다.', '앞은 비어 있습니다, 정상 속도로 가세요.'], good: ['네, 확인했습니다, 계속 수고해 주세요.', '네, 좋습니다, 안전 운행 부탁드립니다.', '네, 수고 많으십니다, 이상 있으면 바로 불러 주세요.'],
  crowdA: ['네, 확인했습니다, 역에 연락해서 안전요원 보내겠습니다.', '네, 서두르지 마시고, 문 닫을 때 한 번 더 살펴 주세요.'], testA: ['네, 감도 아주 좋습니다, 잘 들립니다.', '네, 잘 들립니다, 이쪽 소리도 괜찮습니까?'],
  road: { clear: ['날씨도 좋고 레일도 말라 있으니까, 편하게 가세요.', '시야 좋습니다, 특이사항 없습니다.'], cloudy: ['좀 흐리긴 한데, 운행에는 지장 없습니다.'], rain: ['비가 와서 레일이 미끄럽습니다, 제동은 평소보다 일찍 잡으세요.'], snow: ['눈 때문에 많이 미끄럽습니다, 역 들어갈 때 미리 줄이세요.'] },
  // 다른 기관사의 대답
  trackA: { clear: ['네, 이상 없습니다, 레일도 잘 말라 있어요.', '아무 문제 없습니다, 그냥 오시면 돼요.'], cloudy: ['좀 흐린데 앞은 잘 보입니다, 이상 없어요.', '아무 문제 없습니다, 그냥 오시면 돼요.'], rain: ['비 때문에 좀 미끄럽습니다, 제동 일찍 잡으세요.', '빗길이라 바퀴가 조금씩 헛돕니다, 살살 오세요.'], snow: ['눈이 쌓여서 꽤 미끄럽습니다, 미리미리 줄이세요.'] },
  gapA: ['네, 알겠습니다, 조금 천천히 따라가겠습니다.', '예, 간격 벌리겠습니다, 걱정 마세요.'], xferA: ['네, 고맙습니다, 문 천천히 닫겠습니다.', '아, 그래요, 승강장 한 번 더 보고 출발하겠습니다.'],
  loadY: ['말도 마세요, 오늘 꽉 찼습니다.', '지금 시간에는 뭐, 발 디딜 틈이 없죠.'], loadN: ['아니요, 오늘은 좀 한산하네요.', '앉을 자리 넉넉합니다, 조용하네요.'], shiftA: ['종점 가서 교대합니다, 조금만 더 힘내야죠.', '아직 멀었습니다, 한 번 더 다녀와야 돼요.'],
  hiA: ['네, 고생하십니다, 조심히 가세요.', '감사합니다, 기관사님도 안전 운행하세요.', '예, 수고하세요.'],
};
// 걸려 오는 무전: [누구(관제 c, 앞 a, 뒤 b, 맞은편 o), 하는 말, [단추, 내 말, 대답]…]
const CALLS = [
  ['c', '관제입니다, 지금 운행 상태 어떻습니까?', ['이상 없음', '네, 이상 없습니다, 정상 운행 중입니다.', '네, 좋습니다, 안전 운행 부탁드립니다.'], ['조금 늦음', '조금 늦고 있습니다, 천천히 맞춰 보겠습니다.', '네, 무리하지 마시고 안전하게 오세요.']],
  ['c', '관제입니다, 앞에 밤새 선로 작업한 곳이 있으니까, 살피면서 가 주세요.', ['알겠습니다', '네, 잘 살피면서 가겠습니다.', '네, 수고하세요.']],
  ['c', '관제입니다, 다음 역에 손님이 많이 몰려 있습니다, 들어갈 때 조심하세요.', ['알겠습니다', '네, 천천히 들어가겠습니다.', '네, 부탁드립니다.'], ['안전요원 요청', '승강장에 안전요원 좀 부탁드립니다.', '네, 바로 연락하겠습니다.']],
  ['a', '앞에 가는 열차입니다, 손님이 많아서 좀 늦게 출발했습니다, 천천히 오세요.', ['알겠습니다', '네, 천천히 가겠습니다.', '네, 고맙습니다.']],
  ['a', '앞 열차입니다, 뒤에 잘 따라오고 계시죠?', ['잘 가고 있습니다', '네, 잘 따라가고 있습니다.', '예, 수고하세요.'], ['간격 확인', '네, 간격 지키면서 가고 있습니다.', '네, 고맙습니다.']],
  ['b', '뒤에 따라가는 열차입니다, 앞에 별일 없으시죠?', ['이상 없음', '네, 별일 없습니다, 그대로 오시면 됩니다.', '네, 고맙습니다.'], ['천천히 오세요', '앞이 조금 밀려 있습니다, 천천히 오세요.', '네, 알겠습니다, 조금 천천히 따라가겠습니다.']],
  ['o', '마주 가는 열차입니다, 지나오신 길에 이상 없었습니까?', ['이상 없음', '네, 이상 없었습니다, 조심히 가세요.', '예, 수고하세요.'], ['흔들리는 곳 있음', '좀 흔들리는 데가 있었습니다, 살살 가세요.', '아, 그래요, 천천히 지나가겠습니다, 고맙습니다.']],
  ['o', '맞은편 지나갑니다, 수고 많으십니다.', ['인사', '네, 수고하세요.', '예, 조심히 가세요.']] ];
const pttClick = up => { if (Snd.on && Snd.tone) try { Snd.tone(up ? 1500 : 1150, 0, .05, 'square', .035); Snd.tone(up ? 1900 : 850, .06, .05, 'square', .03); } catch { /* 소리가 꺼져 있다 */ } };
// ---------- 무전 목소리 ----------
// 문장마다 따로 녹음해 두고(tools/voice_radio.py) 마침표에서 이어 튼다. c 관제, d 기관사, m·f 나
const rvMe = () => gset.mv || 'm', rvCut = t => t.split(/(?<=[.?])\s+/).filter(Boolean), rvP = {};
const rvWho = c => c.nm === '관제' ? ['c', 1] : ['d', c.o ? .92 + (c.o.i * 7 + c.o.dir * 5 + c.o.r.id * 3) % 11 * .016 : 1]; // 기관사마다 목소리 높이가 조금씩 다르다
const rvLoad = n => 'cdmf'.includes(n) ? Promise.all([rvGet(n), rvGet('t' + n)]) : rvGet(n); // t로 시작하는 묶음은 한 마디를 통째로 녹음한 말(tools/voice_talk.py)
const rvGet = n => rvP[n] = rvP[n] || new Promise(ok => { const s = document.createElement('script'); s.src = `voice/radio-${n}.js`; s.onload = () => ok(1); s.onerror = () => { delete rvP[n]; s.remove(); ok(0); }; document.head.appendChild(s); });
function rvBus() { // 무전기 소리: 좁은 음역, 눌린 음량, 약간의 찌그러짐
  if (Snd.rv) return Snd.rv; const c = Snd.c, F = (t, f, q) => { const a = c.createBiquadFilter(); a.type = t; a.frequency.value = f; a.Q.value = q; return a; }, i = c.createGain(), h = F('highpass', 380, .8), h2 = F('highpass', 300, .6), w = c.createWaveShaper(), l = F('lowpass', 2800, .9), p = F('peaking', 1700, 1), k = c.createDynamicsCompressor(), o = c.createGain(), v = new Float32Array(512); for (let j = 0; j < 512; j++) { const x = j / 256 - 1; v[j] = Math.tanh(x * 2.6) * .8; } w.curve = v; p.gain.value = 4; k.threshold.value = -24; k.ratio.value = 6; i.gain.value = 2.2; o.gain.value = .8; i.connect(h); h.connect(h2); h2.connect(w); w.connect(l); l.connect(p); p.connect(k); k.connect(o); o.connect(Snd.m); return Snd.rv = i; }
function rvHiss(at, len, cab) { // cab: 상대가 달리는 기관실에 있으면 뒤에서 열차 소리가 함께 들린다
  const c = Snd.c, n = Math.ceil(c.sampleRate * len), b = c.createBuffer(1, n, c.sampleRate), y = b.getChannelData(0); let q = 0, q2 = 0; for (let i = 0; i < n; i++) { const t = i / c.sampleRate, w = Math.random() * 2 - 1; q += .09 * (w - q); q2 += .03 * (q - q2); y[i] = w * (i > n - c.sampleRate * .09 ? .13 : .014 + .006 * Math.sin(t * 3.1) * Math.sin(t * 7.7)) + (cab ? (q - q2) * .2 * (1 + .35 * Math.sin(t * 9.4)) * Math.min(1, t * 12) : 0); } const s = c.createBufferSource(); s.buffer = b; s.connect(rvBus()); s.start(at); Snd.rvs.push(s); } // 말하는 동안의 잡음과 끊을 때 '칙'
function rvStop() { Snd.rvN = (Snd.rvN || 0) + 1; (Snd.rvs || []).forEach(s => { try { s.stop(); } catch { /* 이미 끝났다 */ } }); Snd.rvs = []; Snd.rvOn = 0; }
async function rvSay(who, text) { // 말하는 데 걸리는 시간(초)을 돌려준다. 소리가 꺼져 있으면 0
  const [v, rate] = [].concat(who, 1); rvStop(); const me = Snd.rvN; pttClick(1); if (!Snd.on || !Snd.c) return 0; const L = rvCut(text); Snd.rvOn = 1;
  await Promise.all([rvLoad(v), ...L.filter(t => /역 부근입니다\.$/.test(t)).map(t => rvLoad('s' + [...t].reduce((a, x) => a + x.codePointAt(0), 0) % 16))]); const V = window.RVX && RVX[v] || {}; if (me !== Snd.rvN) return 0;
  try { const B = (await Promise.all(L.map(t => V[t] ? new Promise((y, n) => { const s = atob(V[t]), u = new Uint8Array(s.length); for (let i = 0; i < u.length; i++) u[i] = s.charCodeAt(i); Snd.c.decodeAudioData(u.buffer, y, n); }) : null))).filter(Boolean); if (me !== Snd.rvN) return 0; const t0 = Snd.c.currentTime + .22; let at = t0; for (const b of B) { const s = Snd.c.createBufferSource(); s.buffer = b; s.playbackRate.value = rate * (.985 + Math.random() * .03); s.connect(rvBus()); s.start(at); at += b.duration / rate + .1 + Math.random() * .22; Snd.rvs.push(s); } if (B.length) rvHiss(t0 - .1, at - t0 + .2, v !== 'c'); setTimeout(() => { if (me === Snd.rvN) Snd.rvOn = 0; }, (at - t0 + .4) * 1000); return at - t0 + .3; } catch { Snd.rvOn = 0; return 0; } }
function rvAsk(R, t) { R.log.push(['나', t]); R.wait = 30; rvSay(rvMe(), t).then(s => { R.wait = Math.max(.9, s + .35 + Math.random() * .5); }); } // 내 말이 끝나면 상대가 대답한다
function radioOpen(on, call) { if (!D) return; if (!on) { if (D.rd) { pttClick(0); rvStop(); } D.rd = null; $('#radio').hidden = true; hud(); return; } D.rd = { L: call ? [] : radioNear(), who: call ? call.who : undefined, log: call ? [[call.nm, call.t]] : [], call, t: 0 }; pttClick(1); if (call) rvSay(rvWho(call), call.t); else rvLoad(rvMe()); radioDraw(); hud(); }
function radioDraw() {
  const R = D.rd, el = $('#radio'); if (!R) return; const nm = R.who === undefined ? '' : R.who ? callName(R.who.r, R.who.dir, R.who.i) : '관제';
  const log = R.log.slice(-2).map(([w, t]) => `<p class="${w === '나' ? 'me' : ''}"><b>${esc(w)}</b>${esc(t)}</p>`).join('') + (R.wait > 0 ? '<p class="w">응답을 기다리는 중…</p>' : '');
  const btn = R.call ? R.call.a.map((a, i) => `<button data-a="${i}">${esc(a[0])}</button>`).join('') : R.who === undefined ? `<button data-w="-1">관제<small>운행 전체를 살피는 곳</small></button>` + R.L.map((o, i) => `<button data-w="${i}">${o.k === '다른 노선' ? '' : o.k + ' · '}${esc(callName(o.r, o.dir, o.i).replace(/ 열차$/, ''))}<small>${o.r === D.r ? kmTo(o.z) + (o.k === '뒤' ? ' 뒤' : ' 앞') : esc(o.st) + '역 근처'}</small></button>`).join('') + `<button data-v="1" class="b">내 목소리: ${rvMe() === 'm' ? '남성' : '여성'}<small>눌러서 바꾸기</small></button>` : R.wait > 0 ? '' : radioTalk(R.who).map((q, i) => `<button data-q="${i}">${q[0]}</button>`).join('');
  el.innerHTML = `<div class="h"><b>${R.call ? '무전 수신' : nm ? `무전 · ${esc(nm)}` : '누구를 부를까요?'}</b>${R.who !== undefined && !R.call ? '<button data-b="1">다른 곳</button>' : ''}<button data-x="1" aria-label="무전기 내려놓기">닫기</button></div>${log}<div class="g">${btn}</div>`; el.hidden = false; }
$('#radio').onclick = e => {
  const b = e.target.closest('button'), R = D && D.rd; if (!b || !R) return; const d = b.dataset; if (d.x) return radioOpen(false); R.t = 0; if (d.v) { gset.mv = rvMe() === 'm' ? 'f' : 'm'; gsave(); rvSay(rvMe(), '알겠습니다.'); radioDraw(); return; }
  if (d.b) { R.who = undefined; R.L = radioNear(); R.log = []; } else if (d.w) { R.who = +d.w < 0 ? null : R.L[+d.w]; R.log = []; pttClick(1); } else if (d.q) { const q = radioTalk(R.who)[+d.q]; if (!q) return; R.ans = q[2]; rvAsk(R, q[1]); } else if (d.a) { const a = R.call.a[+d.a]; R.log = []; R.call = { ...R.call, a: [] }; R.ans = () => a[2]; R.bye = 1; rvAsk(R, a[1]); }
  radioDraw(); hud(); };
function radioTick(el) {
  const R = D.rd; if (R) { R.t += el; if (R.wait > 0 && (R.wait -= el) <= 0) { const t = R.ans(); R.log.push([R.call ? R.call.nm : R.who ? callName(R.who.r, R.who.dir, R.who.i) : '관제', t]); R.t = 0; rvSay(rvWho(R.call || { nm: R.who ? '' : '관제', o: R.who }), t); radioDraw(); place.k = 0; hud(); } else if (R.call && !Snd.rvOn && (R.bye ? R.t > 5 && !(R.wait > 0) : R.t > 18)) radioOpen(false); return; }
  if (D.st !== 'run' || D.hold || D.lesson || D.cam === 5 || D.auto && D.fast > 2 || D.ev && D.ev.st === 'on' || D.v < 6 || target() - D.d < (D.r.main ? 5000 : 420)) return; // 바쁜 때에는 부르지 않는다
  D.rdT = (D.rdT ?? 25 + Math.random() * 40) - el; if (D.rdT > 0) return; D.rdT = 150 + Math.random() * 150; const L = radioNear(), op = L.find(o => o.k === '맞은편'), a = L.find(o => o.k === '앞'), late = D.t - D.due;
  if (late > 40) return radioOpen(true, { nm: '관제', t: '예정보다 늦고 있습니다. 무슨 일이 있습니까?', a: [['승객이 많았습니다', '승객이 많아 문을 늦게 닫았습니다.', '확인했습니다. 서두르지 말고 오세요.'], ['안전 확인', '안전을 확인하느라 늦었습니다.', '잘하셨습니다. 계속 안전하게 오세요.']] });
  if ((D.wx === 'rain' || D.wx === 'snow') && a) return radioOpen(true, { nm: '앞 열차', o: a, t: `앞에 가는 열차입니다. ${ROADSAY[D.wx]}.`, a: [['알겠습니다', '알겠습니다. 일찍 줄이겠습니다.', '네, 조심해서 오세요.']] });
  const back = L.find(o => o.k === '뒤'), W = { c: 1, a: a && a.z < 9000 && a, b: back && back.z < 9000 && back, o: op && op.z < 4000 && op }, C = CALLS.filter((c, i) => W[c[0]] && !(D.rdU || []).includes(i)); if (!C.length) { D.rdU = []; return; }
  const q = C[Math.floor(Math.random() * C.length)]; (D.rdU = D.rdU || []).push(CALLS.indexOf(q)); radioOpen(true, { nm: { c: '관제', a: '앞 열차', b: '뒤 열차', o: '맞은편 열차' }[q[0]], o: q[0] === 'c' ? undefined : W[q[0]], t: q[1], a: q.slice(2) }); }
