'use strict';
// ---------- 웹앱: 설치 버튼과 오프라인 저장 ----------
(() => {
  const btn = $('#install'), installed = matchMedia('(display-mode:standalone)').matches || navigator.standalone, ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1; let ask = null;
  if (window.top !== window) return; // 다른 페이지 안에 끼워진 경우에는 설치할 수 없다
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; btn.hidden = false; });
  addEventListener('appinstalled', () => { btn.hidden = true; });
  if (ios && !installed) btn.hidden = false;
  btn.onclick = async () => {
    if (ask) { const p = ask; ask = null; btn.hidden = true; p.prompt(); return; }
    modal.innerHTML = '<div class="box" role="dialog" aria-modal="true" aria-label="앱으로 설치"><div class="head"><h3>앱으로 설치</h3></div><div class="in"><p>1. 브라우저의 <b>공유</b> 버튼을 누릅니다.</p><p>2. <b>홈 화면에 추가</b>를 고릅니다.</p><p>3. 홈 화면에 생긴 아이콘으로 엽니다.</p><div class="pair"><button class="go">알겠습니다</button></div></div></div>'; modal.hidden = false; modal.querySelector('button').onclick = () => { modal.hidden = true; };
  };
  navigator.storage?.persist?.().catch(() => {}); // 별과 기록을 브라우저가 멋대로 지우지 않게 한다
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker.register('sw.js').catch(e => console.warn('오프라인 저장을 켜지 못했습니다', e));
  // 처음 운전할 때 받은 3D 자료를 저장한다
  const t = setInterval(() => { if (typeof D === 'undefined' || !D || !AS.pb) return; clearInterval(t); navigator.serviceWorker.ready.then(r => { const L = performance.getEntriesByType('resource').map(e => e.name).filter(u => /\/assets\/(?!pack)|three\.min\.js$/.test(u) && u.startsWith(location.origin)); r.active.postMessage({ save: [...new Set(L)] }); }); }, 3000);
})();
