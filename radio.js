// 무전: 관제, 같은 노선의 앞뒤 열차와 맞은편 열차, 가까운 역을 지나는 다른 노선 열차와 이야기한다.
// 상대는 지도 위에서 실제로 달리고 있는 열차이고, 대답은 그 열차의 지금 위치와 속도로 만든다.
const callName = (r, dir, i) => `${lineName(r.k)} ${trainNo(r, dir, i).split(' ').pop()} 열차`, myName = () => `${lineName(D.r.k)} ${dest(D.r, D.dir, D.T.trip)} 열차`;
function whereIs(o) { const n = tStop(o.r, o.dir, o.T, o.p.i); return o.p.stop ? `${n}역에 서 있습니다` : `${n}역으로 가고 있고 시속 ${Math.max(5, Math.round(o.p.v * 3.6 / 5) * 5)}km입니다`; }
function radioNear() { // 지금 부를 수 있는 열차
  const t = D.t % 86400, me = D.d - D.sp.L / 2, L = [], B = {}, best = (k, z, o) => { if (!B[k] || z < B[k].z) B[k] = { ...o, k, z }; };
  eachTrain(D.r, t, (dir, i, p, T) => { const o = { r: D.r, dir, i, p, T }; if (dir === D.dir) { const z = p.d - me; if (z > 300) best('앞', z, o); else if (z < -300) best('뒤', -z, o); } else best('맞은편', Math.abs(D.r.len - p.d - me), o); });
  const N = [D.T.stn[D.i], D.T.stn[Math.min(D.to, D.i + 1)]], h = P(D.T, D.d); for (const s of N) for (const q of STN) if (q.n === s.n && Math.hypot(q.x - h.x, q.y - h.y) < 4000) for (const { r, i: si } of q.on) if (r.k !== D.r.k) eachTrain(r, t, (dir, i, p, T) => { const at = dir ? r.len - r.s[si][1] : r.s[si][1], z = Math.abs(p.d - at); if (z < 9000) best('다른 노선', z, { r, dir, i, p, T, st: s.n }); });
  for (const k of ['앞', '뒤', '맞은편', '다른 노선']) if (B[k]) L.push(B[k]); return L; }
const kmTo = z => z < 1000 ? `${Math.round(z / 50) * 50}m` : `${(z / 1000).toFixed(1)}km`;
const ROADSAY = { clear: '시야가 좋고 레일도 말라 있습니다', cloudy: '흐리지만 시야는 괜찮습니다', rain: '비 때문에 레일이 미끄럽습니다. 제동을 일찍 잡으세요', snow: '눈이 쌓여 잘 미끄러집니다. 역 앞에서 미리 줄이세요' };
// 할 말: [단추, 내가 하는 말, 대답(함수)]
function radioTalk(o) {
  if (!o) { const ev = D.ev && D.ev.st === 'on' && !D.ev.rd, late = D.st === 'run' ? D.t - D.due : D.t - D.dep, L = [];
    if (ev) L.push(['돌발상황 보고', `${D.ev.car + 1}호차에 ${EV[D.ev.k].n} 상황이 있습니다.`, () => { if (D.ev) { D.ev.rd = 1; D.ev.sc = (D.ev.sc || 0) + 2; } return '알겠습니다. 다음 역에 직원을 대기시키겠습니다. 안내방송을 해 주세요.'; }]);
    if (late > 5 && D.st === 'run') L.push(['지연 보고', `${Math.round(late)}초 늦게 가고 있습니다.`, () => { if (D.mi) return '확인했습니다. 무리하지 말고 제한 속도를 지키세요.'; if (D.rdl === D.i) return '이미 조정했습니다. 안전하게 오세요.'; D.rdl = D.i; D.due += 30; return '확인했습니다. 다음 역 도착 시각을 30초 늦춰 두었습니다.'; }]);
    L.push(['앞 상황 묻기', '앞 구간 상황 알려 주세요.', () => { const a = radioNear().find(x => x.k === '앞'); return `${a ? `앞 열차는 ${kmTo(a.z)} 앞에서 ${whereIs(a)}.` : '앞쪽 가까이에는 열차가 없습니다.'} ${ROADSAY[D.wx]}.`; }]);
    L.push(['이상 없음 보고', `${myName()}, 이상 없습니다.`, () => '수고하십니다. 계속 안전 운행 부탁합니다.']); return L; }
  const same = o.r === D.r, L = [['위치 묻기', '지금 어디쯤입니까?', () => { const n = radioNear().find(x => x.k === o.k && x.i === o.i && x.r === o.r) || o; return `${whereIs(n)}.${n.r === D.r ? ` 거리는 약 ${kmTo(n.z)}입니다.` : ''}`; }]];
  L.push(['선로 상황 묻기', '그쪽 선로는 어떻습니까?', () => `이상 없습니다. ${ROADSAY[D.wx]}.`]);
  if (o.k === '뒤') L.push(['간격 부탁', '잠시 간격을 넉넉히 두고 와 주세요.', () => '알겠습니다. 속도를 조금 낮춰 따라가겠습니다.']); else if (!same) L.push(['환승 승객 알림', `${o.st}역에 갈아타는 승객이 많습니다.`, () => '알겠습니다. 승강장을 살피고 천천히 문을 닫겠습니다.']);
  L.push(['인사', '수고하십니다. 안전 운행하세요.', () => '네, 수고하십니다. 안전 운행하세요.']); return L; }
