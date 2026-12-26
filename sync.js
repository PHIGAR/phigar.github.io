'use strict';
/* ซิงก์สมุดข้ามเครื่อง
   - เก็บใน data/users/<id>/ ของฐานข้อมูลอาร์ติแฟกต์ เจ้าของบัญชีเท่านั้นที่อ่านได้
   - หนึ่งหน้า = เซตของเส้น รวมกันทีละเส้น: แต่ละเส้นมีตัวนับ คี่ = อยู่ คู่ = ถูกลบ รวมด้วยค่าสูงสุด
     เครื่องสองเครื่องจึงได้ผลเดียวกันเสมอ ไม่ว่าจะเจอกันก่อนหรือหลัง
   - ข้อความ เทป กระดาษ ชื่อสมุด: ค่าที่แก้ล่าสุดชนะ */
const SyncCore = (() => {
  const N = 5, sigs = new WeakMap(), te = new TextEncoder(), td = new TextDecoder();
  const f32 = new Float32Array(1), f8 = new Uint8Array(f32.buffer);
  const J = v => Array.isArray(v) ? '[' + v.map(J).join() + ']' : v && typeof v === 'object' ? '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + J(v[k])).join() + '}' : JSON.stringify(v === undefined ? null : v);

  class Out {
    constructor(n = 512) { this.a = new Uint8Array(n); this.n = 0; }
    room(k) { if (this.n + k > this.a.length) { const b = new Uint8Array(Math.max(this.a.length * 2, this.n + k)); b.set(this.a); this.a = b; } }
    v(x) { this.room(9); while (x > 127) { this.a[this.n++] = x % 128 + 128; x = Math.floor(x / 128); } this.a[this.n++] = x; }
    z(x) { x = Math.round(x) || 0; this.v(x < 0 ? -2 * x - 1 : 2 * x); }
    f(x) { this.room(4); f32[0] = x; this.a.set(f8, this.n); this.n += 4; }
    raw(b) { this.room(b.length); this.a.set(b, this.n); this.n += b.length; }
    end() { return this.a.slice(0, this.n); }
  }
  class In {
    constructor(a) { this.a = a; this.n = 0; }
    v() { let x = 0, m = 1, b; do { if (this.n >= this.a.length) throw Error('short'); b = this.a[this.n++]; x += (b & 127) * m; m *= 128; } while (b > 127); return x; }
    z() { const x = this.v(); return x % 2 ? -(x + 1) / 2 : x / 2; }
    f() { f8.set(this.a.subarray(this.n, this.n += 4)); return f32[0]; }
  }
  function hash(a) { let h = 0xdeadbeef, g = 0x41c6ce57; for (let i = 0; i < a.length; i++) { h = Math.imul(h ^ a[i], 2654435761); g = Math.imul(g ^ a[i], 1597334677); } h = Math.imul(h ^ h >>> 16, 2246822507) ^ Math.imul(g ^ g >>> 13, 3266489909); g = Math.imul(g ^ g >>> 16, 2246822507) ^ Math.imul(h ^ h >>> 13, 3266489909); return (4294967296 * (2097151 & g) + (h >>> 0)).toString(36); }

  // ความละเอียด: ตำแหน่ง 1/32 หน่วย รัศมี 1/64 ความเข้ม 1/255 เวลา 1 ms (แปลงกลับแล้วแปลงซ้ำได้ค่าเดิม)
  const SC = [32, 32, 64, 255, 1];
  function sig(s) {
    let g = sigs.get(s); if (g) return g;
    const o = new Out(s.p.length * 1.5 + 32), n = s.p.length / N; o.z(s.b); o.z(s.c); o.f(s.w); o.f(s.s); o.v(n);
    for (let c = 0; c < N; c++) for (let i = 0, a = 0; i < n; i++) { const q = Math.round(s.p[i * N + c] * SC[c]) || 0; o.z(q - a); a = q; }
    const b = o.end(); g = { k: hash(b), b }; sigs.set(s, g); return g;
  }
  function unsig(r, make) {
    const at = r.n, b = r.z(), c = r.z(), w = r.f(), s = r.f(), n = r.v(); if (n > r.a.length) throw Error('bad'); const p = new Float32Array(n * N);
    for (let h = 0; h < N; h++) for (let i = 0, a = 0; i < n; i++) { a += r.z(); p[i * N + h] = a / SC[h]; }
    const t = make(b, c, w, p, s), bytes = r.a.slice(at, r.n); sigs.set(t, { k: hash(bytes), b: bytes }); return t;
  }

  const live = c => ((c || 1) & 1) === 1;
  const tapeJ = t => J([t.x, t.y, t.a, t.len, t.h, t.pat, t.up ? 1 : 0, ...(t.z ? [t.z] : [])]), objJ = o => J([o.x, o.y, o.size, o.c, o.txt, ...(o.z || o.f !== undefined ? [o.z || 0] : []), ...(o.f !== undefined ? [o.f] : [])]);
  const picJ = o => J([o.im, o.x, o.y, o.w, o.h, o.a, o.st, o.z || 0, o.u || null, ...(o.bk ? [o.ov ? 1 : 0, o.bk, o.bt ? 1 : 0] : o.ov ? [1] : [])]);
  const LIST = { t: 'tapes', o: 'objs', g: 'pics' }, virt = k => /^pl\d{4}[ms]\d[a-z0-9]+-/.test(k);   // virt = หน้าแพลนเนอร์ รู้หน้าตาจากรหัส ยังไม่เขียนก็ไม่ต้องส่ง
  function items(p) { const m = { '@p': J(p.tpl === undefined ? [p.paper, p.rule] : [p.paper, p.rule, p.tpl]) }; if (p.links && p.links.length) m['@l'] = J(p.links); if (p.layers) m['@y'] = J(p.layers); for (const o of p.pics || []) m['g' + o.id] = picJ(o); for (const t of p.tapes) m['t' + t.id] = tapeJ(t); for (const o of p.objs) m['o' + o.id] = objJ(o); return m; }
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

  // จดสิ่งที่เปลี่ยนในเครื่องนี้ตั้งแต่ครั้งก่อน
  function capItems(p, now) {
    const y = p.sy || (p.sy = { k: [], n: {}, i: {} }), it = items(p);
    for (const k in it) { const o = y.i[k]; if (!o || o[1] !== it[k]) y.i[k] = [p.ghost ? 0 : Math.max(now, (o ? o[0] : 0) + 1), it[k]]; }
    for (const k in y.i) if (!own(it, k) && y.i[k][1] !== null) y.i[k] = [Math.max(now, y.i[k][0] + 1), null];
    return y;
  }
  function capPage(p, now) {
    const y = capItems(p, now), cur = new Set(p.strokes.map(s => sig(s).k));
    for (const k of y.k) if (!cur.has(k) && live(y.n[k])) y.n[k] = (y.n[k] || 1) + 1;
    for (const k of cur) if (!live(y.n[k])) y.n[k]++;
    y.k = [...cur]; const Z = y.z || (y.z = {});   // ชั้นของเส้น เก็บแยกจากตัวเส้น รุ่นก่อนที่ยังเปิดค้างอยู่จึงอ่านหน้าได้ตามปกติ
    for (const s of p.strokes) { const k = sig(s).k, z = s.z || 0, o = Z[k]; if ((o ? o[1] : 0) !== z) Z[k] = [Math.max(now, (o ? o[0] : 0) + 1), z]; } for (const k in Z) if (!cur.has(k)) delete Z[k]; return y;
  }
  const newer = (a, b) => !b || a[0] > b[0] || (a[0] === b[0] && String(a[1]) > String(b[1]));

  // ชั้นของรูป ข้อความ และเทปอยู่ท้ายสุดของค่า รุ่นก่อนที่ยังเปิดค้างอยู่ไม่รู้จักและจะทำหาย จึงเติมคืนให้
  const TAIL = { g: 9, t: 7, o: 5 };
  function extra(k, a, b) { if (k === '@l' || k === '@y') return a && a[1] !== null && b[1] === null ? [b[0] + 1, a[1]] : null; const n = k === '@p' ? 2 : TAIL[k[0]]; if (!n || !a || a[1] === null || b[1] === null) return null; const p = JSON.parse(a[1]), q = JSON.parse(b[1]); return p.length > n && q.length >= n && q.length < p.length ? [b[0] + 1, J([...q, ...p.slice(q.length)])] : null; }
  const lay = (s, m) => { const g = sig(s); if (!m.has(g.k)) return s; const n = { ...s, z: m.get(g.k), _g: null }; sigs.set(n, g); return n; };

  // รวมหน้าจากอีกเครื่องเข้ากับหน้านี้ ต้องเรียก capPage ก่อน
  function mergePage(p, R) {
    const y = p.sy, d = { add: [], drop: new Set(), items: new Set(), z: new Map(), props: false, push: false, changed: false };
    for (const k in R.n) y.n[k] = Math.max(y.n[k] || 1, R.n[k]);
    for (const k in y.n) if (y.n[k] !== (R.n[k] || 1)) d.push = true;
    const L = new Map(p.strokes.map(s => [sig(s).k, s])), rk = R.strokes.map(s => sig(s).k), inR = new Set(rk), after = new Map(); let pred = '';
    for (const [k, s] of L) { if (inR.has(k)) { pred = k; continue; } if (!live(y.n[k])) { d.drop.add(k); continue; } d.push = true; if (!after.has(pred)) after.set(pred, []); after.get(pred).push(s); }
    const out = [...(after.get('') || [])], seen = new Set();
    rk.forEach((k, i) => { if (seen.has(k)) return; seen.add(k); const mine = L.get(k); if (!live(y.n[k])) { if (mine) d.drop.add(k); } else if (mine) out.push(mine); else { out.push(R.strokes[i]); d.add.push(R.strokes[i]); } if (after.has(k)) out.push(...after.get(k)); });
    if (out.length !== p.strokes.length || out.some((s, i) => s !== p.strokes[i])) { p.strokes = out; d.changed = true; }
    y.k = out.map(s => sig(s).k); const Z = y.z || (y.z = {}), RZ = R.z || {};
    for (const s of p.strokes) { const k = sig(s).k, a = Z[k], b = RZ[k]; if (b && newer(b, a)) { Z[k] = b; if ((s.z || 0) !== b[1]) d.z.set(k, b[1]); } else if (a && (!b || a[0] !== b[0] || a[1] !== b[1])) d.push = true; }
    if (d.z.size) { p.strokes = p.strokes.map(s => lay(s, d.z)); d.changed = true; }
    for (const k of new Set([...Object.keys(y.i), ...Object.keys(R.i)])) {
      const a = y.i[k]; let b = R.i[k]; if (!b) { d.push = true; continue; } if (a && a[0] === b[0] && a[1] === b[1]) continue;
      if (!newer(b, a)) { d.push = true; continue; } const x = extra(k, a, b); if (x) { b = x; d.push = true; } y.i[k] = b; if (!a || a[1] !== b[1]) { d.items.add(k); d.changed = true; }
    }
    for (const k of d.items) {
      const v = y.i[k][1] === null ? null : JSON.parse(y.i[k][1]), id = k.slice(1);
      if (k === '@p') { if (v) { [p.paper, p.rule] = v; if (v.length > 2) p.tpl = String(v[2]); d.props = true; } continue; } if (k === '@l') { if (Array.isArray(v)) p.links = v; continue; } if (k === '@y') { if (Array.isArray(v)) p.layers = Lay.clean(v); continue; }
      const f = LIST[k[0]]; if (!f) continue; const l = p[f] || [], i = l.findIndex(x => x.id === id), o = v && (f === 'pics' ? { id, im: String(v[0]), x: v[1], y: v[2], w: v[3], h: v[4], a: v[5], st: v[6], z: v[7], ...(v[8] ? { u: String(v[8]) } : {}), ...(v[9] ? { ov: 1 } : {}), ...Back.read(v[10], v[11]) } : f === 'tapes' ? { id, x: v[0], y: v[1], a: v[2], len: v[3], h: v[4], pat: v[5], up: !!v[6], ...(v[7] ? { z: +v[7] || 0 } : {}) } : { id, x: v[0], y: v[1], size: v[2], c: v[3], txt: String(v[4]), ...(v[5] ? { z: +v[5] || 0 } : {}), ...(v.length > 6 ? { f: /^(g:[A-Za-z0-9 ]{2,40}|u:[0-9a-f]{20})$/.test(v[6]) ? v[6] : '' } : {}) });
      p[f] = !o ? l.filter(x => x.id !== id) : i < 0 ? [...l, o] : l.map((x, j) => j === i ? o : x);
    }
    return d;
  }
  // ให้ประวัติเลิกทำรู้จักของที่มาจากเครื่องอื่น ไม่อย่างนั้นการกดเลิกทำจะลบงานของอีกเครื่อง
  function patchShot(q, p, d) {
    const have = new Set(); q.s = q.s.filter(s => { const k = sig(s).k; have.add(k); return !d.drop.has(k); }); q.s.push(...d.add.filter(s => !have.has(sig(s).k))); if (d.z.size) q.s = q.s.map(s => lay(s, d.z));
    for (const k of d.items) { if (k === '@y') q.l = p.layers; if (k[0] === '@') continue; const id = k.slice(1), f = k[0]; if (!LIST[f]) continue; const v = (p[LIST[f]] || []).find(x => x.id === id); q[f] = (q[f] || []).filter(x => x.id !== id); if (v) q[f].push({ ...v }); }
  }

  // รูปแยกช่องของตัวเอง แอพรุ่นก่อนที่ยังเปิดค้างอยู่จะได้มองข้ามไป ไม่อ่านผิดเป็นข้อความ
  function encPage(p) { const o = new Out(4096), i = {}, g = {}; for (const k in p.sy.i) (k[0] === 'g' ? g : i)[k] = p.sy.i[k]; const z = p.sy.z, h = te.encode(JSON.stringify({ n: p.sy.n, i, g, ...(z && Object.keys(z).length ? { z } : {}) })); o.v(h.length); o.raw(h); o.v(p.strokes.length); for (const s of p.strokes) o.raw(sig(s).b); return o.end(); }
  function decPage(a, make) { const r = new In(a), n = r.v(), h = JSON.parse(td.decode(a.subarray(r.n, r.n + n))); r.n += n; const strokes = []; for (let i = r.v(); i > 0; i--) strokes.push(unsig(r, make)); const z = h.z || {}; for (const s of strokes) { const v = z[sig(s).k]; if (v && v[1]) s.z = +v[1] || 0; } return { strokes, n: h.n || {}, i: { ...h.i, ...h.g }, z }; }
  // เฉพาะลายมือ ใช้กับไฟล์สำรอง
  function encInk(l) { const o = new Out(4096), z = te.encode(JSON.stringify(l.map(s => s.z || 0).some(Boolean) ? l.map(s => s.z || 0) : [])); o.v(z.length); o.raw(z); o.v(l.length); for (const s of l) o.raw(sig(s).b); return o.end(); }
  function decInk(a, make) { const r = new In(a), n = r.v(), z = JSON.parse(td.decode(a.subarray(r.n, r.n + n))), l = []; r.n += n; for (let i = r.v(); i > 0; i--) l.push(unsig(r, make)); l.forEach((s, i) => { if (z[i]) s.z = +z[i] || 0; }); return l; }
  const pipe = async (a, S) => new Uint8Array(await new Response(new Blob([a]).stream().pipeThrough(new S('deflate-raw'))).arrayBuffer());
  async function pack(a) { const z = await pipe(a, CompressionStream); let s = ''; for (let i = 0; i < z.length; i += 32768) s += String.fromCharCode.apply(null, z.subarray(i, i + 32768)); return btoa(s); }
  const unpack = t => pipe(Uint8Array.from(atob(t), c => c.charCodeAt(0)), DecompressionStream);

  /* สมุด */
  const F = ['title', 'cov', 'star', 'trash'], val = v => v === undefined || v === false ? null : v;
  const bookSy = b => { const y = b.sy || (b.sy = { t: {}, s: {}, pt: 0, pg: [], dead: {}, pr: {} }); b.got = b.got || {}; b.up = b.up || {}; return y; };
  function capBook(b, now) {
    const y = bookSy(b); for (const f of F) { const v = val(b[f]); if (!own(y.s, f) || y.s[f] !== v) { y.t[f] = Math.max(now, (y.t[f] || 0) + 1); y.s[f] = v; } }
    if (y.pg.join() !== b.pages.join()) { for (const k of y.pg) if (!b.pages.includes(k)) y.dead[k] = 1; y.pg = [...b.pages]; y.pt = Math.max(now, y.pt + 1); } return y;
  }
  const encBook = b => ({ v: 1, title: b.title, cov: b.cov, star: val(b.star), trash: val(b.trash), at: b.at, t: b.sy.t, pt: b.sy.pt, dead: b.sy.dead, pages: b.pages.filter(k => b.sy.pr[k] || virt(k)), pr: Object.fromEntries(Object.entries(b.sy.pr).filter(([k]) => !b.sy.dead[k])) });
  function mergeBook(b, r) {
    const y = b.sy, was = b.pages.join(); for (const f of F) { const v = val(r[f]), t = r.t[f] || 0; if (t > (y.t[f] || 0) || (t === y.t[f] && J(v) > J(y.s[f]))) { y.t[f] = t; y.s[f] = v; if (v === null) delete b[f]; else b[f] = v; } }
    Object.assign(y.dead, r.dead); for (const k in r.pr) { const a = y.pr[k], c = r.pr[k]; if (newer(c, a)) y.pr[k] = c; } b.at = Math.max(b.at || 0, r.at || 0);
    const alive = k => !y.dead[k], A = b.pages.filter(alive), C = r.pages.filter(alive), win = r.pt > y.pt || (r.pt === y.pt && C.join() > A.join()), out = [...(win ? C : A)], oth = win ? A : C;
    oth.forEach((k, i) => { if (!out.includes(k)) out.splice(i ? out.indexOf(oth[i - 1]) + 1 : 0, 0, k); });
    y.pt = Math.max(y.pt, r.pt); if (out.join() !== A.join() && out.join() !== C.join()) y.pt++;
    const gone = b.pages.filter(k => !alive(k)); b.pages = out; y.pg = [...out]; return { gone, changed: was !== out.join() };
  }
  return { J, sig, pipe, newer, capItems, capPage, mergePage, patchShot, encInk, decInk, encPage, decPage, pack, unpack, bookSy, capBook, mergeBook, encBook, live, virt };
})();

