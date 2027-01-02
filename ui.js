// 화면 구성, 입력, 메인 루프
const KEY = 'krs-best', best = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })();
const body = $('#body'), modal = $('#modal');
let live = 0, dayKind = 'w';

function panelHome() {
  sel = selStn = null; follow = false;
  const kinds = [...new Set(ROUTES.map(r => r.k))], num = kinds.filter(k => /^\d$/.test(k)).sort(), etc = kinds.filter(k => !/^\d$/.test(k) && !isMain(k));
  const chip = (k, c) => `<button data-k="${esc(k)}" class="${c} ${focus && focus !== k ? 'off' : ''}" style="--c:${ROUTES.find(r => r.k === k).c};--t:${inkOn(ROUTES.find(r => r.k === k).c)}">${c ? k : esc(lineName(k))}</button>`;
  const list = focus ? ROUTES.filter(r => r.k === focus) : ROUTES.filter(r => ['2호선 순환', '1호선 경인', '경부선 KTX', '강릉선 KTX-이음', '경부선 ITX-새마을', '영동선 무궁화'].includes(r.n));
  body.innerHTML = `${focus ? '' : '<button class="go first" data-lesson>처음이라면, 연습 운전 (약 3분)</button>' + misCard()}<h2>서울 지하철</h2><div class="chips">${num.map(k => chip(k, 'num')).join('')}</div>
  <h2>간선 철도</h2><div class="chips">${MAIN.map(k => chip(k, '')).join('')}</div>
  <h2>수도권 전철</h2><div class="chips">${etc.map(k => chip(k, '')).join('')}</div>
  <h2>${focus ? esc(lineName(focus)) + ' 운행 계통' : '바로 운전하기'}</h2>${list.map(r => `<div class="row"><div><b>${esc(r.n)}</b><span class="dim">${r.loop ? '성수에서 한 바퀴' : esc(r.s[0][0] + '–' + r.s[r.s.length - 1][0])} · ${r.s.length}역 · ${(r.len / 1000).toFixed(0)}km${best[r.n] ? ' · 최고 ' + best[r.n] + '점' : ''}</span></div><button class="go" data-drive="${r.id}">운전</button></div>`).join('')}
  ${focus ? '<p><button data-k="">전체 노선 보기</button></p>' : ''}<p class="dim" style="margin-top:18px">선로·역: © OpenStreetMap 기여자(ODbL), Overture Maps. 행정구역: 통계청 SGIS. 1~9호선은 서울 열린데이터광장의 ${dayKind === 'w' ? '평일' : '휴일'} 시간표대로 달리고(wantaekchoi/seoul-subway 가공본), 나머지 노선의 시각은 게임용으로 계산한 값입니다. 사람: Microsoft Rocketbox(MIT), 재질: ambientCG(CC0), 하늘: Poly Haven(CC0), 나무: ez-tree(MIT).</p>`;
}
function panelTrain() {
  const { r, dir, i } = sel, tr = r.trips[dir][i]; if (!tr) return panelHome(); const { T, t: t0 } = tr, N = T.idx.length, e = ((simT - t0) % 86400 + 86400) % 86400;
  if (e > T.dur) return panelHome();
  const p = tripPos(r, T, e), k = p.i; sel.p = p; const from = Math.max(0, k - 2);
  body.innerHTML = `<button class="link" data-back>← 노선 목록</button><h3>${esc(trainNo(r, dir, i))}</h3><p><span class="tag" style="--c:${r.c};--t:${inkOn(r.c)}">${esc(r.n)}</span>${esc(dest(r, dir, T))}</p>
  <p>${p.stop ? `<b>${esc(tStop(r, dir, T, k))}</b> 정차 중` : `<b>${Math.round(p.v * 3.6)} km/h</b> · 다음 역 ${esc(tStop(r, dir, T, k))}`}</p>
  <div class="pair"><button class="go" data-take ${k >= N - 1 ? 'disabled' : ''}>이 열차 운전하기</button><button data-follow>${follow ? '따라가기 끄기' : '따라가기'}</button></div>
  <ul class="stops" style="--c:${r.c};--t:${inkOn(r.c)}">${T.idx.map((_, j) => j < from ? '' : `<li class="${j < k ? 'past' : j === k ? 'now' : ''}"><span>${esc(tStop(r, dir, T, j))}</span><span>${hms(t0 + T.arr[j]).slice(0, 5)}</span></li>`).join('')}</ul>`;
}
function panelStation() {
  const s = selStn, L = [], now = simT < 4.5 * 3600 ? simT + 86400 : simT;
  for (const { r, i } of s.on) for (const dir of [0, 1]) { const f = dir ? r.s.length - 1 - i : i, G = r.trips[dir]; let n = 0; for (let g = 0; g < G.length && n < 3; g++) { const { T, t } = G[g]; if (t + T.dur < now) continue; const j = T.idx.indexOf(f); if (j < 0 || j === T.idx.length - 1) continue; const a = t + T.arr[j]; if (t + T.dep[j] > now) { L.push({ r, dir, i: g, a, T }); n++; } } }
  L.sort((a, b) => a.a - b.a);
  body.innerHTML = `<button class="link" data-back>← 노선 목록</button><h3>${esc(s.n)}</h3><p>${[...s.lines].map(k => `<span class="tag" style="--c:${ROUTES.find(r => r.k === k).c};--t:${inkOn(ROUTES.find(r => r.k === k).c)}">${esc(lineName(k))}</span>`).join('')}</p><h2>곧 도착하는 열차</h2>
  ${L.slice(0, 16).map(q => { const m = Math.max(0, (q.a - now) / 60); return `<div class="row"><button class="link" data-t="${q.r.id},${q.dir},${q.i}"><b>${esc(dest(q.r, q.dir, q.T))}</b><span class="tag" style="--c:${q.r.c};--t:${inkOn(q.r.c)}">${esc(trainNo(q.r, q.dir, q.i))}</span></button><b>${m < 1 ? '곧 도착' : m > 90 ? hms(q.a).slice(0, 5) : Math.floor(m) + '분'}</b></div>`; }).join('') || '<p class="dim">오늘 운행이 끝났습니다.</p>'}`;
}
const refresh = () => sel ? panelTrain() : selStn ? panelStation() : 0;

