'use strict';
// ---------- 미션 ----------
// r 운행 계통, from 출발역, n 달릴 역 수, h 시각, wx 날씨, g 목표 셋(하나에 별 하나)
// ev {구간: 돌발상황}, bag [가방이 끼는 구간], slow [[구간, 시작 비율, 끝 비율, km/h]], brk 제동력, blind 속도계 고장, noguide 안내 끔, talk {구간: 관제 무전}
const MIS = [
  { t: '견습 기관사', need: 0, L: [
    { id: 'a1', t: '첫 운행', r: '2호선 순환', from: '성수', n: 3, h: 14, d: '한산한 오후의 2호선입니다. 안내를 따라 세 역을 달려 보세요.', g: [['arrive'], ['err', 100], ['noeb']], talk: { 0: '첫 운행을 축하합니다. 서두르지 말고 안전하게 운전하세요.' } },
    { id: 'a2', t: '정지선 맞추기', r: '5호선 하남', from: '여의도', n: 3, h: 11, d: '승강장 안전문과 출입문이 딱 맞아야 합니다. 정지선에 정확히 세우세요.', g: [['arrive'], ['err', 50], ['avg', 20]] },
    { id: 'a3', t: '부드러운 손', r: '신분당선', from: '신사', n: 3, h: 15, d: '서 있는 승객이 많습니다. 레버를 천천히 움직여 흔들림 없이 달리세요.', g: [['arrive'], ['noeb'], ['smooth', 3]] },
    { id: 'a4', t: '제시간에', r: '7호선', from: '노원', n: 4, h: 13, d: '네 역을 정해진 시간 안에 달려야 합니다. 문도 재빨리 닫아야 합니다.', g: [['time', .98], ['err', 80], ['nosp']] }] },
  { t: '기관사', need: 6, L: [
    { id: 'b1', t: '출근길 2호선', r: '2호선 순환', from: '신도림', n: 4, h: 8.2, bag: [0, 2], d: '하루 가운데 가장 붐비는 시간입니다. 출입문에 가방이 끼면 바로 다시 열어 주세요.', g: [['time', 1.04], ['ev'], ['score', 85]], talk: { 0: '승강장이 몹시 붐빕니다. 출입문을 닫을 때 잘 살피세요.' } },
    { id: 'b2', t: '빗길', r: '4호선', from: '대야미', n: 3, h: 16, wx: 'rain', d: '비가 와서 선로가 미끄럽습니다. 평소보다 일찍 브레이크를 잡으세요.', g: [['arrive'], ['err', 80], ['noeb']], talk: { 0: '선로가 젖어 제동 거리가 길어졌습니다. 주의하세요.' } },
    { id: 'b3', t: '응급 환자', r: '1호선 경인', from: '서울', n: 3, h: 19, ev: { 1: 'sick' }, d: '운행 중에 승객이 쓰러졌다는 신고가 들어옵니다. 침착하게 알맞은 조치를 고르세요.', g: [['ev'], ['arrive'], ['noeb']] },
    { id: 'b4', t: '소매치기를 잡아라', r: '3호선', from: '종로3가', n: 3, h: 18.3, ev: { 0: 'thief' }, d: '이 근처에서 소매치기가 자주 나타납니다. 신고가 들어오면 바로 대응하세요.', g: [['ev'], ['err', 60], ['score', 85]], talk: { 0: '이 구간에서 소매치기 신고가 잇따르고 있습니다. 조심하세요.' } },
    { id: 'b5', t: '전기 아끼기', r: '9호선', from: '가양', n: 3, h: 12, d: '속도가 붙으면 레버를 N에 두고 관성으로 달리세요. 전기를 적게 쓸수록 좋습니다.', g: [['power', 80], ['power', 68], ['time', 1.08]] }] },
  { t: '선임 기관사', need: 16, L: [
    { id: 'c1', t: '막차를 지켜라', r: '6호선', from: '합정', n: 4, h: 23.6, ev: { 1: 'drunk' }, d: '오늘의 마지막 열차입니다. 갈아탈 막차를 놓치지 않게 제시간에 도착해야 합니다.', g: [['time', 1], ['ev'], ['err', 60]], talk: { 0: '마지막 열차입니다. 갈아타는 승객이 기다리고 있으니 늦지 마세요.' } },
    { id: 'c2', t: '서행 구간', r: '8호선', from: '별내', n: 2, h: 10, slow: [[0, .35, .6, 30], [1, .3, .55, 25]], d: '선로 작업이 있습니다. 작업 구간에서는 낮은 제한 속도를 지키고, 지나면 시간을 되찾으세요.', g: [['nosp'], ['time', 1.05], ['err', 60]], talk: { 0: '앞쪽에 선로 작업이 있습니다. 작업 구간은 시속 30킬로미터 이하로 지나가세요.', 1: '다음 작업 구간은 시속 25킬로미터입니다.' } },
    { id: 'c3', t: '눈 내리는 태백선', r: '태백선 무궁화', from: '민둥산', n: 2, h: 7.5, wx: 'snow', d: '눈 쌓인 산속의 한 줄 선로를 달려 사북과 고한으로 갑니다.', g: [['arrive'], ['err', 100], ['smooth', 4]], talk: { 0: '눈이 많이 옵니다. 브레이크가 평소보다 덜 듣습니다.' } },
    { id: 'c4', t: '시속 300km', r: '경부선 KTX', from: '천안아산', n: 1, h: 10, d: '고속선에서 시속 290km를 넘기고, 오송역 정지선에 맞춰 세우세요. 멈추기 시작하는 때가 중요합니다.', g: [['vmax', 290], ['err', 100], ['nosp']], talk: { 0: '고속선에 들어섭니다. 브레이크는 역에서 몇 킬로미터 앞서 잡아야 합니다.' } },
    { id: 'c5', t: '저녁의 말다툼', r: '5호선 하남', from: '광화문', n: 4, h: 18.5, ev: { 1: 'fight' }, bag: [2], d: '퇴근길 열차에서 승객끼리 다툼이 벌어집니다. 다른 승객이 다치지 않게 하세요.', g: [['ev'], ['time', 1.02], ['noeb']] },
    { id: 'c6', t: '문이 닫히지 않는다', r: '2호선 순환', from: '사당', n: 3, h: 8.4, ev: { 1: 'door' }, d: '출근길에 출입문 하나가 고장 납니다. 역 직원을 불러 문을 잠근 뒤 출발하세요.', g: [['ev'], ['err', 60], ['score', 85]] },
    { id: 'c7', t: '선로에 무언가 있다', r: '경의중앙선', from: '파주', n: 2, h: 15, ev: { 0: 'track' }, d: '앞 선로에 이물질이 있습니다. 일찍 멈추고 작업자가 치울 때까지 기다리세요.', g: [['ev'], ['arrive'], ['err', 80]] }] },
  { t: '수석 기관사', need: 30, L: [
    { id: 'd1', t: '속도계가 고장났다', r: '2호선 순환', from: '잠실', n: 3, h: 21, blind: 1, noguide: 1, d: '속도계가 멈췄습니다. 창밖 풍경과 남은 거리만 보고 달려야 합니다.', g: [['arrive'], ['nosp'], ['err', 100]], talk: { 0: '속도계 고장을 확인했습니다. 남은 거리를 보면서 조심해서 운전하세요.' } },
    { id: 'd2', t: '약해진 브레이크', r: '1호선 경인', from: '대방', n: 3, h: 9, brk: .6, d: '제동 장치 일부가 꺼져 힘이 60%뿐입니다. 훨씬 일찍부터 줄여야 합니다.', g: [['arrive'], ['err', 80], ['noeb']], talk: { 0: '제동 장치 일부를 껐습니다. 평소보다 두 배 가까이 일찍 브레이크를 잡으세요.' } },
    { id: 'd3', t: '정신없는 하루', r: '4호선', from: '혜화', n: 4, h: 18, ev: { 0: 'thief', 1: 'sick', 2: 'fight' }, bag: [1, 3], d: '역마다 사건이 터집니다. 하나도 놓치지 말고 처리하세요.', g: [['ev'], ['score', 88], ['time', 1.05]] },
    { id: 'd4', t: '폭설 속 KTX', r: '강릉선 KTX-이음', from: '평창', n: 1, h: 8, wx: 'snow', d: '대관령으로 가는 길에 눈이 쏟아집니다. 진부역에서 기다리는 승객에게 안전하게 가세요.', g: [['arrive'], ['time', 1.12], ['err', 60]] },
    { id: 'd5', t: '기관사 시험', r: '2호선 순환', from: '강남', n: 5, h: 12, noguide: 1, d: '안내 없이 다섯 역을 달립니다. 지금까지 배운 것을 모두 보여 주세요.', g: [['score', 90], ['err', 40], ['score', 96]] },
    { id: 'd6', t: '객실에 연기가', r: '7호선', from: '노원', n: 3, h: 18.3, ev: { 1: 'smoke' }, d: '퇴근길 객실에서 연기가 납니다. 바로 열차를 세우고 119를 부른 뒤 승객을 옆 칸으로 옮기세요.', g: [['ev'], ['noeb'], ['err', 80]] },
    { id: 'd7', t: '비상 대응 훈련', r: '4호선', from: '혜화', n: 4, h: 13, ev: { 0: 'motor', 1: 'power', 2: 'brake', 3: 'signal' }, d: '동력 고장, 단전, 브레이크 고장, 신호 장애가 차례로 일어납니다. 하나씩 침착하게 처리하세요.', g: [['ev'], ['arrive'], ['score', 88]] }] }];
