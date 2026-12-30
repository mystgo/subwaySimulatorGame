'use strict';
// ---------- 초보 안내 ----------
// coach()는 남은 거리와 제한 속도로 지금 알맞은 속도와 레버 위치를 정한다. 글과 표시는 drawGuide()가 맡는다.
const GKEY = 'krs-guide', gset = (() => { try { return JSON.parse(localStorage.getItem(GKEY)) || {}; } catch { return {}; } })(), gsave = () => { try { localStorage.setItem(GKEY, JSON.stringify(gset)); } catch {} };
const brakeUnit = () => D.sp.b * (WX[D.wx].brake || 1) * (D.mi && D.mi.m.brk || 1) / 7; // B 한 단의 감속도
const speedFor = rem => Math.sqrt(2 * brakeUnit() * 3.5 * Math.max(0, rem)); // 역까지 rem 미터 남았을 때 알맞은 속도(m/s)
function coach() {
  const { T, sp } = D, g = D.cg || (D.cg = { n: 0, ph: 'go' }), u = brakeUnit(), v = D.v, k = v * 3.6;
  if (D.st === 'dwell') { g.ph = 'dwell'; g.n = null; g.v = null; return g; }
  if (D.st === 'back') { g.ph = 'back'; g.n = null; g.v = null; return g; }
  const rem = target() - D.d, lim = limAt(T, D.d), pad = 3; g.rem = rem; g.lim = lim; g.v = null;
  if (v < .05 && rem <= sp.tol) { g.ph = rem < -sp.tol ? 'over' : 'open'; g.n = null; return g; }
  // 앞으로 만날 제한과 정지선이 요구하는 감속도
  let top = (lim - pad) / 3.6, vr = Math.min(top, speedFor(rem)), need = v * v / (2 * Math.max(.25, rem - v * .35)), why = 'stop', slack = rem - v * v / (2 * 3.5 * u);
  const far = v * v / (2 * 1.5 * u) + 150; let last = lim; g.nx = null;
  for (let s = STEP; s < Math.min(far, rem); s += STEP) { const l = limAt(T, D.d + s); if (l < last) { const vl = (l - pad) / 3.6, q = (v * v - vl * vl) / (2 * Math.max(4, s - STEP - v * .8)); if (!g.nx) g.nx = [s, l]; vr = Math.min(vr, Math.sqrt(vl * vl + 2 * 3.5 * u * s)); if (q > need) { need = q; why = 'limit'; g.at = [s, l]; } slack = Math.min(slack, s - (v * v - vl * vl) / (2 * 3.5 * u)); last = l; } }
  g.v = vr * 3.6; g.over = k - g.v;
  const x = need / u, xs = Math.max(why === 'limit' ? x : 0, v * v / (2 * Math.max(.02, rem - v * 1.1)) / u), end = rem < 25; let n = g.n || 0; // xs: 반응 시간까지 넣어 언제 잡기 시작할지
  if (rem < .5 && v > .05) { g.ph = 'stop'; g.n = v > 1.5 ? -5 : -3; g.free = 0; return g; }
  if (v < .3 && rem > sp.tol * .8 && g.ph !== 'go') { g.ph = rem < 40 ? 'creep' : 'go'; n = rem < 40 ? 2 : 5; }
  else if (g.ph === 'creep') { n = v > Math.min(1.6, speedFor(rem) * .7) ? 0 : 2; if (xs > 3) { g.ph = 'stop'; n = -3; } }
  else if (g.ph === 'stop' || g.ph === 'limit') { // 제동 중: 필요한 만큼만, 자주 바꾸지 않는다
    if (x < (end ? .9 : 1.2) && xs < 2.2) { g.ph = 'coast'; n = 0; } else { g.ph = why; if (Math.abs(x + n) > .9) n = -clamp(Math.round(x), 1, 7); if (v < 1.1 && x < 5) n = Math.max(n, -3); }
  } else if (k > lim + 1) { g.ph = 'limit'; g.at = [0, lim]; n = -3; }
  else if (xs >= 3.1) { g.ph = xs > x ? 'stop' : why; n = end ? -3 : -clamp(Math.round(x + .5), 2, 7); }
  else if (g.ph === 'go') { if (v > top - accel(v, 5) * 1.6 || slack < v * 4) { g.ph = 'coast'; n = 0; } else n = 5; }
  else { n = 0; g.ph = 'coast'; if (k < lim - pad - 9 && slack > v * 14 + 60) { g.ph = 'go'; n = 5; } }
  g.n = n; g.free = Math.max(0, rem - v * v / (2 * 3.1 * u) - v * 1.1); return g;
}
const markOn = () => D && !D.auto, guideOn = () => markOn() && !(D.mi && D.mi.m.noguide) && gset.on !== 0; // 계기판의 알맞은 속도 눈금은 안내를 끄거나 안내 없는 미션이어도 남긴다
const mt = d => d >= 1000 ? (d / 1000).toFixed(1) + 'km' : d >= 100 ? Math.round(d / 10) * 10 + 'm' : Math.max(0, Math.round(d)) + 'm';
const phs = matchMedia('(pointer:coarse)').matches; // 터치 화면이면 단축키 대신 버튼 이름만
function guideText(g) { // [할 일, 이유]
  const at = NAMES[(g.n ?? 0) + 8], ok = D.n === g.n, key = k => phs ? '' : ` (${k}키)`, spd = g.v == null ? 0 : Math.max(0, Math.round(g.v / 5) * 5), k = D.v * 3.6;
  if (D.eb1) return ['비상 제동이 걸렸습니다', '오른쪽 ‘비상 제동 풀기’를 누르면 풀립니다. 그대로 두면 멈춥니다'];
  { const f = fltGuide(); if (f) return f; }
  if (trapHeld()) return ['문에 가방이 끼었습니다', '오른쪽 아래 빨간 버튼으로 문을 다시 여세요']; if (g.ph === 'dwell' && D.trap) return ['문이 다시 열렸습니다. 잠시 기다리세요', '가방이 낀 승객이 타면 한 번 더 닫습니다']; if (g.ph === 'dwell') return D.i >= D.to && D.wait > 0 ? ['승객이 모두 내리고 있습니다', '다 내리면 운행 마치기를 누르세요'] : D.wait > 0 ? [`${Math.ceil(D.wait)}초 기다리세요`, '승객이 타고 내리는 중입니다'] : D.i >= D.to ? ['운행 마치기를 누르세요', '마지막 역에 도착했습니다'] : [`출입문 닫기를 누르세요${key('D')}`, '문이 닫혀야 출발할 수 있습니다'];
  if (g.ph === 'open') return [`출입문 열기를 누르세요${key('D')}`, `정지선에서 ${Math.abs(g.rem).toFixed(1)}m, 문을 열 수 있는 위치입니다`];
  if (g.ph === 'over') return [`후진해 맞추기를 누르세요${key('D')}`, '정지선을 지나쳤지만 되돌아갈 수 있습니다'];
  if (g.ph === 'back') return ['그대로 두세요', '정지선까지 저절로 후진합니다'];
  if (g.ph === 'creep') return [ok ? (g.n ? '조금만 더 앞으로' : '이대로 천천히') : `레버를 ${at}에 두세요`, `정지선까지 ${g.rem.toFixed(1)}m, 사람이 걷는 속도로 다가갑니다`];
  if (g.ph === 'go') return [ok ? `좋아요, 시속 ${Math.round(g.lim - 3)}km 가까이 될 때까지 그대로` : `레버를 ${at}에 두세요`, `이 구간 제한은 ${g.lim}km/h입니다`];
  if (g.ph === 'coast') return [ok ? '좋아요, 그대로 달리세요' : '레버를 N에 두세요', g.rem < 25 ? `정지선까지 ${mt(g.rem)}` : g.free < 1500 ? `${mt(g.free)} 더 가서 브레이크를 잡습니다` : `속도가 충분합니다. 역까지 ${mt(g.rem)}`];
  if (g.ph === 'limit') return [ok ? '좋아요, 그대로 줄이세요' : `레버를 ${at}에 두세요`, g.at && g.at[0] ? `${mt(g.at[0])} 앞부터 제한 ${g.at[1]}km/h입니다` : `제한 ${g.lim}km/h보다 빠릅니다`];
  const df = k - g.v; return [ok ? '좋아요, 그대로 멈추세요' : `레버를 ${at}에 두세요`, g.rem < 12 ? `정지선까지 ${Math.max(0, g.rem).toFixed(1)}m` : `역까지 ${mt(g.rem)}, 알맞은 속도 ${spd}km/h${df > 5 ? ' (지금 빠름)' : df < -6 ? ' (지금 느림)' : ''}`];
}
function drawGuide() {
  const el = $('#guide'), on = guideOn(); $('#tools [data-a=guide]').classList.toggle('on', gset.on !== 0); el.hidden = !on || !!D.hold && !el.classList.contains('hot'); $('#door').classList.remove('tip'); $('#want').hidden = true;
  if (!on && markOn()) coach(); if (!on) return void $('#drive').style.setProperty('--gh', '0px');
  const g = coach(); { const e = fltOn(); if (e && e.stop && D.st === 'run') g.n = e.stop === 1 ? -5 : null; else if (e && e.k === 'signal' && g.n > 2) g.n = 2; } const [a, b] = guideText(g), ok = g.n != null && D.n === g.n;
  // 역이 가까우면 거리마다 알맞은 속도를 보여 준다
  let tab = ''; const L = D.r.main ? [1500, 800, 400, 150, 50] : [300, 200, 100, 50, 20];
  if (D.st === 'run' && g.rem > 0 && g.rem < L[0] * 1.25) { const nx = L.findIndex(d => d < g.rem); tab = `<ol>${L.map((d, i) => `<li class="${i === nx ? 'nx' : nx < 0 || i < nx ? 'done' : ''}"><small>${d.toLocaleString()}m</small><b>${Math.round(Math.min(limAt(D.T, target() - d) - 3, speedFor(d) * 3.6))}</b></li>`).join('')}<li class="${nx < 0 ? 'nx' : ''}"><small>정지선</small><b>0</b></li></ol>`; }
  const html = `<p class="${ok ? 'ok' : ''}">${a}</p><span>${b}</span>${tab}`; if (el._h !== html) { el.innerHTML = el._h = html; $('#drive').style.setProperty('--gh', el.offsetHeight + 10 + 'px'); }
  if (g.n != null && !ok && !D.eb1) { const w = $('#want'); w.hidden = false; w.style.top = 8 + (g.n + 8.5) / 14 * ($('#lever').clientHeight - 16) + 'px'; }
  if (g.ph === 'open' || g.ph === 'over' || g.ph === 'dwell' && D.wait <= 0 && !doorBad()) $('#door').classList.add('tip');
  lesson(g);
}
// ---------- 연습 운전: 중요한 순간마다 시간을 멈추고 설명 ----------
const LESSON = [
  ['start', g => g.ph === 'dwell', '레버 하나로 달리고 멈춥니다', () => `오른쪽 아래 레버가 전부입니다. <b>P</b>는 가속, <b>N</b>은 그대로 달리기, <b>B</b>는 브레이크이고 숫자가 클수록 셉니다. ${phs ? '손가락으로 끌어 움직이세요.' : '끌어서 움직이거나, <kbd>↑</kbd> 키로 P 쪽, <kbd>↓</kbd> 키로 B 쪽으로 옮기세요.'} 노란 화살표가 지금 둘 자리입니다.`, '#lever'],
  ['go', g => g.ph === 'go' && D.st === 'run', '출발합니다', () => '레버를 맨 아래 <b>P5</b>에 두세요. 속도계의 초록색은 달려도 되는 속도, 빨간색은 제한을 넘는 속도입니다.', '#lever'],
  ['coast', g => g.ph === 'coast' && g.rem > 60, '속도가 충분하면 N', () => '전동차는 레버를 <b>N</b>에 두어도 거의 느려지지 않습니다. 브레이크를 잡을 때까지 이대로 달립니다.', '#lever'],
  ['brake', g => g.ph === 'stop' && g.rem > 40, '여기서부터 멈출 준비', g => `역까지 ${mt(g.rem)} 남았습니다. 열차는 멈추는 데 오래 걸려서 미리 줄여야 합니다. 안내에 나오는 <b>거리별 알맞은 속도</b>와 속도계의 <b>하얀 표시</b>에 바늘을 맞추세요. 바늘이 앞서면 B를 한 단 세게, 뒤처지면 한 단 약하게.`, '#guide'],
  ['last', g => D.st === 'run' && g.rem > 0 && g.rem < 28 && D.v > .5, '마지막 25m', () => '계기판의 큰 숫자가 정지선까지 남은 거리입니다. 0에 가까울 때 <b>B1~B3</b>으로 살며시 멈추세요. 조금 모자라면 P로 살짝 더 가고, 지나치면 후진할 수 있습니다.', '#gauge'],
  ['door', g => g.ph === 'open', '잘 멈췄습니다', () => '이제 <b>출입문 열기</b>를 누르면 도착입니다. 위치, 시각, 부드러움으로 점수가 나옵니다.', '#door'],
  ['end', g => g.ph === 'dwell' && D.log.length === 1, '첫 역에 도착했습니다', () => `${D.log[0].sc}점입니다. 다음 역은 설명 없이 안내만 보고 가 보세요. 안내는 <b>안내</b> 버튼(메뉴 안)으로 끄고 켭니다.`, '#guide'],
];
function lesson(g) {
  if (!D.lesson || D.hold) return; const s = LESSON.find(x => !D.lesson[x[0]] && x[1](g)); if (!s) return; D.lesson[s[0]] = 1; if (s[0] === 'end') { gset.done = 1; gsave(); }
  D.hold = s[0]; const c = $('#lesson'); c.innerHTML = `<h3>${s[2]}</h3><p>${s[3](g)}</p><div><button class="go">계속</button>${s[0] === 'end' ? '' : '<button data-skip>설명 건너뛰기</button>'}</div>`; c.hidden = false; $(s[4]).classList.add('hot'); $('#guide').hidden = s[4] !== '#guide'; c.querySelector('.go').focus({ preventScroll: true });
  c.onclick = e => { if (e.target.tagName !== 'BUTTON') return; if (e.target.dataset.skip != null) { D.lesson = null; gset.done = 1; gsave(); } endHold(); };
}
function endHold() { document.querySelectorAll('.hot').forEach(e => e.classList.remove('hot')); $('#lesson').hidden = true; if (D) { D.hold = null; D.last = performance.now(); hud(); } }
function startLesson() { const r = ROUTES.find(x => x.n === '2호선 순환'); return startDrive({ r, dir: 0, from: 0, to: 2, trip: r.tt[0], wx: 'clear', clock: 12 * 3600, auto: false, lesson: true }); }
function driveTip(L) { // 결과 화면에서 다음에 고칠 점 하나
  const a = L.filter(x => x.e != null && !x.auto); if (!a.length) return ''; const m = f => a.reduce((s, x) => s + f(x), 0) / a.length;
  if (m(x => x.eb || 0) > .2) return '비상 제동이 걸렸습니다. 제한이 낮아지기 전에 B2~B3으로 미리 줄여 보세요.';
  if (m(x => x.redo ? 1 : 0) > .3) return '정지선을 지나친 역이 많습니다. 브레이크를 조금 더 일찍 잡아 보세요.';
  if (m(x => x.late) > 20) return '조금 늦었습니다. 출발하면 바로 P5에 두고, 브레이크는 안내가 나올 때까지 미루어 보세요.';
  if (m(x => Math.abs(x.e)) > .8) return '정차 위치가 아쉽습니다. 마지막 25m에서는 남은 거리 숫자만 보면서 B1~B3으로 맞춰 보세요.';
  if (m(x => x.jerk || 0) > 1.5) return '승차감이 아쉽습니다. 레버를 한 번에 여러 단 옮기지 말고 한 단씩 움직여 보세요.';
  return '안내대로 잘 운전했습니다. 이제 안내를 끄고 도전해 보세요.';
}