let lastWx = 'clear';
let evSel = '';
function driveDialog(r, dir = 0, from = 0, clock = null, given = null) {
  const svcs = () => { const o = [['각역정차', r.tt[dir]]]; if (r.expT?.[dir]) o.push(['급행', r.expT[dir]]); if (given && given.dir === dir) o.unshift(['지도에서 고른 열차', given.T]); return o; };
  const FM = formsOf(r); let fm = FM.length ? (FM.find(f => f.id === (r.form || {}).id) || FM[0]).id : null; let T = svcs()[0][1], N = T.idx.length; from = Math.min(from, N - 2); let to = Math.min(N - 1, from + (r.main ? 2 : 4));
  const pick = q => { T = q; N = T.idx.length; from = 0; to = Math.min(N - 1, r.main ? 2 : 4); };
  const draw = () => {
    const nm = j => esc(tStop(r, dir, T, j)), km = (T.st[to] - T.st[from]) / 1000, sv = svcs();
    modal.innerHTML = `<div class="box" role="dialog" aria-modal="true" aria-label="운전 준비" style="--c:${r.c};--t:${inkOn(r.c)}"><div class="head"><h3>${esc(r.n)}</h3>${esc(dest(r, dir, T))}</div><div class="in">
    <div class="two"><div><label for="ddir">방향</label><select id="ddir">${[0, 1].map(d => `<option value="${d}" ${d === dir ? 'selected' : ''}>${esc(dest(r, d, d === dir ? T : undefined))}</option>`).join('')}</select></div>
    <div><label for="dsvc">열차 종류</label><select id="dsvc">${sv.map(([n, q], i) => `<option value="${i}" ${q === T ? 'selected' : ''}>${n}</option>`).join('')}</select></div></div>
    <div class="two"><div><label for="dfrom">출발역</label><select id="dfrom">${T.idx.slice(0, -1).map((_, j) => `<option value="${j}" ${j === from ? 'selected' : ''}>${nm(j)}</option>`).join('')}</select></div>
    <div><label for="dto">도착역</label><select id="dto">${T.idx.map((_, j) => j > from ? `<option value="${j}" ${j === to ? 'selected' : ''}>${nm(j)}</option>` : '').join('')}</select></div></div>
    <div class="two"><div><label for="dwx">날씨</label><select id="dwx">${[['clear', '맑음'], ['cloudy', '흐림'], ['rain', '비 (제동 거리 늘어남)'], ['snow', '눈 (제동 거리 늘어남)']].map(([k, n]) => `<option value="${k}" ${k === lastWx ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
    <div><label for="dtime">시간대</label><select id="dtime">${[['', '현재 시각 ' + hms(clock ?? simT).slice(0, 5)], ['6.5', '일출 06:30'], ['8', dayKind === 'h' ? '아침 08:00' : '출근 시간 08:00'], ['12', '한낮 12:00'], ['18', dayKind === 'h' ? '노을 18:00' : '퇴근 시간 18:00'], ['21', '밤 21:00'], ['23.5', '늦은 밤 23:30'], ...(dayKind === 'h' ? [['8w', '평일 출근 08:00'], ['18w', '평일 퇴근 18:00']] : [])].map(([k, n]) => `<option value="${k}">${n} · ${crowdName(crowdHour(k ? parseFloat(k) * 3600 : clock ?? simT, r, /w$/.test(k) ? 'w' : dayKind), r.main)}</option>`).join('')}</select></div></div>
    <label for="devt">돌발·비상상황</label><select id="devt" style="width:100%">${[['', '가끔 일어남'], ['many', '역마다 일어남'], ['none', '일어나지 않음'], ...[...FKIND, 'sick', 'fight', 'drunk', 'thief'].filter(k => k !== 'door' || !r.main).map(k => [k, `훈련: ${EV[k].n}`])].map(([k, n]) => `<option value="${k}" ${k === evSel ? 'selected' : ''}>${n}</option>`).join('')}</select>
    ${FM.length > 1 ? `<label for="dform">편성</label><select id="dform" style="width:100%">${FM.map(f => `<option value="${f.id}" ${f.id === fm ? 'selected' : ''}>${f.n}</option>`).join('')}</select>` : ''}
    <p style="margin-top:12px"><b>${km.toFixed(1)}km</b>, 정차 ${to - from}회, 약 ${Math.max(1, Math.round((T.arr[to] - T.dep[from]) / 60))}분 · 최고 ${Math.max(...r.v)}km/h</p>
    <div class="pair"><button class="go" data-start="0">직접 운전</button><button data-start="1">구경하기</button><button data-close>닫기</button></div>
    <div class="keys"><span><kbd>↑</kbd> 가속 쪽으로</span><span><kbd>↓</kbd> 제동 쪽으로</span><span><kbd>0</kbd> 타행</span><span><kbd>Space</kbd> 비상 제동·풀기</span><span><kbd>D</kbd> 출입문</span><span><kbd>H</kbd> 기적</span><span><kbd>C</kbd> 시점</span><span><kbd>A</kbd> 자동 운전</span><span><kbd>G</kbd> 안내</span><span><kbd>R</kbd> 무전</span></div></div></div>`;
    $('#ddir').onchange = e => { dir = +e.target.value; pick(svcs()[0][1]); draw(); }; $('#dsvc').onchange = e => { pick(svcs()[+e.target.value][1]); draw(); }; $('#devt').onchange = e => { evSel = e.target.value; }; $('#dwx').onchange = e => { lastWx = e.target.value; };
    if ($('#dform')) $('#dform').onchange = e => { fm = e.target.value; };
    $('#dfrom').onchange = e => { from = +e.target.value; to = Math.min(N - 1, from + (r.main ? 2 : 4)); draw(); }; $('#dto').onchange = e => { to = +e.target.value; draw(); };
    modal.querySelectorAll('[data-start]').forEach(b => b.onclick = async () => { Snd.start(); b.textContent = '준비 중…'; try { const h = $('#dtime').value; await startDrive({ r, dir, from, to, trip: T, form: fm, evm: evSel || null, wx: lastWx, clock: h ? parseFloat(h) * 3600 : clock ?? simT, wk: /w$/.test(h) ? 'w' : null, auto: b.dataset.start === '1' }); } catch (e) { console.error(e); endDrive(); $('#wait').hidden = true; modal.hidden = false; b.textContent = '불러오지 못했습니다. 다시 시도'; } });
  };
  modal.hidden = false; draw(); loadThree().catch(() => {}); loadAssets().catch(() => {});
}
function showResult(r, dir, L, o = {}) {
  if (!L.length) return; const av = Math.round(L.reduce((a, b) => a + b.sc, 0) / L.length), au = L.some(x => x.auto), g = av >= 92 ? 'S' : av >= 82 ? 'A' : av >= 68 ? 'B' : av >= 50 ? 'C' : 'D';
  if (!au && av > (best[r.n] || 0)) { best[r.n] = av; try { localStorage.setItem(KEY, JSON.stringify(best)); } catch {} }
  modal.innerHTML = `<div class="box" role="dialog" aria-modal="true" aria-label="운행 결과" style="--c:${r.c};--t:${inkOn(r.c)}"><div class="head"><h3>운행 결과</h3>${esc(r.n)} · ${esc(dest(r, dir, o.trip))}</div><div class="in"><div class="grade"><b>${g}</b><span>${av}점</span></div>${au ? '<p class="dim">자동 운전을 쓴 구간이 있어 최고 기록에는 남지 않습니다.</p>' : ''}
  ${au ? '' : `<p class="tip-line">${driveTip(L)}</p>`}<div class="tbl"><table><thead><tr><th>역</th><th>정차 오차</th><th>시각</th><th>점수</th></tr></thead><tbody>${L.map(x => `<tr><td>${esc(x.n)}</td><td>${x.e == null ? '통과' : (x.e >= 0 ? '+' : '−') + (Math.abs(x.e) * 100).toFixed(0) + 'cm'}</td><td>${x.e == null ? '–' : x.late > -45 && x.late < 15 ? '정시' : Math.round(Math.abs(x.late)) + '초 ' + (x.late > 0 ? '늦음' : '빠름')}</td><td>${x.sc}</td></tr>${x.en ? `<tr class="evr"><td colspan="3">${x.en}</td><td>${x.ea > 0 ? '+' : ''}${x.ea}</td></tr>` : ''}`).join('')}</tbody></table></div>
  <div class="pair"><button class="go" id="again">다시 운전</button><button data-close>지도로</button></div></div></div>`; modal.hidden = false;
  $('#again').onclick = () => driveDialog(r, dir, 0, null, o.trip && { dir, T: o.trip }); panelHome();
}

// ---------- 운전 화면 ----------
const NAMES = ['비상', 'B7', 'B6', 'B5', 'B4', 'B3', 'B2', 'B1', 'N', 'P1', 'P2', 'P3', 'P4', 'P5']; // -8 … 5
function buildLever() { $('#notches').innerHTML = NAMES.map((n, i) => `<i class="${i > 8 ? 'p' : i === 0 ? 'e' : ''}">${n}</i>`).join(''); }
function setNotch(n) { if (!D || D.eb1) return; n = clamp(Math.round(n), -8, 5); if (D.auto) toggleAuto(); if (n === -8 && D.n !== -8 && D.v > 2 && !(D.ev && D.ev.st === 'on' && (!D.ev.f || D.ev.stop === 1))) D.eb++; /* 객실에 급한 일이 있어 세우는 비상 제동은 감점하지 않는다 */ if (n > 0 && D.st === 'dwell') { say('먼저 출입문을 닫으세요.', false); n = 0; } if (n > 0 && D.ev && D.ev.f && D.ev.stop === 2) { say('처리가 끝날 때까지 출발할 수 없습니다.', false); n = 0; } if (D.st === 'back') return; D.n = n; hud(); }
// 비상 제동 풀기: 제한 속도를 넘은 채로 풀면 B4로 계속 줄이고, 다시 가속하기 전에는 또 걸리지 않는다
const ebOn = () => !!D && D.st === 'run' && D.v > .05 && (D.eb1 || D.n === -8);
function ebOff() {
  if (!ebOn()) return; if (D.ev && D.ev.k === 'track' && D.ev.st === 'on' && D.ev.stop === 1 && D.eb1) return say('바로 앞에 이물질이 있어 지금은 풀 수 없습니다.', false);
  const lim = limAt(D.T, D.d), over = D.v * 3.6 > lim; D.eb1 = false; D.ebr = 1; D.n = over ? -4 : 0; say(over ? `비상 제동을 풀었습니다. 제한 ${lim}km/h까지 B4로 줄입니다.` : '비상 제동을 풀었습니다. 레버로 이어서 운전하세요.', false); hud(true); }
function ebToggle() { const t = performance.now(); if (ebOn()) { if (t - (D.ebT || 0) > 700) ebOff(); } else { setNotch(-8); D.ebT = t; } } // 놀라서 두 번 누르면 풀리지 않게 조금 기다린다
function toggleAuto() { if (D.mi) return say('미션 중에는 직접 운전해야 합니다.', false); D.auto = !D.auto; if (D.auto) { if (D.n === -8 && D.v > .05) D.eb1 = true; if (D.eb1) say('비상 제동으로 멈춘 뒤 자동운전을 시작합니다. 바로 풀려면 비상 제동 풀기를 누르세요.', false); else if (D.st === 'run' && D.v > 3 && D.v * D.v / (2 * Math.max(1, target() - D.d)) > D.sp.b * 1.1) say('역이 너무 가깝습니다. 자동운전으로 세게 줄여도 정지선을 지나칠 수 있습니다.', false); } else if (!D.eb1) D.n = D.v > .5 ? 0 : -5; hud(true); }
// 화면 위 요소들의 자리: 보이는 것들의 크기를 재서 서로 겹치지 않게 놓는다. 자리가 모자라면 자막, CCTV 순으로 양보한다
function place() { placeAll(); tabPlace(); }
function placeAll() {
  const W = innerWidth, H = innerHeight, short = H <= 560, wide = W > 820 && !short, el = {}, vis = {}, P = 8; for (const k of ['sign', 'pip', 'mis', 'tools', 'guide', 'caption', 'warn', 'cars', 'walk', 'evb', 'radio']) el[k] = $('#' + k);
  for (const k in el) vis[k] = !el[k].hidden; vis.warn = !!el.warn.textContent; vis.caption = !!el.caption.textContent; vis.evb = !!el.evb.querySelector('button:not([hidden])'); const full = D.cam === 5;
  const sig = [W, H, D.cam, D.car, dkReal(), Math.round($('#rinfo').getBoundingClientRect().bottom), el.tools.className, el.caption.textContent, el.warn.textContent.length, el.guide._h && el.guide._h.length, el.mis.textContent.length, el.mis.offsetHeight, el.evb.textContent, $('#ev').hidden, el.cars.textContent, el.guide.offsetHeight, el.radio.offsetHeight, ...Object.values(vis)].join(); if (place.k === sig) return; place.k = sig;
  const set = (k, o) => { const st = el[k].style; for (const p of ['left', 'right', 'top', 'bottom', 'transform', 'width', 'maxWidth', 'maxHeight', 'flexDirection', 'visibility']) st[p] = o[p] == null ? '' : typeof o[p] === 'number' ? Math.round(o[p]) + 'px' : o[p]; }, at = (k, x, y, o) => set(k, { left: x, top: y, right: 'auto', bottom: 'auto', transform: 'none', ...o }), hide = k => set(k, { visibility: 'hidden' }), R = e => e.getBoundingClientRect();
  for (const k in el) if (k !== 'tools' && k !== 'sign') set(k, {}); el.tools.classList.toggle('tight', dkReal() && W < H); el.evb.classList.remove('row'); const desk = dkReal() ? Math.round(H * (W < H ? .47 : .53)) : short ? Math.min(R($('#gauge')).top, H - 144) : R($('#desk')).top, x0 = short ? 8 : W > 820 ? 16 : 12, sg = R(el.sign); let tl = R(el.tools), top = Math.max(sg.bottom, short ? tl.bottom : 0, $('#rinfo').hidden ? 0 : R($('#rinfo')).bottom) + P;
  if (vis.radio) for (const k of ['pip', 'cars', 'walk', 'evb', 'caption']) if (vis[k]) { vis[k] = false; hide(k); } // 무전기를 드는 동안 자리를 비운다
  if (short) { // 가로로 눕힌 휴대폰: 왼쪽 줄(미션·자막·안내), 가운데 줄(CCTV·호차), 아래(돌발상황)
    const lw = Math.min(340, W - 216), ac = dkReal() ? { top: desk } : R($('#acts')), rx = Math.min(dkReal() ? W : R($('#lever')).left, W) - P, cx = x0 + lw + P, mt = Math.max(sg.bottom, tl.bottom) + P; let gt = desk - P, y = top;
    if (vis.guide) { gt -= el.guide.offsetHeight; at('guide', x0, gt, { width: lw }); gt -= P; }
    if (vis.mis) { at('mis', x0, y, { width: lw }); const open = el.mis.offsetHeight > 60, lim = gt - y; if (open && el.mis.offsetHeight > lim && vis.guide) { hide('guide'); gt = desk - P; } if (el.mis.offsetHeight > gt - y) at('mis', x0, y, { width: lw, maxHeight: gt - y }), el.mis.style.overflowY = 'auto'; else el.mis.style.overflowY = ''; y += el.mis.offsetHeight + P; }
    const say = vis.warn ? 'warn' : vis.caption ? 'caption' : null; if (vis.warn && vis.caption) hide('caption'); let eb = ac.top - P;
    if (vis.radio) at('radio', cx, mt, { width: rx - cx, maxHeight: ac.top - P - mt }); el.radio.classList.remove('sm'); if (vis.radio && el.radio.scrollHeight > el.radio.clientHeight + 2) el.radio.classList.add('sm'), at('radio', x0, sg.bottom + P, { width: rx - x0, maxHeight: ac.top - 2 * P - sg.bottom });
    if (vis.evb) { const ew = rx - cx; at('evb', cx, 0, { maxWidth: ew, width: ew }); const h = el.evb.offsetHeight; eb = Math.min(eb, ac.top - P) - h; at('evb', cx, eb, { maxWidth: ew, width: ew }); eb -= P; }
    if (say) { at(say, x0, y, { maxWidth: lw }); if (y + el[say].offsetHeight > gt + 1) hide(say); }
    let ry = mt; if (vis.cars) { at('cars', cx, ry, { maxWidth: rx - cx }); if (el.cars.offsetWidth > rx - cx + 1) at('cars', cx, ry, { width: rx - cx }); if (vis.evb && ry + el.cars.offsetHeight > eb + P) hide('cars'); else ry += el.cars.offsetHeight + P; } if (vis.walk) { at('walk', cx, ry, { flexDirection: 'row' }); if (vis.evb && ry + el.walk.offsetHeight > eb) hide('walk'); ry += el.walk.offsetHeight + P; }
    if (vis.pip) { const px = rx - 166, w = Math.min(230, px - cx, (eb - ry) * 1.5); if (w < 105) hide('pip'); else at('pip', px - w, ry, { width: w }); } // 레버 옆은 태블릿 자리
    return;
  }
  const busy = H < 830 && (vis.evb || vis.warn && vis.mis), seat = W <= 820 && !vis.radio && !busy ? tabSeat(desk, tl) : null; el.guide.classList.toggle('col', !!seat && !dkReal()); let gt = desk - P; if (vis.guide && dkReal() && W < H) set('guide', { bottom: 14 }); else if (vis.guide && seat) set('guide', { left: x0, right: seat.w + 10 + P, bottom: H - desk + P, width: 'auto', maxWidth: 'none', transform: 'none' }); else if (vis.guide) { gt -= el.guide.offsetHeight; set('guide', { bottom: H - desk + P }); gt -= P; } if (seat) gt = Math.min(seat.y, vis.guide && !dkReal() ? R(el.guide).top : H) - P; const xr = W - (wide ? 16 : 10);
  if (vis.radio) { set('radio', { left: '50%', right: 'auto', transform: 'translateX(-50%)', top: 'auto', bottom: H - gt, width: Math.min(540, W - 2 * x0), maxHeight: gt - tl.bottom - P }); if (R(el.radio).top < tl.bottom + P + 1 || gt - tl.bottom < 210) { el.tools.classList.add('tight'); tl = R(el.tools); el.radio.style.maxHeight = gt - tl.bottom - P + 'px'; }
    el.radio.classList.remove('sm'); if (el.radio.scrollHeight > el.radio.clientHeight + 2) { el.radio.classList.add('sm'); el.tools.classList.add('tight'); tl = R(el.tools); const need = el.radio.scrollHeight + 4; let floor = H - gt; if (vis.guide && !(dkReal() && W < H) && gt - tl.bottom - P < need) { hide('guide'); vis.guide = false; gt = desk - P; floor = H - gt; } /* 답하는 단추가 잘리지 않게: 안내를 잠시 접고, 그래도 모자라면 메뉴 단추 위까지 쓴다 */ set('radio', { left: '50%', right: 'auto', transform: 'translateX(-50%)', top: 'auto', bottom: floor, width: Math.min(540, W - 2 * x0), maxHeight: gt - tl.bottom - P >= need ? gt - tl.bottom - P : Math.max(120, gt - top) }); } gt = R(el.radio).top - P; }
  let ex = xr; if (vis.evb) { // 돌발상황 버튼: 안내 위 오른쪽. 좁으면 메뉴 단추만 남긴다
    set('evb', { right: W - xr, bottom: H - gt }); let r = R(el.evb); if (r.top < tl.bottom + P) { el.tools.classList.add('tight'); tl = R(el.tools); } if (r.top < tl.bottom + P || r.width > W * .62 || W < 380 && (vis.mis || vis.walk)) { el.evb.classList.add('row'); set('evb', { left: x0, right: W - xr, width: 'auto', bottom: H - gt }); gt = R(el.evb).top - P; vis.evb = false; } else ex = r.left - P; }
  const bot = k => { const mw = vis.evb ? ex - x0 : W - 2 * x0; set(k, { left: vis.evb ? x0 : '50%', right: 'auto', transform: vis.evb ? 'none' : 'translateX(-50%)', top: 'auto', bottom: H - gt, maxWidth: Math.min(mw, wide ? 540 : 720) }); const r = R(el[k]); return r.height > 96 || r.right > ex + 1 && vis.evb || r.top < tl.bottom && r.right > tl.left ? null : r.top - P; };
  let cb = gt; if (vis.warn) { cb = bot('warn') ?? gt; if (dkReal() && W < H && R(el.warn).top < top) { set('warn', { top: 'auto', bottom: 14 }); if (vis.guide) hide('guide'); cb = gt; } if (vis.caption) hide('caption'); } else if (vis.caption) { const b = bot('caption'); if (b == null || b < top) { hide('caption'); } else cb = b; }
  let y = top; const lw = tl.left - x0 - P; if (vis.mis) { at('mis', x0, y, { width: Math.min(wide ? Math.min(300, W * .27) : 230, lw) }); el.mis.style.overflowY = ''; const need = (vis.cars && !wide ? el.cars.offsetHeight + P : 0) + (vis.walk ? 60 : 0); if (y + el.mis.offsetHeight + need > cb && vis.caption && !vis.warn) { hide('caption'); cb = gt; } if (y + el.mis.offsetHeight + need > cb) { el.mis.style.maxHeight = Math.max(44, cb - y - need) + 'px'; el.mis.style.overflowY = 'auto'; } y += el.mis.offsetHeight + P; }
  if (vis.mis && vis.radio && R(el.mis).bottom > R(el.radio).top) { hide('mis'); y = top; }
  if (vis.mis && vis.warn && R(el.mis).bottom > R(el.warn).top) { hide('mis'); y = top; } // 자리가 없으면 경고가 먼저
  if (vis.cars && !wide) { at('cars', x0, y, { maxWidth: lw }); if (y + el.cars.offsetHeight > cb + 1) hide('cars'); else y += el.cars.offsetHeight + P; } if (vis.walk) { at('walk', x0, y, y + 104 > cb || !wide ? { flexDirection: 'row' } : {}); if (y + el.walk.offsetHeight > cb + 1) hide('walk'); else y += el.walk.offsetHeight + P; if (y > cb + P && vis.caption && !vis.warn) { hide('caption'); cb = gt; } }
  if (vis.pip) { const mw = Math.min(wide ? Math.min(300, W * .27) : Math.min(230, W * .47), lw); let w = Math.min(mw, (cb - y) * 1.5); if (w < 130 && vis.caption && !vis.warn) { hide('caption'); w = Math.min(mw, (gt - y) * 1.5); } if (vis.evb) w = Math.min(w, Math.max(ex - x0, 0) < w && y + w / 1.5 > R(el.evb).top ? Math.max((R(el.evb).top - P - y) * 1.5, ex - x0) : w); if (w < 105) hide('pip'); else at('pip', x0, y, { width: w }); }
}
function hud(all) {
  if (!D) return; const { T, sp } = D, S = D.i < D.to ? target() : D.d, rem = S - D.d, k = D.v * 3.6, lim = limAt(T, D.d), nx = T.stn[D.i + 1], cur = T.stn[D.i];
  const sg = D.st === 'dwell' ? [T.stn[D.i - 1]?.n || '', cur.n, D.i < D.to ? nx.n : ''] : [cur.n, nx.n, T.stn[D.i + 2]?.n || ''];
  const pas = D.st === 'run' && T.pass.find(s => s.d - D.d > -150 && s.d - D.d < (D.r.main ? 1200 : 500)); // 서지 않고 지나는 역
  const lf = sideAt(T, D.st === 'dwell' ? cur : nx || cur) < 0, one = (n, k) => `<small${k ? ' class="pas"' : ''}>${n}</small>`, was = one(esc(pas ? pas.n + ' 통과' : sg[0]), pas), to = one(sg[2] ? lf ? '◀ ' + esc(sg[2]) : esc(sg[2]) + ' ▶' : ''); // 승강장에 걸린 이름판처럼: 승강장에서 선로를 보고 섰을 때 다음 역이 있는 쪽에 적는다
  const key = sg.join() + (pas ? pas.n : '') + lf; if (D.sg !== key || all) { D.sg = key; $('#sign').innerHTML = (lf ? to : was) + `<b>${esc(sg[1])}</b>` + (lf ? was : to); }
  let next = ''; if (D.st === 'run') for (let i = 1; i < (D.r.main ? 400 : 60); i++) { const l = limAt(T, D.d + i * STEP); if (i * STEP > rem) break; if (l !== lim) { next = `${(i * STEP).toLocaleString()}m 앞 ${l}`; break; } }
  const late = D.st === 'run' ? D.due - D.t : D.dep - D.t, big = rem >= 10000 ? (rem / 1000).toFixed(1) + 'km' : rem > 60 ? Math.round(rem).toLocaleString() + 'm' : rem.toFixed(1) + 'm';
  $('#info').innerHTML = D.st === 'dwell' ? `<span class="big">${atEnd() ? (D.wait > 0 ? '하차 중' : '운행 끝') : D.wait > 0 ? '승하차 중' : '출발 준비'}</span><div><span>${atEnd() ? '남은 승객' : '출발까지'}</span>${atEnd() ? leftOn() + '명' : Math.max(0, late).toFixed(0) + '초'}</div><div><span>시각</span>${hms(D.t)}</div><div><span>운행</span>${D.i - D.from}/${D.to - D.from}역</div>`
    : `<span class="big">${D.st === 'back' ? '위치 맞추는 중' : big}</span><div><span>도착까지</span>${late >= 0 ? Math.floor(late / 60) + '분 ' + Math.floor(late % 60) + '초' : Math.round(-late) + '초 지연'}</div><div><span>제한 속도</span>${next || lim + 'km/h'}</div><div><span>${pas ? '통과' : '시각'}</span>${pas ? esc(pas.n) : hms(D.t)}</div>`;
  const door = $('#door'), ok = D.st === 'dwell' ? D.wait <= 0 && !doorBad() : D.v < .05 && Math.abs(rem) <= sp.tol; door.textContent = D.st === 'dwell' ? (D.i >= D.to ? '운행 마치기' : '출입문 닫기') : rem < -sp.tol && D.v < .05 ? '후진해 맞추기' : '출입문 열기'; door.classList.toggle('ready', ok || rem < -sp.tol && D.v < .05);
  const n = D.eb1 ? -8 : D.n; $('#grip').style.top = 8 + (n + 8.5) / 14 * ($('#lever').clientHeight - 16) + 'px'; $('#lever').setAttribute('aria-valuenow', n); $('#lever').setAttribute('aria-valuetext', NAMES[n + 8]); [...$('#notches').children].forEach((e, i) => e.classList.toggle('on', i === n + 8));
  $('#warn').textContent = D.st !== 'run' ? '' : D.eb1 ? '비상 제동' : k > lim + 2 ? `과속, 제한 ${lim}km/h` : fltWarn(); $('#caption').textContent = D.msg;
  const b = a => $(`#tools [data-a=${a}]`); const tx = (a, s) => { b(a).lastElementChild.textContent = s; }; tx('fast', D.fast + '배속'); b('auto').classList.toggle('on', D.auto); b('fast').classList.toggle('on', D.fast > 1); tx('sound', Snd.on ? '소리 끄기' : '소리 켜기'); tx('cam', ['운전실', '객실', '바깥', '선로변', '승강장'][CAMS.indexOf(D.cam)] || '시점'); b('real').classList.toggle('on', gset.real !== 0); b('cctv').classList.toggle('on', D.cam === 5 || pipOn()); evHud(); cctvHud(); $('#cars').hidden = D.cam < 4 || D.cam === 5 && !D.big && camAll() <= 4; $('#cars [data-k]').hidden = !(D.cam === 5 && D.big); $('#walk').hidden = D.cam !== 4; if (D.cam === 4) $('#cars b').textContent = `${D.car + 1}호차`; if (D.cam === 5) { const L = cctvTiles(); $('#cars b').textContent = D.big ? `${D.big.car + 1}호차 ${CAMN[D.big.end]}` : `${[...new Set(L.map(t => t.car + 1))].join('·')}호차`; }
  misHud(); drawGuide(); dkHud(k, lim, late, big); tabHud(big); place(); if (D && !dkReal()) drawDash(k, lim, markOn() && D.cg ? D.cg.v : null, rem, late, next, pas);
}
const CAMS = [0, 4, 1, 2, 3];
function pauseOn(auto) { // 시간, 승객, 소리를 모두 멈춘다
  if (!D || D.hold) return; D.hold = 'pause'; if (Snd.c) Snd.c.suspend(); radioOpen(false); $('#tools').classList.remove('open'); const e = $('#pause'), s = D.i < D.to ? D.T.stn[D.i + 1].n : D.T.stn[D.i].n;
  e.querySelector('p').textContent = auto ? '화면을 벗어나서 열차를 멈춰 두었습니다.' : D.mi ? `${D.mi.m.t} · 미션 시간도 멈췄습니다.` : D.i < D.to ? `${D.r.n} · 다음 역 ${s}` : D.r.n; e.querySelector('[data-p=snd]').textContent = Snd.on ? '소리 끄기' : '소리 켜기'; e.hidden = false; e.querySelector('.go').focus({ preventScroll: true }); hud(); }
function pauseOff() { $('#pause').hidden = true; if (!D || D.hold !== 'pause') return; endHold(); if (Snd.c) Snd.c.resume(); }
$('#pause').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.p === 'snd') { act.sound(); b.textContent = Snd.on ? '소리 끄기' : '소리 켜기'; return; } const q = b.dataset.p === 'quit'; pauseOff(); if (q) act.quit(); };
const act = { pause() { pauseOn(); }, cam() { D.cam = CAMS[(CAMS.indexOf(D.cam) + 1) % 5]; D.pa = 0; D.pb = 0; }, cctv() { if (D.cam === 5) { D.big = null; D.cam = D.cam0 || 0; D.pip = true; } else if (D.cam === 4) { D.cam = 0; D.pip = true; } else D.pip = !D.pip; D.pt = 9; gset.pip = D.pip; gsave(); }, radio() { radioOpen(!D.rd); }, real() { gset.rd = gset.rd === 1 ? 0 : 1; gsave(); D.cam = 0; D.pa = D.pb = 0; say(gset.rd ? dkSay() : '큰 계기판으로 바꿨습니다.', false); }, wall() { D.big = null; D.cam0 = D.cam; D.cam = 5; D.car = D.pc; D.ct = -1; }, menu() { const t = $('#tools'), o = t.classList.toggle('open'); t.querySelector('[data-a=menu]').setAttribute('aria-expanded', o); }, fast() { const o = [1, 2, 5, 10]; D.fast = o[(o.indexOf(D.fast) + 1) % 4]; if (D.fast > 1 && !D.auto && D.st === 'run' && target() - D.d < (D.r.main ? 5000 : 500)) { D.fast = 1; say('역이 가까워 배속을 쓸 수 없습니다.', false); } }, auto: toggleAuto, guide() { gset.on = gset.on === 0 ? 1 : 0; gsave(); if (gset.on && D.auto) toggleAuto(); }, sound() { Snd.mute(Snd.on); }, quit() { if (D.mi) { if (D.mi.aw) return finishDrive(); simT = D.t % 86400; endDrive(); return panelHome(); } const { r, dir, log, t, wx } = D, trip = D.T.trip; simT = t % 86400; endDrive(); showResult(r, dir, log, { trip, wx }); } };
$('#tools').onclick = e => { const q = e.target.closest('button'), a = q && q.dataset.a; if (a && D) { act[a](); if (a !== 'menu') $('#tools').classList.remove('open'); if (D) hud(); q.blur(); } };
$('#cars').onclick = e => { if (!D) return; if (e.target.dataset.k && D.big) { D.big = { car: D.big.car, end: (D.big.end + 1) % 3 }; D.ct = -1; hud(); e.target.blur(); return; } const c = +e.target.dataset.c; if (!c) return; const L = cabCars(), nx = i => L[clamp(L.indexOf(i) + c, 0, L.length - 1)]; if (D.cam === 5 && D.big) D.big = { car: nx(D.big.car), end: D.big.end }; else if (D.cam === 5) { D.cw = ((D.cw || 0) + c * 4 + camAll()) % camAll(); D.chold = 15; D.cst = 0; D.ct = -1; } else D.car = nx(D.car); hud(); e.target.blur(); };
$('#pip').onclick = e => { const b = e.target.closest('button'); if (!b || !D) return; const c = +b.dataset.c; if (c) { const n = cabCars().length; D.cq = ((D.cq || 0) + c + n * 3) % (n * 3); const q = camAt(D.cq); D.pc = q.car; D.pe = q.end; D.chold = 15; D.cst = 0; D.pt = 9; } else act.wall(); hud(); b.blur(); };
for (const b of $('#walk').querySelectorAll('button')) { const go = v => { if (D) D.step = v; }; b.onpointerdown = e => { b.setPointerCapture(e.pointerId); go(+b.dataset.w); }; b.onpointerup = b.onpointercancel = b.onlostpointercapture = () => go(0); b.onkeydown = e => { if (e.code === 'Enter' || e.code === 'Space') { e.stopPropagation(); go(+b.dataset.w); } }; b.onkeyup = () => go(0); b.oncontextmenu = e => e.preventDefault(); }
$('#evdo').onclick = e => { const b = e.target.closest('button'); if (!b || !D) return; const v = b.dataset.e; if (v === 'eb') ebOff(); else if (v === 'o' || v === 'x') D.evOpen = v === 'o'; else evDo(+v); hud(); };
$('#ev').onclick = e => { if (D) { evPress(); hud(); e.currentTarget.blur(); } };
$('#cctv').onclick = e => { const b = e.target.closest('button'); if (!b || !D) return; if (D.big) { D.car = D.big.car; D.big = null; D.cst = 0; } else D.big = cctvTiles()[+b.dataset.t]; D.ct = -1; hud(); b.blur(); };
$('#door').onclick = e => { doorAction(); hud(); e.target.blur(); }; $('#horn').onclick = e => { Snd.horn(D.r.main); e.target.blur(); };
{ const L = $('#lever'), set = e => { const b = L.getBoundingClientRect(); setNotch((e.clientY - b.top - 8) / (b.height - 16) * 14 - 8.5); }; L.onpointerdown = e => { L.setPointerCapture(e.pointerId); set(e); }; L.onpointermove = e => { if (e.buttons) set(e); }; }
{ const g = $('#gl'); let p = null, h = null; g.onpointerup = g.onpointercancel = () => { h = null; if (GLX && GLX.cab) GLX.cab.dk.held = 0; }; g.onpointerdown = e => { p = [e.clientX, e.clientY]; g.setPointerCapture(e.pointerId); h = D && dkDown(e); }; g.onpointermove = e => { if (h && D && e.buttons) return dkDrag(h, e); if (D && !e.buttons && e.pointerType === 'mouse') g.style.cursor = dkPick(e) ? 'pointer' : ''; if (!p || !D || !e.buttons) return; D.orbit.a -= (e.clientX - p[0]) * .006; D.pa = clamp((D.pa || 0) + (e.clientX - p[0]) * .004, -1.9, 3.6); D.pb = clamp((D.pb || 0) + (e.clientY - p[1]) * .003, -.6, .6); if (D.cam === 4) D.ya = (D.ya || 0) + (e.clientX - p[0]) * .005; D.orbit.e = clamp(D.orbit.e + (e.clientY - p[1]) * .004, .02, 1.3); p = [e.clientX, e.clientY]; }; g.onwheel = e => { if (D) D.orbit.z = clamp(D.orbit.z * (1 + e.deltaY * .001), .4, 6); }; }
addEventListener('keydown', e => {
  if (!D) { if (e.key === 'Escape') modal.hidden = true; return; } const k = e.code; let h = 1; if (D.hold === 'pause') { if (['KeyP', 'Escape', 'Enter', 'Space'].includes(k) && !(e.target.closest && e.target.closest('#pause button:not(.go)'))) { e.preventDefault(); if (!e.repeat) pauseOff(); } return; } if (D.hold) { if (k === 'Enter' || k === 'Space') { e.preventDefault(); if (!e.repeat) endHold(); } return; }
  if (k === 'ArrowUp' || k === 'KeyW') setNotch(D.n + 1); else if (k === 'ArrowDown' || k === 'KeyS') setNotch(D.n - 1); else if (k === 'Digit0' || k === 'KeyN') setNotch(0); else if (k === 'Space') { if (!e.repeat) ebToggle(); } else if (e.repeat) h = 0; else if (k === 'KeyD') doorAction(); else if (k === 'KeyH') Snd.horn(D.r.main); else if (k === 'KeyC') act.cam(); else if (k === 'KeyV') act.cctv(); else if (k === 'KeyF') act.fast(); else if (k === 'KeyA') toggleAuto(); else if (k === 'KeyG') act.guide(); else if (k === 'KeyR') act.radio(); else if (k === 'KeyP' || k === 'Escape') act.pause(); else h = 0;
  if (h) { e.preventDefault(); hud(); }
});