const pttClick = up => { if (Snd.on && Snd.tone) try { Snd.tone(up ? 1500 : 1150, 0, .05, 'square', .035); Snd.tone(up ? 1900 : 850, .06, .05, 'square', .03); } catch { /* 소리가 꺼져 있다 */ } };
function radioOpen(on, call) { if (!D) return; if (!on) { if (D.rd) pttClick(0); D.rd = null; $('#radio').hidden = true; hud(); return; } D.rd = { L: call ? [] : radioNear(), who: call ? call.who : undefined, log: call ? [[call.nm, call.t]] : [], call, t: 0 }; pttClick(1); if (call) Snd.warn && Snd.tone && pttClick(1); radioDraw(); hud(); }
function radioDraw() {
  const R = D.rd, el = $('#radio'); if (!R) return; const nm = R.who === undefined ? '' : R.who ? callName(R.who.r, R.who.dir, R.who.i) : '관제';
  const log = R.log.slice(-2).map(([w, t]) => `<p class="${w === '나' ? 'me' : ''}"><b>${esc(w)}</b>${esc(t)}</p>`).join('') + (R.wait > 0 ? '<p class="w">응답을 기다리는 중…</p>' : '');
  const btn = R.call ? R.call.a.map((a, i) => `<button data-a="${i}">${esc(a[0])}</button>`).join('') : R.who === undefined ? `<button data-w="-1">관제<small>운행 전체를 살피는 곳</small></button>` + R.L.map((o, i) => `<button data-w="${i}">${o.k === '다른 노선' ? '' : o.k + ' · '}${esc(callName(o.r, o.dir, o.i).replace(/ 열차$/, ''))}<small>${o.r === D.r ? kmTo(o.z) + (o.k === '뒤' ? ' 뒤' : ' 앞') : esc(o.st) + '역 근처'}</small></button>`).join('') : R.wait > 0 ? '' : radioTalk(R.who).map((q, i) => `<button data-q="${i}">${q[0]}</button>`).join('');
  el.innerHTML = `<div class="h"><b>${R.call ? '무전 수신' : nm ? `무전 · ${esc(nm)}` : '누구를 부를까요?'}</b>${R.who !== undefined && !R.call ? '<button data-b="1">다른 곳</button>' : ''}<button data-x="1" aria-label="무전기 내려놓기">닫기</button></div>${log}<div class="g">${btn}</div>`; el.hidden = false; }
$('#radio').onclick = e => {
  const b = e.target.closest('button'), R = D && D.rd; if (!b || !R) return; const d = b.dataset; if (d.x) return radioOpen(false); R.t = 0;
  if (d.b) { R.who = undefined; R.L = radioNear(); R.log = []; } else if (d.w) { R.who = +d.w < 0 ? null : R.L[+d.w]; R.log = []; pttClick(1); } else if (d.q) { const q = radioTalk(R.who)[+d.q]; if (!q) return; R.log.push(['나', q[1]]); R.wait = 1.1 + Math.random() * .8; R.ans = q[2]; pttClick(1); } else if (d.a) { const a = R.call.a[+d.a]; R.log = [['나', a[1]]]; R.call = { ...R.call, a: [] }; R.wait = 1; R.ans = () => a[2]; R.bye = 1; pttClick(1); }
  radioDraw(); hud(); };
function radioTick(el) {
  const R = D.rd; if (R) { R.t += el; if (R.wait > 0 && (R.wait -= el) <= 0) { R.log.push([R.call ? R.call.nm : R.who ? callName(R.who.r, R.who.dir, R.who.i) : '관제', R.ans()]); R.t = 0; pttClick(0); radioDraw(); place.k = 0; hud(); } else if (R.call && (R.bye ? R.t > 6 && !(R.wait > 0) : R.t > 16)) radioOpen(false); return; }
  if (D.st !== 'run' || D.hold || D.lesson || D.cam === 5 || D.auto && D.fast > 2 || D.ev && D.ev.st === 'on' || D.v < 6 || target() - D.d < (D.r.main ? 5000 : 420)) return; // 바쁜 때에는 부르지 않는다
  D.rdT = (D.rdT ?? 25 + Math.random() * 40) - el; if (D.rdT > 0) return; D.rdT = 150 + Math.random() * 150; const L = radioNear(), op = L.find(o => o.k === '맞은편'), a = L.find(o => o.k === '앞'), late = D.t - D.due;
  if (late > 40) return radioOpen(true, { nm: '관제', t: `${Math.round(late / 10) * 10}초쯤 늦고 있습니다. 무슨 일이 있습니까?`, a: [['승객이 많았습니다', '승객이 많아 문을 늦게 닫았습니다.', '확인했습니다. 서두르지 말고 오세요.'], ['안전 확인', '안전을 확인하느라 늦었습니다.', '잘하셨습니다. 계속 안전하게 오세요.']] });
  if ((D.wx === 'rain' || D.wx === 'snow') && a) return radioOpen(true, { nm: '앞 열차', t: `${callName(a.r, a.dir, a.i)}입니다. ${ROADSAY[D.wx]}.`, a: [['알겠습니다', '알겠습니다. 일찍 줄이겠습니다.', '네, 조심해서 오세요.']] });
  if (op && op.z < 4000) return radioOpen(true, { nm: '맞은편 열차', t: `${callName(op.r, op.dir, op.i)}입니다. 약 ${kmTo(op.z)} 거리에서 마주 갑니다. 지나오신 선로에 이상 없었습니까?`, a: [['이상 없음', '이상 없습니다.', '감사합니다. 안전 운행하세요.'], ['천천히 오세요', '속도를 조금 낮춰 오시는 게 좋겠습니다.', '알겠습니다. 살피면서 가겠습니다.']] });
  if (a && a.z < 6000) radioOpen(true, { nm: '앞 열차', t: `${callName(a.r, a.dir, a.i)}입니다. ${whereIs(a)}. 간격 확인 부탁합니다.`, a: [['확인했습니다', '확인했습니다. 간격을 지키겠습니다.', '감사합니다.']] }); }
