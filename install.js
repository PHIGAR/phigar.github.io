'use strict';
// ติดตั้งลงเครื่อง และอัปเดตรุ่นใหม่ตอนเปิดแอพ (ไม่รีโหลดกลางคันระหว่างเขียน)
if ('serviceWorker' in navigator) (async () => {
  try {
    const old = navigator.serviceWorker.controller, r = await navigator.serviceWorker.register('sw.js'); if (r.waiting && old) { navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true }); r.waiting.postMessage('go'); return; }
    const w = (await navigator.serviceWorker.ready).active; setTimeout(() => w.postMessage('warm'), 3000);
  } catch (e) { console.warn('sw', e); }
})();
addEventListener('beforeinstallprompt', e => {
  e.preventDefault(); if (document.getElementById('bInst')) return; const b = document.createElement('button'), k = document.getElementById('bBack'); b.id = 'bInst'; b.innerHTML = '<svg><use href="#i-plus"/></svg>' + $t('ติดตั้งแอพ'); b.style.marginTop = 'auto'; k.style.marginTop = '0'; k.before(b);
  const off = () => { b.remove(); k.style.marginTop = ''; }; b.onclick = async () => { e.prompt(); await e.userChoice; off(); }; addEventListener('appinstalled', off, { once: true });
});

// ปุ่มย้อนกลับของ Android: ปิดสิ่งที่เปิดซ้อนอยู่ทีละชั้น แล้วค่อยกลับคลังสมุด จากคลังสมุดจึงออกจากแอพ
(() => {
  const $ = id => document.getElementById(id), on = id => { const e = $(id); return e && !e.hidden; }, tap = id => () => $(id).click(), esc = () => dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  const top = () => $('help') ? tap('hpX') : $('buy') ? tap('byX') : $('hw') ? tap('hwX') : on('rst') ? on('rsX') ? tap('rsX') : () => {} : on('pop') ? esc : on('sheet') ? tap('nbX') : on('rev') ? tap('rvX') : on('pages') ? tap('pgClose') : on('replay') ? tap('rpEnd') : on('play') ? tap('plE') : on('shelf') ? document.querySelector('#side [data-v=all].on') ? null : () => document.querySelector('#side [data-v=all]').click() : window.muek && muek.sel ? esc : $('wr') ? tap('wrX') : window.muek && muek.side && muek.side.ref ? () => muek.side.close() : $('bRead').classList.contains('on') ? tap('bRead') : tap('bShelf');
  let guard = false, quiet = false, t;
  const fit = () => { if ($('splash') || window.muekLeave > Date.now() - 20000) return;   // กำลังไปหน้า Google: ย้อนกลับตอนนี้จะยกเลิกการเปิดหน้านั้น
    const w = !!top(); if (w && !guard) { history.pushState({ muek: 1 }, ''); guard = true; } else if (!w && guard) { guard = false; quiet = true; history.back(); } }, soon = () => { clearTimeout(t); t = setTimeout(fit, 350); };
  history.replaceState(null, ''); addEventListener('pointerup', soon, true); addEventListener('keyup', soon, true);
  addEventListener('pageshow', e => { if (e.persisted) { window.muekLeave = 0; soon(); } });
  addEventListener('popstate', e => { if (quiet) { quiet = false; return; } guard = !!(e.state && e.state.muek); if (guard) return; const f = top(); if (f) { f(); soon(); } });
})();

// ทางลัด "สมุดใหม่" จากไอคอนแอพ
if (new URLSearchParams(location.search).has('new')) { history.replaceState(null, '', './'); const t = setInterval(() => { if (document.getElementById('splash') || !window.muek) return; clearInterval(t); document.getElementById('bShelf').click(); setTimeout(() => { const b = document.querySelector('#books button'); if (b) b.click(); }, 700); }, 150); }

// ไฟล์ที่แชร์เข้ามาหรือเปิดด้วยแอพนี้ → เป็นสมุดใหม่
(() => {
  const ready = () => new Promise(r => { const t = setInterval(() => { if (!document.getElementById('splash') && window.muek) { clearInterval(t); r(); } }, 150); }), give = async l => { if (!l.length) return; await ready(); while (muek.job) await new Promise(r => setTimeout(r, 500)); muek.take(l); };
  if (new URLSearchParams(location.search).has('shared')) { history.replaceState(null, '', './'); (async () => { const c = await caches.open('muek-share'), l = []; for (const k of await c.keys()) { const r = await c.match(k), b = await r.blob(); l.push(new File([b], decodeURIComponent(r.headers.get('x-name') || ''), { type: b.type })); await c.delete(k); } give(l); })().catch(e => console.warn('shared', e)); }
  if (window.launchQueue) launchQueue.setConsumer(async p => { if (p.files && p.files.length) give(await Promise.all(p.files.map(h => h.getFile()))); });
})();
