'use strict';
// ใช้งานได้โดยไม่มีเน็ต: เก็บตัวแอพทั้งชุดตอนติดตั้ง ฟอนต์กับตัวอ่าน PDF เก็บเพิ่มเมื่อโหลดได้
const V = 'c78aae40eb', APP = 'muek-app-' + V, LIB = 'muek-lib-1', FILES = ["./", "style.css", "install.js", "lang.js", "help.js", "drive.js", "ink.js", "sync.js", "voice.js", "study.js", "layers.js", "back.js", "credit.js", "emoji.js", "deco.js", "pics.js", "vault.js", "tidy.js", "side.js", "plan.js", "hand.js", "own.js", "kit.js", "cut.js", "study-pics.js", "tour.js", "photo.js", "app.js", "manifest.webmanifest", "manifest-en.webmanifest", "icon-192.png", "icon-512.png", "privacy.html", "privacy-en.html", "licenses.txt"], FONT = 'https://fonts.googleapis.com/css2?family=Anuphan:wght@400;500;600&family=Mali:wght@400;500&family=Itim&display=swap', PDF = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
const OUT = ['https://fonts.googleapis.com/', 'https://fonts.gstatic.com/', PDF];
async function warm() {
  const c = await caches.open(LIB), get = async u => { const h = await c.match(u); if (h) return h; const r = await fetch(u, { mode: 'cors', credentials: 'omit' }); if (r.ok) await c.put(u, r.clone()); return r; };
  const css = await (await get(FONT)).text(); await Promise.allSettled([...new Set(css.match(/https:\/\/fonts\.gstatic\.com\/[^)'"]+/g) || [])].map(get)); await Promise.allSettled(['pdf.min.js', 'pdf.worker.min.js'].map(f => get(PDF + f)));
}
self.addEventListener('install', e => e.waitUntil(caches.open(APP).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))));
self.addEventListener('activate', e => e.waitUntil((async () => { for (const k of await caches.keys()) if (k.startsWith('muek-app-') && k !== APP) await caches.delete(k); await self.clients.claim(); })()));
self.addEventListener('message', e => { if (e.data === 'go') self.skipWaiting(); if (e.data === 'warm') e.waitUntil(warm().catch(() => {})); });
self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url);
  // ไฟล์ที่แชร์มาจากแอพอื่น พักไว้ในเครื่องแล้วเปิดแอพให้มารับ ไม่ได้ส่งไปที่ไหน
  if (q.method === 'POST' && u.origin === location.origin && u.pathname.endsWith('/share')) { e.respondWith((async () => { try { const l = (await q.formData()).getAll('files').filter(f => f && f.size), c = await caches.open('muek-share'); for (const [i, f] of l.entries()) await c.put(`./shared/${Date.now()}-${i}`, new Response(f, { headers: { 'content-type': f.type || 'application/octet-stream', 'x-name': encodeURIComponent(f.name || '') } })); } catch (x) { console.warn('share', x); } return Response.redirect('./?shared=1', 303); })()); return; }
  if (q.method !== 'GET') return;
  // ตัวอ่านลายมือและตัวลบพื้นหลัง เก็บไว้ในเครื่องตั้งแต่ครั้งแรกที่ใช้ และทิ้งรุ่นเก่าเมื่อมีรุ่นใหม่
  const rd = u.origin === location.origin && u.pathname.match(/\/((read|cut)-[0-9a-f]+\/)[^/]+$/);
  if (rd) { e.respondWith((async () => { const c = await caches.open(LIB), h = await c.match(q.url); if (h) return h; const r = await fetch(q); if (r.ok) { const k = r.clone(); e.waitUntil((async () => { await c.put(q.url, k); for (const o of await c.keys()) if (new RegExp(`/${rd[2]}-[0-9a-f]+/`).test(o.url) && !o.url.includes(rd[1])) await c.delete(o); })().catch(() => {})); } return r; })()); return; }
  if (u.origin === location.origin) { e.respondWith((async () => { const c = await caches.open(APP), h = await c.match(q.mode === 'navigate' && !/privacy|about/.test(u.pathname) ? './' : q, { ignoreSearch: true }); return h || fetch(q); })()); return; }
  if (OUT.some(o => q.url.startsWith(o))) e.respondWith((async () => { const c = await caches.open(LIB), h = await c.match(q.url); if (h) return h; const r = await fetch(q); if (r.ok) c.put(q.url, r.clone()); return r; })());
});