// ---------- 지도 입력 ----------
{
  const m = cv.live, ps = new Map(); let moved = 0, pd = 0;
  const zoom = (f, x, y) => { const s = clamp(view.s * f, .0007, .4), wx = view.x + (x - cv.w / 2) / view.s, wy = view.y - (y - cv.h / 2) / view.s; view.s = s; view.x = wx - (x - cv.w / 2) / s; view.y = wy + (y - cv.h / 2) / s; cv.dirty = true; };
  m.onpointerdown = e => { m.setPointerCapture(e.pointerId); ps.set(e.pointerId, [e.offsetX, e.offsetY]); if (ps.size === 1) moved = 0; pd = 0; };
  m.onpointermove = e => { const o = ps.get(e.pointerId); if (!o) return; const n = [e.offsetX, e.offsetY]; ps.set(e.pointerId, n); if (ps.size === 1) { moved += Math.hypot(n[0] - o[0], n[1] - o[1]); if (moved > 5) { follow = false; view.x -= (n[0] - o[0]) / view.s; view.y += (n[1] - o[1]) / view.s; cv.dirty = true; } } else { const [a, b] = [...ps.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); moved = 99; if (pd) zoom(d / pd, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); pd = d; } };
  m.onpointercancel = e => ps.delete(e.pointerId);
  m.onpointerup = e => {
    ps.delete(e.pointerId); pd = 0; if (moved > 5) return; const x = e.offsetX, y = e.offsetY, near = (l, f, r) => { let b = null, bd = r; for (const q of l) { const [a, c] = f(q), d = Math.hypot(a - x, c - y); if (d < bd) { bd = d; b = q; } } return b; };
    const h = near(hits, q => [q.x, q.y], 14); if (h) { sel = { r: h.r, dir: h.dir, i: h.i }; selStn = null; return panelTrain(); }
    const s = near(STN.filter(s => (!focus || s.lines.has(focus)) && (view.s > .0052 || s.main)), q => [sx(q.x), sy(q.y)], 18); if (s) { selStn = s; sel = null; return panelStation(); } if (sel || selStn) panelHome();
  };
  m.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(-e.deltaY * .0016), e.offsetX, e.offsetY); }, { passive: false });
  $('#zin').onclick = () => zoom(1.6, cv.w / 2, cv.h / 2); $('#zout').onclick = () => zoom(1 / 1.6, cv.w / 2, cv.h / 2);
  $('#views').addEventListener('click', e => e.target.dataset.v && goView(e.target.dataset.v));
}
$('#speeds').onclick = e => { const x = e.target.dataset.x; if (x == null) return; rate = +x; [...$('#speeds').children].forEach(b => b.classList.toggle('on', b === e.target)); };
body.onclick = e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset; if (d.lesson != null) { Snd.start(); b.disabled = true; startLesson().catch(e => { console.error(e); endDrive(); $('#wait').hidden = true; b.textContent = '불러오지 못했습니다. 다시 시도'; }).finally(() => { b.disabled = false; }); return; }
  if (d.cont != null) return void misCont(b); if (d.mis != null) return panelMission(); if (d.day != null) return misDialog(dailyMis()); if (d.m) return misDialog(ALLM.find(m => m.id === d.m));
  if (d.k != null) { focus = d.k && d.k !== focus ? d.k : null; cv.dirty = true; if (focus) fit(ROUTES.filter(r => r.k === focus)); panelHome(); }
  else if (d.drive) { const r = ROUTES[+d.drive]; driveDialog(r, 0, 0); } else if (d.back != null) panelHome();
  else if (d.follow != null) { follow = !follow; if (follow && view.s < .02) view.s = sel.r.main ? .01 : .03; cv.dirty = true; panelTrain(); }
  else if (d.t) { const [a, c, i] = d.t.split(',').map(Number); const r = ROUTES[a]; { const q = r.trips[c][i], n = simT < 4.5 * 3600 ? simT + 86400 : simT; if (n < q.t) return driveDialog(r, c, 0, q.t, { dir: c, T: q.T }); } sel = { r, dir: c, i }; selStn = null; follow = true; panelTrain(); }
  else if (d.take != null) { const { r, dir, i, p } = sel, { T, t } = r.trips[dir][i], k = Math.min(p.i, T.idx.length - 2); driveDialog(r, dir, k, t + T.arr[k], { dir, T }); }
};
modal.addEventListener('click', e => { if (e.target === modal || e.target.dataset.close != null) modal.hidden = true; });
function fit(rs) { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const r of rs) for (let i = 0; i < r.xy.length; i += 2) { a = Math.min(a, r.xy[i]); b = Math.max(b, r.xy[i]); c = Math.min(c, r.xy[i + 1]); d = Math.max(d, r.xy[i + 1]); } view.x = (a + b) / 2; view.y = (c + d) / 2; view.s = clamp(Math.min(cv.w * .86 / (b - a), cv.h * .84 / (d - c)), .0008, .05); follow = false; cv.dirty = true; }
$('#q').oninput = () => {
  const q = $('#q').value.trim().replace(/역$/, ''); if (!q) return panelHome(); sel = selStn = null; const L = STN.filter(s => s.n.includes(q)).sort((a, b) => (b.n === q) - (a.n === q) || a.n.length - b.n.length).slice(0, 12);
  body.innerHTML = L.map((s, i) => `<div class="row"><button class="link" data-s="${i}"><b>${esc(s.n)}</b>${[...s.lines].map(k => `<span class="tag" style="--c:${ROUTES.find(r => r.k === k).c};--t:${inkOn(ROUTES.find(r => r.k === k).c)}">${esc(lineName(k))}</span>`).join('')}</button></div>`).join('') || '<p class="dim">찾는 역이 없습니다. 이름을 다시 확인해 주세요.</p>';
  body.querySelectorAll('[data-s]').forEach(b => b.onclick = e => { e.stopPropagation(); selStn = L[+b.dataset.s]; focus = null; Object.assign(view, { x: selStn.x, y: selStn.y, s: Math.max(view.s, .035) }); cv.dirty = true; $('#q').value = ''; panelStation(); });
};
$('#find').onsubmit = e => { e.preventDefault(); body.querySelector('[data-s]')?.click(); };
addEventListener('resize', () => { resizeMap(); resizeGL(); });
new MutationObserver(readTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); matchMedia('(prefers-color-scheme:dark)').addEventListener('change', readTheme);

