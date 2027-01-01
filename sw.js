// 설치와 오프라인 실행. 코드와 노선 자료는 새 것을 먼저 받고, 용량이 큰 그림은 저장해 둔 것을 쓴다.
// assets/ 안의 파일을 바꾸면 BIG의 번호를 올린다.
const APP = 'krs-app', BIG = 'krs-big-5';
const SHELL = ['./', 'style.css', 'sim.js', 'gfx.js', 'world.js', 'dress.js', 'town.js', 'street.js', 'noses.js', 'way.js', 'life.js', 'event.js', 'fault.js', 'mission.js', 'sound.js', 'trains.js', 'drive.js', 'dash.js', 'console.js', 'desk.js', 'cab.js', 'guide.js', 'radio.js', 'ui.js', 'pwa.js', 'data.js', 'manifest.webmanifest', 'icons/icon-192.png'];
const isBig = u => /\/(assets|voice|run|town)\/|three\.min\.js$/.test(u.pathname) || u.hostname === 'fonts.gstatic.com';

self.addEventListener('install', e => e.waitUntil(caches.open(APP).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'no-cache' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('krs-') && k !== APP && k !== BIG).map(k => caches.delete(k)))).then(() => caches.open(BIG)).then(async c => { for (const q of await c.keys()) if (/\/voice\/(?!radio-|emg3)[^/]+$|\/run\/(?!joint|c\/)/.test(new URL(q.url).pathname)) await c.delete(q); /* 예전 안내 녹음과 열차 소리 */ }).then(() => self.clients.claim())));
self.addEventListener('message', e => { // 3D 자료를 마저 저장해 오프라인에서도 운전할 수 있게 한다
  if (!e.data || !e.data.save) return;
  e.waitUntil(caches.open(BIG).then(async c => { for (const u of e.data.save) if (!await c.match(u)) try { await c.add(u); } catch (err) { /* 다음에 다시 */ } }));
});
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET' || (u.origin !== location.origin && !/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname))) return;
  e.respondWith(isBig(u) ? big(r) : app(r));
});
async function big(r) { const c = await caches.open(BIG), hit = await c.match(r); if (hit) return hit; const res = await fetch(r); if (res.ok) c.put(r, res.clone()); return res; }
async function app(r) {
  const c = await caches.open(APP), nav = r.mode === 'navigate';
  try { const res = await fetch(r, nav ? undefined : { cache: 'no-cache' }); if (res.ok) c.put(nav ? './' : r, res.clone()); return res; }
  catch (err) { const hit = await c.match(nav ? './' : r, { ignoreSearch: true }); if (hit) return hit; throw err; }
}