const RANK = [[0, '견습 기관사'], [6, '기관사'], [16, '선임 기관사'], [30, '수석 기관사'], [48, '명예 기관사']], ALLM = MIS.flatMap(c => c.L), MKEY = 'krs-mission';
const mst = (() => { try { return JSON.parse(localStorage.getItem(MKEY)) || {}; } catch { return {}; } })(); mst.s = mst.s || {}; if (mst.ds == null) mst.ds = mst.day ? 3 : 0; /* 예전에는 오늘의 미션에 별을 주지 않았다 */ const msave = () => { try { localStorage.setItem(MKEY, JSON.stringify(mst)); } catch {} };
const bits = b => (b & 1) + (b >> 1 & 1) + (b >> 2 & 1), stars = () => ALLM.reduce((a, m) => a + bits(mst.s[m.id] || 0), mst.ds || 0), rankOf = n => RANK.filter(r => n >= r[0]).pop()[1], mmss = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`, dist = c => c >= 100 ? c / 100 + 'm' : c + 'cm';
const GOAL = { // t 설명, v 지금 값, ok 이루었는지, bad 더는 이룰 수 없는지
  arrive: { t: () => '모든 역에 제대로 정차', v: s => `${s.n}역`, ok: () => true },
  err: { t: a => `정차 오차 ${dist(a)} 이내로 모두 세우기`, v: s => s.n ? `가장 큰 오차 ${dist(Math.round(s.max))}` : '', ok: (s, a) => s.max <= a, bad: (s, a) => s.max > a },
  avg: { t: a => `평균 오차 ${dist(a)} 이내`, v: s => s.n ? `평균 ${dist(Math.round(s.mean))}` : '', ok: (s, a) => s.mean <= a },
  noeb: { t: () => '비상 제동 쓰지 않기', v: s => s.eb ? `${s.eb}번 씀` : '', ok: s => !s.eb, bad: s => s.eb > 0 },
  nosp: { t: () => '제한 속도 지키기', v: s => s.over > .3 ? `${s.over.toFixed(0)}초 과속` : '', ok: s => s.over <= .3, bad: s => s.over > .3 },
  smooth: { t: () => '흔들림 없이 부드럽게', v: (s, a) => `흔들림 ${s.jerk.toFixed(1)} / ${a}`, ok: (s, a) => s.jerk <= a, bad: (s, a) => s.jerk > a },
  time: { t: (a, m) => `${m && m.lim ? mmss(m.lim) : '정해진 시간'} 안에 도착`, v: (s, a, m) => (m.lim ? s.t <= m.lim ? `${mmss(m.lim - s.t)} 남음` : `${Math.round(s.t - m.lim)}초 늦음` : '') + (m.off >= 1 ? ` · 돌발 처리 ${mmss(m.off)} 제외` : ''), ok: (s, a, m) => s.t <= m.lim, bad: (s, a, m) => s.t > m.lim },
  score: { t: a => `평균 ${a}점 이상`, v: s => s.n ? `평균 ${Math.round(s.sc)}점` : '', ok: (s, a) => s.sc >= a },
  ev: { t: () => '돌발상황 바르게 처리하기', v: s => s.miss ? '제대로 처리하지 못함' : s.done ? `${s.done}건 처리` : '', ok: s => !s.miss, bad: s => s.miss > 0 },
  power: { t: a => `전기를 기준의 ${a}% 이하로 쓰기`, v: s => `${Math.round(s.pw)}% 씀`, ok: (s, a) => s.pw <= a, bad: (s, a) => s.pw > a },
  vmax: { t: a => `시속 ${a}km 넘기기`, v: s => `최고 ${Math.round(s.top)}km/h`, ok: (s, a) => s.top >= a } };
function misStat(m, L, live) { // 지금까지의 기록을 모은다
  const E = L.filter(x => x.e != null).map(x => Math.abs(x.e) * 100), o = { n: E.length, max: Math.max(0, ...E), mean: E.reduce((a, b) => a + b, 0) / (E.length || 1), sc: L.reduce((a, x) => a + x.sc, 0) / (L.length || 1), eb: L.reduce((a, x) => a + (x.eb || 0), 0), over: L.reduce((a, x) => a + (x.over || 0), 0), jerk: L.reduce((a, x) => a + (x.jerk || 0), 0), miss: L.filter(x => x.en && !(x.ea > 0)).length, done: L.filter(x => x.en && x.ea > 0).length, skip: L.some(x => x.e == null), t: m.t, top: m.top, pw: m.en / m.ref * 100 };
  if (live) { o.eb += D.eb; o.over += D.over; o.jerk += D.jerk; } return o; }
function misInit(m) { // 기준 시간과 기준 전력: 제한 속도에 맞춰 달리는 이상적인 운전
  const i0 = D.i, d0 = D.d; let par = 20, ref = 0; for (let j = D.from; j < D.to; j++) { D.i = j; D.d = D.T.stn[j].d + D.sp.L / 2; planLeg(); par += D.plan + (j > D.from ? Math.min(D.sp.dwell, D.r.main ? 25 : 15) + 8 : 0); let v = 0; for (const p of D.prof) { if (p > v) ref += (p * p - v * v) / 2; v = p; } ref += D.prof.length * STEP * .012; } D.i = i0; D.d = d0; planLeg();
  const tg = m.g.find(g => g[0] === 'time'); const q = D.mi.res || { t: 0, en: 0, top: 0 }; Object.assign(D.mi, { ref, t: q.t, en: q.en, top: q.top, off: q.off || 0, t0: D.t - q.t, lim: tg ? Math.round(par * tg[1] / 5) * 5 : 0, talked: -1 }); }
function misSlow(T, m, from, L) { // 임시 서행 구간
  for (const [j, a, b, v] of m.slow || []) { const p = T.stn[from + j].d, q = T.stn[from + j + 1].d; for (let d = p + (q - p) * a; d < p + (q - p) * b; d += STEP) { const i = Math.round((d + EXT) / STEP); T.L[i] = Math.min(T.L[i], v); } } }
// 돌발상황을 처리하는 동안에는 미션 시계를 세운다. 처리하려고 줄이거나 선 뒤 다시 속도를 낼 때까지도 세지 않는다
function emgBusy(dt) {
  const e = D.ev && D.ev.st !== 'done' ? D.ev : null, X = D.fx, hurt = X && (X.pw < 1 || X.bk < 1 || X.drag > 0), run = D.st === 'run', held = e && (e.stop || e.dark || e.sl);
  if (D.evx !== e) { D.evx = e; if (e) { e.bt = 0; e.j0 = D.jerk; e.o0 = D.over; e.vt = run ? D.v : 0; } }
  if (!run) { D.rcv = 0; D.dwT = (D.dwT || 0) + dt; const b = !!(e || D.trap); if (b) { D.dep = Math.max(D.dep, D.t + 4); D.dwE = 1; } return (b || D.dwE && D.wait > 0) && D.dwT > Math.min(D.sp.dwell, D.r.main ? 25 : 15) + 8; } D.dwT = D.dwE = 0; // 평소 정차 시간은 세고, 넘긴 만큼만 뺀다
  if (e) { e.bt += dt; if (held) { D.jerk = Math.min(D.jerk, e.j0 + .3); if (e.bt < 25) D.over = Math.min(D.over, e.o0); D.rcv = 60; D.rcvV = Math.max(e.vt, 8); return true; } if (e.bt < 20) return true; }
  if (D.rcv > 0) { D.rcv -= dt; if (D.v > D.rcvV * .92 || D.n < 0 && D.v > 3) D.rcv = 0; D.due += dt; return true; }
  return hurt ? .5 : 0; // 처리는 끝났지만 고장 난 채로 천천히 가는 동안은 절반만 센다
}
function misStep(dt) { const m = D.mi; if (D.st === 'dwell' && D.i >= D.to) { if (!m.aw) { misAward(m, D.log); misDrop(); } return; } if (m.ki !== D.i) { m.ki = D.i; misKeep(); } const bz = +emgBusy(dt); m.frz = bz === 1; if (bz) { m.t0 += dt * bz; m.off = (m.off || 0) + dt * bz; } m.t = D.t - m.t0; m.top = Math.max(m.top, D.v * 3.6); if (D.n > 0 && D.st === 'run') m.en += D.v * accel(D.v, D.n) * dt; const j = D.i - D.from; if (D.st === 'run' && m.talked < j) { m.talked = j; const s = m.m.talk && m.m.talk[j]; if (s) { Snd.radio(); say('관제: ' + s, false); D.msgT = Math.max(8, D.msgT); } } }
function misEvent() { const m = D.mi.m, j = D.i - D.from, k = m.ev && m.ev[j]; D.nx = null; D.snag = !!(m.bag && m.bag.includes(j)); if (atEnd()) return; for (let i = 0; k && !D.nx && i < 8; i++) setEvent(k); }
function misHud() {
  const el = $('#mis'), m = D && D.mi; el.hidden = !m || D.cam === 5; if (!m || el.hidden) return $('#drive').style.setProperty('--mh', '0px'); const s = misStat(m, D.log, 1), left = m.lim ? m.lim - m.t : null;
  if (m.open == null) m.open = innerWidth > 820 && innerHeight > 560; else if (!m.tch && m.t > 14 && innerWidth <= 820) m.open = false;
  const G = m.m.g.map(([k, a]) => { const g = GOAL[k], bad = g.bad && g.bad(s, a, m), good = !bad && (k === 'vmax' && g.ok(s, a)); return `<li class="${bad ? 'bad' : good ? 'good' : ''}"><i>${bad ? '✕' : '★'}</i><span>${g.t(a, m)}<small>${g.v(s, a, m) || ''}</small></span></li>`; }), n = G.filter(x => !x.includes('class="bad"')).length;
  const h = `<button aria-expanded="${m.open}"><b>${esc(m.m.t)}</b><span class="${left != null && left < 20 ? 'late' : ''}">${left == null ? '' : left >= 0 ? mmss(left) : '+' + mmss(-left)}</span><em>${'★'.repeat(n)}<u>${'★'.repeat(3 - n)}</u></em></button>${m.frz && left != null ? '<p class="frz">돌발 처리 중 · 시간 멈춤</p>' : ''}${m.open ? `<ul>${G.join('')}</ul>` : ''}`; if (el._h !== h) { el.innerHTML = el._h = h; $('#drive').style.setProperty('--mh', el.offsetHeight + 8 + 'px'); } }
$('#mis').onclick = e => { if (D && D.mi && e.target.closest('button')) { D.mi.open = !D.mi.open; D.mi.tch = 1; misHud(); } };
// ---------- 고르기, 시작, 결과 ----------
const misRoute = m => ROUTES.find(r => r.n === m.r), misFrom = (m, r) => { const T = r.tt[0]; return m.i0 ?? T.idx.findIndex((_, j) => tStop(r, 0, T, j) === m.from); };
const dayKey = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
function dailyMis() { // 날짜마다 정해지는 미션
  const k = dayKey(); let s = 7; for (const c of k) s = (s * 31 + c.charCodeAt(0)) % 2147483647; const R = () => (s = s * 48271 % 2147483647) / 2147483647, of = L => L[Math.floor(R() * L.length)]; for (let i = 0; i < 6; i++) R();
  const L = ROUTES.filter(r => !r.main && r.s.length > 8), r = of(L), n = 3, T = r.tt[0], i0 = Math.floor(R() * (T.idx.length - n - 1)), h = of([6.6, 8, 10, 13, 16, 18.2, 21, 23.2]), wx = of(['clear', 'clear', 'cloudy', 'rain', 'snow']), e = of(new Date() < new Date(2027, 0, 1) ? ['', '', 'thief', 'drunk', 'fight', 'sick'] : ['', 'thief', 'drunk', 'fight', 'sick', 'door', 'smoke', 'motor', 'signal']);
  return { id: 'day', day: k, t: '오늘의 미션', r: r.n, i0, from: tStop(r, 0, T, i0), n, h, wx, ev: e ? { [Math.floor(R() * 3)]: e } : null, bag: R() < .4 ? [1] : [], d: `오늘 하루만 나오는 미션입니다. ${WX[wx].n}, ${tStop(r, 0, T, i0)}역에서 세 역을 달립니다.`, g: [['arrive'], e ? ['ev'] : of([['noeb'], ['nosp']]), of([['err', 50], ['score', 90], ['time', 1.02]])] }; }
const starTxt = b => `<span class="st" aria-label="별 ${bits(b)}개">${[0, 1, 2].map(i => `<i class="${i < bits(b) ? 'on' : ''}">★</i>`).join('')}</span>`;
function misCard() { const n = stars(), nx = RANK.find(r => r[0] > n), d = mst.day === dayKey(); return `<div class="mcard"><div><b>${rankOf(n)}</b><span>★ ${n}</span></div><div class="bar"><i style="width:${nx ? (n - RANK.filter(r => n >= r[0]).pop()[0]) / (nx[0] - RANK.filter(r => n >= r[0]).pop()[0]) * 100 : 100}%"></i></div><p>${nx ? `별 ${nx[0] - n}개를 더 모으면 ${nx[1]}` : '가장 높은 자리에 올랐습니다'}</p>${misLeft() ? `<button class="go" data-cont>하던 미션 이어 하기: ${esc(misLeft().m.t)}</button>` : ''}<div class="pair"><button class="${misLeft() ? '' : 'go'}" data-mis>미션 고르기</button><button data-day>${d ? '오늘의 미션 ✓' : '오늘의 미션'}${mst.run > 1 ? ` · ${mst.run}일째` : ''}</button></div></div>`; }
function panelMission() {
  sel = selStn = null; const n = stars(); body.innerHTML = `<button class="link" data-back>← 노선 목록</button><h3>미션</h3><p><b>${rankOf(n)}</b> · 별 ${n}개. 목표를 하나 이룰 때마다 별을 하나 받습니다.</p><div class="row mrow"><div><b>오늘의 미션</b> ${starTxt(mst.dk === dayKey() ? mst.db || 0 : 0)}<span class="dim">날마다 바뀝니다. 지금까지 별 ${mst.ds || 0}개</span></div><button class="go" data-day>도전</button></div>${MIS.map(c => { const lock = n < c.need; return `<h2>${c.t}${lock ? ` <span class="dim">별 ${c.need}개에 열림</span>` : ''}</h2>${c.L.map(m => { const r = misRoute(m); return `<div class="row mrow ${lock ? 'lock' : ''}"><div><b>${esc(m.t)}</b> ${starTxt(mst.s[m.id] || 0)}<span class="dim"><span class="tag" style="--c:${r.c};--t:${inkOn(r.c)}">${esc(lineName(r.k))}</span>${esc(m.from)}에서 ${m.n}역${m.wx ? ' · ' + WX[m.wx].n : ''}</span></div><button class="${lock ? '' : 'go'}" ${lock ? 'disabled' : `data-m="${m.id}"`}>${lock ? '잠김' : '도전'}</button></div>`; }).join('')}`; }).join('')}`; body.scrollTop = 0; }
function misDialog(m) {
  const r = misRoute(m), T = r.tt[0], f = misFrom(m, r), b = m.id === 'day' ? mst.dk === m.day ? mst.db || 0 : 0 : mst.s[m.id] || 0; modal.innerHTML = `<div class="box" role="dialog" aria-modal="true" aria-label="미션" style="--c:${r.c};--t:${inkOn(r.c)}"><div class="head"><h3>${esc(m.t)}</h3>${esc(lineName(r.k))} · ${esc(tStop(r, 0, T, f))} → ${esc(tStop(r, 0, T, f + m.n))} · ${hms(m.h * 3600).slice(0, 5)} · ${WX[m.wx || 'clear'].n}</div><div class="in"><p>${esc(m.d)}</p><ul class="goals">${m.g.map(([k, a], i) => `<li class="${b >> i & 1 ? 'on' : ''}"><i>★</i>${GOAL[k].t(a)}</li>`).join('')}</ul>${m.noguide ? '<p class="dim">이 미션에서는 안내 문구가 나오지 않습니다. 속도계의 알맞은 속도 눈금은 보입니다.</p>' : ''}<p class="dim">자동 운전은 쓸 수 없고, 역을 지나쳐 버리면 실패입니다.</p><div class="pair"><button class="go" data-go>시작</button><button data-close>닫기</button></div></div></div>`; modal.hidden = false;
  loadThree().catch(() => {}); loadAssets().catch(() => {}); modal.querySelector('[data-go]').onclick = async e => { const q = e.currentTarget; Snd.start(); q.textContent = '준비 중…'; q.disabled = true; try { await startDrive({ r, dir: 0, from: f, to: f + m.n, trip: T, wx: m.wx || 'clear', clock: m.h * 3600, mi: m }); } catch (x) { console.error(x); endDrive(); $('#wait').hidden = true; modal.hidden = false; q.disabled = false; q.textContent = '불러오지 못했습니다. 다시 시도'; } }; }
const misFail = (m, s, L) => s.skip || !L.length || L.length < m.n;
function misAward(mi, L) { // 마지막 역에 도착하는 순간 별을 저장한다
  if (mi.aw) return mi.aw; const m = mi.m, s = misStat(mi, L), b = misFail(m, s, L) ? 0 : m.g.reduce((a, [k, g], i) => a | (GOAL[k].ok(s, g, mi) ? 1 << i : 0), 0), was = stars(); let bonus = '';
  if (m.id === 'day') { const old = mst.dk === m.day ? mst.db || 0 : 0; mst.ds = (mst.ds || 0) + bits(old | b) - bits(old); mst.dk = m.day; mst.db = old | b; if (b && mst.day !== m.day) { const y = new Date(); y.setDate(y.getDate() - 1); mst.run = mst.day === dayKey(y) ? (mst.run || 1) + 1 : 1; mst.day = m.day; bonus = `오늘의 미션 ${mst.run}일째 성공`; } }
  else mst.s[m.id] = (mst.s[m.id] || 0) | b; msave(); return mi.aw = { up: rankOf(stars()) !== rankOf(was) ? rankOf(stars()) : '', bonus }; }
// 하던 미션: 앱이 닫히거나 새로 고쳐져도 마지막에 떠난 역부터 이어서 한다
const RKEY = 'krs-mission-now', misDrop = () => { try { localStorage.removeItem(RKEY); } catch {} };
function misKeep() { if (!D || !D.mi || D.mi.aw) return; const { m, t, en, top, off } = D.mi; try { localStorage.setItem(RKEY, JSON.stringify({ m, t, en, top, off, i: D.i, from: D.from, log: D.log, clock: D.t, at: Date.now() })); } catch {} }
const misLeft = () => { try { const q = JSON.parse(localStorage.getItem(RKEY)); if (q) q.m = ALLM.find(x => x.id === q.m.id) || q.m; return q && Date.now() - q.at < 864e5 && misRoute(q.m) && q.i < q.from + q.m.n ? q : null; } catch { return null; } };
function misResult(r, L, mi) {
  const m = mi.m, s = misStat(mi, L), fail = misFail(m, s, L), ok = m.g.map(([k, a]) => !fail && GOAL[k].ok(s, a, mi)), n = ok.filter(Boolean).length, day = m.id === 'day';
  const { up, bonus } = misAward(mi, L); misDrop();
  const all = day ? null : ALLM[ALLM.indexOf(m) + 1], nx = all && MIS.find(c => c.L.includes(all)).need <= stars() ? all : null;
  modal.innerHTML = `<div class="box" role="dialog" aria-modal="true" aria-label="미션 결과" style="--c:${r.c};--t:${inkOn(r.c)}"><div class="head"><h3>${fail ? '미션 실패' : n === 3 ? '완벽합니다' : n ? '미션 성공' : '아쉽습니다'}</h3>${esc(m.t)}</div><div class="in"><div class="bigst" aria-label="별 ${n}개">${[0, 1, 2].map(i => `<i class="${i < n ? 'on' : ''}" style="--i:${i}">★</i>`).join('')}</div>${up ? `<p class="up">승진! 이제 <b>${up}</b>입니다. 새 미션이 열렸습니다.</p>` : ''}${bonus ? `<p class="up">${bonus}</p>` : ''}${fail ? '<p>역에 서지 못하고 지나쳤습니다. 조금 더 일찍 브레이크를 잡아 보세요.</p>' : ''}
  <ul class="goals res">${m.g.map(([k, a], i) => `<li class="${ok[i] ? 'on' : 'no'}"><i>${ok[i] ? '★' : '✕'}</i><span>${GOAL[k].t(a, mi)}<small>${GOAL[k].v(s, a, mi) || ''}</small></span></li>`).join('')}</ul>${fail || n === 3 ? '' : `<p class="tip-line">${driveTip(L)}</p>`}<div class="pair">${nx && n ? '<button class="go" data-nx>다음 미션</button>' : ''}<button class="${nx && n ? '' : 'go'}" data-re>다시 도전</button><button data-list>미션 목록</button></div></div></div>`; modal.hidden = false; panelMission();
  modal.querySelector('[data-re]').onclick = () => misDialog(m); modal.querySelector('[data-list]').onclick = () => { modal.hidden = true; }; if (nx && n) modal.querySelector('[data-nx]').onclick = () => misDialog(nx); }
async function misCont(b) { // 하던 미션 이어 하기
  const q = misLeft(); if (!q) return panelHome(); const r = misRoute(q.m), t = b.textContent; Snd.start(); b.disabled = true; b.textContent = '준비 중…';
  try { await startDrive({ r, dir: 0, from: q.i, to: q.from + q.m.n, trip: r.tt[0], wx: q.m.wx || 'clear', clock: q.clock, mi: q.m, res: q }); } catch (x) { console.error(x); endDrive(); $('#wait').hidden = true; } b.disabled = false; b.textContent = t; }