let lastT = performance.now(), tick = 0;
function loop(now) {
  requestAnimationFrame(loop); const el = Math.min(.2, (now - lastT) / 1000); lastT = now;
  if (D) { frame(now); return; } if (!MAP || !ROUTES.length) return;
  simT = (simT + el * rate) % 86400; if (follow) cv.dirty = cv.dirty || rate > 0; live = drawLive(); if (cv.dirty) drawBase();
  if (++tick % 12 === 0) { $('#clock').textContent = hms(simT); $('#count').textContent = `${live.toLocaleString()}개 열차 운행 중 · ${dayKind === 'w' ? '평일' : '휴일'} 시간표`; }
  if (tick % 45 === 0 && !(document.activeElement && body.contains(document.activeElement) && sel === null)) refresh();
}
async function boot(st = {}) {
  try {
    const [m, r, tt] = await loadData(); r.forEach(prepRoute); ROUTES = r;
    dayKind = /Sat|Sun/.test(new Date().toLocaleDateString('en-US', { timeZone: 'Asia/Seoul', weekday: 'short' })) ? 'h' : 'w'; applyTimetable(tt, dayKind); prepMap(m); buildStations(); prepUrban();
  } catch (e) { console.error(e); oops('노선 자료를 불러오지 못했습니다', e); return; }
  $('#load').remove(); resizeMap(); readTheme(); goView('korea');
  const [h, mi] = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit' }).format(new Date()).split(':').map(Number); simT = h >= 6 && h < 23 ? h * 3600 + mi * 60 : 8 * 3600;
  if (st.view) { Object.assign(view, st.view); simT = st.t; focus = st.focus; } panelHome(); document.fonts?.ready.then(() => cv.dirty = true); requestAnimationFrame(loop);
  if (st.drive) { const q = st.drive, r0 = ROUTES[q.r]; if (r0 && q.from < q.to) { const T = q.idx && r0.trips[q.dir].find(z => z.T.idx.join() === q.idx.join())?.T; lastWx = q.wx || 'clear'; driveDialog(r0, q.dir, q.from, q.clock, T && { dir: q.dir, T }); } }
}
const hot = window.claude?.hot; hot?.snapshot?.(() => ({ view: { ...view }, t: simT, focus, drive: D && D.mi ? null : saveDrive() }));
hot?.ready ? hot.ready(boot) : boot(hot?.data ?? {});
