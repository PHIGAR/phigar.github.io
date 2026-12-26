'use strict';
/* ลบพื้นหลังอัตโนมัติ: เรียกตัวทำงานเบื้องหลังใน store/cutout ซึ่งโหลดครั้งแรกที่ใช้แล้วเก็บไว้ในเครื่อง ใช้ต่อได้โดยไม่มีเน็ต
   ไม่มีใน window.MUEK_CUT (รุ่นที่เปิดใน claude.ai) = ปุ่มอัตโนมัติไม่แสดง ใช้วิธีดูสีแทน */
const Cut = (() => {
  const C = window.MUEK_CUT || null, wait = new Map(); let wk = null, opening = null, n = 0, rest = 0, tell = null, ready = false;
  function close() { if (wk) wk.terminate(); wk = opening = null; ready = false; for (const f of wait.values()) f(new Error('closed')); wait.clear(); }
  function open() {
    return opening || (opening = new Promise((ok, no) => {
      const w = wk = new Worker(C.dir + 'worker.js'), fail = m => { close(); no(new Error(m)); }; w.onerror = e => fail(e.message || 'worker');
      w.onmessage = e => { const m = e.data; if (m.k === 'got') { if (tell) tell(Math.min(99, Math.round(m.n / C.size * 100))); } else if (m.k === 'ready') { ready = true; ok(); } else if (m.k === 'cut') { const f = wait.get(m.id); wait.delete(m.id); Cut.ms = m.ms; Cut.took = m.took; if (f) f(null, m.b); } else if (m.k === 'err') { if (m.open) return fail(m.m); const f = wait.get(m.id); wait.delete(m.id); if (f) f(new Error(m.m)); } };
      w.postMessage({ k: 'open' });
    }));
  }
  // รับผืนภาพ คืนหน้ากากขนาดเท่ากัน หรือ null ถ้าไม่เจออะไรเด่นในรูป  f = บอกความคืบหน้าตอนโหลดครั้งแรก
  async function run(cv, f) {
    clearTimeout(rest); tell = f; try { await open(); tell = null; const g = cv.getContext('2d', { willReadFrequently: true }), d = g.getImageData(0, 0, cv.width, cv.height).data, id = ++n; const m = await new Promise((ok, no) => { wait.set(id, (e, b) => e ? no(e) : ok(b)); wk.postMessage({ k: 'cut', id, d, w: cv.width, h: cv.height }, [d.buffer]); });
      if (!m) return null; let s = 0; for (let i = 0; i < m.length; i += 7) s += m[i]; s /= 255 * Math.ceil(m.length / 7); return s < .004 || s > .985 ? null : m;
    } finally { tell = null; clearTimeout(rest); rest = setTimeout(() => { if (!wait.size) close(); }, 60000); }   // คืนแรมเมื่อไม่ได้ใช้
  }
  return { get can() { return !!C; }, get ready() { return ready; }, run, close, ms: 0 };
})();
