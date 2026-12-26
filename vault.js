'use strict';
/* สำรองและกู้คืน
   - ไฟล์สำรองเป็น zip ธรรมดา เปิดดูรูปกับเสียงข้างในได้: muek.json (รายการทั้งหมด), pages/*.ink (ลายมือ), bg/, img/, audio/
   - ทุกไฟล์มี CRC ตรวจตอนกู้คืน ไฟล์เสียจึงรู้ทันที ไม่ได้สมุดที่พังไปครึ่งเล่ม
   - กู้คืนเป็นสมุดใหม่เสมอ ไม่เขียนทับของที่มีอยู่ */
function makeVault(app) {
  const C = SyncCore, te = new TextEncoder(), td = new TextDecoder(), CT = Uint32Array.from({ length: 256 }, (_, i) => { for (let k = 0; k < 8; k++) i = i & 1 ? i >>> 1 ^ 0xedb88320 : i >>> 1; return i >>> 0; });
  const crc = a => { let c = ~0; for (let i = 0; i < a.length; i++) c = CT[(c ^ a[i]) & 255] ^ c >>> 8; return ~c >>> 0; };
  const bytes = async d => typeof d === 'string' ? te.encode(d) : d instanceof Blob ? new Uint8Array(await d.arrayBuffer()) : d;
  const head = (n, f) => { const b = new Uint8Array(n), v = new DataView(b.buffer); f((o, x) => v.setUint16(o, x, true), (o, x) => v.setUint32(o, x, true)); return b; };

  function zipper() {
    const parts = [], dir = []; let at = 0; const put = b => { parts.push(b); at += b.size ?? b.length; };
    return {
      async add(name, data, squeeze) {
        const raw = await bytes(data), n = te.encode(name), k = crc(raw); let z = raw, m = 0; if (squeeze && window.CompressionStream) { const q = await C.pipe(raw, CompressionStream); if (q.length < raw.length) { z = q; m = 8; } }
        const o = at; put(head(30, (s, l) => { l(0, 0x04034b50); s(4, 20); s(6, 0x800); s(8, m); s(12, 33); l(14, k); l(18, z.length); l(22, raw.length); s(26, n.length); })); put(n); put(m || !(data instanceof Blob) ? new Blob([z]) : data);
        dir.push([head(46, (s, l) => { l(0, 0x02014b50); s(4, 20); s(6, 20); s(8, 0x800); s(10, m); s(14, 33); l(16, k); l(20, z.length); l(24, raw.length); s(28, n.length); l(42, o); }), n]);
      },
      end() { const o = at; for (const [h, n] of dir) { put(h); put(n); } if (at > 4e9 || dir.length > 65000) throw { name: 'big' }; const size = at - o; put(head(22, (s, l) => { l(0, 0x06054b50); s(8, dir.length); s(10, dir.length); l(12, size); l(16, o); })); return new Blob(parts, { type: 'application/zip' }); }
    };
  }
  async function unzip(f) {
    const cut = async (a, b) => new Uint8Array(await f.slice(a, b).arrayBuffer()), tail = await cut(Math.max(0, f.size - 65600), f.size), dv = b => new DataView(b.buffer, b.byteOffset, b.byteLength); let e = tail.length - 22, T = dv(tail); while (e >= 0 && T.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) { const h = await cut(0, 4); throw { name: h.length === 4 && dv(h).getUint32(0, true) === 0x04034b50 ? 'broken' : 'notzip' }; }
    const n = T.getUint16(e + 10, true), at = T.getUint32(e + 16, true), len = T.getUint32(e + 12, true); let base = 0, d = await cut(at, at + len); if (n && (d.length < 4 || dv(d).getUint32(0, true) !== 0x02014b50)) { base = f.size - tail.length + e - len - at; if (base < 0) throw { name: 'broken' }; d = await cut(base + at, base + at + len); }   // zip ที่แนบอยู่ในไฟล์อื่น ตำแหน่งนับจากต้น zip
    const D = dv(d), m = new Map(); for (let i = 0, o = 0; i < n; i++) { if (o + 46 > d.length || D.getUint32(o, true) !== 0x02014b50) throw { name: 'broken' }; const l = D.getUint16(o + 28, true); m.set(td.decode(d.subarray(o + 46, o + 46 + l)), { m: D.getUint16(o + 10, true), k: D.getUint32(o + 16, true), z: D.getUint32(o + 20, true), n: D.getUint32(o + 24, true), o: base + D.getUint32(o + 42, true) }); o += 46 + l + D.getUint16(o + 30, true) + D.getUint16(o + 32, true); }
    return { has: k => m.has(k), async get(k) { const q = m.get(k); if (!q || q.n > 6e8) throw { name: 'broken' }; const h = dv(await cut(q.o, q.o + 30)); if (h.byteLength < 30 || h.getUint32(0, true) !== 0x04034b50) throw { name: 'broken' }; const s = q.o + 30 + h.getUint16(26, true) + h.getUint16(28, true); let b = await cut(s, s + q.z); if (q.m === 8) b = await C.pipe(b, DecompressionStream).catch(() => { throw { name: 'broken' }; }); if (b.length !== q.n || crc(b) !== q.k) throw { name: 'broken' }; return b; } };
  }

  const EXT = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }, plain = o => JSON.parse(JSON.stringify(o));
  // สมุดหลายเล่ม → ไฟล์เดียว  คืน {blob, miss} โดย miss คือจำนวนหน้าหรือเสียงที่ยังโหลดมาไม่ครบ
  async function save(books, step, hand) {
    const z = zipper(), M = { app: 'muek', v: 1, at: Date.now(), books: [], pages: {}, imgs: {}, recs: [], text: {} }; let miss = 0, i = 0; const n = books.reduce((a, b) => a + b.pages.length, 0);
    for (const b of books) {
      const cards = app.study.data.cards.get(b.id); M.books.push({ id: b.id, title: b.title, cov: b.cov, star: !!b.star, at: b.at, last: b.last || 0, folder: app.folderOf(b), pages: [...b.pages], marks: b.pages.filter(app.marked), ...(cards ? { cards: cards.c } : {}) });
      for (const id of b.pages) {
        step(++i, n); const p = await app.page(id); if (C.virt(id) && (!p || !app.wrote(b, id))) { M.v = 2; if (app.wrote(b, id)) miss++; continue; } if (!p || p.ghost) miss++; if (!p) { M.pages[id] = { paper: 'white', rule: 0, tapes: [], objs: [], pics: [] }; await z.add(`pages/${id}.ink`, C.encInk([])); continue; }
        await z.add(`pages/${id}.ink`, C.encInk(p.strokes), true); const q = M.pages[id] = plain({ paper: p.paper, rule: p.rule, tpl: p.tpl, links: p.links, layers: p.layers && p.layers.length ? p.layers : undefined, tapes: p.tapes, objs: p.objs, pics: p.pics.map(({ u, ...o }) => o) });
        if (p.bg) { q.bg = `bg/${id}.${EXT[p.bg.type] || 'jpg'}`; await z.add(q.bg, p.bg); } else if (p.bgId) miss++;
        for (const o of p.pics) if (!noFile(o) && !M.imgs[o.im]) { const f = await app.pics.blob(o.im); if (!f) { miss++; continue; } M.imgs[o.im] = `img/${o.im}.${EXT[f.type] || 'jpg'}`; await z.add(M.imgs[o.im], f); }
        const t = app.study.data.text.get(id); if (t) M.text[id] = { k: t.k, t: t.t, l: t.l };
      }
      for (const r of app.voice.of(b.id)) { const q = plain({ id: r.id, book: b.id, at: r.at, title: r.title, len: r.len, marks: r.marks || [], nav: r.nav || [], segs: [] }); for (const [k, s] of r.segs.entries()) { const a = await app.audio(r, k), f = a && `audio/${r.id}-${k + 1}.${/mp4/.test(s.m) ? 'm4a' : /ogg/.test(s.m) ? 'ogg' : 'webm'}`; if (a) await z.add(f, a); else miss++; q.segs.push({ o: s.o, d: s.d, m: s.m, f: f || null }); } M.recs.push(q); }
    }
    const F = new Set(Object.values(M.pages).flatMap(p => (p.objs || []).map(o => o.f).filter(Boolean))), O = await app.own.pack(F, hand !== undefined && hand !== false); M.fonts = O.o.fonts; M.pens = O.o.pens; for (const [n, b] of O.b) await z.add(n, b);
    if (hand !== undefined && hand !== false) { const l = app.kit().all(); if (l.length) { const k = await app.kit().zip(l); miss += k.miss; M.kit = l.length; await z.add('kit.zip', k.blob); } }
    if (hand) M.hand = hand; await z.add('muek.json', JSON.stringify(M), true); return { blob: z.end(), miss };
  }

  /* เปิดไฟล์สำรอง: ข้อมูลในไฟล์อาจมาจากคนอื่นหรือถูกแก้ จึงรับเฉพาะชนิดและช่วงที่รู้จัก */
  async function open(f) { const z = await unzip(f); if (!z.has('muek.json')) throw { name: 'notzip' }; let M; try { M = JSON.parse(td.decode(await z.get('muek.json'))); } catch (e) { throw { name: 'broken' }; } if (M.app !== 'muek' || !Array.isArray(M.books) || !M.pages) throw { name: 'notzip' }; if (M.v > 2) throw { name: 'newer' }; M.books = M.books.filter(b => b && Array.isArray(b.pages) && b.pages.length); return { z, M }; }
  const num = (v, d = 0, a = -1e5, b = 1e5) => { v = +v; return isFinite(v) ? Math.max(a, Math.min(b, v)) : d; }, str = (v, n) => String(v ?? '').slice(0, n), arr = v => Array.isArray(v) ? v.filter(x => x && typeof x === 'object') : [], sid = v => /^[\w-]{1,60}$/.test(v) ? v : app.uid(), zed = o => num(o.z, 0, -2e4, 1e12), lay = o => zed(o) ? { z: zed(o) } : {};
  // เนื้อหาของหน้าหรือสติกเกอร์จากไฟล์ เก็บเฉพาะค่าที่รู้จัก
  const clean = q => ({ paper: Object.hasOwn(app.papers, q.paper) ? q.paper : 'white', rule: num(q.rule, 0, 0, 4) | 0, ...(Lay.clean(q.layers).length ? { layers: Lay.clean(q.layers) } : {}), tapes: arr(q.tapes).map(t => ({ id: sid(t.id), x: num(t.x), y: num(t.y), a: num(t.a), len: num(t.len, 50), h: num(t.h, 40), pat: num(t.pat, 0, 0, 3) | 0, up: !!t.up, ...lay(t) })), objs: arr(q.objs).map(o => ({ id: sid(o.id), x: num(o.x), y: num(o.y), size: num(o.size, 28, 4, 400), c: num(o.c, 0, 0, 0xffffff) | 0, txt: str(o.txt, 20000), ...lay(o), ...(app.okFont(o.f) ? { f: o.f } : {}) })),
        pics: arr(q.pics).filter(o => /^(n\d|[a-z0-9]{6,60}|d-[a-z0-9]{2,16}-[0-9a-f]{6})$/.test(o.im)).map(o => ({ id: sid(o.id), im: o.im, x: num(o.x), y: num(o.y), w: num(o.w, 100, 1, 1e4), h: num(o.h, 100, 1, 1e4), a: num(o.a), st: num(o.st, 0, 0, 4) | 0, z: zed(o), ...(o.ov ? { ov: 1 } : {}), ...Back.read(o.bk, o.bt) })) });
  async function restore({ z, M }, b, title) {
    const seed = Math.random().toString(36).slice(2, 8).padEnd(6, '0'), map = new Map(b.pages.map(id => [id, C.virt(id) ? id.replace(/^(pl\d{4}[ms]\d)[a-z0-9]+-/, `$1${seed}-`) : app.uid()])), ps = [], imgs = new Map(), type = n => /png$/.test(n) ? 'image/png' : /webp$/.test(n) ? 'image/webp' : 'image/jpeg';
    for (const id of b.pages) {   // อ่านและตรวจให้ครบทั้งเล่มก่อน ค่อยเขียนลงเครื่อง
      const q = M.pages[id]; if (!q && C.virt(id) && app.plan(id)) continue; if (!q) throw { name: 'broken' }; let s; try { s = C.decInk(await z.get(`pages/${id}.ink`), app.make); } catch (e) { throw { name: 'broken' }; }
      const p = { id: map.get(id), strokes: s, ...clean(q), ...(q.tpl === '' || app.plan(q.tpl) ? { tpl: q.tpl } : {}), ...(Array.isArray(q.links) ? { links: linksIn(q.links, map) } : {}), bg: q.bg ? new Blob([await z.get(str(q.bg, 200))], { type: type(q.bg) }) : null };
      for (const o of p.pics) if (!noFile(o) && !imgs.has(o.im) && M.imgs && M.imgs[o.im]) imgs.set(o.im, new Blob([await z.get(str(M.imgs[o.im], 200))], { type: type(M.imgs[o.im]) })); ps.push(p);
    }
    const nb = { id: app.uid(), title: str(title, 80) || $t('สมุดที่กู้คืน'), cov: num(b.cov, 0, 0, 99) | 0, pages: b.pages.map(id => map.get(id)), at: num(b.at, Date.now(), 0, Date.now()), last: num(b.last, 0, 0, b.pages.length - 1) | 0, ...(b.star ? { star: true } : {}) }, recs = [];
    for (const r of arr(M.recs).filter(r => r.book === b.id)) { const id = app.uid(), segs = [], bl = []; for (const s of arr(r.segs)) { segs.push({ o: num(s.o, 0, 0, 1e9), d: num(s.d, 0, 0, 1e9), a: null, m: /^audio\/[\w-]+$/.test(s.m) ? s.m : 'audio/webm' }); bl.push(s.f ? new Blob([await z.get(str(s.f, 200))], { type: segs[segs.length - 1].m }) : null); } recs.push([{ id, book: nb.id, at: num(r.at, 0, 0, 1e14), title: str(r.title, 80), tt: Date.now(), len: num(r.len, 0, 0, 1e9), segs, marks: arr(r.marks).filter(m => map.has(m[0])).map(m => [map.get(m[0]), m[1], num(m[2], 0, 0, 1e9)]), nav: arr(r.nav).filter(m => map.has(m[1])).map(m => [num(m[0], 0, 0, 1e9), map.get(m[1])]), up: 1 }, bl]); }
    await app.own.open(M, n => z.get(n)); for (const [im, f] of imgs) await app.pics.put(f, im); for (const [r, bl] of recs) await app.voice.adopt(r, bl);
    for (const id of b.pages) { const t = M.text && M.text[id]; if (t && typeof t.k === 'string' && Array.isArray(t.l)) await app.study.save('text', { id: map.get(id), k: t.k, t: num(t.t, 0, 0, 1e14), l: t.l.filter(x => Array.isArray(x) && typeof x[0] === 'string').map(x => [str(x[0], 300), ...x.slice(1, 5).map(v => num(v))]), up: 1 }); }
    if (b.cards && typeof b.cards === 'object') { const c = {}; for (const k in b.cards) if (Array.isArray(b.cards[k])) c[sid(k)] = b.cards[k].slice(0, 3).map(v => num(v, 0, 0, 1e14)); await app.study.save('cards', { id: nb.id, c, up: 1 }); }
    await app.keep(nb, ps, { folder: str(b.folder, 40), marks: arr2(b.marks).filter(id => map.has(id)).map(id => map.get(id)) }); return nb;
  }
  const arr2 = v => Array.isArray(v) ? v : [], linksIn = (l, map) => l.slice(0, 2000).filter(k => Array.isArray(k) && (map.has(k[4]) || /^(https?|mailto):/i.test(k[4]))).map(k => [...k.slice(0, 4).map(v => num(v)), map.get(k[4]) || str(k[4], 2000)]);
  return { save, open, restore, clean, zipper, unzip };
}
