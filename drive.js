'use strict';
/* ที่เก็บซิงก์บน Google Drive ของผู้ใช้เอง
   - ใช้พื้นที่ซ่อนของแอพ (appDataFolder) แอพมองไม่เห็นไฟล์อื่นใน Drive
   - หน้าตาเหมือนฐานข้อมูลที่ตัวซิงก์ใช้อยู่: doc / collection / assets หนึ่งเอกสาร = หนึ่งไฟล์ ชื่อ "ชนิด/รหัส"
   - สมุดไปตรงระหว่างเครื่องนี้กับ Google ส่วน cfg.url เป็นแค่ตัวต่ออายุล็อกอิน (store/worker.js)
   - ประหยัดโควตา: ไฟล์ head เปลี่ยนทุกครั้งที่มีคนเขียน เครื่องอื่นถามแค่ไฟล์นี้ (5 หน่วย) แล้วค่อยขอรายการที่เปลี่ยน (100 หน่วย) */
window.muekDrive = window.MUEK_SYNC && (cfg => {
  const API = cfg.api || 'https://www.googleapis.com', AUTH = cfg.auth || 'https://accounts.google.com/o/oauth2/v2/auth', SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
  const KEY = 'muek-drive', HOME = new URL('./', location.href).href, WATCH = new Set(['books', 'recs', 'text', 'cards', 'hand']), J = JSON.stringify, wait = ms => new Promise(r => setTimeout(r, ms));
  const err = (code, message) => ({ code, message }), kind = n => n.slice(0, n.indexOf('/')), read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  const b64 = a => btoa(String.fromCharCode(...a)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), rnd = n => b64(crypto.getRandomValues(new Uint8Array(n)));
  let me = read(KEY), dead = false, msg = '';

  /* ---------- ล็อกอิน ---------- */
  async function connect(hint) {
    const v = rnd(48), st = rnd(18), c = b64(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v)))); localStorage.setItem(KEY + '-go', J({ v, st }));
    location.assign(AUTH + '?' + new URLSearchParams({ client_id: cfg.id, redirect_uri: HOME, response_type: 'code', scope: SCOPE, state: st, code_challenge: c, code_challenge_method: 'S256', access_type: 'offline', prompt: hint ? 'consent' : 'select_account consent', ...(hint ? { login_hint: hint } : {}) }));
  }
  // กลับมาจากหน้า Google: เก็บรหัสแล้วลบออกจากที่อยู่เว็บทันที
  let back = (() => {
    const q = new URLSearchParams(location.search), st = q.get('state'), w = read(KEY + '-go'); if (!st || !(q.has('code') || q.has('error'))) return null; history.replaceState(null, '', './');
    if (!w || w.st !== st) return { bad: 'fail' }; localStorage.removeItem(KEY + '-go'); if (q.has('error')) return { bad: q.get('error') === 'access_denied' ? 'denied' : 'fail' }; return (q.get('scope') || SCOPE).split(' ').includes(SCOPE) ? { code: q.get('code'), v: w.v } : { bad: 'denied' };
  })();
  async function ask(b) {
    let r; try { r = await fetch(cfg.url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: J(b), signal: AbortSignal.timeout(30000) }); } catch (e) { throw err('unavailable', 'auth'); }
    if (r.ok) return r.json(); const t = await r.text().catch(() => ''); console.warn('sync auth', r.status, t); throw err(r.status === 401 ? 'login' : 'unavailable', t);
  }
  let tk = null, tkEnd = 0, tkP = null; const keep = r => { tk = r.token; tkEnd = Date.now() + (r.exp - 120) * 1000; };
  async function token() {
    if (tk && Date.now() < tkEnd) return tk; if (dead || !me) throw err('login');
    try { await (tkP = tkP || ask({ s: me.s }).then(keep).finally(() => { tkP = null; })); } catch (e) { if (e.code === 'login') dead = true; throw e; } return tk;
  }

  /* ---------- เรียก Drive ---------- */
  let open6 = 0; const line = [], enter = () => open6 < 6 ? (open6++, null) : new Promise(r => line.push(r)), leave = () => { const n = line.shift(); if (n) n(); else open6--; };
  async function call(path, o = {}) {
    for (let k = 0, again = false; ; k++) {
      const t = await token(); let r; await enter();
      try { r = await fetch(API + path, { ...o, headers: { ...o.headers, authorization: 'Bearer ' + t }, signal: AbortSignal.timeout(90000) }); if (r.ok) return o.as ? await r[o.as]() : r.status === 204 ? null : await r.json(); } catch (e) { throw err('unavailable', String(e)); } finally { leave(); }
      if (r.status === 401 && !again) { again = true; if (tk === t) tk = null; continue; } if (r.status === 404) throw err('missing'); if (r.status === 409) throw err('exists');
      let why = ''; try { why = (await r.json()).error.errors[0].reason; } catch (e) {} if (why === 'storageQuotaExceeded') throw err('quota_exceeded'); if (r.status === 413) throw err('too_large');
      if ((r.status === 429 || r.status >= 500 || /ratelimit/i.test(why)) && k < 4) { await wait(700 * 2 ** k + Math.random() * 600); continue; }
      console.warn('drive', r.status, why); throw err(why === 'insufficientPermissions' ? 'login' : 'unavailable', r.status + ' ' + why);
    }
  }
  const Q = o => '?' + new URLSearchParams(o), META = 'id,name,md5Checksum';

  /* ---------- รายชื่อไฟล์ จำไว้ในเครื่อง เปิดครั้งถัดไปจึงถามเฉพาะที่เปลี่ยน ---------- */
  const F = new Map(), I = new Map(); let tok = null, idb = null, loaded = null, fresh = false;   // F: ชื่อ → { id, h ลายนิ้วมือล่าสุด, d เนื้อหา, dh ลายนิ้วมือของ d, m เครื่องนี้สร้าง, w ยังไม่ยืนยันว่าสร้างแล้ว }
  const store = f => { if (idb) try { f(idb.transaction('f', 'readwrite').objectStore('f')); } catch (e) { console.warn('drive cache', e); } }, meta = () => store(s => s.put({ uid: me && me.uid, tok }, '@'));
  const save = (n, e) => { if (!e.w) store(s => s.put({ ...e }, n)); }, drop = n => { const e = F.get(n); if (!e) return; F.delete(n); I.delete(e.id); store(s => s.delete(n)); };
  const load = () => loaded || (loaded = (async () => {
    idb = await new Promise(r => { const q = indexedDB.open('muek-drive', 1); q.onupgradeneeded = () => q.result.createObjectStore('f'); q.onsuccess = () => r(q.result); q.onerror = () => r(null); }); if (!idb) return;
    const s = idb.transaction('f').objectStore('f'), all = q => new Promise((ok, no) => { q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); }), [k, v] = await Promise.all([all(s.getAllKeys()), all(s.getAll())]), at = k.indexOf('@');
    if (at < 0 || v[at].uid !== me.uid) { store(s => s.clear()); return; } tok = v[at].tok || null; k.forEach((n, i) => { if (n !== '@') { F.set(n, v[i]); I.set(v[i].id, n); } });
  })().catch(e => { console.warn('drive cache', e); F.clear(); I.clear(); tok = null; }));
  const kill = id => call('/drive/v3/files/' + id, { method: 'DELETE' }).catch(() => {});
  // สองเครื่องสร้างชื่อเดียวกันพร้อมกันได้ ทุกเครื่องเลือกรหัสที่น้อยกว่าเหมือนกัน เครื่องที่แพ้ลบของตัวเอง แล้วตัวซิงก์จะส่งส่วนที่ขาดให้เอง
  function note(f, hit) {
    if (!f.name.includes('/')) return;   // โฟลเดอร์ของพื้นที่แอพเอง Google ส่งมาในรายการด้วย
    const n = f.name, e = F.get(n); if (e && e.id !== f.id && !e.w) { if (f.id > e.id) return; if (e.m) kill(e.id); I.delete(e.id); F.delete(n); }
    const x = F.get(n); if (x && x.id === f.id) { delete x.w; if (x.h !== f.md5Checksum) { x.h = f.md5Checksum; save(n, x); hit.add(kind(n)); } } else { if (x) I.delete(x.id); const y = { id: f.id, h: f.md5Checksum }; F.set(n, y); I.set(f.id, n); save(n, y); hit.add(kind(n)); }
  }
  async function refresh() {
    await load(); const hit = new Set();
    if (tok) try {
      let t = tok; for (;;) { const r = await call('/drive/v3/changes' + Q({ pageToken: t, spaces: 'appDataFolder', pageSize: 1000, includeRemoved: true, fields: `nextPageToken,newStartPageToken,changes(removed,fileId,file(${META},trashed))` }));
        for (const c of r.changes || []) if (c.removed || !c.file || c.file.trashed) { const n = I.get(c.fileId); if (n && !(F.get(n) || {}).w) { drop(n); hit.add(kind(n)); } } else note(c.file, hit);
        if (r.newStartPageToken) { tok = r.newStartPageToken; break; } t = r.nextPageToken; }
    } catch (e) { if (e.code !== 'missing' && !/^(400|410)/.test(e.message || '')) throw e; tok = null; }
    if (!tok) {
      const t = (await call('/drive/v3/changes/startPageToken')).startPageToken, seen = new Set(); let p = '';
      do { const r = await call('/drive/v3/files' + Q({ spaces: 'appDataFolder', pageSize: 1000, fields: `nextPageToken,files(${META})`, ...(p ? { pageToken: p } : {}) })); for (const f of r.files) { seen.add(f.id); note(f, hit); } p = r.nextPageToken; } while (p);
      for (const [n, e] of [...F]) if (!e.w && !seen.has(e.id)) { drop(n); hit.add(kind(n)); } tok = t;
    }
    const l = [...F].filter(([n, e]) => WATCH.has(kind(n)) && !e.w && e.dh !== e.h); let i = 0, bad = null;
    await Promise.all(Array.from({ length: 6 }, async () => { while (i < l.length && !bad) { const [n, e] = l[i++], h = e.h; try { e.d = await call(`/drive/v3/files/${e.id}?alt=media`, { as: 'text' }); e.dh = h; save(n, e); } catch (x) { if (x.code === 'missing') drop(n); else bad = x; } } })); if (bad) throw bad;
    meta(); const first = !fresh; fresh = true; for (const c of first ? subs.keys() : hit) emit(c);
  }

  /* ---------- อ่านและเขียน ---------- */
  const subs = new Map(), snap = d => ({ exists: d !== undefined, data: () => JSON.parse(d), metadata: { fromCache: false } });
  function emit(c) { const l = subs.get(c); if (!l || !l.size || !fresh) return; const docs = []; for (const [n, e] of F) if (kind(n) === c && e.d !== undefined) { const id = n.slice(c.length + 1), d = e.d; docs.push({ id, data: () => JSON.parse(d) }); } for (const f of [...l]) f({ docs, metadata: { fromCache: false } }); }
  const ids = []; async function newId() { if (!ids.length) ids.push(...(await call('/drive/v3/files/generateIds' + Q({ space: 'appDataFolder', count: 100, type: 'files' }))).ids); return ids.pop() || newId(); }
  const seq = new Map(), inOrder = (n, f) => { const p = (seq.get(n) || Promise.resolve()).catch(() => {}).then(f); seq.set(n, p); p.catch(() => {}).then(() => { if (seq.get(n) === p) seq.delete(n); }); return p; };
  // จองรหัสไฟล์ก่อนสร้าง: เน็ตหลุดตอนรอคำตอบแล้วส่งซ้ำ จะไม่ได้ไฟล์ซ้ำสองอัน
  const write = (n, body, type = 'application/json', quiet) => inOrder(n, async () => {
    for (let k = 0; k < 4; k++) {
      let e = F.get(n); if (!e) { const id = await newId(); e = F.get(n); if (!e) { e = { id, m: 1, w: 1 }; F.set(n, e); I.set(id, n); } }
      try {
        let r; if (e.w) { const b = 'muek' + rnd(12), T = `--${b}\r\ncontent-type: application/json; charset=UTF-8\r\n\r\n${J({ id: e.id, name: n, mimeType: type, parents: ['appDataFolder'] })}\r\n--${b}\r\ncontent-type: ${type}\r\n\r\n`; r = await call('/upload/drive/v3/files' + Q({ uploadType: 'multipart', fields: META }), { method: 'POST', headers: { 'content-type': 'multipart/related; boundary=' + b }, body: new Blob([T, body, `\r\n--${b}--`]) }); }
        else r = await call(`/upload/drive/v3/files/${e.id}` + Q({ uploadType: 'media', fields: META }), { method: 'PATCH', headers: { 'content-type': type }, body });
        delete e.w; e.h = r.md5Checksum; if (WATCH.has(kind(n))) { e.d = body; e.dh = e.h; } const cur = F.get(n); if (cur && cur !== e) { if (e.m) kill(e.id); continue; } if (cur) save(n, e); if (!quiet) stir(); return e;
      } catch (x) { if (x.code === 'exists') { delete e.w; continue; } if (x.code === 'missing') { if (F.get(n) === e) drop(n); continue; } throw x; }
    }
    throw err('unavailable', 'write ' + n);
  });
  const erase = n => inOrder(n, async () => { const e = F.get(n); if (!e) return; if (!e.w) try { await call('/drive/v3/files/' + e.id, { method: 'DELETE' }); } catch (x) { if (x.code !== 'missing') throw x; } if (F.get(n) === e) drop(n); stir(); });
  // ไฟล์ที่เพิ่งมาจากอีกเครื่องอาจยังไม่อยู่ในรายการ ถามด้วยชื่อก่อนสรุปว่าไม่มี
  async function fetchOne(n, as) {
    let e = F.get(n); if (!e || e.w) { const r = await call('/drive/v3/files' + Q({ spaces: 'appDataFolder', q: `name = '${n.replace(/[\\']/g, '\\$&')}'`, fields: `files(${META})` })); for (const f of r.files) note(f, new Set()); e = F.get(n); if (!e || e.w) return undefined; }
    try { return await call(`/drive/v3/files/${e.id}?alt=media`, { as }); } catch (x) { if (x.code !== 'missing') throw x; if (F.get(n) === e) drop(n); return undefined; }
  }
  const nameOf = p => p.split('/').slice(-2).join('/');
  const db = {
    doc(p) { const n = nameOf(p); return { async get() { const e = F.get(n); return snap(e && !e.w && e.d !== undefined && e.dh === e.h ? e.d : await fetchOne(n, 'text')); }, set: v => write(n, J(v)), delete: () => erase(n) }; },
    collection(p) { const c = p.split('/').pop(); return { onSnapshot(f) { if (!subs.has(c)) subs.set(c, new Set()); subs.get(c).add(f); if (fresh) setTimeout(() => { if (subs.get(c).has(f)) emit(c); }, 0); return () => subs.get(c).delete(f); } }; },
    has(c, id) { const e = F.get(c + '/' + id); return !!e && !e.w; }
  };
  const assets = { async upload(b, o) { const id = rnd(15); await write('blob/' + id, b, o && o.type || b.type || 'application/octet-stream'); return { id }; }, delete: id => erase('blob/' + id) };
  async function blob(id) { if (!me) throw err('login'); await load(); const b = await fetchOne('blob/' + id, 'blob'); if (!b) throw err('missing'); return b; }

  /* ---------- คอยดูว่าเครื่องอื่นเขียนอะไรใหม่ ---------- */
  let timer = 0, fails = 0, on = false, more = 0, all = 0, hh = null, act = Date.now(), busy = null, tell = () => {}, stT = 0, stAt = 0;
  const look = force => busy || (busy = (async () => {
    const h = F.get('head/1'); if (!force && fresh && h && !h.w && more <= 0 && Date.now() - all < 300000) { let r; try { r = await call(`/drive/v3/files/${h.id}?fields=md5Checksum`); } catch (e) { if (e.code !== 'missing') throw e; drop('head/1'); tok = null; } if (r) { if (r.md5Checksum === hh) return; hh = r.md5Checksum; more = 2; } }
    if (more > 0) more--; await refresh(); all = Date.now();   // ขอซ้ำอีกรอบ เผื่อรายการของ Google ตามมาช้า
  })().finally(() => { busy = null; }));
  const plan = ms => { clearTimeout(timer); if (on && !dead && !document.hidden) timer = setTimeout(tick, ms); };
  async function tick(force) { if (!on || dead) return; clearTimeout(timer); try { await look(force === true); if (fails) { fails = 0; emit('books'); } plan(more > 0 ? 3000 : Date.now() - act < 180000 ? 4000 : 45000); } catch (e) { fails++; tell(e); if (e.code !== 'login') plan(Math.min(120000, 2500 * 2 ** fails)); } }
  const stir = () => { const t = Date.now(); if (!stT) stAt = t; clearTimeout(stT); stT = setTimeout(touch, clamp0(stAt + 8000 - t, 350)); }, clamp0 = (v, m) => Math.max(0, Math.min(v, m));
  // สองเครื่องเปลี่ยน head พร้อมกันได้ ป้ายของอีกเครื่องจะถูกทับ จึงต้องขอรายการซ้ำหลังเปลี่ยน head ของตัวเองทุกครั้ง
  async function touch() { stT = 0; if (!on) return; try { await look(); hh = (await write('head/1', rnd(9), 'text/plain', true)).h; more = Math.max(more, 1); plan(2500); } catch (e) { if (e.code !== 'login' && !stT) stT = setTimeout(touch, 15000); } }
  addEventListener('pointerdown', () => { const idle = Date.now() - act > 180000; act = Date.now(); if (idle) tick(); }, true); addEventListener('online', () => tick(true)); document.addEventListener('visibilitychange', () => { if (document.hidden) clearTimeout(timer); else tick(); });

  return {
    db, assets, blob, connect, get mail() { return me && me.mail || ''; }, get msg() { const m = msg; msg = ''; return m; }, watch(f) { tell = f; },
    // null = ยังไม่ได้เชื่อม
    async open() {
      if (back) { const k = back; back = null; if (k.bad) msg = k.bad; else try { const r = await ask({ code: k.code, v: k.v }); keep(r); me = { s: r.s }; dead = false; localStorage.setItem(KEY, J(me)); msg = 'ok'; } catch (e) { msg = 'fail'; } }
      if (!me) return null; if (!me.uid) { const u = (await call('/drive/v3/about?fields=user(permissionId,emailAddress)')).user; me = { ...me, uid: 'g' + u.permissionId, mail: u.emailAddress || '' }; localStorage.setItem(KEY, J(me)); }
      await load(); on = true; tick(true); return { db, assets, uid: me.uid };
    },
    stop() { on = false; clearTimeout(timer); clearTimeout(stT); stT = 0; },
    // เลิกเชื่อมเฉพาะเครื่องนี้ ไม่เพิกถอนสิทธิ์ที่ Google เพราะเครื่องอื่นจะหลุดไปด้วย
    close() { this.stop(); me = null; tk = null; dead = false; fresh = false; tok = null; F.clear(); I.clear(); store(s => s.clear()); loaded = null; localStorage.removeItem(KEY); }
  };
})(window.MUEK_SYNC);