/* ตัวคุมการรับส่ง: app ให้ฟังก์ชันจับข้อมูลในเครื่องมา */
function makeSync(app) {
  const C = SyncCore, X = window.muekDrive || null, PART = X ? 4500000 : 180000, POOL = X ? 4 : 1, wait = ms => new Promise(r => setTimeout(r, ms)), prefs = app.prefs;
  const S = { state: 'start', left: 0, at: prefs.syncAt || 0, noBg: false }; let db, assets = null, getAssets, uid, root, remote = null, sounds = null, off = null, offR = null, offX = [], timer = 0, due = 0, running = false, again = false, fails = 0, sent = 0, big = false, first; const tries = {};
  const set = (st, left = 0) => { S.state = st; S.left = left; app.status(S); };
  const lim = (p, ms = X ? 180000 : 25000) => { let t; return Promise.race([p, new Promise((_, j) => { t = setTimeout(() => j({ code: 'unavailable', message: 'timeout' }), ms); })]).finally(() => clearTimeout(t)); };
  const D = (c, id) => { const d = db.doc(`${root}/${c}/${id}`); return { get: () => lim(d.get()), set: v => lim(d.set(v)), delete: () => lim(d.delete()) }; }, rid = () => Math.random().toString(36).slice(2, 12);
  const list = o => prefs[o] || (prefs[o] = {});
  // ทำพร้อมกันทีละไม่เกิน n งาน งานไหนพังก็หยุดรับเพิ่ม แต่รอที่ค้างอยู่ให้จบก่อนเสมอ
  const pool = async (l, n, f) => { let i = 0, bad = null; await Promise.all(Array.from({ length: Math.min(n, l.length) }, async () => { while (i < l.length && !bad) try { await f(l[i++]); } catch (e) { bad = bad || [e]; } })); if (bad) throw bad[0]; };

  async function start() {
    if (prefs.nosync) return set('paused'); if (X) return startX(); if (!window.claude || !claude.use || !window.CompressionStream || !window.DecompressionStream) return set('none');
    set('start'); try { const use = n => claude.use(n).catch(() => null); getAssets = use('assets').then(x => assets = x); const [d, u] = await Promise.all([use('db'), use('user')]); db = d; uid = d && u ? await u.id() : null; } catch (e) { db = null; }
    if (!db || !uid) return set('none'); root = `data/users/${uid}/sync`; if (prefs.uid && prefs.uid !== uid) return set('other'); prefs.uid = uid; app.savePrefs(); listen();
  }
  // รุ่นที่ขาย: ที่เก็บคือ Google Drive ของผู้ใช้ (store/drive.js)
  async function startX() {
    if (!window.CompressionStream || !window.DecompressionStream) return set('none'); set('start'); let r, m;
    try { r = await X.open(); } catch (e) { console.warn('sync open', e && e.code); if (e && e.code === 'login') return set('login'); set('offline'); setTimeout(() => { if (!db && !prefs.nosync) startX(); }, 20000); return; } finally { m = X.msg; if (m) app.said(m); }
    if (!r) return set('off'); db = r.db; assets = r.assets; getAssets = Promise.resolve(assets); uid = r.uid; root = 'drive'; X.watch(e => trouble(e)); if (prefs.uid && prefs.uid !== uid) return set('other'); prefs.uid = uid; app.savePrefs(); listen();
  }
  const halt = () => { if (off) off(); off = null; remote = null; if (offR) offR(); offR = null; sounds = null; offX.forEach(f => f()); offX = []; clearTimeout(timer); timer = 0; if (X) X.stop(); };
  // ไฟล์ใน Drive หายไป (ผู้ใช้ล้างข้อมูลของแอพใน Drive): เครื่องที่ยังมีของส่งขึ้นไปใหม่
  async function heal(l) {
    if (!db.has) return; for (const b of l) for (const k of b.pages) { const r = b.sy && b.sy.pr[k]; if (r && b.got[k] === r[1] && !b.up[k] && !db.has('pages', k)) b.up[k] = 1; }
    for (const m of app.voice.recs.values()) if (!m.live && !m.up) { let ch = false; if (m.mk && m.marks && !db.has('marks', m.id + '~1')) { m.mkUp = 0; ch = true; } for (const [i, q] of m.segs.entries()) if (q.a && !db.has('audio', `${m.id}~${i}~1`) && await app.voice.getSeg(m.id, i)) { q.a = 0; ch = true; } if (ch) { m.up = 1; await app.voice.save(m); } }
  }
  function listen() {
    if (off) off(); const t = setTimeout(() => { if (!remote) set('offline'); }, X ? 60000 : 10000);
    off = db.collection(`${root}/books`).onSnapshot(q => { if (q.metadata.fromCache) return; clearTimeout(t); const m = new Map(); q.docs.forEach(d => m.set(d.id, d.data())); remote = m; kick(60); }, e => { clearTimeout(t); off = null; remote = null; trouble(e, true); }); if (!offR) listenR(); if (!offX.length) listenX();
  }
  function listenR() { if (offR) offR(); offR = db.collection(`${root}/recs`).onSnapshot(q => { if (q.metadata.fromCache) return; const m = new Map(); q.docs.forEach(d => m.set(d.id, d.data())); sounds = m; kick(60); }, e => { offR = null; console.warn('sync recs', e.code); setTimeout(() => db && !offR && !prefs.nosync && listenR(), 30000); }); }
  const extra = { text: null, cards: null, hand: null };   // ข้อความที่อ่านจากลายมือ ผลทบทวน และแบบตัวอักษรที่เจ้าของสอนไว้
  function listenX() { offX.forEach(f => f()); offX = Object.keys(extra).map(c => db.collection(`${root}/${c}`).onSnapshot(q => { if (q.metadata.fromCache) return; extra[c] = new Map(); q.docs.forEach(d => extra[c].set(d.id, d.data())); kick(60); }, e => { extra[c] = null; console.warn('sync', c, e.code); })); }
  // ลายมือที่สอนไว้ แบ่งเป็นเอกสารละชุดตัวอักษร รวมกันทีละตัว ตัวที่แก้ล่าสุดชนะ
  async function handPass() {
    const H = app.hand && app.hand(), m = extra.hand; if (!H || !m) return; for (const [id, r] of m) await H.merge(id, r);
    for (const id of H.want(m)) { alive(); const d = await H.doc(id); if (d.d.length > PART) { console.warn('sync hand', id, d.d.length); continue; } try { await D('hand', id).set(d); } catch (e) { H.fail(id); throw e; } m.set(id, d); await H.sent(id, d); }
  }
  async function extraPass() {
    const Y = app.study, drop = list('dropX'), own = new Set(), bk = new Set(); for (const b of app.books()) if (!b.sample) { bk.add(b.id); b.pages.forEach(p => own.add(p)); }
    for (const k in drop) { const [c, id] = k.split('/'); await D(c, id).delete(); if (extra[c]) extra[c].delete(id); delete drop[k]; app.savePrefs(); }
    await handPass(); for (const c in Y.data) if (extra[c]) { for (const [id, r] of extra[c]) await Y.merge(c, id, r); await pool([...Y.data[c].values()].filter(v => (v.up || (db.has && !extra[c].has(v.id))) && (c === 'text' ? own : bk).has(v.id)), POOL, async v => { alive(); const d = JSON.parse(JSON.stringify(Y.doc(c, v))); v.up = 0; try { await D(c, v.id).set(d); } catch (e) { v.up = 1; throw e; } extra[c].set(v.id, d); await Y.save(c, v); }); }
  }
  // ชั้นหนังสือ: โฟลเดอร์และที่คั่นหน้า อยู่ในเอกสารเดียว แต่ละช่องใช้ค่าที่แก้ล่าสุด  รุ่นก่อนมองข้ามเอกสารนี้
  const SH = 'shelf~1';
  async function shelfPass() {
    const m = prefs.shelf || (prefs.shelf = {}), r = remote.get(SH), R = r && r.m || {}; let ch = false, up = false;
    for (const k in R) if (Array.isArray(R[k]) && C.newer(R[k], m[k]) && C.J(R[k]) !== C.J(m[k])) { m[k] = [...R[k]]; ch = true; } for (const k in m) if (C.J(m[k]) !== C.J(R[k])) up = true;
    if (ch) { app.savePrefs(); app.shelfMerged(); } if (up) { alive(); const d = JSON.parse(JSON.stringify({ v: 1, m })); await D('books', SH).set(d); remote.set(SH, d); }
  }
  // ฟอนต์จากไฟล์ของผู้ใช้: ชื่ออยู่ในชั้นหนังสือ ตัวไฟล์ส่งครั้งเดียว ส่งไม่ได้ก็ไม่ขวางการซิงก์สมุด
  async function fontUp() {
    const O = app.own && app.own(); if (!O) return; const l = await O.up(u => !db.has || db.has('blob', u)), drop = Object.keys(list('dropF')); if (!l.length && !drop.length) return; await lim(getAssets, 90000).catch(() => {}); if (!assets) return;
    for (const u of drop) { alive(); try { await assets.delete(u); } catch (e) { console.warn('sync font', e && e.code); } delete list('dropF')[u]; app.savePrefs(); }
    for (const q of l) { alive(); const b = await q.get(); if (!b) continue; try { O.sent(q.id, (await lim(assets.upload(b, { type: b.type || 'font/ttf' }), 120000)).id); } catch (e) { console.warn('sync font', e && e.code); O.skip(q.id); } }
  }
  let fonting = false; async function fontDown() { const O = app.own && app.own(); if (!O || fonting) return; fonting = true; try { for (const q of await O.down()) try { await O.got(q.id, await app.getBlob(q.u)); } catch (e) { console.warn('sync item', q.id, e && (e.code || e.message)); if (navigator.onLine === false) break; } } catch (e) { console.warn('sync font', e && (e.code || e.message)); } finally { fonting = false; } }
  function kick(ms) {
    if (!db || !remote || prefs.nosync || ['other', 'none', 'off', 'login'].includes(S.state)) return; ms = ms ?? (X ? Math.max(1800, sent + (big ? 15000 : 9000) - Date.now()) : big ? 6000 : 900);   // Drive: ส่งไวเมื่อเพิ่งเริ่มเขียน เขียนต่อเนื่องส่งทุก 9 วินาที
    const at = Date.now() + ms; if (timer && due <= at) return; clearTimeout(timer); due = at; timer = setTimeout(() => { timer = 0; run(); }, ms);
  }
  async function run() {
    if (running) { again = true; return; } running = true;
    try { do { again = false; await pass(); } while (again); fails = 0; S.at = prefs.syncAt = Date.now(); app.savePrefs(); if (!prefs.nosync) set('ok'); } catch (e) { if (e !== 'stop') trouble(e); } finally { running = false; }
  }
  function trouble(e, dead) {
    const c = e && e.code; console.warn('sync', c || e); fails++; let ms = Math.min(120000, 4000 * 2 ** fails); if (c === 'revoked' || c === 'not_granted' || c === 'capability_disabled' || c === 'capability_removed') { db = null; return set('none'); } if (c === 'login') return set('login');
    if (c === 'quota_exceeded') { set('full'); ms = 300000; } else set(navigator.onLine === false || c === 'unavailable' ? 'offline' : 'retry'); if (dead) setTimeout(() => db && !off && listen(), ms); else kick(ms);
  }
  const alive = () => { if (prefs.nosync || !db || !remote) throw 'stop'; };
  async function get(ref) { for (let i = 0; ; i++) { const s = await ref.get(); if (!s.metadata.fromCache || i > 2) { if (s.metadata.fromCache) throw { code: 'unavailable' }; return s; } await wait(700); } }

  async function body(pid, v) {
    let t = v.d; for (let i = 2; i <= v.n; i++) { const s = await get(D('parts', `${pid}~${v.slot}~${i}`)), q = s.exists && s.data(); if (!q || q.rev !== v.rev) return null; t += q.d; }
    try { return C.decPage(await C.unpack(t), app.make); } catch (e) { console.warn('sync page', pid, e); return null; }
  }
  async function pull(b, pid) {
    const want = b.sy.pr[pid], s = await get(D('pages', pid)); if (!s.exists) { const p = await app.hold(pid), k = pid + '?'; if (p && !p.ghost) b.up[pid] = 1; else if (X && (tries[k] = (tries[k] || 0) + 1) < 4) { setTimeout(() => kick(0), 4000); return; } b.got[pid] = want[1]; return; }
    const v = s.data(), R = await body(pid, v); if (!R) { const k = pid + v.rev; tries[k] = (tries[k] || 0) + 1; if (tries[k] > 3) { const p = await app.hold(pid); if (p && !p.ghost) b.up[pid] = 1; b.got[pid] = want[1]; } else setTimeout(() => kick(0), 3000); return; }
    const p = await app.hold(pid, true); if (app.isOpen(p)) await app.idle(true); alive();
    C.capPage(p, Date.now()); const d = C.mergePage(p, R); delete p.ghost; if (v.bg && !p.bgId) p.bgId = v.bg; p.sy.n2 = Math.max(p.sy.n2 || 1, v.n); p.sy.slot = v.slot;
    if (d.push) b.up[pid] = 1; b.got[pid] = v.rev; if (v.rev !== want[1]) b.sy.pr[pid] = [want[0] + 1, v.rev]; app.pageMerged(p, d); await app.putPage(p); if (p.bgId && !p.bg) bg(p);
  }
  async function push(b, pid) {
    const p = await app.hold(pid); if (!p || (p.ghost && !p.strokes.length && !p.objs.length && !p.tapes.length && !(p.pics || []).length)) { delete b.up[pid]; return; }
    if (app.isOpen(p)) await app.idle(false); alive(); b.up[pid] = 2;
    try {
      let lost = false; if (db.has) { if (p.bg && p.bgId && !db.has('blob', p.bgId)) p.bgId = null; for (const o of p.pics || []) if (o.u && !db.has('blob', o.u) && await app.pics.own(o.im)) delete o.u; } if (p.bg && !p.bgId) { await lim(getAssets, 90000).catch(() => {}); if (assets) try { p.bgId = (await lim(assets.upload(p.bg, { type: p.bg.type || 'image/jpeg' }), 120000)).id; } catch (e) { if (['quota_or_state', 'too_large', 'unsupported_type', 'invalid_request'].includes(e.code)) lost = true; else throw e; } else lost = true; if (lost) S.noBg = true; if (app.isOpen(p)) await app.idle(false); }
      for (const o of [...(p.pics || [])]) if (!o.u && !noFile(o)) { await lim(getAssets, 90000).catch(() => {}); let u = null; if (assets) try { u = await app.pics.upload(o, async b => (await lim(assets.upload(b, { type: b.type }), 120000)).id, db.has && (id => !db.has('blob', id))); } catch (e) { if (!['quota_or_state', 'too_large', 'unsupported_type', 'invalid_request'].includes(e.code)) throw e; } if (u) { for (const q of p.pics) if (q.im === o.im) q.u = u; } else S.noBg = true; if (app.isOpen(p)) await app.idle(false); }
      C.capPage(p, Date.now()); const t = await C.pack(C.encPage(p)), rev = rid(), n = Math.max(1, Math.ceil(t.length / PART)), slot = p.sy.slot === 'a' ? 'b' : 'a'; big = t.length > 60000; alive();
      for (let i = 2; i <= n; i++) await D('parts', `${pid}~${slot}~${i}`).set({ rev, d: t.slice((i - 1) * PART, i * PART) });
      await D('pages', pid).set({ v: 1, rev, n, slot, bg: p.bgId || null, noBg: lost, d: t.slice(0, PART) }); p.sy.slot = slot; p.sy.n2 = Math.max(p.sy.n2 || 1, n);
      b.got[pid] = rev; b.sy.pr[pid] = [Math.max(Date.now(), (b.sy.pr[pid] ? b.sy.pr[pid][0] : 0) + 1), rev]; if (b.up[pid] === 2) delete b.up[pid]; await app.putPage(p);
    } catch (e) { b.up[pid] = 1; throw e; }
  }
  const busyBg = new Set();
  async function bg(p) { if (!p.bgId || p.bg || !/^[\w-]{8,80}$/.test(p.bgId) || busyBg.has(p.id)) return; busyBg.add(p.id); try { p.bg = await app.getBlob(p.bgId); await app.putPage(p); await app.bgReady(p); } catch (e) { console.warn('sync bg', e); } finally { busyBg.delete(p.id); } }

  async function pass() {
    alive(); await app.flush(); const books = () => app.books(), find = id => books().find(b => b.id === id);
    const kill = list('kill'), drop = list('drop');
    for (const id in kill) { const r = { v: 1, del: kill[id] }; await D('books', id).set(r); remote.set(id, r); delete kill[id]; app.savePrefs(); }
    if (first === undefined) first = !prefs.synced;
    const had = first && [...remote].some(([k, r]) => k !== SH && !r.del);
    for (const [id, r] of [...remote]) {
      if (kill[id] || id === SH) continue; let b = find(id);
      if (r.del) { if (!b || b.sample) continue; if (Object.keys(b.up || {}).length || !b.sy) { C.bookSy(b); b.sy.pr = {}; b.got = {}; b.pages.forEach(k => b.up[k] = 1); } else { if (app.isOpenBook(b)) await app.idle(true); await app.bookGone(b); } continue; }
      if (!Array.isArray(r.pages) || !r.t || !r.pr) continue; if (!b) { b = { id, title: '', cov: 0, pages: [], at: 0, last: 0, sy: { t: {}, s: {}, pt: 0, pg: [], dead: {}, pr: {} }, got: {}, up: {} }; C.mergeBook(b, r); if (!b.pages.length) continue; books().push(b); await app.bookMerged(b, []); continue; }
      delete b.sample; C.capBook(b, Date.now()); if (C.J(C.encBook(b)) === C.J(r)) continue; if (app.isOpenBook(b)) await app.idle(true); C.capBook(b, Date.now()); const m = C.mergeBook(b, r); await app.bookMerged(b, m.gone);
    }
    if (had) await app.dropSamples(); first = false; prefs.synced = 1; app.savePrefs();
    await shelfPass(); await fontUp(); await shelfPass(); fontDown();   // คำสั่งลบต้องไปถึงก่อนตัวไฟล์หาย ไม่อย่างนั้นอีกเครื่องจะนึกว่าไฟล์ตกหล่นแล้วส่งกลับมา
    await heal(books().filter(b => !b.sample)); const l = books().filter(b => !b.sample).sort((a, b) => app.isOpenBook(b) - app.isOpenBook(a) || b.at - a.at), jobs = []; for (const b of l) { C.capBook(b, Date.now()); const pr = b.sy.pr; for (const k of [...b.pages].sort((x, y) => app.isOpenId(y) - app.isOpenId(x))) { const dl = pr[k] && pr[k][1] !== b.got[k], ul = b.up[k] || !pr[k] && !C.virt(k); if (dl || ul) jobs.push([b, k, dl, ul]); } }
    let left = jobs.length; if (left) set('busy', left); if (jobs.some(j => j[3])) sent = Date.now();
    for (const b of l) {
      await pool(jobs.filter(j => j[0] === b), POOL, async ([, k, dl, ul]) => { alive(); if (!b.pages.includes(k)) { left--; return; } if (dl) await pull(b, k); if (b.up[k] || (ul && !b.sy.pr[k])) await push(b, k); set('busy', --left); });
      if (!find(b.id)) continue; C.capBook(b, Date.now()); const e = C.encBook(b); if (e.pages.length && C.J(e) !== C.J(remote.get(b.id))) { alive(); const plain = JSON.parse(JSON.stringify(e)); await D('books', b.id).set(plain); remote.set(b.id, plain); }
      await app.putBook(b);
    }
    for (const k in drop) { const [n, a, us] = drop[k]; await D('pages', k).delete(); for (const s of ['a', 'b']) for (let i = 2; i <= n; i++) await D('parts', `${k}~${s}~${i}`).delete(); if (a && assets) await assets.delete(a).catch(() => {}); if (us && us.length && assets) { const used = await app.usedPics(); for (const u of us) if (!used.has(u)) await assets.delete(u).catch(() => {}); } delete drop[k]; app.savePrefs(); }
    await extraPass(); if (sounds) await recPass();
  }

  /* เสียง: ที่เก็บไฟล์แนบไม่รับไฟล์เสียง จึงเก็บเป็นเอกสารย่อยในพื้นที่ส่วนตัว ทำหลังสมุดเสมอ และหลบให้สมุดทันทีที่มีงานใหม่
     ฐานข้อมูลมี 100 MB ใช้ร่วมกับสมุด เสียงจึงใช้ได้ไม่เกิน AUDIO_MAX ส่วนที่เกินอยู่ในเครื่องที่อัดเท่านั้น */
  const AUDIO_MAX = X ? Infinity : app.audioMax || 60e6, to64 = b => new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result.slice(f.result.indexOf(',') + 1)); f.onerror = () => no(f.error); f.readAsDataURL(b); });
  const audioUsed = () => { let n = 0; for (const m of app.voice.recs.values()) for (const q of m.segs) if (q.a) n += q.z || 0; return n; };
  const dropAudio = async (id, ns) => { for (const [i, n] of ns.entries()) for (let k = 1; k <= n; k++) await D('audio', `${id}~${i}~${k}`).delete(); };
  async function recPass() {
    const V = app.voice, drop = list('dropRec');
    for (const id in drop) { const [n, ns] = drop[id]; await D('recs', id).set({ v: 1, del: Date.now() }); for (let i = 1; i <= n; i++) await D('marks', `${id}~${i}`).delete(); await dropAudio(id, ns); sounds.set(id, { v: 1, del: 1 }); delete drop[id]; app.savePrefs(); }
    for (const [id, r] of sounds) {
      const m = V.recs.get(id); if (r.del) { if (m && !m.live) { if (m.up || m.segs.some(q => q.w)) await dropAudio(id, m.segs.map(q => q.a || q.w || 0)); await V.wipe(m); app.recChanged(); } continue; } if (!Array.isArray(r.segs)) continue; const segs = r.segs.map(([o, d, a, t, z]) => ({ o, d, a, m: t, z }));
      if (!m) { const n = { id, book: r.book, at: r.at, title: String(r.title || ''), tt: r.tt, len: r.len, segs, mk: r.mk, up: 0 }; V.recs.set(id, n); await V.save(n); app.recChanged(); }
      else if (!m.live) { let ch = false; if (r.tt > m.tt) { m.title = String(r.title || ''); m.tt = r.tt; ch = true; } segs.forEach((q, i) => { if (q.a && m.segs[i] && !m.segs[i].a) { m.segs[i].a = q.a; m.segs[i].z = q.z; ch = true; } }); if (ch) { await V.save(m); app.recChanged(); } }
    }
    for (const m of V.recs.values()) if (!m.marks && m.mk) { let t = ''; for (let i = 1; i <= m.mk; i++) { const q = await get(D('marks', `${m.id}~${i}`)); if (!q.exists) { t = ''; break; } t += q.data().d; } if (!t) continue; const o = JSON.parse(new TextDecoder().decode(await C.unpack(t))); m.marks = o.m; m.nav = o.n; await V.save(m); app.recChanged(); }
    let full = false; for (const m of [...V.recs.values()]) {
      for (const [i, sg] of m.segs.entries()) {
        if (sg.a || sg.live) continue; const b = await V.getSeg(m.id, i); if (!b) continue; const t = await to64(b); if (audioUsed() + t.length > AUDIO_MAX) { full = true; continue; } alive(); set('busy', 1);
        const n = Math.ceil(t.length / PART); sg.w = n; await V.save(m); for (let k = 1; k <= n; k++) await D('audio', `${m.id}~${i}~${k}`).set({ d: t.slice((k - 1) * PART, k * PART) });
        if (!V.recs.has(m.id)) { await dropAudio(m.id, m.segs.map(q => q.a || q.w || 0)); break; } sg.a = n; sg.z = t.length; delete sg.w; m.up = 1; await V.save(m); if (again) return;
      }
      if (m.live || !V.recs.has(m.id) || !(m.up || !sounds.has(m.id))) continue; alive();
      if (m.marks && !m.mkUp) { const t = await C.pack(new TextEncoder().encode(JSON.stringify({ m: m.marks, n: m.nav }))), n = Math.ceil(t.length / PART); for (let i = 1; i <= n; i++) await D('marks', `${m.id}~${i}`).set({ d: t.slice((i - 1) * PART, i * PART) }); m.mk = n; m.mkUp = 1; }
      const doc = { v: 1, book: m.book, at: m.at, title: m.title, tt: m.tt, len: m.len, mk: m.mk || 0, segs: m.segs.map(q => [q.o, q.d, q.a || 0, q.m, q.z || 0]) }; await D('recs', m.id).set(doc); sounds.set(m.id, doc); m.up = 0; await V.save(m);
    }
    S.recFull = full;
  }
  addEventListener('online', () => { fails = 0; if (X && !db) { if (S.state === 'offline') startX(); } else if (db && !off && S.state !== 'other') listen(); else kick(0); }); addEventListener('offline', () => db && set('offline')); document.addEventListener('visibilitychange', () => kick(document.hidden ? 0 : 200));
  return {
    S, start, kick, bg, leave() { halt(); X.close(); db = null; set('off'); }, pending() { if (S.state === 'ok') set('busy', 1); },
    dropPage(p) { if (p) app.study.del('text', p.id); if (p && p.sy) { list('dropX')['text/' + p.id] = 1; list('drop')[p.id] = [p.sy.n2 || 1, p.bgId || null, [...new Set((p.pics || []).map(o => o.u).filter(Boolean))]]; app.savePrefs(); } },
    dropRec(m) { list('dropRec')[m.id] = [m.mk || 0, m.segs.map(q => q.a || q.w || 0)]; app.savePrefs(); },
    async audio(m, i) { if (!db) return null; const q = m.segs[i]; let t = ''; try { for (let k = 1; k <= q.a; k++) { const d = await get(D('audio', `${m.id}~${i}~${k}`)); if (!d.exists) return null; t += d.data().d; } return new Blob([Uint8Array.from(atob(t), c => c.charCodeAt(0))], { type: q.m }); } catch (e) { console.warn('sync audio', e && e.code); return null; } },
    killBook(b) { app.study.del('cards', b.id); if (b.sy) { list('dropX')['cards/' + b.id] = 1; list('kill')[b.id] = Date.now(); app.savePrefs(); } },
    async pause(v) { prefs.nosync = v; app.savePrefs(); if (v) { halt(); set('paused'); } else await start(); },
    async adopt() { for (const b of app.books()) { delete b.sy; delete b.got; delete b.up; await app.putBook(b); } for (const m of app.voice.recs.values()) { for (const q of m.segs) { delete q.a; delete q.w; } delete m.mkUp; m.up = 1; await app.voice.save(m); } prefs.dropRec = {}; prefs.dropX = {}; for (const c in app.study.data) for (const v of app.study.data[c].values()) { v.up = 1; await app.study.save(c, v); } if (app.hand && app.hand()) app.hand().all(); prefs.uid = uid; prefs.kill = {}; prefs.drop = {}; delete prefs.synced; app.savePrefs(); S.state = 'start'; listen(); }
  };
}
