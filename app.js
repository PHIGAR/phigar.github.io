'use strict';
// หน้าเปิดเป็นรุ่นเก่ากว่าไฟล์นี้ (เปิดแอพตอนกำลังเปลี่ยนรุ่นพอดี): โหลดใหม่หนึ่งครั้ง
if (typeof Help === 'undefined') try { if (Date.now() - (+sessionStorage.muekRe || 0) > 60000) { sessionStorage.muekRe = Date.now(); location.reload(); } } catch (e) {}
{
const $ = id => document.getElementById(id), stage = $('stage'), ov = $('ov'), ox = ov.getContext('2d');
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
const hex = c => '#' + c.toString(16).padStart(6, '0'), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };
const icon = (b, n) => b.querySelector('use').setAttribute('href', '#i-' + n);
let toastT; const toast = (m, ms = 2600) => { const t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), +ms || 2600); };

let cloud = null, voice = null, ply = null, study = null, glow = null, pics = null, vault = null, side = null, reader = null, shop = null, lays = null, packs = null, photo = null, deco = null, back = null, spics = null, tour = null;
/* ---------- ที่เก็บข้อมูลในเครื่อง ---------- */
const Store = {
  mem: { books: new Map(), pages: new Map() },
  open() { return new Promise(r => { try { const q = indexedDB.open('muek', 1); q.onupgradeneeded = () => { q.result.createObjectStore('books', { keyPath: 'id' }); q.result.createObjectStore('pages', { keyPath: 'id' }); }; q.onsuccess = () => { this.db = q.result; r(); }; q.onerror = () => { console.warn('store open', q.error); r(); }; } catch (e) { console.warn('store open', e); r(); } }); },
  run(st, mode, f) { return new Promise((r, j) => { const t = this.db.transaction(st, mode), q = f(t.objectStore(st)); t.oncomplete = () => r(q && q.result); t.onerror = t.onabort = () => j(t.error); }); },
  async put(st, v, quiet) { if (st === 'pages' && reader) reader.fresh([v.id]); if (st === 'books' && !quiet) { if (!v.sample) SyncCore.capBook(v, Date.now()); if (cloud) { if (!v.sample) cloud.pending(); cloud.kick(); } } this.mem[st].set(v.id, v); if (this.db) try { await this.run(st, 'readwrite', s => s.put(v)); if (this.mem[st].get(v.id) === v) this.mem[st].delete(v.id); } catch (e) { console.warn('store put', st, e); toast($t('บันทึกลงเครื่องไม่สำเร็จ พื้นที่อาจเต็ม')); } },
  async get(st, id) { const m = this.mem[st].get(id); if (m) return m; if (this.db) try { return await this.run(st, 'readonly', s => s.get(id)); } catch (e) { console.warn('store get', st, e); } },
  async all(st) { let l = []; if (this.db) try { l = await this.run(st, 'readonly', s => s.getAll()); } catch (e) { console.warn('store all', st, e); } const m = this.mem[st]; return [...l.filter(v => !m.has(v.id)), ...m.values()]; },
  async del(st, id) { if (st === 'pages' && reader) reader.drop(id); this.mem[st].delete(id); if (this.db) await this.run(st, 'readwrite', s => s.delete(id)); }
};
const prefs = (() => { try { return JSON.parse(localStorage.muek || '{}'); } catch (e) { return {}; } })();
const savePrefs = () => { try { localStorage.muek = JSON.stringify(prefs); } catch (e) {} };

/* ---------- ชั้นหนังสือ: โฟลเดอร์และที่คั่นหน้า ----------
   prefs.shelf = { c_<โฟลเดอร์>: [เวลา, ชื่อ], f_<สมุด>: [เวลา, โฟลเดอร์], m_<หน้า>: [เวลา, 1] } ค่า null คือเอาออกแล้ว */
const sget = k => { const v = prefs.shelf && prefs.shelf[k]; return v ? v[1] : null; }, sset = (k, v) => { const s = prefs.shelf || (prefs.shelf = {}); if (sget(k) === v) return; s[k] = [Math.max(Date.now(), (s[k] ? s[k][0] : 0) + 1), v]; savePrefs(); if (cloud) cloud.kick(); };
const folders = () => Object.keys(prefs.shelf || {}).filter(k => k.startsWith('c_') && sget(k)).map(k => ({ id: k.slice(2), n: String(sget(k)) })).sort((a, b) => a.n.localeCompare(b.n, 'th')), folderIn = b => { const f = sget('f_' + b.id); return f && sget('c_' + f) ? f : null; }, folderOf = b => { const f = folderIn(b); return f ? String(sget('c_' + f)) : ''; };
const makeFolder = n => { const o = folders().find(f => f.n === n); if (o) return o.id; const id = uid(); sset('c_' + id, n); return id; }, marked = id => !!sget('m_' + id), setMark = (id, v) => sset('m_' + id, v ? 1 : null);

/* ---------- เครื่องเขียน ---------- */
const HOLO = 0xfe00fe, INKS = [0x25304d, 0x26262b, 0x3565e0, 0xd6455d, 0x2f7d6b, 0x8a5bd1];
const TOOLS = [
  { id: 'fountain', n: $t('ปากกาหมึกซึม'), b: B.FOUNTAIN, cols: INKS, r: [1.5, 14], w: 3.8 },
  { id: 'ball', n: $t('ปากกาเจล'), b: B.BALL, cols: INKS, r: [.8, 10], w: 2.6 },
  { id: 'pencil', n: $t('ดินสอ'), b: B.PENCIL, cols: [0x3a3a40, 0x3565e0, 0xd6455d, 0x2f7d6b, 0xb0692a, 0xf4efe6], r: [1.5, 16], w: 4 },
  { id: 'brush', n: $t('พู่กัน'), b: B.BRUSH, cols: [0x26262b, 0x25304d, 0xd6455d, 0x2f7d6b, 0xe07a4f, 0xf4efe6], r: [5, 70], w: 20 },
  { id: 'hl', n: $t('ไฮไลต์'), b: B.HL, cols: [0xfff08a, 0xffc2d9, 0xbdeccb, 0xbfe3ff, 0xffd5a8, 0xdccbff], r: [10, 60], w: 26 },
  { id: 'metal', n: $t('หมึกโลหะ'), b: B.METAL, cols: [0xd9a13a, 0xc9ced8, 0xdd8f78, 0x5b8fdc, 0x4fb08d, HOLO], r: [1.5, 24], w: 6 },
  { id: 'mine', n: $t('ปากกาของฉัน'), b: B.BALL, cols: INKS, r: [.8, 60], w: 5 },
  { id: 'erase', n: $t('ยางลบ'), r: [6, 90], w: 24, modes: [['px', $t('เฉพาะจุด')], ['st', $t('ทั้งเส้น')]] },
  { sep: 1 },
  { id: 'lasso', n: $t('เลือกและย้าย') },
  { id: 'text', n: $t('พิมพ์ข้อความ'), cols: INKS, r: [16, 80], w: 28 },
  { id: 'tape', n: $t('เทปปิดคำตอบ'), r: [18, 80], w: 40, pats: 1 },
  { id: 'smudge', n: $t('นิ้วปาดหมึก'), r: [10, 70], w: 34 },
  { id: 'gap', n: $t('แทรกที่ว่าง') },
  { id: 'laser', n: $t('ปากกาชี้'), cols: [0xff2d3c, 0x12b76a, 0x2f7bff] }
];
const PATS = ['#f6b9c4', 'repeating-linear-gradient(45deg,#a9cdf5 0 9px,#d6e7fb 9px 18px)', 'radial-gradient(circle at 9px 9px,#fff 0 3px,#0000 3.5px) 0 0/18px 18px,#a5dcc3', 'linear-gradient(#ffffff40,#0000 45%),#f8dc8c'], PATC = ['#f6b9c4', '#bddaf8', '#a5dcc3', '#f8dc8c'];
const PAPERS = { white: { n: $t('ขาว'), col: [.997, .997, .995], rule: [.70, .75, .83], rough: .5 }, cream: { n: $t('ครีม'), col: [.988, .968, .922], rule: [.74, .68, .60], rough: .75 }, water: { n: $t('สีน้ำ'), col: [.972, .966, .95], rule: [.72, .72, .72], rough: 2.3 }, kraft: { n: $t('คราฟท์'), col: [.80, .67, .52], rule: [.50, .38, .26], rough: 1.7 }, black: { n: $t('ดำ'), col: [.125, .125, .14], rule: [.36, .36, .41], rough: 1.3, dark: 1 } };
const RULES = [[$t('จุด'), 3], [$t('เส้น'), 1], [$t('ตาราง'), 2], [$t('คอร์เนล'), 4], [$t('ว่าง'), 0]];
const DESKS = { ox: [$t('หนังแดง'), [.30, .07, .12]], slate: [$t('สักหลาดเทา'), [.20, .21, .24]], teal: [$t('แผ่นรองตัด'), [.03, .25, .25]], wood: [$t('ไม้เข้ม'), [.32, .17, .09]] };
if (prefs.ui !== 2) { prefs.t = {}; prefs.ui = 2; delete prefs.lamp; savePrefs(); }
const T = {}; TOOLS.forEach(t => { if (t.id) { T[t.id] = t; const s = (prefs.t || {})[t.id] || {}, q = u => t.r[0] + (t.r[1] - t.r[0]) * u * u; t.w = s.w || t.w; t.c = s.c ?? (t.cols && t.cols[0]); t.m = s.m || 'px'; t.pat = s.pat || 0; if (t.r) { t.ws = s.ws || [q(.27), t.w, q(.72)]; t.wi = s.wi ?? 1; t.w = t.ws[t.wi]; } } });
const keepTool = t => { if (t.pid) (prefs.mine = prefs.mine || {})[t.pid] = [t.c, +t.w.toFixed(2)]; (prefs.t = prefs.t || {})[t.id] = { w: t.w, c: t.c, m: t.m, pat: t.pat, ws: t.ws, wi: t.wi }; savePrefs(); };
let tool = T.fountain, reading = false; const desk = () => prefs.scene === 'desk';
if (prefs.sound === undefined) prefs.sound = true;

/* ---------- สถานะ ---------- */
let own; let E, books = [], book, page, pi = 0, view = { x: 0, y: 0, s: 1 }, sel = null, lasso = null, flip = null, live = null, rep = null, lampFr = prefs.lamp || [.08, .3], tilt = [0, 0], ruler = { x: 400, y: 330, a: 0 };
const cache = new Map(); let undo = [], redo = [];

/* ---------- วงวาด: ทำงานเฉพาะเมื่อมีอะไรเปลี่ยน ---------- */
const typedM = new Map(); let queued = false, lastT = 0, wetNext = 0, evT = 0; const M = { f: [], cpu: [], lat: [] };
const need = () => { if (!queued) { queued = true; requestAnimationFrame(loop); } };
const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
let slow = 0, quality = 1, lower = false;
function loop(ts) {
  queued = false; const t0 = performance.now();
  if (flip) { stepFlip(ts); if (flip) { need(); return; } }
  // เครื่องไม่ไหว ลดความละเอียดเพื่อรักษาความลื่น รอให้ยกมือก่อน และเปลี่ยนก่อนวาดเฟรม ภาพจะได้ไม่วูบกลางคัน
  if (lower && !live && !pan) { lower = false; quality *= .8; layout(); }
  if (rep) stepReplay(ts); if (ply) stepPly();
  if (queue.length) stepQueue(ts);
  if (live && live.sb) E.live = live.sb.b === B.HL ? null : live.sb.preview(live.pred);
  if (live && live.sb && live.sb.b === B.HL) drawHlLive();
  const wet = E.frame(); placeObjs(); drawOverlay();
  const now = performance.now(), dt = ts - lastT; lastT = ts;
  if (live || pan) {
    M.cpu.push(now - t0); if (dt < 200) { M.f.push(dt); if (dt > 24) slow++; else slow = Math.max(0, slow - .5); }
    if (evT) { M.lat.push(now - evT); evT = 0; }
    for (const k in M) if (M[k].length > 60) M[k].shift();
    if (slow > 30 && quality > .5) { lower = true; slow = 0; }
  }
  if (prefs.hud) hud();
  if (live || beam.length || rep && rep.on || queue.length || ply && voice.playing) need(); else if (wet) { clearTimeout(wetNext); wetNext = setTimeout(need, 45); }
}
let hlN = 0;
function drawHlLive() { const s = live.sb.preview(); const g = InkEngine.pack(s, live.sb.pen ? 0 : hlN); if (!g.length) return; E.upload(E.lv, g); E.drawInto(E.Hl, E.pHl, E.lv, 0, g.length / FL, false, E.la); hlN = Math.max(0, live.sb.out.length / PS - 2); }
function hud() {
  const f = avg(M.f), segs = E.ink.n + E.hl.n;
  $('hud').textContent = $t`เฟรมเรต  ${f ? Math.round(1000 / f) : '-'} ภาพ/วินาที\nรับปากกาถึงสั่งวาด  ${M.lat.length ? avg(M.lat).toFixed(1) : '-'} ms\nงานต่อเฟรม (CPU)  ${M.cpu.length ? avg(M.cpu).toFixed(1) : '-'} ms\nในหน้านี้  ${page.strokes.length.toLocaleString()} เส้น / ${segs.toLocaleString()} ท่อน\nความละเอียด  ${E.dpr.toFixed(2)}x`;
}
function layout() {
  const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return; const d = Math.min(devicePixelRatio || 1, 2) * quality;
  const ow = E.w; E.resize(w, h, d); ov.width = w * devicePixelRatio; ov.height = h * devicePixelRatio; ox.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
  if (side) { side.lay(); if (Math.abs(ow - w) > 60) side.drawCase(); } Math.abs(ow - w) > 60 ? fit() : applyView(); placeLamp(); need();
}
const dockBottom = () => { const d = $('dock'); return d.offsetTop < E.h / 2 ? d.offsetTop + d.offsetHeight : 52; };
function fit() { const R = side && side.room(), w = R ? R.w : E.w, m = w < 640 ? 10 : side && side.caseOn() ? 62 : 48, s = Math.min((w - m * 2) / PW, 1); view = { s, x: (R ? R.x : 0) + (w - PW * s) / 2, y: (R && R.y || dockBottom()) + 14 }; applyView(); }
// ข้อความ เทป และแถบเลือก ขยับในเฟรมเดียวกับหมึกเสมอ ไม่อย่างนั้นตอนเลื่อนหรือซูมจะเห็นซ้อนกัน
let objsAt = ''; function placeObjs() { const t = `translate(${view.x}px,${view.y}px) scale(${view.s})`; if (t === objsAt) return; objsAt = t; $('objs').style.transform = t; placeSel(); }
let settle; function applyView() {
  view.s = clamp(view.s, .15, 24); const w = E.w, h = E.h, W = PW * view.s, H = PH * view.s;
  view.x = W < w - 40 ? clamp(view.x, 10, w - W - 10) : clamp(view.x, w * .6 - W, w * .4); view.y = clamp(view.y, h * .5 - H, h * .6);
  E.view = view; E.viewDirty = E.gesture = true; clearTimeout(settle); settle = setTimeout(() => { E.gesture = false; need(); }, 90); setLamp(); need();
}
const toPage = (x, y) => [(x - view.x) / view.s, (y - view.y) / view.s];

/* ---------- แสง ---------- */
function placeLamp() { $('lamp').style.transform = `translate(${lampFr[0] * E.w}px,${lampFr[1] * E.h}px)`; setLamp(); }
function setLamp() {
  if (!desk()) { const [x, y] = toPage(E.w * .28 + tilt[0], 40 + tilt[1]); E.lamp = [x, y, 520]; E.tint = [1, 1, 1]; E.bright = 1; need(); return; }
  const [x, y] = toPage(lampFr[0] * E.w + tilt[0], lampFr[1] * E.h + tilt[1]); E.lamp = [x, y, 520];
  const k = prefs.warm ?? .45; E.tint = [1 + .03 * k, 1 - .025 * k, 1 - .15 * k]; E.bright = .62 + .5 * (prefs.bright ?? .8); need();
}
$('lamp').onpointerdown = e => { e.stopPropagation(); const b = $('lamp'); b.setPointerCapture(e.pointerId); b.onpointermove = v => { lampFr = [clamp(v.clientX / E.w, .02, .98), clamp(v.clientY / E.h, .04, .96)]; placeLamp(); }; b.onpointerup = b.onpointercancel = () => { b.onpointermove = null; prefs.lamp = lampFr; savePrefs(); }; };
$('lamp').onkeydown = e => { const d = { ArrowLeft: [-.03, 0], ArrowRight: [.03, 0], ArrowUp: [0, -.03], ArrowDown: [0, .03] }[e.key]; if (d) { e.stopPropagation(); e.preventDefault(); lampFr = [clamp(lampFr[0] + d[0], .02, .98), clamp(lampFr[1] + d[1], .04, .96)]; placeLamp(); } };
async function startTilt() {
  try {
    const perm = window.claude && claude.use ? await Promise.race([claude.use('permissions'), new Promise(r => setTimeout(r, 4000))]) : null; if (perm) await perm.request(['motion']);
    if (window.DeviceOrientationEvent && DeviceOrientationEvent.requestPermission) await DeviceOrientationEvent.requestPermission();
    let got = false, z = null; addEventListener('deviceorientation', e => { if (e.gamma === null) return; got = true; z = z || [e.gamma, e.beta]; tilt = [(e.gamma - z[0]) * 26, (e.beta - z[1]) * 26]; setLamp(); });
    setTimeout(() => toast(got ? $t('เอียงเครื่องแล้วดูหมึกทองได้เลย') : $t('อุปกรณ์นี้ไม่ส่งข้อมูลการเอียงมาให้แอพ')), 1200);
  } catch (e) { toast($t('เปิดการเอียงเครื่องไม่ได้บนอุปกรณ์นี้')); }
}

/* ---------- เสียงปลายปากกาบนกระดาษ (สังเคราะห์สด) ---------- */
let ac, pen; function audio() {
  if (!prefs.sound) return; if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  try {
    ac = new AudioContext(); const n = ac.sampleRate * 2, bf = ac.createBuffer(1, n, ac.sampleRate), d = bf.getChannelData(0); let l = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; l = l * .82 + w * .18; d[i] = (w * .35 + l) * (.6 + .4 * Math.sin(i * .019) * Math.sin(i * .0031)); }
    const s = ac.createBufferSource(); s.buffer = bf; s.loop = true; const f = ac.createBiquadFilter(); f.type = 'bandpass'; const g = ac.createGain(); g.gain.value = 0; s.connect(f).connect(g).connect(ac.destination); s.start(); pen = { f, g, bf };
  } catch (e) { ac = null; }
}
const TONE = { [B.FOUNTAIN]: [3400, .9, .05], [B.BALL]: [2500, 1.2, .035], [B.PENCIL]: [4600, .6, .11], [B.BRUSH]: [900, .5, .06], [B.HL]: [1500, 1.6, .08], [B.METAL]: [2200, 1, .045], [B.SMEAR]: [600, .6, .06] };
function scratch(b, v) { if (!ac || !prefs.sound || voice && voice.on) return; const t = ac.currentTime, q = TONE[b] || TONE[0], u = Math.min(1, v / 2.2); pen.f.frequency.setTargetAtTime(q[0] * (.75 + .5 * u), t, .02); pen.f.Q.value = q[1]; pen.g.gain.setTargetAtTime(q[2] * Math.sqrt(u), t, .015); }
const hush = () => { if (ac) pen.g.gain.setTargetAtTime(0, ac.currentTime, .02); };
function whoosh(f0 = 900, f1 = 3800, len = .38, vol = .14) { if (!ac || !prefs.sound || ply || voice && voice.on) return; const t = ac.currentTime, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = pen.bf; f.type = 'bandpass'; f.Q.value = .7; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len * .6); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + len * .3); g.gain.linearRampToValueAtTime(0, t + len); s.connect(f).connect(g).connect(ac.destination); s.start(t, Math.random()); s.stop(t + len); }

/* ---------- หน้าและประวัติ ---------- */
const named = p => { for (const t of p.tapes) t.id = t.id || uid(); return p; }, newPage = (o = {}) => named({ id: uid(), strokes: [], tapes: [], objs: [], pics: [], paper: 'white', rule: 3, bg: null, ...o });
const keepBook = () => { delete book.sample; return Store.put('books', book); };
const slim = p => ({ ...p, bmp: undefined, strokes: p.strokes.map(({ b, c, w, s, p, bb, z }) => z ? { b, c, w, s, p, bb, z } : { b, c, w, s, p, bb }) });
let saveT; const dirtyPages = new Set();
function touch() { dirtyPages.add(page); clearTimeout(saveT); saveT = setTimeout(flush, 500); }
async function flush() { clearTimeout(saveT); const l = [...dirtyPages]; for (const p of l) typedM.delete(p.id); dirtyPages.clear(); if (side && l.length) side.fresh(l.map(p => p.id)); const b = book; for (const p of l) { SyncCore.capItems(p, Date.now()); if (b) { SyncCore.bookSy(b); b.up[p.id] = 1; } await Store.put('pages', slim(p)); } if (b && l.length) { b.at = Date.now(); delete b.sample; await Store.put('books', b); } }
addEventListener('pagehide', flush); document.addEventListener('visibilitychange', () => document.hidden && flush());
const shot = () => ({ s: page.strokes.slice(), t: page.tapes.map(t => ({ ...t })), o: page.objs.map(t => ({ ...t })), g: page.pics.map(t => ({ ...t })), l: page.layers, c: curL().id });
function mark() { undo.push(shot()); if (undo.length > 150) undo.shift(); redo = []; hist(); }
function hist() { $('bUndo').disabled = !undo.length; $('bRedo').disabled = !redo.length; }
function swap(a, b) { if (!a.length || live) return; b.push(shot()); const q = a.pop(), ids = () => Lay.all(page).map(l => l.id).join(), was = ids(); page.strokes = q.s; page.tapes = q.t; page.objs = q.o; page.pics = q.g || []; page.layers = q.l || (page.layers ? [] : undefined); if (ids() !== was) useL(q.c); selText = null; clearSel(); sync(); hist(); touch(); }
$('bUndo').onclick = () => { if (queue.length) endQueue(); swap(undo, redo); if (hand && hand.on) hand.undone(); }; $('bRedo').onclick = () => swap(redo, undo);
// พื้นหลังของหน้า = PDF กับรูปที่แปะไว้ ประกอบใหม่เฉพาะเมื่อมีอะไรเปลี่ยน
let bgSig = '', lift = null, low = new Set();
function refreshBg(force) {
  const edit = tool.id === 'text' || tool.id === 'erase', mine = mineF(); low = ply || rep ? new Set() : lowOf(page, o => o === selText || sel && sel.objs.includes(o) || edit && mine(o));
  const n = pics.missing(page), k = page.id + !!page.bmp + n + tplSig(page) + SyncCore.J(page.pics.map(o => [o.id, o.im, o.x, o.y, o.w, o.h, o.a, o.st, o.z, o.ov, o.bk, o.bt, lift && lift.set.has(o) ? 1 : 0])) + (Back.of(page).length ? page.rule + page.paper : '') + (Lay.has(page) && (page.pics.length || low.size) ? SyncCore.J([page.layers.map(l => [l.id, l.off, l.a]), [...low].map(o => [o.x, o.y, o.size, o.c, o.txt, o.z])]) : ''); if (n) { const p = page; pics.load(p).then(got => got && p === page && refreshBg()); }
  if (k === bgSig && !force) return; bgSig = k; setBack(page, lift && lift.set, false, low); need();
}
function setBack(p, skip, bare, tx) { const c = pics.compose(p, skip, bare, tx); E.setBg(c, !!c && c !== p.bmp && !p.bmp); E.setCovers(pics.coverMap(p, skip)); }
// ชั้นของสิ่งที่เพิ่งเขียน = รูปบนสุดตอนนั้น , ชั้นของรูปที่เพิ่งแปะ = เหนือทุกอย่าง
// หน้าที่มีหลายเลเยอร์คิดเฉพาะในเลเยอร์ id (ปกติคือเลเยอร์ที่กำลังเขียน)
const topIn = (ls, id) => { if (!Lay.has(page)) return ls.reduce((m, l) => l.reduce((n, o) => Math.max(n, o.z || 0), m), 0); const r = page.layers.findIndex(l => l.id === id); return Lay.z(id, ls.reduce((m, l) => l.reduce((n, o) => Lay.rank(page, o.z) === r ? Math.max(n, Lay.zi(o.z)) : n, m), 0)); };
const inkZ = (id = curL().id) => topIn([page.pics], id), topZ = (id = curL().id) => topIn([page.strokes, page.objs, page.tapes, page.pics], id) + 1;
const onTop = o => { const z = inkZ(); if (z) { o.z = z; o._g = null; } return o; }, setZ = (s, z) => (s.z || 0) === z ? s : { ...s, z, _g: null };
const put = () => E.setStrokes(ply ? plyOrder() : page.strokes);
function sync() { E.lay = Lay.view(page, curL().id, ply || rep); refreshBg(); put(); drawTapes(); if (lays) lays.changed(); need(); }
/* เลเยอร์ (layers.js)  แต่ละหน้าจำเลเยอร์ที่กำลังเขียนไว้ในเครื่องนี้ ไม่ซิงก์ เครื่องอื่นอาจเขียนคนละเลเยอร์อยู่ */
const lac = (() => { try { return new Map(JSON.parse(localStorage.muekLay || '[]')); } catch { return new Map(); } })();
function useL(id) { lac.delete(page.id); lac.set(page.id, id); if (Lay.has(page)) try { localStorage.muekLay = JSON.stringify([...lac].slice(-80)); } catch {} }   // เปิดแอพใหม่แล้วยังเขียนต่อในเลเยอร์เดิม
function curL() { const l = Lay.all(page), id = lac.get(page.id); let c = l.find(y => y.id === id); if (!c) lac.set(page.id, (c = l.findLast(y => !y.off && !y.lock) || l[l.length - 1]).id); return c; }
function mineF() { if (!Lay.has(page)) return o => !o.bk; const c = curL(); return o => !o.bk && Lay.at(page, o.z) === c; }
const seen = o => !o.bk && Lay.seen(page, o.z), held = () => { const c = curL(); if (c.off || c.lock) toast(c.off ? $t`${Lay.name(c)} ซ่อนอยู่ แสดงก่อนหรือเลือกเลเยอร์อื่น` : $t`${Lay.name(c)} ล็อกอยู่ ปลดล็อกก่อนหรือเลือกเลเยอร์อื่น`); return !!(c.off || c.lock); };
/* ข้อความพิมพ์ลอยอยู่บนสุดของหน้า ถ้ามีหมึกหรือรูปจางจากเลเยอร์ที่สูงกว่ามาทับ ต้องวาดลงพื้นหลังแทน มันจึงอยู่ใต้หมึกจริง */
function lowOf(p, not) {
  const out = new Set(); if (!Lay.has(p) || p.layers.length < 2) return out; let H = null; const hit = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
  for (const o of p.objs) { const k = Lay.rank(p, o.z); if (k === p.layers.length - 1 || p.layers[k].off || not && not(o)) continue;
    H = H || [...p.strokes.filter(q => q.b !== B.HL).map(q => [Lay.rank(p, q.z), q.bb]), ...Back.rest(p).map(q => { const y = Lay.rank(p, q.z), c = pics.corners(q), X = c.map(v => v[0]), Y = c.map(v => v[1]); return [p.layers[y].a ? y : -1, [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)]]; })].filter(q => q[0] > 0 && !p.layers[q[0]].off);
    const b = obox(o); if (H.some(q => q[0] > k && hit(q[1], b))) out.add(o); } return out;
}
function relay() { if (!page || !Lay.has(page) || !page.objs.length) return; const was = low; refreshBg(); if (was.size !== low.size || [...was].some(o => !low.has(o))) drawTapes(); }
// ย้ายสิ่งที่เลือกไปอีกเลเยอร์ (id ว่าง = เลเยอร์ใหม่) แล้วเขียนต่อในเลเยอร์นั้น
function toLayer(id) {
  if (!sel) return; if (id === null && Lay.all(page).length >= Lay.MAX) return; mark(); if (id === null) id = lays.add(true); const g = sel.pics.length ? lifter(sel.pics, id) : (z => () => z)(inkZ(id));
  E.lay = Lay.view(page, id); replaceSel(sel.list.map(q => setZ(q, g(q.z)))); for (const o of [...sel.objs, ...sel.tapes, ...sel.pics]) o.z = g(o.z); for (const o of sel.pics) o.ov = 1; useL(id); sync(); showSel(); touch(); toast($t`ย้ายไป ${Lay.name(curL())} แล้ว`);
}
function startLayers() {
  lays = makeLayers({ el, svgI, toast, pop, openPop, closePop, li, mark, page: () => page, cur: curL, use: useL, past: () => [...undo, ...redo], done(only) { stopEdit(); selText = null; if (sel) clearSel(); sync(); if (!only) touch(); },
    dim(id, a) { page.layers = Lay.all(page).map(l => l.id === id ? { ...l, a } : l); E.lay = Lay.view(page, curL().id); refreshBg(); put(); drawTapes(); need(); },
    small(c, q) { const x = c.getContext('2d'), k = c.width / PW; x.fillStyle = css3(PAPERS[page.paper] || PAPERS.white); x.fillRect(0, 0, c.width, c.height); x.scale(k, k); paint2D(x, q, k, inkThin(9)); } });
}
/* แพลนเนอร์และแม่แบบ (plan.js)  หน้าที่ยังไม่เคยเขียนไม่ได้เก็บไว้ สร้างจากรหัสหน้าเมื่อเปิดดู */
const tplOf = p => p.tpl !== undefined ? p.tpl : Plan.virt(p.id) ? p.id : '', isPlan = p => !!Plan.parse(tplOf(p)), wrote = (b, id) => !!(b && (b.up && b.up[id] || b.sy && b.sy.pr && b.sy.pr[id]));
function planPage(id) { const paper = Object.keys(PAPERS)[Plan.parse(id).paper] || 'white'; return newPage({ id, paper, rule: 0, sy: { k: [], n: {}, i: { '@p': [0, SyncCore.J([paper, 0])] } } }); }
const planBook = p => book && book.pages.includes(p.id) ? book : books.find(b => b.pages.includes(p.id)), planBase = b => { const id = b && b.pages.find(Plan.virt); return id ? id.slice(0, id.lastIndexOf('-') + 1) : ''; };
function paintTpl(g, p) { const s = tplOf(p), q = PAPERS[p.paper] || PAPERS.white, o = { rule: q.rule, dark: q.dark, now: new Date() }; if (Plan.parse(s)) { const b = planBook(p), a = planBase(b); o.done = k => wrote(b, a + k); } Plan.paint(g, s, o); }
const tplSig = p => { const s = tplOf(p); return s ? s + p.paper + (Plan.parse(s) ? new Date().toDateString() + Object.keys(book && book.up || {}).length + '/' + Object.keys(book && book.sy && book.sy.pr || {}).length : '') : ''; };
const like = p => { const f = packs && packs.fill(packs.from(p)) || {}; return { ...f, pics: [...back.copy(p), ...Back.rest(f)], paper: p.paper, rule: isPlan(p) ? 3 : p.rule, ...(Plan.gen(p.tpl) ? { tpl: p.tpl } : {}) }; };
async function grab(id, make) { let p = cache.get(id); if (p) return p; p = await Store.get('pages', id); if (cache.has(id)) return cache.get(id); if (!p) { if (!make) return null; p = Plan.virt(id) && Plan.parse(id) ? planPage(id) : newPage({ id, ghost: true }); } p.objs = p.objs || []; p.pics = p.pics || []; cache.set(id, named(p)); return p; }
async function getPage(id) {
  const p = await grab(id, true); if (p.bgId && !p.bg && cloud) cloud.bg(p);
  if (p.bg && !p.bmp) p.bmp = await createImageBitmap(p.bg).catch(() => null); if (p.pics.length) await pics.load(p);
  if (cache.size > 9) for (const [k, v] of cache) if (v !== page && v !== p && !dirtyPages.has(v)) { cache.delete(k); break; } return p;
}
function usePage(p, i) { if (queue.length) endQueue(); page = p; pi = i; if (lift) { lift = null; E.setLift(null); } if (!sel) $('selbar').hidden = true; refreshBg(true); setPaper(); E.more = Math.min(3, book.pages.length - 1 - i); sync(); undo = []; redo = []; hist(); selText = null; book.last = i; pageNo(); waitNote(); if (voice) { recChanged(); if (voice.same(book.id)) voice.onPage(p.id); } }
// หน้าที่รู้ว่ามีอยู่แต่เนื้อหายังมาไม่ถึงเครื่องนี้ บอกให้รู้ ไม่ปล่อยเป็นหน้าว่าง
function waitNote() { const w = $('wait'), s = cloud ? cloud.S.state : 'start'; w.hidden = !(page && page.ghost && !page.strokes.length); if (!w.hidden) w.textContent = s === 'offline' ? $t('หน้านี้ยังไม่ได้โหลดมาเครื่องนี้ ต่อเน็ตแล้วจะมาเอง') : $t('กำลังโหลดหน้านี้'); }
function pageNo() { const nm = Plan.virt(page.id) && Plan.label(page.id); $('pno').textContent = nm || `${pi + 1} / ${book.pages.length}`; $('pno').title = nm ? $t`หน้า ${pi + 1} จาก ${book.pages.length}` : ''; $('bPrev').disabled = !pi; E.more = Math.min(3, book.pages.length - 1 - pi); }
function setPaper() { const q = PAPERS[page.paper] || PAPERS.white; E.paper = { ...q, rough: q.rough * (desk() ? 1 : .32), kind: page.rule }; need(); }
async function openBook(b, i = b.last || 0) { if (book !== b) { trail = []; drawTrail(); } book = b; $('title').value = b.title; i = clamp(i, 0, b.pages.length - 1); usePage(await getPage(b.pages[i]), i); $('shelf').hidden = true; fit(); near(); }
const near = () => [pi - 1, pi + 1].forEach(i => book.pages[i] && getPage(book.pages[i]));
$('title').onchange = () => { book.title = $('title').value.trim() || $t('ไม่มีชื่อ'); $('title').value = book.title; keepBook(); }; $('title').onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') e.target.blur(); };

/* ---------- พลิกหน้า ---------- */
// ภาพนิ่งของหน้าที่เปิดอยู่ รวมข้อความกับเทป ซึ่งปกติเป็นคนละชั้นกับหมึก
function still(all) {
  const dress = page.objs.length || page.tapes.length ? f => E.stamp(f, c) : null, f = all ? null : E.snap(); if (!dress) return f || E.whole(900); const c = document.createElement('canvas'), k = all ? .9 : Math.min(2, Math.max(.3, view.s * E.dpr)), x = c.getContext('2d'); c.width = PW * k; c.height = PH * k; x.scale(k, k); drawObjs2D(x, page, low); if (all) return E.whole(900, dress); dress(f); return f;
}
// sw = พลิกตามนิ้ว { p ความคืบหน้า 0-1 , done ยกนิ้วแล้ว , ok พลิกต่อหรือวางกลับ }
async function go(d, drag, j = pi + d, sw = null) {
  if (flip || live || rep || queue.length) return; if (j < 0) return; clearSel(); audio();
  if (j >= book.pages.length) { const p = newPage(like(page)); cache.set(p.id, p); book.pages.push(p.id); E.more = 1; dirtyPages.add(p); touch(); }
  const from = page, i0 = pi, np = await getPage(book.pages[j]); if (flip || page !== from || sw && sw.done && !sw.ok) return;
  stopEdit(); E.live = null; E.wetOn = true; const old = { undo, redo }, cut = view.x < 0 || view.y < 0 || view.x + PW * view.s > E.w || view.y + PH * view.s > E.h, pg = cut && d > 0 ? still(true) : null, a = still(); usePage(np, j); const pg2 = cut && d < 0 ? still(true) : null, b = still(); stage.classList.add('flip'); ox.clearRect(0, 0, E.w, E.h);
  const C = [PW, clamp((E.h - view.y) / view.s, 300, PH)], fwd = d > 0, q = PAPERS[(fwd ? from : np).paper] || PAPERS.white;
  flip = { top: fwd ? a : b, bot: fwd ? b : a, C, back: q.col.map(v => v * .97), pg: pg || pg2, old, sw, drag, from, i0, u: fwd ? 0 : 1, to: fwd ? 1 : 0, F: [...C] };
  if (!drag && !sw) whoosh(); if (calm && !drag) return endFlip(); need();
}
function stepFlip(ts) {
  // ม้วนกระดาษเริ่มแบนสนิทแล้วค่อยๆ โค้งขึ้น และจบเมื่อพ้นขอบซ้ายของจอ หน้าจะได้ไม่กระโดดตอนเริ่มกับตอนจบ
  const f = flip, w = f.sw, X = PW + Math.max(150, 2 * (view.x / view.s + 124) - 195), way = k => [f.C[0] - (X + PW) * k, f.C[1] - Math.sin(Math.PI * k) * 170];
  if (f.drag) { f.F = f.drag; f.last = ts; }
  else if (w && !w.done) { f.last = ts; f.F = way(f.to ? w.p : 1 - w.p); }
  else {
    if (w && !w.set) { w.set = true; let a = 0, b = 1; const k = f.to ? w.p : 1 - w.p; for (let i = 0; i < 20; i++) { const m = (a + b) / 2; m * m * (3 - 2 * m) < k ? a = m : b = m; } f.u = a; if (w.ok) whoosh(); else { f.to = 1 - f.to; f.undo = true; } }
    const dt = Math.min(f.go ? 130 : 50, ts - (f.last || ts)); f.go = dt > 0; f.last = ts; f.u += Math.sign(f.to - f.u) * dt / 520; const u = clamp(f.u, 0, 1), k = u * u * (3 - 2 * u);
    const S = f.start; f.F = S ? [S[0] + (-X - S[0]) * k, S[1] + (f.C[1] - S[1]) * k - Math.sin(Math.PI * k) * 170] : way(k); if (f.back0) { f.F = [f.start[0] + (PW - f.start[0]) * k, f.start[1] + (f.C[1] - f.start[1]) * k]; }
    if (f.u >= 1 && f.to === 1 || f.u <= 0 && f.to === 0) return endFlip();
  }
  E.drawFlip(f.top, f.bot, f.F, f.C, Math.min(62, 1 + Math.hypot(f.F[0] - f.C[0], f.F[1] - f.C[1]) * .4), f.back, f.pg);
}
function endFlip() { const f = flip; flip = null; E.dirty = true; E.free(f.top); E.free(f.bot); E.free(f.pg); stage.classList.remove('flip'); if (f.back0 || f.undo) { usePage(f.from, f.i0); ({ undo, redo } = f.old); hist(); } near(); need(); if (f.then) f.then(); }
$('bNext').onclick = () => go(1); $('bPrev').onclick = () => go(-1);

/* ---------- ลิงก์ในหน้า ----------
   nav = ลิงก์ที่พิมพ์มากับแพลนเนอร์ แตะได้เสมอแม้ถือปากกาอยู่  ลิงก์จาก PDF แตะได้ในโหมดอ่าน หรือแตะด้วยนิ้วเมื่อเขียนด้วยปากกา จะได้ไม่กดโดนตอนเขียน */
let trail = [], tapW = null;
// บนจอเล็ก ช่องวันที่จิ๋วเกินนิ้ว จึงพาไปหน้าเดือนนั้นแทน
function linkAt(x, y) { const f = l => { for (let i = l.length; i--;) { const [a, b, w, h, to] = l[i]; if (x >= a && x <= a + w && y >= b && y <= b + h) return h * view.s < 15 && /^d\d{4}$/.test(to) ? 'm' + to.slice(1, 3) : to; } return null; }, s = tplOf(page), n = s && f(Plan.links(s)); if (n) return { to: n, nav: true }; const u = page.links && f(page.links); return u ? { to: u } : null; }
function planAt(k) { const o = Plan.parse(tplOf(page)); if (k === 'today') { k = Plan.today(o); if (!k) { toast($t`แพลนเนอร์เล่มนี้เป็นของปี ${yearOf(o.y)}`); return -2; } } const j = book.pages.indexOf(o.base + k); return j >= 0 ? j : book.pages.findIndex(id => { const q = Plan.parse(id); return q && q.y === o.y && q.key === k; }); }
function follow(l) { if (l.hand) return hand.tap(...l.hand); if (/^(https?|mailto):/i.test(l.to)) return webPop(l.to); const j = l.nav ? planAt(l.to) : book.pages.indexOf(l.to); if (j === -1) toast($t('หน้าที่ลิงก์นี้พาไปไม่อยู่ในสมุดแล้ว')); if (j < 0) return; if (j === pi) { if (l.to === 'today') toast($t('หน้านี้คือวันนี้')); return; } jump(j); }
function jump(j) { if (flip || live || rep || queue.length) return; trail.push(page.id); if (trail.length > 40) trail.shift(); drawTrail(); go(j > pi ? 1 : -1, null, j); }
const drawTrail = () => { $('bJump').hidden = !trail.length; };
$('bJump').onclick = () => { if (flip || live || rep || queue.length) return; let j = -1; while (trail.length && (j < 0 || j === pi)) j = book.pages.indexOf(trail.pop()); drawTrail(); if (j >= 0 && j !== pi) go(j > pi ? 1 : -1, null, j); };
// ที่อยู่เว็บมาจากไฟล์ของคนอื่นได้ จึงให้เห็นปลายทางเต็มๆ ก่อนเปิด
function webPop(u) { const r = $('pager').getBoundingClientRect(); openPop({ getBoundingClientRect: () => r, contains: () => false }, () => { H(/^mailto:/i.test(u) ? $t('เขียนอีเมลถึง') : $t('เปิดเว็บนี้')); const p = el('p', 'url', u.replace(/^mailto:/i, '')), a = el('a', 'tb go', $t('เปิด')); a.href = u; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.onclick = () => closePop(); pop.append(p, a); }, true); }
// แตะที่ลิงก์ของแพลนเนอร์: รอดูก่อนว่าแตะหรือจะเขียน ขยับหรือกดค้างเมื่อไรก็เขียนต่อจากจุดที่วางลงทันที
function wake() { const w = tapW; tapW = null; if (!w) return; clearTimeout(w.t); if (P.has(w.id) && !live && !pan) begin(w.e, w.x, w.y); }

/* ---------- กล่องข้อความ ---------- */
let editing = null, selText = null; const mctx = document.createElement('canvas').getContext('2d');
function wrapText(o) {
  mctx.font = `400 ${o.size}px ${own.css(o.f)}`; const max = PW - 24 - o.x, out = [], seg = window.Intl && Intl.Segmenter ? new Intl.Segmenter('th', { granularity: 'word' }) : null;
  for (const line of o.txt.split('\n')) { let cur = ''; for (const w of seg ? [...seg.segment(line)].map(s => s.segment) : line.split(/(\s)/)) { if (cur && mctx.measureText(cur + w).width > max) { out.push(cur); cur = w.trimStart(); } else cur += w; } out.push(cur); } return out;
}
function textEl(o) {
  const d = el('div', 'tx' + (selText === o ? ' on' : ''), wrapText(o).join('\n')); Object.assign(d.style, { left: o.x + 'px', top: o.y + 'px', fontSize: o.size + 'px', color: hex(o.c), ...(o.f ? { fontFamily: own.css(o.f) } : {}) }); d.dataset.o = o.id;
  d.onpointerdown = e => {
    if (ply) return; if (pan || flip || e.button || d === editing) { if (d === editing) e.stopPropagation(); return; } e.stopPropagation(); closePop(); stopEdit();
    if (tool.id === 'erase') { mark(); page.objs = page.objs.filter(x => x !== o); drawTapes(); touch(); return; }
    selText = o; document.querySelectorAll('.tx').forEach(x => x.classList.toggle('on', x === d)); d.setPointerCapture(e.pointerId); const s = [e.clientX, e.clientY, o.x, o.y]; let mv = false, before = shot();
    d.onpointermove = m => { const dx = (m.clientX - s[0]) / view.s, dy = (m.clientY - s[1]) / view.s; if (!mv && Math.hypot(dx, dy) * view.s < 5) return; mv = true; o.x = clamp(s[2] + dx, 0, PW - 60); o.y = clamp(s[3] + dy, 0, PH - 30); d.style.left = o.x + 'px'; d.style.top = o.y + 'px'; };
    d.onpointerup = () => { d.onpointermove = d.onpointerup = null; if (mv) { undo.push(before); redo = []; hist(); drawTapes(); touch(); } else editText(o, d); };
  }; return d;
}
function editText(o, d, fresh) {
  const before = shot(); if (fresh) before.o = before.o.filter(x => x.id !== o.id); d.textContent = o.txt; d.style.maxWidth = PW - 24 - o.x + 'px'; d.contentEditable = 'plaintext-only'; if (d.contentEditable !== 'plaintext-only') d.contentEditable = 'true'; editing = d; d.focus(); const g = getSelection(); g.selectAllChildren(d); g.collapseToEnd();
  d.onkeydown = e => { e.stopPropagation(); if (e.key === 'Escape') stopEdit(); };
  d.onblur = d.commit = () => { if (editing !== d) return; d.onblur = null; editing = null; const t = d.innerText.replace(/\n$/, ''); if (t === o.txt && !fresh) { drawTapes(); return; } o.txt = t; if (!t.trim()) { page.objs = page.objs.filter(x => x !== o); selText = null; if (fresh) { drawTapes(); return; } } undo.push(before); redo = []; hist(); drawTapes(); touch(); };
}
const stopEdit = () => { if (editing) { const d = editing; d.commit(); d.blur(); } };
function newText(x, y) { const o = { id: uid(), x: clamp(x, 8, PW - 120), y: clamp(y - tool.w * .7, 0, PH - 40), txt: '', size: tool.w, c: tool.c, ...(tool.f ? { f: tool.f } : {}) }; onTop(o); delete o._g; page.objs.push(o); if (voice && voice.same(book.id) && !voice.paused) voice.mark(page.id, o.id, voice.now()); selText = o; drawTapes(); editText(o, [...document.querySelectorAll('.tx')].pop(), true); }
function restyleText() { if (tool.id !== 'text' || !selText || !page.objs.includes(selText)) return; mark(); selText.c = tool.c; selText.size = tool.w; setFont(selText, tool.f); drawTapes(); touch(); }
const setFont = (o, f) => { if (f) o.f = f; else if (o.f !== undefined) o.f = ''; };   // '' = เปลี่ยนกลับเป็นปกติ ต่างจากไม่มีช่องนี้ซึ่งมาจากรุ่นก่อน
function fontPick(b) { own.fonts(b, tool.f || '', f => { tool.f = f; prefs.tf = f; savePrefs(); drawOpts(); const el = editing, o = el && page.objs.find(o => o.id === el.dataset.o); if (o) { setFont(o, f); el.style.fontFamily = own.css(f); } else restyleText(); }); }

/* ---------- เทปปิดคำตอบ ---------- */
function tapeEl(t) { const d = el('div', 'tape' + (t.up ? ' up' : '')), i = el('i'); i.style.background = PATS[t.pat]; Object.assign(d.style, { left: t.x + 'px', top: t.y - t.h / 2 + 'px', width: t.len + 'px', height: t.h + 'px', transform: `rotate(${t.a}rad)` }); d.append(i); return d; }
// ข้อความหรือเทปที่มีโน้ตแปะทับ เจาะส่วนที่ถูกปิดออก
function under(d, z, o) { const l = pics.holes(page, z, lift && lift.set); if (lift && !sel.objs.includes(o) && !sel.tapes.includes(o)) l.push(...[...lift.set].filter(pics.solid).map(pics.edge)); for (const q of l) { const w = el('div', 'cut'); w.style.clipPath = `path(evenodd,'M-9999 -9999H9999V9999H-9999Z M${q.map(p => p.map(v => v.toFixed(1)).join(' ')).join('L')}Z')`; w.append(d); d = w; } return d; }
function drawTapes(ghost) {
  const o = $('objs'), c = curL(), free = q => Lay.at(page, q.z) === c && !c.lock, dim = (d, q) => { const a = Lay.alpha(Lay.at(page, q.z)); if (a < 1) d.style.opacity = d.dataset.a = a; return d; }; o.replaceChildren(...page.tapes.filter(seen).map(t => { const d = dim(tapeEl(t), t); d.onpointerdown = e => { if (pan || flip || e.button || tool.id === 'erase' && !free(t)) return; e.stopPropagation(); audio(); if (tool.id === 'erase') { mark(); page.tapes = page.tapes.filter(x => x !== t); drawTapes(); } else { t.up = !t.up; d.classList.toggle('up', t.up); whoosh(t.up ? 1400 : 2600, t.up ? 5200 : 1100, .26, .2); } touch(); }; return under(d, t.z, t); }));
  o.prepend(...page.objs.filter(q => seen(q) && !low.has(q)).map(q => { const d = dim(textEl(q), q); if (!free(q)) d.classList.add('na'); return under(d, q.z, q); })); if (marked(page.id)) o.append(el('i', 'rb')); if (ghost) o.append(tapeEl(ghost));
}

/* ---------- รับปากกา นิ้ว และเมาส์ ---------- */
const P = new Map(); let pan = null, space = false, penSeen = false;
const local = e => [e.clientX, e.clientY];
/* ฝ่ามือ: ระหว่างที่ปากกาแตะจอและครู่หนึ่งหลังยก การแตะของมือไม่มีผลกับอะไรเลยทั้งหน้ากระดาษและปุ่ม
   มือที่วางก่อนปากกาก็ถูกตัดออกทันทีที่ปากกาแตะ และกระดาษกลับไปอยู่ที่เดิม */
const palms = new Set(); let penId = null, penAt = -1e9, hovAt = -1e9, rubFrom = null; const now = () => performance.now(), penUp = () => { penId = null; penAt = now(); };
addEventListener('pointerdown', e => {
  if (e.pointerType === 'pen') { if (!e.target.closest || !e.target.closest('#stage')) return; penId = e.pointerId; for (const [k, p] of P) if (p.type === 'touch') { P.delete(k); palms.add(k); } if (pan) { if (pan.sw) letGo(false); else if (now() - pan.t < 1500 || pan.moved < 40) { view = { ...pan.v }; applyView(); } pan = null; stage.style.cursor = ''; } if (live) cancelLive(); }
  else if (e.pointerType === 'touch' && penSeen && (penId !== null || now() - penAt < 260 || Math.max(e.width || 0, e.height || 0) > 64)) { palms.add(e.pointerId); e.stopImmediatePropagation(); e.preventDefault(); }
}, true);
addEventListener('pointermove', e => { if (e.pointerType === 'pen') { hovAt = now(); if (penId === e.pointerId && !e.buttons) penUp(); } else if (palms.has(e.pointerId)) e.stopImmediatePropagation(); }, true);
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => { if (e.pointerId === penId) penUp(); if (palms.has(e.pointerId)) { e.stopImmediatePropagation(); setTimeout(() => palms.delete(e.pointerId), 500); } }, true);
addEventListener('click', e => { if (palms.has(e.pointerId)) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
stage.addEventListener('pointerdown', e => {
  if (e.target.closest('#ruler,#lamp')) return; if (glow) { glow = null; need(); } const was = !!editing; stopEdit(); if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); audio(); if (queue.length) { endQueue(); return; } if (rep || flip) return;
  const [x, y] = local(e); P.set(e.pointerId, { x, y, x0: x, y0: y, type: e.pointerType, t: performance.now() }); try { stage.setPointerCapture(e.pointerId); } catch (_) {}
  if (e.pointerType === 'pen' && !penSeen) { penSeen = true; if (prefs.finger === undefined) toast($t('เจอปากกาแล้ว นิ้วจะใช้เลื่อนกระดาษแทน')); }
  const tch = [...P.values()].filter(p => p.type === 'touch');
  if (pan && pan.sw) return;
  if (tch.length >= 2) { if (tapW) { clearTimeout(tapW.t); tapW = null; } cancelLive(); startPan(2); return; } const pen = e.pointerType === 'pen';
  if (tch.length && penSeen && now() - hovAt < 700 && !reading && !ply) { P.get(e.pointerId).soft = true; return; }   // ปากกายังลอยอยู่เหนือจอ รอดูก่อนว่าเป็นฝ่ามือหรือตั้งใจเลื่อน
  if (reading || ply || space || !pen && (e.button === 1 || e.button === 2) || e.pointerType === 'touch' && (prefs.finger === false || prefs.finger === undefined && penSeen)) { startPan(1); return; }
  const [px, py] = toPage(x, y);
  if (pen && (e.button === 5 || e.button === 2 || e.buttons & 34) && tool.id !== 'erase') { rubFrom = tool; tool = T.erase; begin(e, px, py); return; }   // ปุ่มข้างด้ามหรือปลายยางลบ ลบได้โดยไม่ต้องสลับเครื่องมือ
  if (px > PW - 60 && px < PW + 24 && py > PH - 60 && py < PH + 24) { cornerDrag = [px, py]; go(1, cornerDrag); return; }
  if (tool.id === 'text' && (was || selText)) { selText = null; drawTapes(); P.delete(e.pointerId); return; }
  const lk = !sel && (linkAt(px, py) || hand && hand.on && { nav: 1, hand: [px, py] }); if (lk && lk.nav) { tapW = { id: e.pointerId, e, x: px, y: py, k: lk, t: setTimeout(wake, 450) }; return; }
  begin(e, px, py);
});
let cornerDrag = null;
function startPan(n) { const a = [...P.values()]; a.forEach(p => { p.soft = false; p.px = p.x; p.py = p.y; }); pan = { n, v: { ...view }, c: mid(a), d: dist(a), t: performance.now(), moved: 0 }; stage.style.cursor = 'grabbing'; }
const mid = a => [a.reduce((s, p) => s + p.x, 0) / a.length, a.reduce((s, p) => s + p.y, 0) / a.length], dist = a => a.length > 1 ? Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) : 1;
stage.addEventListener('pointermove', e => {
  const q = P.get(e.pointerId); if (!q) { if (e.pointerType === 'mouse' && page) { const k = !rep && !flip && linkAt(...toPage(...local(e))); stage.classList.toggle('lk', !!k && (k.nav || reading)); } if (tool.id === 'erase' || tool.id === 'smudge' || tool.id === 'laser') { hover = local(e); drawOverlay(); } return; }
  const [x, y] = local(e); q.x = x; q.y = y; hover = [x, y]; if (q.soft) { if (P.size > 1 || Math.hypot(x - q.x0, y - q.y0) < 26) return; q.soft = false; startPan(1); }
  if (cornerDrag) { const [a, b] = toPage(x, y); cornerDrag[0] = Math.min(a, PW - 8); cornerDrag[1] = clamp(b, PH - 520, PH); return; }
  if (pan) { const a = [...P.values()], c = mid(a), d = dist(a), k = pan.n > 1 ? d / pan.d : 1; pan.moved = Math.max(pan.moved, Math.abs(c[0] - pan.c[0]) + Math.abs(c[1] - pan.c[1]) + Math.abs(d - pan.d)); pan.last = c; pan.k = k;
    // ปัดซ้ายขวาเมื่อเห็นเต็มความกว้างหน้า: แผ่นกระดาษพลิกตามนิ้วเลย ไม่เลื่อนทั้งหน้าไปก่อนแล้วค่อยพลิก
    const dx = c[0] - pan.c[0], dy = c[1] - pan.c[1];
    if (pan.sw) { const t = now(), w = pan.sw; w.v = w.v * .6 + (dx - w.x) / Math.max(1, t - w.t) * .4; w.x = dx; w.t = t; w.p = clamp((-dx * w.d - 12) / Math.min(E.w * .8, PW * view.s), 0, 1); need(); return; }
    // ตำแหน่งนิ้วส่งมาทีละนิ้ว ระยะห่างระหว่างนิ้วจึงแกว่งแม้ไม่ได้ซูม ดูว่าแต่ละนิ้วไปทางเดียวกันไหมแทน
    const mv = a.map(p => p.x - p.px), lo = Math.min(...mv), hi = Math.max(...mv); if (Math.abs(dy) > 24 || lo < -8 && hi > 8 || hi - lo > 70 && Math.min(Math.abs(lo), Math.abs(hi)) < 8 || a.some(p => Math.abs(p.y - p.py) > 40)) pan.free = true;
    if (!pan.free && !calm && !ply && !rep && !live && !queue.length && (lo > 14 || hi < -14) && Math.abs(dx) > Math.abs(dy) * 1.8 && PW * pan.v.s <= E.w + 4) {
      const d2 = dx < 0 ? 1 : -1, j = pi + d2; if (j >= 0 && j < book.pages.length) { view = { ...pan.v }; applyView(); pan.sw = { d: d2, p: 0, v: 0, x: dx, t: now() }; go(d2, null, j, pan.sw); return; }
    }
    const s = clamp(pan.v.s * k, .15, 24), r = s / pan.v.s; view = { s, x: c[0] - (pan.c[0] - pan.v.x) * r, y: c[1] - (pan.c[1] - pan.v.y) * r }; applyView(); return; }
  if (tapW && tapW.id === e.pointerId) { if (Math.hypot(x - q.x0, y - q.y0) < 6) return; wake(); }
  if (live) move(e);
});
// ยกนิ้วจากการพลิก: ไปต่อถ้าพลิกมาพอหรือปัดเร็ว ไม่อย่างนั้นวางกลับที่เดิม
function letGo(on) { const w = pan.sw, v = now() - w.t > 90 ? 0 : -w.v * w.d; w.ok = on !== false && (w.p > .3 && v > -.25 || v > .35); w.done = true; P.clear(); pan = null; stage.style.cursor = ''; need(); }
let hover = null;
function up(e) {
  const had = P.delete(e.pointerId); if (!had) return; if (tapW && tapW.id === e.pointerId) { const w = tapW; tapW = null; clearTimeout(w.t); if (e.type === 'pointerup') follow(w.k); return; }
  if (cornerDrag) { const c = cornerDrag; cornerDrag = null; const f = flip; if (!f) return; f.drag = null; f.start = [...c]; f.u = 0; f.to = 1; if (c[0] > PW * .62) f.back0 = true; else whoosh(); need(); return; }
  if (pan && pan.sw) return letGo(e.type === 'pointerup' && undefined);
  if (pan && pan.last && !pan.swiped && Math.abs(pan.k - 1) < .12 && PW * view.s <= E.w + 4) { const dx = pan.last[0] - pan.c[0], dy = pan.last[1] - pan.c[1]; if (Math.abs(dx) > 80 && Math.abs(dx) > Math.abs(dy) * 2) { view = { ...pan.v }; applyView(); P.clear(); pan = null; stage.style.cursor = ''; go(dx < 0 ? 1 : -1); return; } }
  if (pan) { if (P.size) { if (pan.n > 1 && pan.moved > 12) startPan(1); return; } if (pan.n > 1 && pan.moved < 12 && performance.now() - pan.t < 280) $('bUndo').click(); const tap = pan.n === 1 && pan.moved < 7 && e.type === 'pointerup', quick = performance.now() - pan.t < 450; pan = null; stage.style.cursor = ''; if (tap) { const k = quick && !ply && (reading || e.pointerType === 'touch') && (linkAt(...toPage(...local(e))) || hand && hand.on && !reading && { hand: toPage(...local(e)) }); if (k) follow(k); else if (reading || ply) tapAt(...local(e)); } return; }
  if (live) e.type === 'pointercancel' ? cancelLive() : end(e);
}
stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up); stage.addEventListener('lostpointercapture', up); stage.addEventListener('contextmenu', e => e.preventDefault());
stage.addEventListener('wheel', e => { e.preventDefault(); if (flip) return; if (e.ctrlKey || e.metaKey) zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * .0022 * (e.deltaMode ? 20 : 1))); else { view = { ...view, x: view.x - (e.shiftKey ? e.deltaY : e.deltaX), y: view.y - (e.shiftKey ? 0 : e.deltaY) }; applyView(); } }, { passive: false });
for (const t of ['touchmove', 'gesturestart']) document.addEventListener(t, e => { if (!e.target.closest('#pop,#shelf,#pages,#sheet,#selbar,#tray,#opts,input,textarea,.hs,.hp,.tx,.box,#pe,#pz')) e.preventDefault(); }, { passive: false });
function zoomAt(x, y, k) { const s = clamp(view.s * k, .15, 24), r = s / view.s; view = { s, x: x - (x - view.x) * r, y: y - (y - view.y) * r }; applyView(); }

const tiltOf = e => e.pointerType === 'pen' ? clamp((Math.hypot(e.tiltX || 0, e.tiltY || 0) - 28) / 35, 0, 1) : 0;
function begin(e, x, y) {
  const t = tool, rt = voice && voice.same(book.id) && !voice.paused ? voice.now() : undefined; evT = e.timeStamp; if (E.gesture) { E.gesture = false; } if (t.id !== 'laser' && t.id !== 'gap' && held()) { if (rubFrom) { tool = rubFrom; rubFrom = null; } return; }
  if (sel) { const h = t.id === 'lasso' && hitSel(e.clientX, e.clientY, e.pointerType === 'mouse' ? 13 : 24); if (h) { live = { k: 'xf', how: h, x, y, sx: e.clientX, sy: e.clientY }; $('selbar').hidden = true; return; } } clearSel();
  if (t.b !== undefined) {
    const b = t.b === B.METAL && t.c === HOLO ? B.HOLO : t.b; live = { k: 'draw', edge: snapEdge(e.clientX, e.clientY), sb: new StrokeBuilder(b, t.c, t.w, { steady: Math.max(prefs.steady || 0, t.pen ? t.pen.s : 0), sim: e.pointerType !== 'pen', pen: t.pen }), hx: e.clientX, hy: e.clientY, rt }; hlN = 0; feed(e); hold();
  } else if (t.id === 'erase') { live = { k: 'erase', snap: shot(), x, y }; eraseAt(x, y, x, y); }
  else if (t.id === 'smudge') live = { k: 'smudge', x, y, load: 0, col: 0, dry: true };
  else if (t.id === 'tape') live = { k: 'tape', x, y };
  else if (t.id === 'text') live = { k: 'text', x, y };
  else if (t.id === 'lasso') { live = { k: 'lasso' }; lasso = [[x, y]]; }
  else if (t.id === 'laser') { live = { k: 'laser' }; beam.push({ c: t.c, p: [[x, y]] }); }
  else if (t.id === 'gap') openGap(e, x, y);
  need();
}
function feed(e) { let [cx, cy] = local(e); if (live.edge) [cx, cy] = onEdge(live.edge, cx, cy); const [x, y] = toPage(cx, cy); live.sb.add(x, y, e.pointerType === 'pen' ? e.pressure : .5, e.timeStamp, tiltOf(e)); }
function move(e) {
  evT = evT || e.timeStamp; const co = e.getCoalescedEvents ? e.getCoalescedEvents() : [], ev = co.length ? co : [e];
  if (live.k === 'draw') {
    if (live.shape) { reshape(e); return; }
    for (const c of ev) feed(c);
    const pr = !live.edge && e.getPredictedEvents ? e.getPredictedEvents().slice(0, 2) : []; live.pred = pr.map(q => toPage(...local(q)));
    scratch(live.sb.b, live.sb.v * view.s); if (Math.hypot(e.clientX - live.hx, e.clientY - live.hy) > 4) { live.hx = e.clientX; live.hy = e.clientY; hold(); }
  } else {
    const [x, y] = toPage(...local(e));
    if (live.k === 'erase') { eraseAt(live.x, live.y, x, y); live.x = x; live.y = y; }
    else if (live.k === 'smudge') for (const c of ev) smudge(...toPage(...local(c)), c.timeStamp);
    else if (live.k === 'tape') { live.t = mkTape(live.x, live.y, x, y); drawTapes(live.t); }
    else if (live.k === 'lasso') lasso.push([x, y]);
    else if (live.k === 'laser') for (const c of ev) beam[beam.length - 1].p.push(toPage(...local(c)));
    else if (live.k === 'xf') moveXf(x, y, e);
  }
  need();
}
function end(e) {
  const l = live; clearTimeout(holdT); hush(); live = null; E.live = null; if (rubFrom) { tool = rubFrom; rubFrom = null; hover = null; }
  if (l.k === 'draw') { const s = onTop(l.shape ? l.shape.s : l.sb.finish()); if (!l.shape && rubOut(s, l)) { need(); return; } mark(); page.strokes.push(s); if (l.rt !== undefined && voice.same(book.id)) voice.mark(page.id, sk(s), l.rt); if ((l.shape || l.sb.pen) && s.b === B.HL) E.setStrokes(page.strokes); else E.append(s); relay(); touch(); }
  else if (l.k === 'erase') { if (l.hit) { undo.push(l.snap); redo = []; hist(); relay(); touch(); } }
  else if (l.k === 'smudge') { if (l.sb) { l.sb.out.length && page.strokes.push(onTop(l.sb.finish())); } if (l.snap) { undo.push(l.snap); redo = []; hist(); sync(); touch(); } else toast($t('หมึกแห้งแล้ว ปาดได้เฉพาะหมึกที่เพิ่งเขียนกับดินสอ')); }
  else if (l.k === 'tape') { if (l.t && l.t.len > 14) { mark(); l.t.id = uid(); onTop(l.t); delete l.t._g; page.tapes.push(l.t); touch(); whoosh(2600, 1100, .3, .2); } drawTapes(); }
  else if (l.k === 'text') newText(l.x, l.y);
  else if (l.k === 'lasso') pick(e);
  else if (l.k === 'laser') beam[beam.length - 1].end = now();
  else if (l.k === 'xf') { if (l.base) { drop(l); touch(); } if (l.gap) { clearSel(); if (l.gap.full) toast($t('ถึงขอบล่างของหน้าแล้ว')); } else showSel(); }
  need();
}
function cancelLive() { if (!live) return; clearTimeout(holdT); hush(); if (rubFrom) { tool = rubFrom; rubFrom = null; } if (live.k === 'laser') beam.pop(); const l = live; live = null; E.live = null; lasso = null; if (l.k === 'erase' && l.hit || l.k === 'smudge' && l.snap) { page.strokes = l.snap.s; page.tapes = l.snap.t; page.objs = l.snap.o; page.pics = l.snap.g; } if (l.k === 'xf') { if (l.base) { xform(l.base, { k: 1, th: 0, cx: 0, cy: 0, dx: 0, dy: 0 }); undo.pop(); hist(); drop(); } if (l.gap) clearSel(); else showSel(); } sync(); }

/* ---------- ขีดทับเพื่อลบ ---------- */
const RUBS = new Set([B.FOUNTAIN, B.BALL, B.METAL, B.HOLO]);
function rubOut(s, live0) {
  if (prefs.scrub === false || !RUBS.has(s.b) || live0 && live0.sb.pen && live0.sb.pen.g) return false; const r = Tidy.scribble(s.p, PS); if (!r) return false; const mine = mineF(), mz = pics.coverAt(page, ...r.c, mine), up = q => mine(q) && Lay.eff(page, q.z) >= mz, gone = new Set(page.strokes.filter(q => up(q) && Tidy.within(r, q.p, q.bb, PS) > .6));
  const txt = new Set(page.objs.filter(o => { const b = obox(o); return up(o) && Tidy.inside(r.h, (b[0] + b[2]) / 2, (b[1] + b[3]) / 2) && r.bb[2] - r.bb[0] > (b[2] - b[0]) * .6; })); if (!gone.size && !txt.size) return false;
  mark(); page.strokes = page.strokes.filter(q => !gone.has(q)); page.objs = page.objs.filter(o => !txt.has(o)); sync(); touch(); whoosh(700, 2600, .2, .12); if ((prefs.scrubN || 0) < 3) { prefs.scrubN = (prefs.scrubN || 0) + 1; savePrefs(); toast($t('ขีดทับเพื่อลบแล้ว กดเลิกทำเพื่อเอาคืนได้')); } return true;
}

/* ---------- แทรกที่ว่าง: ลากลงดันทุกอย่างที่อยู่ใต้นิ้วลงไป ลากขึ้นปิดช่องว่าง ---------- */
function openGap(e, x, y) {
  const ok = q => !q.bk && !Lay.at(page, q.z).lock, my = b => (b[1] + b[3]) / 2 > y, l = page.strokes.filter(s => ok(s) && my(s.bb)), o = page.objs.filter(q => ok(q) && my(obox(q))), t = page.tapes.filter(q => ok(q) && tmid(q)[1] > y), g = page.pics.filter(q => ok(q) && q.y > y); live = { k: 'xf', how: 'move', x, y, sx: e.clientX, sy: e.clientY, gap: { y, lo: 0, hi: 0 } }; if (!(l.length + o.length + t.length + g.length)) { live.gap.none = true; return; }
  sel = { list: l, objs: o, tapes: t, pics: g }; bounds(); const m = new Set([...l, ...o, ...t, ...g]), w = q => ok(q) && !m.has(q), up = [...page.strokes.filter(w).map(s => s.bb[3]), ...page.objs.filter(w).map(q => obox(q)[3]), ...page.tapes.filter(w).map(q => tmid(q)[1] + q.h / 2), ...page.pics.filter(w).map(q => q.y + q.h / 2)], top = up.reduce((a, b) => Math.max(a, Math.min(b, y)), 20);
  live.gap.lo = Math.min(0, top + 10 - sel.bb[1]); live.gap.hi = Math.max(0, PH - 14 - sel.bb[3]);
}

/* ---------- ปากกาชี้: เส้นเรืองแสงที่จางหายเอง ไม่ถูกบันทึก ---------- */
const beam = [];
function drawBeam(S) {
  const t = now(); while (beam.length && beam[0].end && t - beam[0].end > 1500) beam.shift(); ox.save(); ox.setLineDash([]); ox.lineCap = ox.lineJoin = 'round';
  for (const b of beam) { const a = b.end ? clamp(1 - (t - b.end - 700) / 800, 0, 1) : 1, p = b.p.map(q => S(...q)); if (p.length < 2) p.push([p[0][0] + .1, p[0][1]]); ox.globalAlpha = a; ox.beginPath(); p.forEach((q, i) => ox[i ? 'lineTo' : 'moveTo'](...q)); ox.shadowColor = ox.strokeStyle = hex(b.c); ox.shadowBlur = 16; ox.lineWidth = 7; ox.stroke(); ox.shadowBlur = 0; ox.strokeStyle = '#fff'; ox.lineWidth = 2.4; ox.stroke(); }
  if (tool.id === 'laser' && hover && !pan && !reading) { ox.globalAlpha = 1; ox.shadowColor = ox.fillStyle = hex(tool.c); ox.shadowBlur = 14; ox.beginPath(); ox.arc(hover[0], hover[1], 6, 0, 7); ox.fill(); ox.shadowBlur = 0; ox.fillStyle = '#fff'; ox.beginPath(); ox.arc(hover[0], hover[1], 2.2, 0, 7); ox.fill(); } ox.restore();
}

/* ---------- จัดลายมือให้เรียบ ---------- */
function neaten() {
  const a = sel.list, r = Tidy.neaten(a.map(s => ({ p: s.p, bb: s.bb, skip: s.b === B.HL || s.b === B.SMEAR })), { rule: page.rule, PH }); if (!r) { toast($t('ใช้กับลายมือที่เขียนเป็นบรรทัด ลองเลือกเฉพาะข้อความ')); return; } if (r.over) { toast($t('ที่ด้านล่างไม่พอ ลองเลือกทีละส่วน')); return; }
  mark(); const b = a.map((s, i) => { if (!r.f[i]) return s; const n = mapStroke(s, r.f[i]); n.born = undefined; return n; }); replaceSel(b); bounds(); showSel(); touch(); audio(); whoosh(1200, 3200, .3, .1); glide(a, b); need();
}
// ให้เห็นลายมือไหลเข้าที่ ข้อมูลจริงเปลี่ยนไปแล้วตั้งแต่ต้น ตรงนี้เป็นแค่ภาพ
function glide(a, b) {
  if (calm || page.strokes.length > 2500) return; const p = page, t0 = now(), at = new Map(b.map((s, i) => [s, a[i]])), f = () => { const u = Math.min(1, (now() - t0) / 420), k = 1 - (1 - u) ** 3; if (page !== p || live || !sel || sel.list !== b || u >= 1) { E.setStrokes(ply ? plyOrder() : page.strokes); need(); return; } E.setStrokes(page.strokes.map(s => { const o = at.get(s); if (!o || o === s || o.p.length !== s.p.length) return s; const q = s.p.slice(); for (let i = 0; i < q.length; i += PS) { q[i] = o.p[i] + (q[i] - o.p[i]) * k; q[i + 1] = o.p[i + 1] + (q[i + 1] - o.p[i + 1]) * k; } const n = mkStroke(s.b, s.c, s.w, q, s.s); if (s.z) n.z = s.z; return n; })); need(); requestAnimationFrame(f); }; f();
}

/* ---------- หยุดค้างปลายเส้นเพื่อให้รูปทรงตรง ---------- */
let holdT; const hold = () => { clearTimeout(holdT); holdT = setTimeout(snapShape, 520); };
function snapShape() {
  if (!live || live.k !== 'draw' || live.edge) return; const o = live.sb.out, n = o.length / PS; if (n < 12) return; const pt = []; for (let i = 0; i < n; i++) pt.push([o[i * PS], o[i * PS + 1]]);
  let len = 0; for (let i = 1; i < n; i++) len += Math.hypot(pt[i][0] - pt[i - 1][0], pt[i][1] - pt[i - 1][1]); const a = pt[0], z = pt[n - 1], ch = Math.hypot(z[0] - a[0], z[1] - a[1]); if (len < 40) return;
  const off = (p, a, z) => { const l = Math.hypot(z[0] - a[0], z[1] - a[1]) || 1; return Math.abs((z[0] - a[0]) * (p[1] - a[1]) - (z[1] - a[1]) * (p[0] - a[0])) / l; };
  if (ch / len > .9) live.shape = { k: 'line', a };
  else if (ch < len * .2) {
    let c = [0, 0]; pt.forEach(p => { c[0] += p[0] / n; c[1] += p[1] / n; }); const far = pt.reduce((m, p, i) => Math.hypot(p[0] - c[0], p[1] - c[1]) > m[0] ? [Math.hypot(p[0] - c[0], p[1] - c[1]), i] : m, [0, 0])[1], ring = [...pt.slice(far), ...pt.slice(0, far + 1)];
    const X = pt.map(p => p[0]), Y = pt.map(p => p[1]), bx = [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)], eps = Math.hypot(bx[2] - bx[0], bx[3] - bx[1]) * .075;
    const rdp = (i, j) => { let m = 0, k = 0; for (let q = i + 1; q < j; q++) { const d = Math.hypot(ring[j][0] - ring[i][0], ring[j][1] - ring[i][1]) < 1 ? Math.hypot(ring[q][0] - ring[i][0], ring[q][1] - ring[i][1]) : off(ring[q], ring[i], ring[j]); if (d > m) { m = d; k = q; } } return m > eps ? [...rdp(i, k), ...rdp(k, j)] : [ring[i]]; };
    let v = rdp(0, ring.length - 1); const w = bx[2] - bx[0], h = bx[3] - bx[1]; let err = 0; pt.forEach(p => { err += Math.abs(Math.hypot((p[0] - (bx[0] + w / 2)) / (w / 2), (p[1] - (bx[1] + h / 2)) / (h / 2)) - 1) / n; });
    if (err < .085 || v.length < 3 || v.length > 4) { v = []; for (let i = 0; i <= 90; i++) { const t = i / 90 * Math.PI * 2; v.push([bx[0] + w / 2 + Math.cos(t) * w / 2, bx[1] + h / 2 + Math.sin(t) * h / 2]); } live.shape = { k: 'poly', v }; }
    else { if (v.length === 4 && v.every((p, i) => { const q = v[(i + 1) % 4], a = Math.abs(Math.atan2(q[1] - p[1], q[0] - p[0])) % (Math.PI / 2); return Math.min(a, Math.PI / 2 - a) < .22; })) v = [[bx[0], bx[1]], [bx[2], bx[1]], [bx[2], bx[3]], [bx[0], bx[3]]]; live.shape = { k: 'poly', v: [...v, v[0]] }; }
  } else return;
  reshape({ clientX: hover ? hover[0] : 0, clientY: hover ? hover[1] : 0 });
}
function reshape(e) {
  const q = live.shape; let v = q.v; if (q.k === 'line') { let z = toPage(e.clientX, e.clientY); const a = Math.atan2(z[1] - q.a[1], z[0] - q.a[0]), k = Math.round(a / (Math.PI / 12)) * Math.PI / 12, d = Math.hypot(z[0] - q.a[0], z[1] - q.a[1]); if (Math.abs(a - k) < .035) z = [q.a[0] + Math.cos(k) * d, q.a[1] + Math.sin(k) * d]; v = [q.a, z]; } else if (q.s) return;
  q.s = polyStroke(live.sb.b, live.sb.c, live.sb.w, v, live.sb.pen); live.sb.preview = () => ({ ...q.s, born: performance.now() / 1000 }); if (q.s.b === B.HL) { E.dirty = true; hlN = 0; } need();
}
function polyStroke(b, c, w, v, pen) { const sb = new StrokeBuilder(b, c, w, { pen }), o = []; let t = 0; for (let i = 1; i < v.length; i++) { const a = v[i - 1], z = v[i], d = Math.hypot(z[0] - a[0], z[1] - a[1]), n = Math.max(1, Math.ceil(d / 5)); for (let j = i > 1 ? 1 : 0; j <= n; j++) { const [r, q] = sb.dims(.55, .4, z[0] - a[0], z[1] - a[1], 0); o.push(a[0] + (z[0] - a[0]) * j / n, a[1] + (z[1] - a[1]) * j / n, r, q, t += 6); } } return mkStroke(b, c, pen ? PenKit.wide(pen, w) : w, Float32Array.from(pen ? PenKit.dress(o, { ...pen, t: 0 }, w, sb.seed, true) : o), Math.random(), performance.now() / 1000); }

/* ---------- ยางลบ ---------- */
const segD = (px, py, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, q = dx * dx + dy * dy, h = q ? clamp(((px - ax) * dx + (py - ay) * dy) / q, 0, 1) : 0; return Math.hypot(px - ax - dx * h, py - ay - dy * h); };
function eraseAt(ax, ay, bx, by) {
  const R = tool.w / 2, x0 = Math.min(ax, bx) - R, x1 = Math.max(ax, bx) + R, y0 = Math.min(ay, by) - R, y1 = Math.max(ay, by) + R, out = [], mine = mineF(), mz = pics.coverAt(page, bx, by, mine); let hit = false;   // ยางลบไม่ทะลุโน้ตลงไปโดนสิ่งที่อยู่ข้างใต้
  for (const s of page.strokes) {
    const b = s.bb; if (b[0] > x1 || b[2] < x0 || b[1] > y1 || b[3] < y0 || !mine(s) || Lay.eff(page, s.z) < mz) { out.push(s); continue; }
    const p = s.p, n = p.length / PS; let runs = [], st = -1, any = false; for (let i = 0; i < n; i++) { const o = i * PS, del = segD(p[o], p[o + 1], ax, ay, bx, by) < R + p[o + 2] * .5; if (del) { any = true; if (st >= 0) runs.push([st, i]); st = -1; } else if (st < 0) st = i; } if (st >= 0) runs.push([st, n]);
    if (!any) { out.push(s); continue; } hit = true; if (tool.m === 'st') continue; for (const [a, z] of runs) if (z - a > 1) { const n = mkStroke(s.b, s.c, s.w, p.slice(a * PS, z * PS), s.s, s.born); if (s.z) n.z = s.z; out.push(n); }
  }
  if (hit) { live.hit = true; page.strokes = out; E.setStrokes(out); }
}
/* ---------- นิ้วปาดหมึก: เปื้อนเฉพาะหมึกที่ยังเปียก ---------- */
function smudge(x, y, t) {
  const l = live, R = tool.w / 2, now = performance.now() / 1000; let best = 0, col = 0; const L = page.strokes, mine = mineF(), mz = pics.coverAt(page, x, y, mine);
  for (let i = L.length - 1; i >= 0; i--) { const s = L[i], b = s.bb; if (!mine(s) || Lay.eff(page, s.z) < mz || s.b === B.HL || s.b === B.SMEAR || b[0] > x + R || b[2] < x - R || b[1] > y + R || b[3] < y - R) continue; const w = s.b === B.PENCIL ? .55 : s.born === undefined ? 0 : clamp(1 - (now - s.born) / DRY[s.b], 0, 1); if (w <= best) continue; for (let k = 0; k < s.p.length; k += PS * 2) if (Math.hypot(s.p[k] - x, s.p[k + 1] - y) < R) { best = w; col = s.b === B.HOLO ? 0xb58ad0 : s.c; break; } }
  const d = Math.hypot(x - l.x, y - l.y); l.x = x; l.y = y; l.load *= Math.exp(-d / 95); if (best > l.load) { if (!l.snap) l.snap = shot(); if (l.sb && l.col !== col) { const s = onTop(l.sb.finish()); page.strokes.push(s); E.append(s); l.sb = null; } l.load = best; l.col = col; }
  if (l.load > .04) { if (!l.sb) { l.sb = new StrokeBuilder(B.SMEAR, l.col, tool.w); } l.sb.pr = l.load; l.sb.sim = false; l.sb.add(x, y, l.load, t); scratch(B.SMEAR, d / 8); } else if (l.sb) { const s = onTop(l.sb.finish()); page.strokes.push(s); E.append(s); l.sb = null; }
}
const mkTape = (x, y, a, b) => ({ x, y, a: Math.abs(b - y) < 14 ? 0 : Math.atan2(b - y, a - x), len: Math.hypot(a - x, b - y), h: tool.w, pat: tool.pat, up: false });

/* ---------- บ่วงเลือก ---------- */
const obox = o => { const w = wrapText(o); return [o.x, o.y, o.x + Math.max(20, ...w.map(v => mctx.measureText(v).width)), o.y + w.length * o.size * 1.45]; };
const tcor = q => { const c = Math.cos(q.a), s = Math.sin(q.a); return [[0, -1], [q.len, -1], [q.len, 1], [0, 1]].map(([u, v]) => [q.x + u * c - v * q.h / 2 * s, q.y + u * s + v * q.h / 2 * c]); }, tmid = q => [q.x + Math.cos(q.a) * q.len / 2, q.y + Math.sin(q.a) * q.len / 2];
function pick(e) {
  const g = lasso; lasso = null; const X = g.map(p => p[0]), Y = g.map(p => p[1]), small = Math.max(Math.max(...X) - Math.min(...X), Math.max(...Y) - Math.min(...Y)) * view.s < 9;
  if (small) { // แตะ: เลือกสิ่งที่อยู่บนสุดตรงนั้น
    const [x, y] = g[0], inB = b => x > b[0] - 6 && x < b[2] + 6 && y > b[1] - 6 && y < b[3] + 6, mine = mineF(), mz = pics.coverAt(page, x, y, mine), up = q => mine(q) && Lay.eff(page, q.z) >= mz, o = page.objs.findLast(o => up(o) && inB(obox(o))); if (o) return setSel([], [o]);
    const q = page.tapes.findLast(q => { if (!up(q)) return false; const c = Math.cos(q.a), s = Math.sin(q.a), u = (x - q.x) * c + (y - q.y) * s, v = -(x - q.x) * s + (y - q.y) * c; return u > -4 && u < q.len + 4 && Math.abs(v) < q.h / 2 + 4; }); if (q) return setSel([], [], [q]);
    const m = pics.order(page.pics.filter(mine)).findLast(o => pics.hit(o, x, y)); if (m) return setSel(...riders([m])); if (clip) return pasteBar(x, y); other(page.objs.findLast(o => seen(o) && inB(obox(o))) || pics.order(page.pics.filter(seen)).findLast(o => pics.hit(o, x, y))); return;
  }
  if (g.length < 4) return; const inP = (x, y) => { let c = false; for (let i = 0, j = g.length - 1; i < g.length; j = i++) if ((g[i][1] > y) !== (g[j][1] > y) && x < (g[j][0] - g[i][0]) * (y - g[i][1]) / (g[j][1] - g[i][1]) + g[i][0]) c = !c; return c; };
  const mine = mineF(), cv = pics.covers(page).length, see = (x, y, z) => inP(x, y) && !(cv && pics.hidden(page, x, y, z, mine)), l = page.strokes.filter(s => { if (!mine(s)) return false; let k = 0, n = 0; for (let i = 0; i < s.p.length; i += PS * 3) { n++; if (see(s.p[i], s.p[i + 1], s.z)) k++; } return k > n * .55; }), o = page.objs.filter(o => { if (!mine(o)) return false; const b = obox(o); return see((b[0] + b[2]) / 2, (b[1] + b[3]) / 2, o.z); }), q = page.tapes.filter(q => mine(q) && see(...tmid(q), q.z)), m = page.pics.filter(o => mine(o) && see(o.x, o.y, o.z)), R = riders(m), mix = (a, b) => [...new Set([...a, ...b])];
  if (l.length + o.length + q.length + m.length) setSel(mix(l, R[0]), mix(o, R[1]), mix(q, R[2]), R[3]); else { const c = b => inP((b[0] + b[2]) / 2, (b[1] + b[3]) / 2); other(page.strokes.findLast(s => seen(s) && c(s.bb)) || page.objs.findLast(o => seen(o) && c(obox(o))) || page.pics.findLast(o => seen(o) && inP(o.x, o.y))); }
}
// สิ่งที่แตะหรือวงอยู่คนละเลเยอร์ บอกให้รู้ว่าอยู่ไหน
function other(q) { if (q && Lay.has(page) && Lay.at(page, q.z) !== curL()) toast($t`สิ่งนี้อยู่ใน ${Lay.name(Lay.at(page, q.z))} เลือกเลเยอร์นั้นก่อน`); }
// หยิบโน้ตหรือรูป ของที่เขียนและแปะไว้บนนั้นต้องตามมาด้วย
function riders(l) {
  const S = new Set(l), mine = mineF(), on = (x, y, z) => { for (const o of S) if (o.ov && Lay.eff(page, z) >= Lay.eff(page, o.z) && pics.hit(o, x, y)) return true; return false; };
  for (const q of pics.order(page.pics.filter(mine))) if (!S.has(q) && on(q.x, q.y, (q.z || 0) - .5)) S.add(q); if (![...S].some(o => o.ov)) return [[], [], [], [...S]];
  return [page.strokes.filter(s => { if (!mine(s)) return false; let k = 0, n = 0; for (let i = 0; i < s.p.length; i += PS * 3) { n++; if (on(s.p[i], s.p[i + 1], s.z)) k++; } return k > n * .55; }), page.objs.filter(o => { if (!mine(o)) return false; const b = obox(o); return on((b[0] + b[2]) / 2, (b[1] + b[3]) / 2, o.z); }), page.tapes.filter(q => mine(q) && on(...tmid(q), q.z)), page.pics.filter(o => S.has(o))];
}
// จัดชั้นใหม่ให้ทั้งกลุ่มขึ้นไปอยู่บนสุด โดยลำดับภายในกลุ่มเหมือนเดิม
function lifter(pcs, id) { const zs = [...new Set(pcs.map(o => o.z || 0))].sort((a, b) => a - b), b = topZ(id); return z => { let i = -1; zs.forEach((v, k) => { if (v <= (z || 0)) i = k; }); return b + i; }; }
function raise() { const f = lifter(sel.pics), top = sel.pics.length; if (sel.list.length) replaceSel(sel.list.map(s => setZ(s, f(s.z)))); for (const o of [...sel.objs, ...sel.tapes]) o.z = f(o.z); for (const o of sel.pics) { o.z = f(o.z); o.ov = 1; } return top; }
// ที่เลือกไว้: เส้น ข้อความ เทป และรูป
function setSel(list, objs = [], tapes = [], pcs = []) { sel = { list, objs, tapes, pics: pcs }; bounds(); relay(); showSel(); need(); }
function bounds() { const P = [...sel.tapes.flatMap(tcor), ...sel.pics.flatMap(pics.corners)], B4 = [...sel.list.map(s => s.bb), ...sel.objs.map(obox), ...P.map(([x, y]) => [x, y, x, y])]; sel.bb = B4.reduce((b, s) => [Math.min(b[0], s[0]), Math.min(b[1], s[1]), Math.max(b[2], s[2]), Math.max(b[3], s[3])], [1e9, 1e9, -1e9, -1e9]); }
function replaceSel(l) { if (!l.length) return; const m = new Map(sel.list.map((s, i) => [s, l[i]])); page.strokes = page.strokes.map(s => m.get(s) || s); sel.list = l; E.setStrokes(page.strokes); }
function clearSel() { if (lift) { lift = null; E.setLift(null); drawTapes(); refreshBg(); } const was = sel; sel = null; lasso = null; $('selbar').hidden = true; if (was && was.objs.length) relay(); }

/* ย้าย ย่อ ขยาย หมุน: คิดจากสภาพตอนเริ่มลากเสมอ จึงไม่คลาดสะสม */
const box4 = () => { const b = sel.bb, d = 8 / view.s; return [b[0] - d, b[1] - d, b[2] + d, b[3] + d]; };
const grips = b => [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]], spin = b => [(b[0] + b[2]) / 2, b[3] + 30 / view.s];
// ของตกแต่งที่ยืดได้ (กรอบ ป้าย เส้น) มีที่จับกลางด้านเพิ่ม มุมและลายไม่บิดตาม  ด้าน: 0 ขวา 1 ล่าง 2 ซ้าย 3 บน
const pullable = () => { const o = sel && sel.pics.length === 1 && sel.pics[0], d = o && Deco.info(o.im); return d && d.ax ? o : null; };
function sides(o) { const ax = Deco.info(o.im).ax, c = Math.cos(o.a), s = Math.sin(o.a), far = 24 / view.s, d = 8 / view.s, dx = d + (o.h * view.s < 56 && ax !== 'y' ? far : 0), dy = d + (o.w * view.s < 56 && ax !== 'x' ? far : 0), at = (i, u, v) => [i, [o.x + u * c - v * s, o.y + u * s + v * c]]; return [...(ax !== 'y' ? [at(0, o.w / 2 + dx, 0), at(2, -o.w / 2 - dx, 0)] : []), ...(ax !== 'x' ? [at(1, 0, o.h / 2 + dy), at(3, 0, -o.h / 2 - dy)] : [])]; }
function pull(l, x, y) {
  const o = sel.pics[0], q = l.base.g[0], ax = Deco.info(o.im).ax, i = +l.how[1], c = Math.cos(q.a), s = Math.sin(q.a), X = x - l.x, Y = y - l.y, m = i & 1 ? -X * s + Y * c : X * c + Y * s, sg = i < 2 ? 1 : -1, k = i & 1 ? 'h' : 'w', least = ax === 'x' ? q.h * 1.2 : ax === 'y' ? q.w * 1.2 : 36, v = clamp(q[k] + m * sg, Math.min(q[k], Math.max(24, least)), Math.max(q[k], 1400)), d = (v - q[k]) / 2 * sg, rd = n => Math.round(n * 100) / 100;
  if (!l.up) { l.up = 1; if (l.base.s.length) replaceSel(l.base.s); } o[k] = rd(v); o.x = rd(q.x + (i & 1 ? -s : c) * d); o.y = rd(q.y + (i & 1 ? c : s) * d); bounds(); l.base.bb = sel.bb; drawTapes(); if (!l.raf) l.raf = requestAnimationFrame(() => { l.raf = 0; if (live !== l || !lift) return; const m = pics.liftMap(sel.pics, 1100); E.swapLift(m.c, m.box); need(); });
}
function hitSel(cx, cy, R) {
  const b = box4(), near = ([x, y]) => Math.hypot(x * view.s + view.x - cx, y * view.s + view.y - cy), g = grips(b).map(near), so = pullable(), sd = so ? sides(so).map(q => [q[0], near(q[1])]).sort((a, b) => a[1] - b[1])[0] : null, i = g.indexOf(Math.min(...g)), small = Math.min(b[2] - b[0], b[3] - b[1]) * view.s, [x, y] = toPage(cx, cy);
  if (sd && sd[1] < Math.min(R, Math.max(13, small * .4)) && sd[1] <= Math.min(near(spin(b)), ...g)) return 'e' + sd[0]; if (near(spin(b)) < R) return 'spin'; if (g[i] < Math.min(R, Math.max(11, small * .4))) return 'c' + i; return x > b[0] && x < b[2] && y > b[1] && y < b[3] ? 'move' : null;
}
function mapper(T) { const c = Math.cos(T.th) * T.k, s = Math.sin(T.th) * T.k; return (x, y) => [T.cx + (x - T.cx) * c - (y - T.cy) * s + T.dx, T.cy + (x - T.cx) * s + (y - T.cy) * c + T.dy]; }
function xform(b, T) {
  const f = mapper(T), rd = v => Math.round(v * 100) / 100; if (b.s.length) replaceSel(b.s.map(s => mapStroke(s, f, T.k)));
  sel.objs.forEach((o, i) => { const q = b.o[i], m = b.ob[i], [x, y] = f((m[0] + m[2]) / 2, (m[1] + m[3]) / 2); o.size = rd(q.size * T.k); o.x = rd(x - (m[2] - m[0]) / 2 * T.k); o.y = rd(y - (m[3] - m[1]) / 2 * T.k); });
  sel.tapes.forEach((o, i) => { const q = b.t[i], [x, y] = f(q.x, q.y); Object.assign(o, { x: rd(x), y: rd(y), a: q.a + T.th, len: rd(q.len * T.k), h: rd(q.h * T.k) }); });
  sel.pics.forEach((o, i) => { const q = b.g[i], [x, y] = f(q.x, q.y); Object.assign(o, { x: rd(x), y: rd(y), a: +(q.a + T.th).toFixed(4), w: rd(q.w * T.k), h: rd(q.h * T.k) }); });
  if (sel.objs.length || sel.tapes.length || sel.pics.length) drawTapes();
}
function moveXf(x, y, e) {
  const l = live; if (l.gap) { if (l.gap.none) return; x = l.x; const d = y - l.y; l.gap.full = d > l.gap.hi + 6; y = l.y + clamp(d, l.gap.lo, l.gap.hi); }
  if (!l.base) {
    if (Math.hypot(e.clientX - l.sx, e.clientY - l.sy) < 4) return; mark(); const cp = a => a.map(o => ({ ...o })); l.base = { s: sel.list, o: cp(sel.objs), ob: sel.objs.map(obox), t: cp(sel.tapes), g: cp(sel.pics), bb: sel.bb };
    // ยกขึ้นจากกระดาษ: รูปกลายเป็นชั้นลอยบน GPU ลายมือที่อยู่บนรูปลอยตามไปด้วย ชั้นจริงคืนให้ตอนวาง
    if (sel.pics.length) { const lo = pics.order(sel.pics)[0].z || 0, y = Lay.at(page, lo), z = topZ(y.id), m = pics.liftMap(sel.pics); lift = { set: new Set(sel.pics), zs: sel.list.map(s => s.z || 0) }; l.base.s = sel.list.map(s => Lay.at(page, s.z) === y && Lay.eff(page, s.z) >= Lay.eff(page, lo) ? setZ(s, z) : s); refreshBg(); E.setLift(m.c, m.box, Lay.gz(page, z), pics.above(page, Lay.rank(page, lo), lift.set, low)); }
  }
  if (l.how[0] === 'e') return pull(l, x, y);
  const b = l.base.bb, cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, T = l.T = { k: 1, th: 0, cx, cy, dx: 0, dy: 0 };
  if (l.how === 'move') { T.dx = clamp(x - l.x, 10 - cx, PW - 10 - cx); T.dy = clamp(y - l.y, 10 - cy, PH - 10 - cy); }
  else if (l.how === 'spin') { let a = Math.atan2(y - cy, x - cx) - Math.atan2(l.y - cy, l.x - cx); a = Math.atan2(Math.sin(a), Math.cos(a)); const one = sel.pics.length === 1 && !sel.list.length && !sel.objs.length && !sel.tapes.length, a0 = one ? l.base.g[0].a : 0, q = Math.round((a + a0) / (Math.PI / 12)) * Math.PI / 12 - a0; T.th = Math.abs(a - q) < .05 ? q : a; }
  else { const i = +l.how[1], g = grips(b), [ax, ay] = g[(i + 2) % 4], [hx, hy] = g[i], vx = hx - ax, vy = hy - ay, big = Math.max(vx * vx + vy * vy, 1); T.cx = ax; T.cy = ay; T.k = clamp(1 + ((x - l.x) * vx + (y - l.y) * vy) / big, Math.min(1, 24 / Math.sqrt(big)), Math.max(1, 2400 / Math.sqrt(big))); }
  xform(l.base, T); if (E.lift) { const c = Math.cos(T.th) / T.k, s = Math.sin(T.th) / T.k, X = T.cx + T.dx, Y = T.cy + T.dy; E.lift.m = [c, s, T.cx - c * X - s * Y, T.cy - c * Y + s * X]; E.dirty = true; }
}
function drop(l) {
  if (lift) { const zs = lift.zs; if (sel.list.length) replaceSel(sel.list.map((s, i) => setZ(s, zs[i]))); lift = null; E.setLift(null); }
  if (l && l.how === 'move' && sel.pics.length && !(l.gap && Lay.has(page)) && covers2(l.base)) raise(); bounds(); if (sel.pics.length) { drawTapes(); refreshBg(); }
}
// วางโน้ตลงบนของที่เดิมไม่ได้ทับกัน แปลว่าตั้งใจแปะทับ จึงขยับขึ้นมาอยู่บนสุดเหมือนกระดาษจริง
function covers2(b) {
  const mine = new Set([...sel.list, ...sel.objs, ...sel.tapes, ...sel.pics]), same = mineF();
  return sel.pics.some((o, i) => { const w = b.g[i], z = o.z || 0, now = (x, y) => pics.hit(o, x, y), was = (x, y) => pics.hit(w, x, y), r = Math.hypot(o.w, o.h) / 2 + 30; if (!o.ov) return false;
    for (const s of page.strokes) { if (mine.has(s) || !same(s) || (s.z || 0) < z || s.bb[0] > o.x + r || s.bb[2] < o.x - r || s.bb[1] > o.y + r || s.bb[3] < o.y - r) continue; let n = false, p = false; for (let i = 0; i < s.p.length; i += PS * 2) { n = n || now(s.p[i], s.p[i + 1]); p = p || was(s.p[i], s.p[i + 1]); } if (n && !p) return true; }
    const at = [...page.objs.map(q => { const b = obox(q); return [q, (b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; }), ...page.tapes.map(q => [q, ...tmid(q)]), ...page.pics.map(q => [q, q.x, q.y])]; return at.some(([q, x, y]) => !mine.has(q) && same(q) && (q.z || 0) >= z && now(x, y) && !was(x, y)); });
}

/* คัดลอก วาง ทำสำเนา ใช้ข้ามหน้าและข้ามสมุดได้ */
let clip = null;
const grabSel = () => ({ s: sel.list, o: sel.objs.map(o => ({ ...o })), t: sel.tapes.map(o => ({ ...o })), g: sel.pics.map(o => ({ ...o })), bb: sel.bb });
function copySel(cut) { if (!sel) return; clip = { ...grabSel(), key: uid(), pid: page.id, n: cut ? -1 : 0 }; try { document.execCommand('copy'); } catch (e) {} if (cut) killSel(); toast(cut ? $t('ตัดแล้ว เปิดหน้าไหนก็วางได้') : $t('คัดลอกแล้ว เปิดหน้าไหนก็วางได้')); }
function killSel() { mark(); const d = new Set([...sel.list, ...sel.objs, ...sel.tapes, ...sel.pics]), f = l => l.filter(x => !d.has(x)); page.strokes = f(page.strokes); page.objs = f(page.objs); page.tapes = f(page.tapes); page.pics = f(page.pics); clearSel(); sync(); touch(); }
function place(c, dx, dy) {
  if (held()) return; if (tool.id !== 'lasso') setTool('lasso'); clearSel(); mark(); const f = lifter(c.g), mv = o => ({ ...o, id: uid(), x: o.x + dx, y: o.y + dy, z: f(o.z) }), s = c.s.map(q => setZ(mapStroke(q, (x, y) => [x + dx, y + dy]), f(q.z))), o = c.o.map(mv), t = c.t.map(mv), g = pics.order(c.g).map(q => ({ ...mv(q), ov: 1 }));
  page.strokes = [...page.strokes, ...s]; page.objs = [...page.objs, ...o]; page.tapes = [...page.tapes, ...t]; page.pics = [...page.pics, ...g]; sync(); setSel(s, o, t, g); touch();
}
function paste(x, y) { if (!clip || rep || ply || flip || live || queue.length) return; const b = clip.bb, cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2; if (x !== undefined) return place(clip, x - cx, y - cy); if (clip.pid !== page.id) { clip.pid = page.id; clip.n = -1; } const d = ++clip.n * 24; place(clip, d, d); }
function pasteBar(x, y) { const b = $('selbar'), k = el('button', 'tb', $t('วาง')); k.onclick = () => { b.hidden = true; paste(x, y); }; b.replaceChildren(k); b.hidden = false; b.style.left = clamp(x * view.s + view.x, 50, E.w - 50) + 'px'; b.style.top = barY(y * view.s + view.y - 14, y * view.s + view.y + 14) + 'px'; }

function showSel() {
  const b = $('selbar'); if (!sel) { b.hidden = true; return; } b.hidden = false; b.replaceChildren(); const add = (n, f) => { const x = el('button', 'tb', n); x.onclick = () => f(x); b.append(x); return x; }, s0 = sel;
  if (sel.list.length || sel.objs.length) [0x26262b, 0xd6455d, 0x3565e0, 0xd9a13a].forEach(c => { const x = el('button', 'sw'), i = el('i'); i.style.background = c === 0xd9a13a ? 'linear-gradient(135deg,#d9a13a,#fff 50%,#d9a13a 64%)' : hex(c); x.ariaLabel = $t('เปลี่ยนสี'); x.append(i); x.onclick = () => { mark(); replaceSel(sel.list.map(s => ({ ...s, c, b: c === 0xd9a13a && s.b !== B.HL ? B.METAL : s.b, _g: null }))); sel.objs.forEach(o => o.c = c); drawTapes(); showSel(); touch(); need(); }; b.append(x); });
  const ph = sel.pics.filter(o => !noFile(o)), nt = sel.pics.filter(isNote), dc = sel.pics.filter(o => { const d = Deco.info(o.im); return d && !d.fix; }), set = (l, f) => { mark(); l.forEach(f); bounds(); sync(); showSel(); touch(); };
  if (ph.length) add($t('กรอบรูป'), x => openPop(x, () => { H($t('กรอบรูป')); const g = el('div', 'g'); FRAMES.forEach((n, i) => { const k = el('button', 'tb' + (ph.every(o => o.st === i) ? ' on' : ''), n); k.onclick = () => { closePop(); set(ph, o => o.st = i); }; g.append(k); }); pop.append(g); }, true));
  if (ph.length === 1 && sel.pics.length === 1 && !sel.list.length && !sel.objs.length && !sel.tapes.length) { if (Cut.can) add($t('ลบพื้นหลัง'), () => photo.auto(ph[0])).id = 'selCut'; add($t('แต่งรูป'), () => photo.open(ph[0])).id = 'selPh'; add($t('ทำเป็นพื้นหลัง'), x => openPop(x, () => { H($t('ใช้รูปนี้เป็นพื้นหลังของหน้า')); for (const [n, k] of [[$t('ขยายให้เต็มหน้า'), 0], [$t('อยู่ตรงที่วางไว้'), 1]]) li(n, '', () => { closePop(); if (held()) return; clearSel(); back.from(ph[0], k); }).dataset.k = k; }, true)).id = 'selBk'; }
  if (dc.length) add($t('สีของตกแต่ง'), x => openPop(x, () => { const f = () => { pop.replaceChildren(); H($t('สีของตกแต่ง')); const c = new Set(dc.map(o => Deco.read(o.im)[1])); pop.append(deco.colors(c.size === 1 ? [...c][0] : '', c => { if (sel !== s0) return closePop(); set(dc, o => o.im = Deco.make(Deco.read(o.im)[0], c)); f(); })); }; f(); }, true)).id = 'selDc';
  if (nt.length) add($t('สีโน้ต'), x => openPop(x, () => { H($t('สีโน้ตแปะ')); pop.append(noteRow(i => { closePop(); set(nt, o => o.im = 'n' + i); })); }, true));
  if (sel.pics.length) add($t('ลำดับ'), x => openPop(x, () => { li($t('ไว้บนสุด'), '', () => { closePop(); mark(); raise(); bounds(); sync(); showSel(); touch(); }); li($t('ไว้ล่างสุด'), '', () => { closePop(); let z = Math.min(...page.pics.filter(mineF()).map(o => o.z || 0)) - sel.pics.length; set(pics.order(sel.pics), o => o.z = z++); }); }, true));
  if (study && study.can && sel.list.some(s => s.b !== B.HL)) add($t('เป็นตัวพิมพ์'), async x => { x.textContent = $t('กำลังอ่าน'); x.disabled = true; await inkToText(s0); if (sel === s0) showSel(); });
  if (sel.objs.length === 1 && !sel.list.length && !sel.pics.length && !sel.tapes.length) add($t('เป็นลายมือ'), async x => { x.disabled = true; await textToHand(s0.objs[0]); });
  if (sel.list.filter(s => s.b !== B.HL && s.b !== B.SMEAR).length > 5) add($t('จัดให้เรียบ'), neaten);
  if (Lay.all(page).length > 1) add($t('ย้ายเลเยอร์'), x => lays.pick(x, toLayer)).id = 'selLay';
  add($t('คัดลอก'), () => copySel()); add($t('ตัด'), () => copySel(true)); add($t('ทำสำเนา'), () => place(grabSel(), 24, 24)); add($t('เก็บเป็นสติกเกอร์'), () => { side.keep(grabSel()); clearSel(); need(); }); add($t('ลบ'), killSel); placeSel();
}
// ให้ Claude อ่านเฉพาะเส้นที่เลือก แล้ววางข้อความพิมพ์แทนที่เดิม กดเลิกทำเพื่อเอาลายมือคืนได้
async function inkToText(s) {
  const p = page, l = s.list.filter(q => q.b !== B.HL && q.b !== B.SMEAR), b = l.reduce((b, q) => [Math.min(b[0], q.bb[0]), Math.min(b[1], q.bb[1]), Math.max(b[2], q.bb[2]), Math.max(b[3], q.bb[3])], [1e9, 1e9, -1e9, -1e9]), dark = (PAPERS[p.paper] || {}).dark;
  const full = shotPage({ id: 'x', strokes: l, objs: [], tapes: [], pics: [], paper: dark ? 'black' : 'white', rule: 0 }, 2000, true), k = full.width / PW, x0 = Math.max(0, b[0] - 24), y0 = Math.max(0, b[1] - 24), w = Math.min(PW, b[2] + 24) - x0, h = Math.min(PH, b[3] + 24) - y0, z = Math.min(1, 1500 / (Math.max(w, h) * k)), c = document.createElement('canvas'); c.width = Math.max(1, w * k * z); c.height = Math.max(1, h * k * z); c.getContext('2d').drawImage(full, x0 * k, y0 * k, w * k, h * k, 0, 0, c.width, c.height);
  const r = await study.type(await new Promise(q => c.toBlob(q, 'image/jpeg', .9))); if (r.err) { toast(r.err); return; } if (page !== p || sel !== s || live) { toast($t('ที่เลือกไว้เปลี่ยนไปแล้ว ลองเลือกใหม่อีกครั้ง')); return; }
  mark(); const n = r.t.split('\n').length, o = { id: uid(), x: Math.round(Math.min(b[0], PW - 120)), y: Math.round(b[1]), txt: r.t, size: Math.round(clamp((b[3] - b[1]) / n / 1.45, 18, 64)), c: l[0].b === B.HOLO ? 0x8a5bd1 : l[0].c, z: Math.max(...l.map(q => q.z || 0)) }, gone = new Set(l); page.strokes = page.strokes.filter(q => !gone.has(q)); page.objs = [...page.objs, o]; clearSel(); sync(); touch(); setSel([], [o]); toast($t('แปลงแล้ว กดเลิกทำเพื่อเอาลายมือคืนได้'));
}
function placeSel() { if (!sel || $('selbar').hidden) return; const b = $('selbar'), w = b.offsetWidth / 2; b.style.left = clamp((sel.bb[0] + sel.bb[2]) / 2 * view.s + view.x, w + 8, Math.max(w + 8, E.w - w - 8)) + 'px'; b.style.top = barY(sel.bb[1] * view.s + view.y - 22, sel.bb[3] * view.s + view.y + 58) + 'px'; }
// แถบคำสั่งอยู่เหนือสิ่งที่เลือก ถ้าไม่มีที่ให้ลงไปอยู่ข้างล่างแทน จะได้ไม่บัง
function barY(a, z) { const h = $('selbar').offsetHeight || 48, d = $('dock'), up = d.offsetTop < E.h / 2, lo = (up ? d.offsetTop + d.offsetHeight : 52) + h + 6, hi = (up ? E.h : d.offsetTop) - 70; return a >= lo ? Math.min(a, hi) : z + h <= hi ? Math.max(z + h, lo) : lo; }

/* ---------- รูปและโน้ตแปะ ---------- */
const noteRow = f => { const g = el('div', 'g'); NOTES.forEach((c, i) => { const b = el('button', 'nt'); b.type = 'button'; b.style.background = c === 'scrap' ? 'repeating-linear-gradient(#0000 0 8px,#9fc0e4 8px 9px),#fbf8ef' : c; b.title = b.ariaLabel = c === 'scrap' ? $t('กระดาษฉีก') : $t('โน้ตแปะสีที่ ') + (i + 1); b.onclick = () => f(i); g.append(b); }); return g; };
const midView = () => { const [x0, y0] = toPage(0, 120), [x1, y1] = toPage(E.w, E.h - 80); return [clamp((Math.max(0, x0) + Math.min(PW, x1)) / 2, 60, PW - 60), clamp((Math.max(0, y0) + Math.min(PH, y1)) / 2, 60, PH - 60)]; };
function putPics(l, t = []) { if (held()) return; setTool('lasso'); clearSel(); mark(); page.pics = [...page.pics, ...l]; if (t.length) page.objs = [...page.objs, ...t]; sync(); setSel([], t, [], l); touch(); audio(); whoosh(2400, 900, .22, .16); }
function addNote(i) { const [x, y] = midView(), s = i === 4 ? [380, 250] : [250, 250]; putPics([{ id: uid(), im: 'n' + i, x: Math.round(x), y: Math.round(y), w: s[0], h: s[1], a: +((Math.random() - .5) * .07).toFixed(4), st: 0, z: topZ(), ov: 1 }]); }
// วางของตกแต่ง fit = กรอบของสิ่งที่เลือกไว้ กรอบและวงกลมจะครอบให้พอดี เส้นและป้ายไม่ใหญ่เกินที่มองเห็น
function addDeco(im, fit) {
  const d = Deco.info(im), [x, y] = midView(), k = clamp(Math.min(E.w * .72 / view.s / d.w, E.h * .5 / view.s / d.h), .3, 1), o = { id: uid(), im, x: Math.round(x), y: Math.round(y), w: Math.round(d.w * k), h: Math.round(d.h * k), a: 0, st: 0, z: topZ(), ov: 1 };
  if (fit && (d.cat === 'frame' || im.startsWith('d-circle-'))) { const m = d.cat === 'frame' ? 46 : 26; o.x = Math.round((fit[0] + fit[2]) / 2); o.y = Math.round((fit[1] + fit[3]) / 2); o.w = Math.round(clamp(fit[2] - fit[0] + m * 2, 80, 1400)); o.h = Math.round(clamp(fit[3] - fit[1] + m * 2, 60, 1500)); } putPics([o]);
}
async function addPics(files, at) {
  const p = page, out = [], [mx, my] = at || midView(); let bad = 0; if (files.length > 1 || files[0].size > 2e6) toast($t('กำลังวางรูป'));
  for (const f of files.slice(0, 12)) try { const q = await pics.add(f), k = Math.min(1, 440 / Math.max(q.w, q.h)), n = out.length; out.push({ id: uid(), im: q.im, x: Math.round(clamp(mx + n * 34, 40, PW - 40)), y: Math.round(clamp(my + n * 34, 40, PH - 40)), w: Math.round(q.w * k), h: Math.round(q.h * k), a: 0, st: 0, z: topZ() + n, ov: 1 }); } catch (e) { console.warn('pic', e); bad++; }
  if (bad) toast(out.length ? $t`เปิดรูปไม่ได้ ${bad} รูป` : $t('เปิดรูปนี้ไม่ได้ ลองใช้ไฟล์ JPG หรือ PNG')); if (!out.length) return; for (let i = 0; i < 40 && (live || flip); i++) await nap(100); if (page !== p) { toast($t('เปลี่ยนหน้าไปก่อน จึงยังไม่ได้วางรูป')); return; } putPics(out);
}
// รูปประกอบการเรียน cr = ข้อความเครดิตที่วางไว้ใต้รูป
async function addStudyPic(f, cr) {
  const p = page, q = await pics.add(f), [mx, my] = midView(), k = Math.min(620 / q.w, 560 / q.h), w = Math.round(q.w * k), h = Math.round(q.h * k), x = Math.round(clamp(mx, w / 2 + 16, PW - w / 2 - 16)), y = Math.round(clamp(my, h / 2 + 16, PH - h / 2 - 40)), z = topZ(); for (let i = 0; i < 40 && (live || flip); i++) await nap(100); if (page !== p) return toast($t('เปลี่ยนหน้าไปก่อน จึงยังไม่ได้วางรูป'));
  putPics([{ id: uid(), im: q.im, x, y, w, h, a: 0, st: 0, z, ov: 1 }], cr ? [{ id: uid(), x: Math.max(16, x - Math.round(w / 2)), y: y + Math.round(h / 2) + 4, txt: cr.slice(0, 170), size: 13, c: 0x6b6b75, z: z + 1 }] : []);
}
// รูปที่แต่งเสร็จแทนที่รูปเดิมบนหน้า กดเลิกทำได้รูปเดิมคืน
function swapPic(pid, id, q) {
  const o = page.id === pid && page.pics.find(o => o.id === id); if (!o) return toast($t('รูปนี้ไม่อยู่บนหน้าแล้ว จึงยังไม่ได้เปลี่ยน')); if (o.bk) return back.swap(o, q); if (seen(o) && Lay.at(page, o.z).lock) return void held();
  mark(); const n = { ...o, im: q.im, w: q.w, h: q.h, x: Math.round(clamp(o.x + (q.dx || 0), 0, PW)), y: Math.round(clamp(o.y + (q.dy || 0), 0, PH)) }; delete n.u; page.pics = page.pics.map(p => p === o ? n : p); clearSel(); setTool('lasso'); sync(); setSel([], [], [], [n]); touch();
}
async function addSnip(blob, w, h) { const p = page, q = await pics.add(blob), [x, y] = midView(); for (let i = 0; i < 40 && (live || flip); i++) await nap(100); if (page !== p) return; putPics([{ id: uid(), im: q.im, x: Math.round(clamp(x, w / 2 + 10, PW - w / 2 - 10)), y: Math.round(clamp(y, h / 2 + 10, PH - h / 2 - 10)), w: Math.round(w), h: Math.round(h), a: 0, st: 0, z: topZ(), ov: 1 }]); }
const usable = () => book && !$('hw') && !$('pz') && !$('pe') && !$('kt') && !$('dc') && $('rst').hidden && $('shelf').hidden && $('pages').hidden && $('sheet').hidden && $('rev').hidden && !rep && !ply && !flip && !queue.length;
addEventListener('copy', e => { if (sel && clip && !(e.target.closest && e.target.closest('input,textarea,[contenteditable]'))) { e.preventDefault(); e.clipboardData.setData('text/plain', 'muek:' + clip.key); } });
addEventListener('paste', e => {
  if (!usable() || e.target.closest && e.target.closest('input,textarea,[contenteditable]')) return; const d = e.clipboardData, f = [...d.files].filter(q => q.type.startsWith('image/')), s = d.getData('text/plain'); if (reading) setRead(false);
  if (f.length) { e.preventDefault(); addPics(f); } else if (clip && (!s || s === 'muek:' + clip.key)) { e.preventDefault(); paste(); }
  else if (s.trim() && !s.startsWith('muek:')) { e.preventDefault(); if (held()) return; const [x, y] = midView(), o = { id: uid(), x: Math.round(Math.max(40, x - 260)), y: Math.round(y - 60), txt: s.trim().slice(0, 4000), size: T.text.w, c: T.text.c, z: inkZ() }; setTool('lasso'); clearSel(); mark(); page.objs = [...page.objs, o]; sync(); setSel([], [o]); touch(); }
});
stage.addEventListener('dragover', e => { if ([...e.dataTransfer.types].includes('Files')) e.preventDefault(); });
stage.addEventListener('drop', e => { e.preventDefault(); if (!usable()) return; const f = [...e.dataTransfer.files], im = f.filter(q => q.type.startsWith('image/')), pdf = f.filter(isPdf); if (im.length) { const [x, y] = toPage(e.clientX, e.clientY); addPics(im, [clamp(x, 40, PW - 40), clamp(y, 40, PH - 40)]); } else if (pdf.length) importFiles(pdf, false); });
$('shelf').addEventListener('dragover', e => { if ([...e.dataTransfer.types].includes('Files')) e.preventDefault(); }); $('shelf').addEventListener('drop', e => { e.preventDefault(); const f = [...e.dataTransfer.files]; if (f.length) take(f); });
function drawOverlay() {
  ox.clearRect(0, 0, E.w, E.h); const S = (x, y) => [x * view.s + view.x, y * view.s + view.y];
  const dash = (f) => { ox.lineWidth = 2; ox.setLineDash([]); ox.strokeStyle = '#fff'; f(); ox.stroke(); ox.setLineDash([7, 6]); ox.strokeStyle = '#3565e0'; ox.stroke(); };
  if (ply && ply.ghost) { ox.save(); ox.transform(view.s, 0, 0, view.s, view.x, view.y); ox.lineCap = ox.lineJoin = 'round'; ox.setLineDash([]); ox.lineWidth = 2.4; ox.globalAlpha = .2; ox.strokeStyle = (PAPERS[page.paper] || {}).dark ? '#fff' : '#25304d'; ox.stroke(ply.ghost); ox.restore(); }
  if (glow && glow.id === page.id && !rep) { ox.save(); ox.setLineDash([]); ox.lineWidth = 2; ox.fillStyle = 'rgba(255,196,0,.22)'; ox.strokeStyle = '#e09a00'; for (const b of glow.bb) { const p = S(b[0] - 7, b[1] - 6), q = S(b[2] + 7, b[3] + 6); ox.beginPath(); ox.roundRect(p[0], p[1], q[0] - p[0], q[1] - p[1], 7); ox.fill(); ox.stroke(); } ox.restore(); }
  if (reading && page && page.links && !rep && !flip) { ox.save(); ox.setLineDash([]); ox.lineWidth = 1.2; ox.strokeStyle = 'rgba(53,101,224,.38)'; for (const l of page.links) { const [a, b] = S(l[0], l[1]); ox.beginPath(); ox.roundRect(a, b, l[2] * view.s, l[3] * view.s, 4); ox.stroke(); } ox.restore(); }
  const ct = hand && page && !flip && !rep && hand.caret(); if (ct && !ct.off) { const [x, y] = S(ct.x, ct.y), h = ct.h * view.s; ox.save(); ox.setLineDash([]); ox.strokeStyle = '#3565e0'; ox.lineCap = 'round'; ox.globalAlpha = .35; ox.lineWidth = 1.5; ox.beginPath(); ox.moveTo(x, y + 3); ox.lineTo(S(ct.x1, 0)[0], y + 3); ox.stroke(); if (!ct.on) { ox.globalAlpha = 1; ox.lineWidth = 2.5; ox.beginPath(); ox.moveTo(x, y + 2); ox.lineTo(x, y - Math.max(14, h * 1.35)); ox.stroke(); ox.fillStyle = '#3565e0'; ox.beginPath(); ox.arc(x, y + 3, 4, 0, 7); ox.fill(); } ox.restore(); }
  if (beam.length || tool.id === 'laser') drawBeam(S);
  if (live && live.gap) { const y0 = S(0, live.gap.y)[1], y1 = S(0, live.gap.y + (live.T ? live.T.dy : 0))[1], a = S(0, 0)[0], z = S(PW, 0)[0]; ox.save(); ox.setLineDash([]); ox.fillStyle = 'rgba(53,101,224,.13)'; ox.fillRect(a, Math.min(y0, y1), z - a, Math.abs(y1 - y0)); ox.strokeStyle = '#3565e0'; ox.lineWidth = 2; ox.beginPath(); for (const y of [y0, y1]) { ox.moveTo(a, y); ox.lineTo(z, y); } ox.stroke(); ox.restore(); return; }
  if (lasso) dash(() => { ox.beginPath(); lasso.forEach((p, i) => ox[i ? 'lineTo' : 'moveTo'](...S(...p))); });
  if (sel) {
    const xf = live && live.k === 'xf' && live.base, d = 8 / view.s, b = xf ? [xf.bb[0] - d, xf.bb[1] - d, xf.bb[2] + d, xf.bb[3] + d] : box4(), f = xf && live.T ? mapper(live.T) : (x, y) => [x, y], g = grips(b).map(p => S(...f(...p)));
    dash(() => { ox.beginPath(); g.forEach((p, i) => ox[i ? 'lineTo' : 'moveTo'](...p)); ox.closePath(); });
    if (!xf) { ox.setLineDash([]); const r = S(...spin(b)); ox.strokeStyle = '#3565e0'; ox.lineWidth = 1.5; ox.beginPath(); ox.moveTo(r[0], g[2][1]); ox.lineTo(...r); ox.stroke(); ox.lineWidth = 2; ox.fillStyle = '#fff'; for (const [x, y] of g) { ox.beginPath(); ox.arc(x, y, 6, 0, 7); ox.fill(); ox.stroke(); } const so = pullable(); if (so) { ox.fillStyle = '#3565e0'; ox.strokeStyle = '#fff'; for (const [i, p] of sides(so)) { const [x, y] = S(...p); ox.save(); ox.translate(x, y); ox.rotate(so.a + (i & 1 ? Math.PI / 2 : 0)); ox.beginPath(); ox.roundRect(-4.5, -11, 9, 22, 4.5); ox.fill(); ox.stroke(); ox.restore(); } ox.fillStyle = '#fff'; ox.strokeStyle = '#3565e0'; } ox.beginPath(); ox.arc(r[0], r[1], 9, 0, 7); ox.fill(); ox.stroke(); ox.lineWidth = 1.6; ox.beginPath(); ox.arc(r[0], r[1], 4, -2.4, 2.2); ox.stroke(); }
  }
  if (hover && !pan && !rep && !reading && (tool.id === 'erase' || tool.id === 'smudge')) dash(() => { ox.beginPath(); ox.arc(hover[0], hover[1], tool.w / 2 * view.s, 0, 7); });
}

/* ---------- ไม้บรรทัด ---------- */
const rl = $('ruler'); function placeRuler() { rl.style.transform = `translate(${ruler.x}px,${ruler.y}px) rotate(${ruler.a}rad)`; let d = Math.round(-ruler.a * 180 / Math.PI) % 180; if (d < 0) d += 180; $('rdeg').textContent = d + '°'; $('rdeg').style.transform = `translate(-50%,-50%) rotate(${-ruler.a}rad)`; }
function snapEdge(x, y) { if (rl.hidden) return null; const c = Math.cos(ruler.a), s = Math.sin(ruler.a), dx = x - ruler.x, dy = y - ruler.y, u = dx * c + dy * s, v = -dx * s + dy * c; if (Math.abs(u) > rl.offsetWidth / 2 + 10) return null; const side = Math.sign(v) || 1; return Math.abs(Math.abs(v) - 37) < 30 ? { c, s, v: side * (38 + tool.w * view.s / 2) } : null; }
function onEdge(q, x, y) { const u = (x - ruler.x) * q.c + (y - ruler.y) * q.s; return [ruler.x + u * q.c - q.v * q.s, ruler.y + u * q.s + q.v * q.c]; }
rl.onpointerdown = e => {
  e.stopPropagation(); const rot = e.target.id === 'rrot', v = -(e.clientX - ruler.x) * Math.sin(ruler.a) + (e.clientY - ruler.y) * Math.cos(ruler.a);
  if (!rot && Math.abs(v) > 27 && tool.b !== undefined && e.pointerType !== 'touch') { P.set(e.pointerId, { x: e.clientX, y: e.clientY, type: e.pointerType }); stage.setPointerCapture(e.pointerId); audio(); begin(e, ...toPage(e.clientX, e.clientY)); return; }
  rl.setPointerCapture(e.pointerId); const o = { x: e.clientX - ruler.x, y: e.clientY - ruler.y };
  rl.onpointermove = m => { if (rot) { let a = Math.atan2(m.clientY - ruler.y, m.clientX - ruler.x); const k = Math.round(a / (Math.PI / 12)) * Math.PI / 12; ruler.a = Math.abs(a - k) < .03 ? k : a; } else { ruler.x = m.clientX - o.x; ruler.y = m.clientY - o.y; } placeRuler(); }; rl.onpointerup = rl.onpointercancel = () => rl.onpointermove = null;
};
rl.addEventListener('wheel', e => { e.preventDefault(); e.stopPropagation(); ruler.a += Math.sign(e.deltaY) * Math.PI / 180; placeRuler(); }, { passive: false });
function toggleRuler() { rl.hidden = !rl.hidden; $('bRuler').classList.toggle('on', !rl.hidden); ruler.x = E.w / 2; ruler.y = E.h * .5; placeRuler(); }

/* ---------- ย้อนดูการเขียน ---------- */
function startReplay() { hand.close();
  stopPly();  const vis = page.strokes.filter(seen); if (rep || flip || !vis.length) { if (!vis.length) toast($t('หน้านี้ยังไม่มีลายมือให้ย้อนดู')); return; } clearSel(); closePop(); let t = 0; const ev = vis.map(s => { const d = clamp(s.p[s.p.length - 1] || 0, 40, 6000), r = { a: t, d, n: Math.max(1, s.p.length / PS - 1), hl: s.b === B.HL, s }; t += d + 90; return r; });
  rep = { ev, len: t, t: 0, on: true, x: clamp(t / 14000, 1, 40) }; $('rpX').textContent = $t('ปกติ'); rep.base = rep.x; $('replay').hidden = false; $('dock').classList.add('away'); $('objs').style.opacity = 0; $('pager').hidden = true; icon($('rpPlay'), 'pause'); if (Lay.has(page)) sync(); need();
}
function stepReplay(ts) {
  const dt = Math.min(50, ts - (rep.last || ts)); rep.last = ts; if (rep.on) { rep.t += dt * rep.x; if (rep.t >= rep.len) { rep.t = rep.len; rep.on = false; icon($('rpPlay'), 'play'); hush(); } $('rpT').value = rep.t / rep.len * 1000; }
  let a = 0, b = 0, cur = null; for (const e of rep.ev) { if (rep.t >= e.a + e.d) { e.hl ? b += e.n : a += e.n; continue; } if (rep.t > e.a) { const p = e.s.p, u = rep.t - e.a; let k = 0; while (k < e.n && p[k * PS + 4] < u) k++; e.hl ? b += k : a += k; cur = e; } break; } E.limit = [a, b]; E.dirty = true; if (rep.on && cur) scratch(cur.s.b, .9); else hush();
}
$('rpPlay').onclick = () => { if (rep.t >= rep.len) rep.t = 0; rep.on = !rep.on; rep.last = 0; icon($('rpPlay'), rep.on ? 'pause' : 'play'); need(); };
$('rpT').oninput = e => { rep.on = false; rep.t = e.target.value / 1000 * rep.len; icon($('rpPlay'), 'play'); need(); };
$('rpX').onclick = () => { const o = [1, 2, 4, .5], k = o[(o.indexOf(rep.x / rep.base) + 1) % 4]; rep.x = rep.base * k; $('rpX').textContent = k === 1 ? $t('ปกติ') : k + $t(' เท่า'); };
$('rpEnd').onclick = () => { rep = null; E.limit = null; hush(); E.dirty = true; $('replay').hidden = true; $('dock').classList.toggle('away', reading); $('pager').hidden = false; $('objs').style.opacity = ''; if (Lay.has(page)) sync(); need(); };

/* ---------- ให้ปากกาเขียนเองจากข้อความที่พิมพ์ ---------- */
let queue = [], qp = null, hand = null;
function stepQueue(ts) {
  const q = qp, dt = Math.min(150, ts - q.last); q.last = ts; q.t += dt * q.k0(); let s = queue[0];
  while (s && q.t >= s.p[s.p.length - 1] + 15) { q.t -= s.p[s.p.length - 1] + 15; s.born = performance.now() / 1000; page.strokes.push(s); E.append(s); queue.shift(); s = queue[0]; }
  if (!s) return endQueue(); if (q.cur !== s) { q.cur = s; q.to = seeAt(s.bb[0], s.bb[1], s.bb[2], s.bb[3]); } if (q.to) { const dx = q.to.x - view.x, dy = q.to.y - view.y; if (Math.abs(dx) + Math.abs(dy) < 1) q.to = null; else { view = { ...view, x: view.x + dx * .22, y: view.y + dy * .22 }; applyView(); } }
  let k = PS; while (k < s.p.length && s.p[k + 4] < q.t) k += PS; E.live = { ...s, p: s.p.subarray(0, k), born: performance.now() / 1000, _g: null }; scratch(s.b, .8);
}
// เขียนที่เหลือให้จบทันที ใช้ตอนแตะจอ ออกจากแอพ หรือกำลังจะเปลี่ยนหน้า
function endQueue() { const q = qp; if (!q) return; const l = queue; queue = []; qp = null; E.live = null; hush(); if (l.length) { for (const s of l) page.strokes.push(s); sync(); } touch(); need(); q.then(); }
document.addEventListener('visibilitychange', () => document.hidden && endQueue());
// คืนมุมมองใหม่เมื่อกรอบนี้อยู่นอกส่วนที่มองเห็น ไม่อย่างนั้นคืน null
function seeAt(x0, y0, x1, y1) { const lo = dockBottom() + 14, hi = Math.min(E.h, hand ? hand.top() : E.h) - 16, a = y0 * view.s + view.y, b = y1 * view.s + view.y, l = x0 * view.s + view.x, r = x1 * view.s + view.x; let { x, y } = view; if (a < lo || b > hi) y += lo + (hi - lo) * .38 - (a + b) / 2; if (l < 6 || r > E.w - 6) x += PW * view.s <= E.w ? (E.w - PW * view.s) / 2 - view.x : E.w * .2 - l; return x === view.x && y === view.y ? null : { x, y }; }
function startHand() {
  hand = makeHand({ own: () => own, el, svgI, prefs, savePrefs, toast, PW, PH, openPop, closePop, H, li, need, page: () => page, pens: () => penSeen, recording: () => voice.on, kick: () => cloud && cloud.kick(), fail: () => toast($t('บันทึกลงเครื่องไม่สำเร็จ พื้นที่อาจเต็ม')),
    pen() { const t = tool.b !== undefined && tool.b !== B.HL && tool.b !== B.SMEAR ? tool : T.fountain; return { b: t.b === B.METAL && t.c === HOLO ? B.HOLO : t.b, c: t.c, w: t.w, pen: t.pen && !t.pen.g ? t.pen : null }; },
    bottom: () => Math.max(0, ...page.strokes.map(s => s.bb[3]), ...page.objs.map(o => o.y + o.size * 1.45 * wrapText(o).length), ...page.tapes.map(t => t.y + t.h / 2), ...Back.rest(page).map(o => o.y + o.h / 2)),
    see(x, a, b) { const v = seeAt(x, a, x + 4, b); if (v) { view = { ...view, ...v }; applyView(); } },
    async calm() { for (let i = 0; i < 200 && (live || flip || rep || ply || queue.length || !$('shelf').hidden || !$('pages').hidden); i++) await nap(60); if (!page) throw Error('no page'); if (reading) setRead(false); if (sel) clearSel(); const c = curL(); if (c.off || c.lock) { const y = page.layers.findLast(l => !l.off && !l.lock); if (!y) throw Error('layers locked'); useL(y.id); sync(); } },
    play(st, more) { return new Promise(then => { st.forEach(onTop); mark(); const total = st.reduce((n, s) => n + s.p[s.p.length - 1] + 15, 0); queue = st; qp = { t: 0, last: performance.now(), k0: () => calm ? 1e6 : Math.max(1.5, total / (more() ? 2500 : 7000)), then }; need(); }); },
    // หน้าว่างสำหรับผลแรก: สมุดตัวอย่างมีของเต็มหน้า จึงเปิดสมุดเล่มแรกของเจ้าของให้
    async fresh() { if (book && !book.sample && usable() || !room(1, () => {})) return; await flush(); const p = newPage({ paper: 'white', rule: 1 }), b = { id: uid(), title: $t('สมุดเล่มแรกของฉัน'), cov: 0, pages: [p.id], at: Date.now(), last: 0 }; await Store.put('pages', p); await Store.put('books', b); books.push(b); await openBook(b, 0); },
    async turn() { const id = book.pages[pi + 1], n = id && !isPlan(page) && await getPage(id); if (!n || n.strokes.length || n.objs.length || Back.rest(n).length || n.tapes.length || n.bg || n.bgId || n.ghost) { const p = newPage(like(page)); await Store.put('pages', p); cache.set(p.id, p); book.pages.splice(pi + 1, 0, p.id); await keepBook(); E.more = 1; } const was = page; await go(1); for (let i = 0; i < 80 && (flip || page === was); i++) await nap(50); if (page === was) throw Error('no turn'); } });
  return hand.boot();
}
async function textToHand(o) { const p = page, was = sel, st = await hand.convert(o); if (page !== p || sel !== was || !p.objs.includes(o) || live) return; if (!st.length) { toast($t('ข้อความนี้ไม่มีตัวที่เขียนได้')); return; } mark(); for (const s of st) if (o.z) s.z = o.z; page.objs = page.objs.filter(x => x !== o); page.strokes = [...page.strokes, ...st]; clearSel(); sync(); touch(); setSel(st); toast(hand.taught ? $t('เป็นลายมือแล้ว กดเลิกทำเพื่อเอาตัวพิมพ์คืนได้') : $t('ใช้ตัวเขียนสำเร็จรูปไปก่อน สอนลายมือได้จากเมนูบวก')); }

/* ---------- นำเข้า / ส่งออก ---------- */
const script = u => new Promise((r, j) => { const s = el('script'); s.src = u; s.onload = r; s.onerror = j; document.head.append(s); });
let fileFor = 'page'; const askFile = (w, a, many) => { fileFor = w; $('file').accept = a; $('file').multiple = many; $('file').click(); };
$('file').onchange = e => { const l = [...e.target.files]; e.target.value = ''; if (l.length) fileFor === 'font' ? own.took(l) : fileFor === 'kit' ? packs.receive(l[0]) : fileFor === 'vault' ? openVault(l[0]) : fileFor === 'pic' ? addPics(l) : fileFor === 'back' ? back.take(l[0]) : fileFor === 'nback' ? nbBack(l[0]) : importFiles(l, fileFor === 'books'); };
/* นำเข้าทีละหน้าแล้วลงเครื่องทันที หนังสือหลายร้อยหน้าจึงไม่กินแรม เขียนต่อระหว่างรอได้
   books = แต่ละไฟล์เป็นสมุดใหม่ ไม่อย่างนั้นแทรกต่อจากหน้าที่เปิดอยู่ */
const isPdf = f => f.type === 'application/pdf' || /\.pdf$/i.test(f.name || ''), isPic = f => /^image\//.test(f.type) || /\.(jpe?g|png|webp|gif|bmp)$/i.test(f.name || ''), LIMIT = window.claude ? 150 : 3000; let job = null; $('jobX').onclick = () => { if (job) { job.stop = true; $('jobT').textContent = $t('กำลังหยุด'); } };
async function pdfDoc(f) { const u = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/'; if (!window.pdfjsLib) { await script(u + 'pdf.min.js'); await script(u + 'pdf.worker.min.js'); } return pdfjsLib.getDocument({ data: await f.arrayBuffer(), isEvalSupported: false }).promise; }
// วางลงกระดาษ 1700 จุด แนวนอนอย่างสไลด์อยู่ด้านบน ใต้สไลด์ตีเส้นไว้ให้จด
function lay(cv, w, h) {
  const x = cv.getContext('2d'), k = Math.min(cv.width / w, cv.height / h), wide = w > h * 1.15, X = (cv.width - w * k) / 2, Y = wide ? 0 : (cv.height - h * k) / 2, u = cv.width / PW; x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height);
  return { x, k, X, Y, w: w * k, h: h * k, rule() { if (!wide) return; x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#c3cad9'; for (let y = Math.ceil((h * k / u + 60 - 120) / 34) * 34 + 120; y < PH - 30; y += 34) x.fillRect(0, Math.round(y * u), cv.width, 2); } };
}
// ข้อความใน PDF → บรรทัดพร้อมตำแหน่ง ใช้ค้นหาได้ทันทีโดยไม่ต้องให้ใครอ่าน
function pdfLines(items, vp, u) {
  const out = []; let c = null; for (const q of items) { if (!q.str) continue; const m = pdfjsLib.Util.transform(vp.transform, q.transform), h = Math.hypot(m[2], m[3]) / u, x = m[4] / u, y = m[5] / u, w = q.width * vp.scale / u; if (!(h > 1) || !isFinite(x + y + w)) continue;
    if (c && Math.abs(y - c.y) < h * .5 && x - c.x1 < h * 2.5 && x > c.x0 - h) { if (x - c.x1 > h * .18 && !/\s$/.test(c.t) && !/^\s/.test(q.str)) c.t += ' '; c.t += q.str; c.x1 = Math.max(c.x1, x + w); c.h = Math.max(c.h, h); } else { if (!q.str.trim()) continue; out.push(c = { t: q.str, x0: x, x1: x + w, y, h }); } if (out.length > 500) break; }
  return out.filter(l => l.t.trim()).map(l => [l.t.trim().slice(0, 300), ...[l.x0, l.y - l.h * .95, l.x1, l.y + l.h * .25].map(Math.round)]);
}
// ลิงก์ใน PDF: ไปหน้าอื่นในไฟล์เดียวกัน หรือไปเว็บ  pid = รหัสหน้าที่จองไว้ให้ทั้งไฟล์
async function pdfLinks(d, p, vp, u, i, pid, memo) {
  const out = []; for (const a of await p.getAnnotations({ intent: 'display' })) {
    if (a.subtype !== 'Link' || !a.rect || out.length >= 1500) continue; let to = null;
    if (typeof a.url === 'string' && /^(https?|mailto):/i.test(a.url)) to = a.url.slice(0, 2000);
    else if (a.action) { const j = { NextPage: i + 1, PrevPage: i - 1, FirstPage: 1, LastPage: d.numPages }[a.action]; to = j && pid[j - 1]; }
    else if (a.dest) { const D = typeof a.dest === 'string' ? await d.getDestination(a.dest).catch(() => null) : a.dest, r = D && D[0]; let j = Number.isInteger(r) ? r : null; if (r && typeof r === 'object') { const k = r.num + '.' + r.gen; if (!memo.has(k)) memo.set(k, await d.getPageIndex(r).catch(() => -1)); j = memo.get(k); } to = j === null ? null : pid[j]; }
    if (!to || to === pid[i - 1]) continue; const v = vp.convertToViewportRectangle(a.rect).map(z => z / u), x = Math.min(v[0], v[2]), y = Math.min(v[1], v[3]), w = Math.abs(v[2] - v[0]), h = Math.abs(v[3] - v[1]); if (w > 1 && h > 1 && isFinite(x + y + w + h)) out.push([...[x, y, w, h].map(Math.round), to]);
  } return out;
}
async function importFiles(files, asBooks, max) {
  for (const f of files) if (isPdf(f) && await packs.isFile(f)) { files = files.filter(q => q !== f); await packs.receive(f); } if (!files.length) return;
  if (job) { toast($t('กำลังนำเข้าไฟล์ก่อนหน้าอยู่')); return; } const L = files.filter(f => isPdf(f) || isPic(f)); if (!L.length) { toast($t('เปิดได้เฉพาะไฟล์ PDF และรูป')); return; }
  const group = asBooks ? [...L.filter(isPdf).map(f => [f]), ...(L.some(f => !isPdf(f)) ? [L.filter(f => !isPdf(f))] : [])] : [L]; if (max) group.length = Math.min(group.length, max); if (asBooks && !room(group.length, () => importFiles(files, true), n => importFiles(files, true, n))) return;
  const J = job = { stop: false }, home = asBooks ? null : book, after = home && page.id, say = m => { if (!J.stop) $('jobT').textContent = m; }, cv = document.createElement('canvas'), bad = [], made = [], all = []; let clip2 = false, linked = false; cv.width = 1700; cv.height = Math.round(1700 * PH / PW); $('job').hidden = false; say($t('กำลังเปิดไฟล์'));
  const quiet = async () => { while (live || flip || pan) await nap(60); }, putPage = async (ids, text, more) => { const p = newPage({ ...more, paper: 'white', rule: 0, bg: await new Promise(r => cv.toBlob(r, 'image/jpeg', .88)) }); await Store.put('pages', slim(p)); if (text && text.length) await study.save('text', { id: p.id, k: study.key(p), t: Date.now(), l: text, up: 1 }); ids.push(p.id); }, drop2 = async ids => { for (const id of ids) { await Store.del('pages', id); await study.del('text', id); } };
  for (const [g, G] of group.entries()) {
    const ids = []; for (const f of G) { if (J.stop) break; const nm = (f.name || $t('ไฟล์')).replace(/\.[^.]+$/, '').slice(0, 40), had = ids.length; let d = null; try {
      if (isPdf(f)) { d = await pdfDoc(f); const n = Math.min(d.numPages, LIMIT - ids.length); clip2 = clip2 || d.numPages > n; const pid = Array.from({ length: n }, uid), memo = new Map();
        for (let i = 1; i <= n && !J.stop; i++) { say($t`${group.length > 1 ? $t`ไฟล์ ${g + 1} จาก ${group.length} ` : ''}${nm} หน้า ${i} จาก ${n}`); await quiet(); const p = await d.getPage(i), v = p.getViewport({ scale: 1 }), q = lay(cv, v.width, v.height), vp = p.getViewport({ scale: q.k, offsetX: q.X, offsetY: q.Y }); await p.render({ canvasContext: q.x, viewport: vp, intent: 'print' }).promise; q.rule(); let tx = []; try { tx = pdfLines((await p.getTextContent()).items, vp, cv.width / PW); } catch (e) { console.warn('pdf text', e); } const lk = await pdfLinks(d, p, vp, cv.width / PW, i, pid, memo).catch(e => (console.warn('pdf links', e), [])); if (lk.length) linked = true; await putPage(ids, tx, { id: pid[i - 1], ...(lk.length ? { links: lk } : {}) }); p.cleanup(); await nap(0); } }
      else { say($t('กำลังวางรูป ') + nm); const b = await createImageBitmap(f), q = lay(cv, b.width, b.height); q.x.drawImage(b, q.X, q.Y, q.w, q.h); q.rule(); b.close(); await putPage(ids); }
    } catch (e) { console.warn('import', e); await drop2(ids.splice(had)); bad.push(e && e.name === 'PasswordException' ? nm + $t(' ล็อกรหัสผ่านอยู่') : nm); } finally { if (d) d.destroy(); } }
    if (J.stop) { await drop2(ids); break; } if (!ids.length) continue; all.push(...ids);
    if (asBooks) { const b = { id: uid(), title: isPdf(G[0]) ? (G[0].name || '').replace(/\.pdf$/i, '').slice(0, 60) || $t('PDF ที่นำเข้า') : $t('รูปที่นำเข้า'), cov: books.length % COV.length, pages: ids, at: Date.now(), last: 0 }; await Store.put('books', b); books.push(b); if (libV.startsWith('f:')) sset('f_' + b.id, libV.slice(2)); made.push(b); if (!$('shelf').hidden) drawLib(); }
  }
  job = null; $('job').hidden = true; if (linked && all.length && !prefs.lkTip) { prefs.lkTip = 1; savePrefs(); setTimeout(() => toast($t('ไฟล์นี้มีลิงก์ แตะได้ในโหมดอ่าน หรือแตะด้วยนิ้วถ้าเขียนด้วยปากกา')), 3200); } const no = bad.length ? $t('เปิดไม่ได้ ') + bad.slice(0, 3).join(', ') : clip2 ? $t`นำเข้าได้ไฟล์ละ ${LIMIT} หน้า` : '';
  if (home && all.length) { const i = home.pages.indexOf(after), at = (i < 0 ? home.pages.length - 1 : i) + 1; home.pages.splice(at, 0, ...all); delete home.sample; await Store.put('books', home); if (home === book) { while (live || flip) await nap(60); pi = book.pages.indexOf(page.id); pageNo(); if (!$('shelf').hidden || !usable()) toast(no || $t`เพิ่มแล้ว ${all.length} หน้า`); else { fit(); if (pi + 1 === at) go(1); if (no) toast(no); } return; } }
  toast(no || (J.stop ? $t('หยุดนำเข้าแล้ว') : all.length ? made.length ? $t`นำเข้าแล้ว ${made.length} เล่ม รวม ${all.length} หน้า` : $t`เพิ่มแล้ว ${all.length} หน้า` : $t('ไม่มีหน้าให้นำเข้า'))); if (made.length === 1 && !$('shelf').hidden && !J.stop) openBook(made[0], 0);
}
// ไฟล์ที่แชร์มาจากแอพอื่นหรือเปิดด้วยแอพนี้
async function take(files) { const z = files.find(f => /zip/.test(f.type) || /\.zip$/i.test(f.name || '')); await showShelf(); if (z) return openVault(z); return importFiles(files, true); }
let downloads = null; const framed = window.top !== window; if (window.claude && claude.use) claude.use('downloads').then(d => downloads = d).catch(() => {});
async function exportPNG() {
  const L = Lay.has(page), t = lowOf(page); if (L) setBack(page, null, false, t); const c = E.exportPage(2000), x = c.getContext('2d'), k = c.width / PW; if (L) refreshBg(true); need();
  x.scale(k, k); drawObjs2D(x, page, t);
  const b = await new Promise(r => c.toBlob(r, 'image/png')), name = $t`${book.title.replace(/[\\/:*?"<>|]/g, ' ')} หน้า ${pi + 1}.png`;
  try { if (downloads) await downloads.save({ filename: name, data: b }); else { const a = el('a'); a.href = URL.createObjectURL(b); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); } } catch (e) { toast($t('ยังไม่ได้บันทึกรูป')); }
}

// วาดหน้าไหนก็ได้ด้วยหมึกจริงแบบเดียวกับที่เห็นบนจอ plain = พื้นขาวไม่มีเส้นบรรทัด สำหรับให้อ่านลายมือ
function shotPage(p, W, plain) {
  const lim = E.limit, flat = E.flat, lay = E.lay, q = PAPERS[p.paper] || PAPERS.white, low2 = lowOf(p); E.limit = null; E.flat = 1; E.lay = Lay.has(p) ? Lay.view(p, p.layers[p.layers.length - 1].id) : null; E.setStrokes(p.strokes); const bare = plain && !!(tplOf(p) || Back.of(p).length), other = p !== page || bare || Lay.has(p); if (other) setBack(p, null, bare, low2);
  E.paper = plain && !q.dark && !p.bmp ? { ...PAPERS.white, rough: 0, kind: 0 } : { ...q, rough: q.rough * .32, kind: plain ? 0 : p.rule }; const c = E.exportPage(W);
  if (other) refreshBg(true); E.flat = flat; E.limit = lim; E.lay = lay; put(); setPaper(); if (plain && p.objs.length) { const x = c.getContext('2d'); x.scale(c.width / PW, c.width / PW); drawObjs2D(x, { ...p, tapes: [] }, low2); } return c;
}
async function fullPage(id) { const p = await getPage(id); await own.wait(p); if (p.bgId && !p.bg && cloud) await cloud.bg(p); if (p.bg && !p.bmp) p.bmp = await createImageBitmap(p.bg).catch(() => null); if (p.pics.length) await pics.load(p); return p; }
let pdfing = false;
// ลิงก์ที่ยังใช้ได้ในไฟล์ PDF: หน้าที่อยู่ในไฟล์ และเว็บ
function outLinks(p, b, ix) { const s = tplOf(p), o = Plan.parse(s), a = planBase(b), l = o ? Plan.links(s).map(k => [...k.slice(0, 4), a + k[4]]) : []; return [...l, ...(p.links || [])].map(k => [...k.slice(0, 4), /^(https?|mailto):/i.test(k[4]) ? k[4] : ix.get(k[4])]).filter(k => k[4] !== undefined); }
async function exportPDF() {
  if (pdfing) return; pdfing = true; stopEdit(); stopPly(); await flush(); const b = book, pl = b.pages.some(Plan.virt), ids = pl ? b.pages.filter(id => !Plan.virt(id) || wrote(b, id)) : [...b.pages], out = [], ix = new Map(ids.map((id, i) => [id, i])); let miss = 0; if (!ids.length) { pdfing = false; toast($t('ยังไม่มีหน้าที่จดไว้ในแพลนเนอร์เล่มนี้')); return; }
  try {
    for (const [i, id] of ids.entries()) { toast($t`กำลังทำ PDF หน้า ${i + 1} จาก ${ids.length}`); await nap(20); while (live || flip) await nap(100); const p = await fullPage(id); if (p.bgId && !p.bmp || pics.missing(p)) miss++; const c = shotPage(p, 1654), x = c.getContext('2d'), k = c.width / PW; x.scale(k, k); drawObjs2D(x, p, lowOf(p)); out.push({ links: outLinks(p, b, ix), w: c.width, h: c.height, b: await new Promise(r => c.toBlob(r, 'image/jpeg', .88)) }); }
    const f = study.pdf(out, b.title), name = b.title.replace(/[\\/:*?"<>|]/g, ' ') + '.pdf'; if (miss) toast($t`รูปพื้นหลัง ${miss} หน้ายังโหลดไม่ครบ จะเห็นแต่ลายมือ`); else toast(pl ? $t`PDF พร้อมแล้ว มีเฉพาะหน้าที่จดไว้ ${ids.length} หน้า` : $t('PDF พร้อมแล้ว'));
    if (downloads) await downloads.save({ filename: name, data: f }); else { const l = el('a'); l.href = URL.createObjectURL(f); l.download = name; l.click(); setTimeout(() => URL.revokeObjectURL(l.href), 60000); }
  } catch (e) { console.warn('pdf', e); toast(e && e.code === 'declined' ? $t('ยังไม่ได้บันทึก PDF') : e && e.code === 'host_unavailable' ? $t('แอพนี้บันทึกไฟล์ไม่ได้ เปิดลิงก์ในเบราว์เซอร์แทน') : $t('ทำ PDF ไม่สำเร็จ ลองใหม่อีกครั้ง')); } finally { pdfing = false; need(); }
}

/* ---------- แถบเครื่องมือ ---------- */
const svgI = n => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), u = document.createElementNS('http://www.w3.org/2000/svg', 'use'); u.setAttribute('href', '#i-' + n); s.append(u); return s; };
const colBg = (t, k) => k === HOLO ? 'linear-gradient(90deg,#ff9fc4,#ffe38a,#8fe8bd,#8ac4ff,#cfa0ff)' : t.b === B.METAL ? `linear-gradient(135deg,${hex(k)},#fff 50%,${hex(k)} 64%)` : hex(k);
function drawTray() {
  $('tray').replaceChildren(...TOOLS.map(t => { if (t.sep) return el('span', 'sep'); const b = el('button'); b.id = 't-' + t.id; b.title = b.ariaLabel = t.n; b.append(svgI(t.id)); if (t.cols) b.append(el('b')); b.onclick = () => { if (tour) tour.first('t-' + t.id); return t.id === 'mine' ? minePen(b) : tool.id === t.id && !reading ? (t.r || t.modes) && penPop(b) : setTool(t.id); }; return b; }));
  const r = el('button'); r.id = 'bRuler'; r.title = r.ariaLabel = $t('ไม้บรรทัด'); r.append(svgI('ruler')); r.onclick = () => { if (tour) tour.first('bRuler'); toggleRuler(); }; const y = el('button'); y.id = 'bLay'; y.title = y.ariaLabel = $t('เลเยอร์'); y.append(svgI('layers'), el('em')); y.lastChild.hidden = true; y.onclick = () => { if (queue.length) endQueue(); if (reading) setRead(false); lays.open(y); }; $('tray').append(r, y); startLayers(); setTool('fountain');
}
function setTool(id) {
  stopPly();  tool = T[id]; if (id !== 'lasso') clearSel(); if (id !== 'text') { selText = null; stopEdit(); } if (reading) setRead(false); closePop(); hover = null; stage.className = 't-' + id; stage.style.cursor = id === 'erase' || id === 'smudge' || id === 'laser' ? 'none' : id === 'gap' ? 'ns-resize' : id === 'text' ? 'text' : ''; if (Lay.has(page)) refreshBg(); drawTapes(); drawOpts(); need();
}
function setRead(v) { reading = v; $('bRead').classList.toggle('on', v); $('bRead').ariaPressed = v; stage.classList.toggle('read', v); stage.style.cursor = ''; $('dock').classList.toggle('away', v || !!rep || !!ply); clearSel(); stopEdit(); hover = null; need(); }
$('bRead').onclick = () => { setRead(!reading); toast(reading ? $t('โหมดอ่าน ลากเพื่อเลื่อน ปัดซ้ายขวาเพื่อเปลี่ยนหน้า') : $t('กลับมาเขียนได้แล้ว')); };
function drawOpts() {
  const t = tool, c = $('cols'), w = $('wds'), m = $('modes'); c.replaceChildren(); w.replaceChildren(); m.replaceChildren();
  for (const k in T) { const b = $('t-' + k); b.classList.toggle('on', T[k] === t); b.ariaPressed = T[k] === t; if (T[k].cols) b.querySelector('b').style.background = colBg(T[k], T[k].c); }
  if (t.cols) {
    t.cols.forEach(k => { const b = el('button', 'sw' + (t.c === k ? ' on' : '')), i = el('i'); i.style.background = colBg(t, k); b.ariaLabel = k === HOLO ? $t('ฟอยล์รุ้ง') : $t('สี ') + hex(k); b.append(i); b.onclick = () => { t.c = k; keepTool(t); drawOpts(); restyleText(); }; c.append(b); });
    const cus = !t.cols.includes(t.c), l = el('label', 'sw' + (cus ? ' on' : '')), i = el('i'), n = el('input'); n.type = 'color'; n.id = 'custom'; n.ariaLabel = $t('เลือกสีเอง'); n.value = cus ? hex(t.c) : '#e07a4f'; i.style.background = 'conic-gradient(#f77,#fd6,#7d9,#6cf,#97f,#f7b,#f77)'; n.oninput = () => { t.c = parseInt(n.value.slice(1), 16); $('t-' + t.id).querySelector('b').style.background = hex(t.c); keepTool(t); }; n.onchange = () => { drawOpts(); restyleText(); }; l.append(i, n); c.append(l);
  }
  if (t.pats) PATS.forEach((p, k) => { const b = el('button', 'sw' + (t.pat === k ? ' on' : '')), i = el('i'); i.style.background = p; b.ariaLabel = $t('ลายเทป ') + (k + 1); b.append(i); b.onclick = () => { t.pat = k; keepTool(t); drawOpts(); }; c.append(b); });
  if (t.r) t.ws.forEach((v, k) => { const b = el('button', 'wd' + (t.wi === k ? ' on' : '')); b.ariaLabel = $t('ขนาด ') + v.toFixed(1); if (t.id === 'text') { const s = el('span', '', $t('ก')); s.style.fontSize = 14 + k * 5 + 'px'; b.append(s); } else { const i = el('i'); i.style.height = [2, 4.5, 8][k] + 'px'; b.append(i); } b.onclick = () => { if (t.wi === k) return penPop(b); t.wi = k; t.w = t.ws[k]; keepTool(t); drawOpts(); restyleText(); }; w.append(b); });
  if (t.id === 'text') { const b = el('button', 'tb fob'), s = el('span', '', own.label(t.f || '')); b.id = 'foB'; b.title = b.ariaLabel = $t('ฟอนต์'); b.style.fontFamily = t.f ? own.css(t.f) : ''; b.append(s); b.onpointerdown = e => e.preventDefault(); b.onclick = () => fontPick(b); m.append(b); }
  if (t.modes) t.modes.forEach(([k, n]) => { const b = el('button', 'tb' + (t.m === k ? ' on' : ''), n); b.onclick = () => { t.m = k; keepTool(t); drawOpts(); }; m.append(b); });
  const tip = { lasso: $t('วาดวงรอบ หรือแตะรูปกับข้อความ'), gap: $t('ลากลงเพื่อเพิ่มที่ว่าง ลากขึ้นเพื่อปิดช่อง'), laser: $t('เส้นหายเอง ไม่ติดในสมุด') }[t.id]; if (tip) m.append(el('span', '', tip)); const k = $('t-' + t.id), y = $('tray'); if (y.scrollWidth > y.clientWidth && (k.offsetLeft < y.scrollLeft || k.offsetLeft + 44 > y.scrollLeft + y.clientWidth)) y.scrollLeft = k.offsetLeft - y.clientWidth / 2; if (side) side.drawCase();
}
function setWidth(v) { const t = tool; t.w = t.ws[t.wi] = clamp(v, t.r[0], t.r[1]); keepTool(t); if (side) side.drawCase(); }
function usePen(f) { const t = T[f.id]; if (!t) return; if (f.pid) { if (!own.use(f.pid, f.c, f.w)) toast($t('ปากกานี้ถูกลบไปแล้ว')); return; } t.c = f.c; t.w = t.ws[t.wi] = f.w; keepTool(t); setTool(f.id); }
const minePen = b => own.tap(b, reading);
function penPop(b) {
  if (tool.id === 'mine') return own.menu(b);
  openPop(b, () => {
    H(tool.n); const t = tool, u = Math.sqrt((t.w - t.r[0]) / (t.r[1] - t.r[0])), lab = () => t.w.toFixed(t.w < 10 ? 1 : 0); let out;
    slide('size', t.id === 'text' ? $t('ขนาดตัวอักษร') : $t('ขนาดหัว'), u, v => { setWidth(t.r[0] + (t.r[1] - t.r[0]) * v * v); out.textContent = lab(); need(); }); out = el('p', '', lab()); pop.append(out); $('size').onchange = () => restyleText();
    if (t.b !== undefined) { slide('steady', $t('ช่วยให้มือนิ่ง'), prefs.steady || 0, v => { prefs.steady = v; }); pop.append(el('p', '', $t('วาดแล้วหยุดค้างไว้ เส้นจะปรับเป็นเส้นตรง วงกลม หรือสี่เหลี่ยมให้'))); }
  });
}

/* ---------- เมนูย่อย ---------- */
let popFor = null; const pop = $('pop'); function closePop() { pop.hidden = true; popFor = null; }
function openPop(anchor, build, sm) {
  if (popFor === anchor) return closePop(); popFor = anchor; pop.replaceChildren(); pop.className = sm ? 'sm' : ''; pop.style.maxHeight = ''; build(); pop.hidden = false;
  const r = anchor.getBoundingClientRect(), w = pop.offsetWidth, W = innerWidth, H = innerHeight, below = r.top < H / 2; pop.style.left = clamp(r.left + r.width / 2 - w / 2, 8, W - w - 8) + 'px';
  pop.style.maxHeight = (below ? H - r.bottom : r.top) - 18 + 'px'; pop.style.top = below ? r.bottom + 8 + 'px' : 'auto'; pop.style.bottom = below ? 'auto' : H - r.top + 8 + 'px';
}
addEventListener('pointerdown', e => { if (!pop.hidden && !e.target.closest('#pop') && !(popFor && popFor.contains(e.target))) closePop(); }, true);
const H = t => pop.append(el('h3', '', t)), li = (n, v, f, bad) => { const b = el('button', 'li' + (bad ? ' bad' : ''), n), s = el('span', '', v || ''); b.append(s); b.onclick = () => f(s, b); pop.append(b); return b; };
const slide = (id, n, v, f) => { H(n); const i = el('input'); i.type = 'range'; i.id = id; i.ariaLabel = n; i.max = 100; i.value = v * 100; i.oninput = () => { f(i.value / 100); savePrefs(); }; pop.append(i); };
const css3 = q => `rgb(${q.col.map(v => Math.round(v * 255))})`;
function ruleBg(q, k) { const c = `rgb(${q.rule.map(v => Math.round(v * 255))})`; return css3(q) && (k === 1 || k === 4 ? `${k === 4 ? `linear-gradient(90deg,#0000 27%,${c} 27% 29%,#0000 29%),` : ''}repeating-linear-gradient(#0000 0 7px,${c} 7px 8px),${css3(q)}` : k === 2 ? `repeating-linear-gradient(#0000 0 7px,${c} 7px 8px),repeating-linear-gradient(90deg,#0000 0 7px,${c} 7px 8px),${css3(q)}` : k === 3 ? `radial-gradient(circle at 4px 4px,${c} 1px,#0000 1.5px) 0 0/8px 8px,${css3(q)}` : css3(q)); }
function tplPic(s, paper, w = 60) { const c = el('canvas'), x = c.getContext('2d'), q = PAPERS[paper] || PAPERS.white, r = Math.min(3, devicePixelRatio || 1) * w / PW; c.width = PW * r; c.height = PH * r; x.fillStyle = css3(q); x.fillRect(0, 0, c.width, c.height); x.scale(r, r); Plan.paint(x, s, { rule: q.rule.map(v => v * (q.dark ? 1.25 : .86)), dark: q.dark }); return c; }
function paperPick(g, h, st, f, m, own1) {
  const mt = () => st === page ? packs.from(page) : st.mt, my = () => own1 ? packs.list().map(v => { const b = el('button', 'tp my' + (mt() === v.id ? ' on' : '')); b.type = 'button'; b.dataset.k = v.id; b.ariaPressed = mt() === v.id; b.append(packs.thumb(v), el('span', '', v.n || $t('แม่แบบ'))); b.onclick = () => { own1(v); paint(); }; return b; }) : [];
  const tpls = () => { if (!m) return; const at = m.scrollLeft; m.replaceChildren(...my(), ...(st.bg || st.bgId || isPlan(st) ? [] : Plan.kinds).map(([k, n]) => { const b = el('button', 'tp' + (st.tpl === k ? ' on' : '')); b.type = 'button'; b.dataset.k = k; b.ariaPressed = st.tpl === k; b.append(tplPic(k, st.paper), el('span', '', n)); b.onclick = () => { if (st.tpl === k) { st.tpl = ''; st.rule = 3; } else { st.tpl = k; st.rule = 0; } if (st.mt) st.mt = ''; f(); paint(); }; return b; })); m.scrollLeft = at; };
  const paint = () => { tpls(); g.replaceChildren(...RULES.map(([n, k]) => { const b = el('button', 'pp' + (st.rule === k && !st.tpl && !st.mt ? ' on' : '')); b.type = 'button'; b.style.background = ruleBg(PAPERS[st.paper], k); b.title = b.ariaLabel = $t`ลาย${n}`; b.onclick = () => { st.rule = k; if (st.tpl) st.tpl = ''; if (st.mt) st.mt = ''; f(); paint(); }; return b; })); h.replaceChildren(...Object.keys(PAPERS).map(k => { const b = el('button', 'sw' + (st.paper === k ? ' on' : '')), i = el('i'); b.type = 'button'; i.style.background = css3(PAPERS[k]); b.title = b.ariaLabel = $t`กระดาษ${PAPERS[k].n}`; b.append(i); b.onclick = () => { st.paper = k; f(); paint(); }; return b; })); }; paint();
}
$('bAdd').onclick = () => openPop($('bAdd'), () => {
  li($t('เพิ่มหน้าถัดจากหน้านี้'), '', async () => { closePop(); const p = newPage(like(page)); await Store.put('pages', p); cache.set(p.id, p); book.pages.splice(pi + 1, 0, p.id); await keepBook(); E.more = 1; go(1); });
  li($t('อัดเสียงคู่กับโน้ต'), '', () => { closePop(); recPop($('bAdd')); });
  li($t('วางรูปบนหน้านี้'), '', () => { closePop(); askFile('pic', 'image/*', true); }); if (clip) li($t('วางที่คัดลอกไว้'), '', () => { closePop(); paste(); });
  li($t('เพิ่มฟอนต์จากไฟล์'), '', () => { closePop(); own.fonts($('bAdd'), T.text.f || '', f => { T.text.f = f; prefs.tf = f; savePrefs(); setTool('text'); }); }).id = 'addFont';
  if (spics.can) li($t('รูปประกอบการเรียน'), $t('สมอง เซลล์ แผนที่'), () => { closePop(); if (reading) setRead(false); if (!held()) spics.open(); }).id = 'addStudy';
  li($t('ของตกแต่ง'), $t('กรอบ ป้าย ลายไทย'), () => { closePop(); if (reading) setRead(false); if (!held()) deco.open(sel ? sel.bb : null); }).id = 'addDeco';
  li($t('สติกเกอร์ของฉัน'), '', () => { closePop(); side.stickers($('bAdd')); });
  li($t('เก็บหน้านี้เป็นแม่แบบ'), '', () => { if (!packs.things(page) && !page.bg && !page.bgId) return toast($t('หน้านี้ยังว่าง จัดหน้าให้เหมือนที่อยากใช้ซ้ำก่อน')); askName($t('ชื่อแม่แบบ'), '', keepTpl); }).id = 'addTpl';
  li($t('ชุดเครื่องเขียน'), $t('ส่งให้เพื่อน'), () => packs.open()).id = 'addKit';
  li($t('นำเข้า PDF หรือรูปเป็นหน้าใหม่'), '', () => { closePop(); askFile('page', 'image/*,application/pdf', true); });
  li($t('พิมพ์หรือพูดเป็นลายมือ'), '', () => { closePop(); if (reading) setRead(false); if (!held()) hand.open(); }).id = 'addHand';
  li($t('ลองเขียนเป็นลายมือคุณ'), '', () => { closePop(); if (reading) setRead(false); if (!held()) hand.quick(); }).id = 'addTry'; li($t('ออกแบบปากกาเอง'), '', () => { closePop(); own.edit(); }).id = 'addPen';
  H($t('แปะกระดาษโน้ต')); pop.append(noteRow(i => { closePop(); if (reading) setRead(false); addNote(i); }));
  H($t('กระดาษหน้านี้')); const g = el('div', 'g'), h = el('div', 'g'), m = el('div', 'tps'), pl = isPlan(page), chg = () => { setPaper(); refreshBg(); touch(); }; if (!pl) pop.append(g); pop.append(h); if (!pl && !page.bg && !page.bgId || packs.list().length) { H($t('แม่แบบ')); pop.append(m); paperPick(g, h, page, chg, m, useTpl); } else paperPick(g, h, page, chg);
  const lb = li($t('รูปพื้นหลังของหน้า'), Back.of(page).length ? $t('เปิด', 'on') : $t('ใส่รูปเอง'), () => back.open($('bAdd'))); lb.id = 'addBack'; h.after(lb);
});
async function keepTpl(n) { stopEdit(); await flush(); const v = await packs.save(await fullPage(page.id), n); toast(v ? $t('เก็บเป็นแม่แบบแล้ว ใช้ได้จากปุ่มเพิ่มและตอนสร้างสมุดใหม่') : $t('บันทึกลงเครื่องไม่สำเร็จ พื้นที่อาจเต็ม')); }
// หน้าว่างใส่แม่แบบลงหน้านี้เลย หน้าที่เขียนแล้วได้เป็นหน้าใหม่ถัดไป ของเดิมไม่ถูกแตะ  แตะแม่แบบที่ใช้อยู่ซ้ำเพื่อเอาออก
async function useTpl(v) {
  closePop(); if (flip || queue.length) return; if (reading) setRead(false); stopEdit(); clearSel(); const f = packs.fill(v.id); if (!f) return;
  if (packs.blank(page) && !f.bg && !isPlan(page)) { const off = packs.from(page) === v.id; mark(); const bk = Back.of(f).length ? [] : Back.of(page); if (off) Object.assign(page, page.tpl ? { tpl: '' } : {}, { strokes: [], objs: [], tapes: [], pics: bk, layers: [] }); else Object.assign(page, named({ tpl: page.tpl === undefined ? undefined : '', ...f, pics: [...bk, ...f.pics] })); lac.delete(page.id); setPaper(); if (page.pics.length) await pics.load(page); sync(); refreshBg(true); touch(); return; }
  const p = newPage(f); await Store.put('pages', p); cache.set(p.id, p); book.pages.splice(pi + 1, 0, p.id); await keepBook(); E.more = 1; toast($t('เพิ่มเป็นหน้าใหม่ถัดไปแล้ว')); go(1);
}
const toggleRef = () => { if (side.ref) return side.close(); const l = books.filter(b => !b.trash), o = l.filter(b => b !== book); if (o.length) side.pickBook($('bRef').offsetParent ? $('bRef') : $('bMore')); else side.open(book, pi ? pi - 1 : Math.min(1, book.pages.length - 1)); }; $('bRef').onclick = toggleRef;
$('bMore').onclick = () => openPop($('bMore'), () => {
  li($t('คู่มือปุ่ม'), $t('ปุ่มไหนทำอะไร'), () => tour.open()).id = 'mGuide';
  li($t('ค้นหาในสมุดนี้'), '', () => { closePop(); showPages(true); });
  li(marked(page.id) ? $t('เอาที่คั่นหน้านี้ออก') : $t('คั่นหน้านี้ไว้'), '', () => { closePop(); const v = !marked(page.id); setMark(page.id, v); drawTapes(); if (v) toast($t('คั่นไว้แล้ว ดูหน้าที่คั่นทั้งหมดได้ในปุ่มหน้าทั้งหมด')); });
  const rv = li($t('ทบทวนจากเทป'), '', () => { closePop(); openReview(); }); study.deck(book).then(l => { const n = study.due(l).length; rv.lastChild.textContent = n ? $t`${n} ใบ` : l.length ? $t('ครบแล้ว') : ''; });
  li($t('ย้อนดูการเขียน'), '', () => { closePop(); startReplay(); });
  if (innerWidth <= 640) li($t('เลเยอร์'), Lay.all(page).length > 1 ? String(Lay.all(page).length) : '', () => { closePop(); if (reading) setRead(false); lays.open($('bMore')); });
  li($t('เปิดสมุดอีกเล่มเทียบ'), '', () => { closePop(); toggleRef(); });
  if (!framed || downloads) li($t('บันทึกหน้านี้เป็นรูป'), 'PNG', () => { closePop(); exportPNG(); });
  if (!framed || downloads) li($t('บันทึกทั้งเล่ม'), 'PDF', () => { closePop(); exportPDF(); });
  H($t('บรรยากาศ')); const g = el('div', 'g'); [['', $t('เรียบ สบายตา')], ['desk', $t('โต๊ะจริง')]].forEach(([k, n]) => { const b = el('button', 'tb' + (desk() === !!k ? ' on' : ''), n); b.onclick = () => { prefs.scene = k; savePrefs(); setScene(); closePop(); $('bMore').click(); }; g.append(b); }); pop.append(g);
  if (desk()) { slide('warm', $t('โทนแสง เย็นไปอุ่น'), prefs.warm ?? .45, v => { prefs.warm = v; setLamp(); }); slide('bri', $t('ความสว่าง'), prefs.bright ?? .8, v => { prefs.bright = v; setLamp(); }); H($t('พื้นโต๊ะ')); const d = el('div', 'g'); for (const k in DESKS) { const b = el('button', 'tb' + ((prefs.desk || 'ox') === k ? ' on' : ''), DESKS[k][0]); b.onclick = () => { prefs.desk = k; savePrefs(); setScene(); [...d.children].forEach(c => c.classList.toggle('on', c === b)); }; d.append(b); } pop.append(d); }
  if (window.DeviceOrientationEvent && navigator.maxTouchPoints) li($t('เอียงเครื่องให้หมึกโลหะวาว'), '', () => { closePop(); startTilt(); });
  H($t('ตั้งค่า')); const tg = (n, k, d, f) => li(n, (prefs[k] ?? d) ? $t('เปิด', 'on') : $t('ปิด', 'off'), s => { prefs[k] = !(prefs[k] ?? d); s.textContent = prefs[k] ? $t('เปิด', 'on') : $t('ปิด', 'off'); savePrefs(); f && f(); });
  if (window.claude || DRV) li($t('ซิงก์ข้ามเครื่อง'), cloudText()[0], () => { closePop(); syncPop($('bMore')); });
  if (reader) li($t('ค้นหาลายมือ'), reader.S.on ? $t('เปิด', 'on') : $t('ปิด', 'off'), s => { reader.turn(!reader.S.on); s.textContent = reader.S.on ? $t('เปิด', 'on') : $t('ปิด', 'off'); });
  tg($t('เขียนด้วยนิ้ว'), 'finger', !penSeen); tg($t('ขีดทับเพื่อลบ'), 'scrub', true); tg($t('กล่องดินสอ'), 'pcase', innerWidth > 820, () => { side.drawCase(); fit(); }); tg($t('เสียงปากกา'), 'sound', true, audio); tg($t('หมึกเปียกวาวตอนเขียน'), 'gloss', false, () => { E.gloss = !!prefs.gloss; E.wetOn = true; need(); }); tg($t('มิเตอร์ความลื่น'), 'hud', false, () => { $('hud').hidden = !prefs.hud; need(); }); tg($t('ปลายเส้นไวขึ้น (ทดลอง)'), 'fast', false, () => toast(prefs.fast ? $t('มีผลเมื่อเปิดแอพใหม่ ถ้าเห็นภาพซ้อนตอนเลื่อนหรือซูมให้ปิด') : $t('มีผลเมื่อเปิดแอพใหม่')));
  if (window.setLang) li(LANG === 'en' ? 'Language · ภาษา' : 'ภาษา · Language', LANG === 'en' ? 'English' : 'ไทย', () => { closePop(); otherLang(); });
  li($t('แจ้งปัญหาหรือส่งความเห็น'), Help.bad() ? $t('พบข้อผิดพลาด') : '', () => { closePop(); Help.open(); });
  li($t('เครดิตและสิทธิ์การใช้'), '', () => { closePop(); Credit.open(); }).id = 'mCredit';
  li($t('ล้างหน้านี้'), '', () => { closePop(); mark(); const keep = o => { const y = Lay.at(page, o.z); return !!(y.off || y.lock); }; for (const k of ['strokes', 'tapes', 'objs', 'pics']) page[k] = page[k].filter(keep); clearSel(); sync(); touch(); toast(Lay.all(page).some(y => y.off || y.lock) ? $t('ล้างแล้ว ยกเว้นเลเยอร์ที่ซ่อนหรือล็อกไว้') : $t('ล้างแล้ว กดเลิกทำเพื่อเอาคืนได้')); }, true);
});
// เปลี่ยนภาษา: เก็บงานให้เสร็จก่อน แล้วเปิดแอพใหม่ในอีกภาษา
async function otherLang() { if (voice.on) return toast($t('หยุดอัดเสียงก่อน แล้วค่อยเปลี่ยนภาษา')); try { await flush(); } catch (e) { console.warn('lang', e); return; } setLang(LANG === 'en' ? 'th' : 'en'); }
if ($('bLang')) { const s = $('bLang').querySelector('span'); if (LANG === 'en') { s.textContent = 'ภาษาไทย'; s.lang = 'th'; } $('bLang').onclick = otherLang; }
function setScene() { E.flat = desk() ? 0 : 1; $('lamp').hidden = !desk(); E.desk = desk() ? DESKS[prefs.desk || 'ox'][1] : (getComputedStyle(document.body).backgroundColor.match(/[\d.]+/g) || [239, 238, 235]).slice(0, 3).map(v => v / 255); if (page) setPaper(); placeLamp(); }
new MutationObserver(() => E && setScene()).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); matchMedia('(prefers-color-scheme:dark)').addEventListener('change', () => E && setScene());

/* ---------- คลังสมุด ---------- */
const COV = ['#6f93e8', '#ef9aa9', '#7cc4a6', '#f0bf6a', '#a68be0', '#4a4d5c']; let libV = 'all';
const ago = t => { const d = new Date(t), n = new Date(), day = Math.round((new Date(n.getFullYear(), n.getMonth(), n.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5); return day <= 0 ? $t('วันนี้ ') + d.toLocaleTimeString(LOC, { hour: '2-digit', minute: '2-digit' }) : day === 1 ? $t('เมื่อวาน') : d.toLocaleDateString(LOC, { day: 'numeric', month: 'short', year: '2-digit' }); };
async function showShelf() { if (hand) hand.close();
  if (flip || queue.length) return; stopPly(); if (rep) $('rpEnd').click(); closePop(); stopEdit(); clearSel(); await flush(); $('shelf').hidden = false; await drawLib();
}
let libRun = 0;
async function drawLib() {
  if (libV.startsWith('f:') && !sget('c_' + libV.slice(2))) libV = 'all'; const run = ++libRun, q = $('q').value.trim().toLowerCase(), fo = libV.startsWith('f:') ? libV.slice(2) : null, inV = b => libV === 'trash' ? b.trash : !b.trash && (libV !== 'star' || b.star) && (!fo || folderIn(b) === fo), l = books.filter(b => inV(b) && b.title.toLowerCase().includes(q)).sort(prefs.sort === 'name' ? (a, b) => a.title.localeCompare(b.title, 'th') : (a, b) => b.at - a.at), out = [];
  $('sort').textContent = prefs.sort === 'name' ? $t('ตามชื่อ') : $t('ล่าสุด'); drawFolders(); $('libT').textContent = fo ? sget('c_' + fo) : { all: $t('สมุดทั้งหมด'), star: $t('รายการโปรด'), trash: $t('ถังขยะ') }[libV]; $('fMore').hidden = !fo; document.querySelectorAll('#side [data-v]').forEach(b => b.classList.toggle('on', b.dataset.v === libV)); safeBar(); if (shop) shop.bar();
  if ((libV === 'all' || fo) && !q) { const d = el('div'), n = el('button', 'cv new'); n.id = 'newBook'; n.ariaLabel = $t('สร้างสมุดใหม่'); n.append(svgI('plus')); n.onclick = () => newBook(); const i = el('div', 'bi'), t = el('div'); t.append(el('b', '', $t('สมุดใหม่'))); i.append(t); d.append(n, i); out.push(d);
    const d2 = el('div'), n2 = el('button', 'cv new'), i2 = el('div', 'bi'), t2 = el('div'); n2.id = 'impBook'; n2.ariaLabel = $t('นำเข้า PDF หรือย้ายจากแอพอื่น'); n2.append(svgI('pdf')); n2.onclick = () => openPop(n2, () => { H($t('นำเข้าเป็นสมุดใหม่')); const b = el('button', 'tb go', $t('เลือกไฟล์ PDF หรือรูป')); b.id = 'impGo'; b.onclick = () => { closePop(); askFile('books', 'application/pdf,.pdf,image/*', true); }; pop.append(b, el('p', '', $t('เลือกพร้อมกันได้หลายไฟล์ ไฟล์ละหนึ่งเล่ม ค้นหาข้อความใน PDF ได้เลย'))); H($t('ย้ายมาจากแอพอื่น')); pop.append(el('p', '', $t('ในแอพเดิม เปิดสมุดแล้วกดแชร์หรือส่งออก เลือกแบบ PDF แล้วนำไฟล์มาเปิดที่นี่ ลายมือเดิมจะอยู่ครบเป็นภาพ เขียนต่อและไฮไลต์ทับได้'))); }); t2.append(el('b', '', $t('นำเข้า PDF'))); i2.append(t2); d2.append(n2, i2); out.push(d2); }
  for (const b of l) {
    const d = el('div'), c = el('button', 'cv'), s = el('i'); c.ariaLabel = $t('เปิด ') + b.title; s.style.background = COV[b.cov % COV.length]; c.append(s, await mini(b.pages[0])); c.onclick = () => b.trash ? toast($t('กู้คืนสมุดก่อนจึงจะเปิดได้')) : openBook(b);
    const i = el('div', 'bi'), t = el('div'), m = el('button', 'ib'); t.append(el('b', '', b.title), el('small', '', $t`${b.sample ? $t('ตัวอย่าง') : ago(b.at)} · ${b.pages.some(Plan.virt) ? $t`จดแล้ว ${b.pages.filter(id => !Plan.virt(id) || wrote(b, id)).length}` : b.pages.length} หน้า`)); m.ariaLabel = $t('ตัวเลือกของ ') + b.title; m.append(svgI('more')); m.onclick = () => bookMenu(b, m); i.append(t); if (b.star) { const x = el('span', 'st'); x.append(svgI('star')); c.append(x); } i.append(m); d.append(c, i); out.push(d);
  }
  const hit = q && libV !== 'trash' ? (await study.search(q, books.filter(inV))).sort((a, b) => b.v - a.v) : []; if (run !== libRun) return;
  if (hit.length) { out.push(el('h3', 'sec', $t`พบในหน้าสมุด ${hit.length} หน้า`)); for (const x of hit.slice(0, 30)) { const d = el('div'), c = el('button', 'cv pg'), i = el('div', 'bi'), t = el('div'); c.ariaLabel = $t`เปิด ${x.b.title} หน้า ${x.i + 1}`; c.append(await mini(x.id)); c.onclick = async () => { await openBook(x.b, x.i); glowAt(x); }; t.append(el('b', '', study.snip(x)), el('small', '', $t`${x.b.title} · หน้า ${x.i + 1}`)); i.append(t); d.append(c, i); out.push(d); } }
  if (run !== libRun) return; if (!l.length && !hit.length && (q || libV !== 'all' && !fo)) out.push(el('p', 'none', q && libV === 'trash' ? $t('ไม่พบสมุดชื่อนี้ในถังขยะ') : q ? window.claude ? $t('ไม่พบคำนี้ ลายมือจะค้นเจอหลังเปิดสมุด กดปุ่มหน้าทั้งหมด แล้วให้ Claude อ่าน') : reader && reader.S.on ? reader.S.left ? $t`ยังไม่พบ กำลังอ่านลายมือ เหลืออีก ${reader.S.left} หน้า` : $t('ไม่พบคำนี้ในชื่อสมุด ลายมือ ข้อความที่พิมพ์ และข้อความใน PDF') : $t('ไม่พบคำนี้ในชื่อสมุด ข้อความที่พิมพ์ และข้อความใน PDF') : libV === 'trash' ? $t('ถังขยะว่างอยู่') : $t('ยังไม่มีรายการโปรด กดปุ่มสามจุดใต้สมุดเพื่อเพิ่ม'))); if (q && reader && !reader.S.on && libV !== 'trash') out.push(readOffer(el('div', 'note rdl'))); $('books').replaceChildren(...out);
}
// ถามชื่อในเมนูเดิม
function askName(h, v, f) { pop.replaceChildren(); H(h); const i = el('input', 'in'); i.id = 'rename'; i.ariaLabel = h; i.value = v; i.maxLength = 60; const ok = () => { const s = i.value.trim(); closePop(); if (s) f(s); }; i.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') ok(); }; const k = el('button', 'tb go', $t('บันทึก')); k.onclick = ok; pop.append(i, k); i.focus(); i.select(); }
function drawFolders() { $('fold').replaceChildren(...folders().map(f => { const b = el('button'), n = books.filter(x => !x.trash && folderIn(x) === f.id).length; b.dataset.v = 'f:' + f.id; b.append(svgI('folder'), el('span', '', f.n), el('small', '', String(n))); b.onclick = () => { libV = b.dataset.v; drawLib(); }; return b; })); }
$('fNew').onclick = () => openPop($('fNew'), () => askName($t('ชื่อโฟลเดอร์'), '', v => { libV = 'f:' + makeFolder(v); drawLib(); }), true);
$('fMore').onclick = () => openPop($('fMore'), () => { const id = libV.slice(2); li($t('เปลี่ยนชื่อ'), '', () => askName($t('ชื่อโฟลเดอร์'), String(sget('c_' + id)), v => { sset('c_' + id, v); drawLib(); })); li($t('ลบโฟลเดอร์'), '', () => { closePop(); sset('c_' + id, null); libV = 'all'; drawLib(); toast($t('ลบโฟลเดอร์แล้ว สมุดข้างในยังอยู่ครบ')); }, true); }, true);
const saveBook = async b => { if (!b.trash) delete b.sample; await Store.put('books', b); await drawLib(); };
function bookMenu(b, m) {
  openPop(m, () => {
    if (b.trash) { li($t('กู้คืน'), '', () => { closePop(); delete b.trash; saveBook(b); }); let arm = 0; li($t('ลบถาวร'), '', (s, x) => { if (!arm) { arm = 1; x.firstChild.textContent = $t('กดอีกครั้งเพื่อลบถาวร'); return; } closePop(); killBook(b); }, true); return; }
    li(b.star ? $t('เอาออกจากรายการโปรด') : $t('เพิ่มในรายการโปรด'), '', () => { closePop(); b.star = !b.star; saveBook(b); });
    li($t('เปลี่ยนชื่อ'), '', () => askName($t('ชื่อสมุด'), b.title, v => { b.title = v; saveBook(b); }));
    li($t('ย้ายเข้าโฟลเดอร์'), folderOf(b), () => { pop.replaceChildren(); H($t('ย้ายเข้าโฟลเดอร์')); const to = f => { closePop(); sset('f_' + b.id, f); saveBook(b); }, now = folderIn(b); for (const f of folders()) if (f.id !== now) li(f.n, '', () => to(f.id)); if (now) li($t('เอาออกจากโฟลเดอร์'), '', () => to(null)); li($t('โฟลเดอร์ใหม่'), '', () => askName($t('ชื่อโฟลเดอร์'), '', v => to(makeFolder(v)))); });
    if (!framed || downloads) li($t('บันทึกเป็นไฟล์สมุด'), '', () => { closePop(); backup([b]); });
    H($t('สีสันปก')); const g = el('div', 'g'); COV.forEach((c, k) => { const x = el('button', 'sw' + (b.cov % COV.length === k ? ' on' : '')), i = el('i'); i.style.background = c; x.ariaLabel = $t('สีปก ') + (k + 1); x.append(i); x.onclick = () => { closePop(); b.cov = k; saveBook(b); }; g.append(x); }); pop.append(g);
    li($t('ย้ายไปถังขยะ'), '', () => { closePop(); b.trash = Date.now(); saveBook(b); toast($t('ย้ายไปถังขยะแล้ว กู้คืนได้ทุกเมื่อ')); }, true);
  }, true);
}
async function killBook(b) { if (voice.same(b.id)) await voice.stop(); const L = b.pages.filter(id => !Plan.virt(id) || wrote(b, id)); if (cloud) { for (const p of L) cloud.dropPage(await grab(p)); cloud.killBook(b); } for (const p of b.pages) cache.delete(p); for (const p of L) await Store.del('pages', p); await Store.del('books', b.id); for (const m of voice.of(b.id)) await voice.remove(m.id); if (cloud) cloud.kick(); sweep(); books = books.filter(x => x !== b); if (book && book.id === b.id) book = null; drawLib(); }
// ลบไฟล์รูปที่ไม่มีหน้าไหนใช้แล้วออกจากเครื่อง ทำหลังลบหน้าหรือสมุดถาวรเท่านั้น
async function usedPics(f = 'u') { const s = new Set(), add = l => (l || []).forEach(o => o[f] && s.add(o[f])); if (side) add(side.pics()); if (packs) add(packs.pics()); for (const p of [...await Store.all('pages'), ...cache.values(), page]) add(p.pics); if (nb && nb.bk) s.add(nb.bk[f]); for (const q of [...undo, ...redo]) add(q.g); if (clip) add(clip.g); return s; }
let swT; const sweep = () => { clearTimeout(swT); swT = setTimeout(async () => { try { await pics.sweep(await usedPics('im')); } catch (e) { console.warn('sweep', e); } }, 3000); };
let qT; $('q').oninput = () => { clearTimeout(qT); qT = setTimeout(drawLib, 180); }; $('q').onkeydown = e => e.stopPropagation(); $('sort').onclick = () => { prefs.sort = prefs.sort === 'name' ? 'at' : 'name'; savePrefs(); drawLib(); }; document.querySelectorAll('#side>[data-v]').forEach(b => b.onclick = () => { libV = b.dataset.v; drawLib(); }); $('bBack').onclick = () => backPop(); $('bShelf').onclick = showShelf;
let nb = null;
function newBook(plan) {
  if (!room(1, () => newBook(plan))) return;
  const n = new Date(), y0 = n.getFullYear(), ys = n.getMonth() > 8 ? [y0 + 1, y0] : [y0, y0 + 1]; nb = { cov: books.length % COV.length, paper: 'white', rule: 3, plan: plan === true, y: ys[0], ws: LOC.startsWith('en-US') ? 0 : 1 }; $('nbT').value = '';
  const opt = (id, l, k) => $(id).replaceChildren(...l.map(([v, t]) => { const b = el('button', 'tb' + (nb[k] === v ? ' on' : ''), t); b.type = 'button'; b.ariaPressed = nb[k] === v; b.onclick = () => { nb[k] = v; show(); }; return b; }));
  const show = () => {
    opt('nbK', [[false, $t('สมุดจด')], [true, $t('แพลนเนอร์')]], 'plan'); opt('nbY', ys.map(y => [y, $t`ปี ${yearOf(y)}`]), 'y'); opt('nbW', [[1, $t('เริ่มวันจันทร์')], [0, $t('เริ่มวันอาทิตย์')]], 'ws'); for (const e of document.querySelectorAll('#nb [data-p]')) e.hidden = (e.dataset.p === '1') !== nb.plan; $('nbT').placeholder = nb.plan ? $t`แพลนเนอร์ ${yearOf(nb.y)}` : $t`สมุดเล่มที่ ${books.length + 1}`;
    const s = nb.plan ? `pl${nb.y}${nb.ws ? 'm' : 's'}-y` : nb.tpl, mv = !nb.plan && nb.mt && packs.find(nb.mt); $('nbv').replaceChildren(...(mv ? [packs.thumb(mv)] : s ? [tplPic(s, nb.paper, 66)] : [])); $('nbv').style.background = `linear-gradient(90deg,${COV[nb.cov]} 0 8%,#0000 8%),${ruleBg(PAPERS[nb.paper], nb.rule)}`; if (nb.bk && !nb.plan) { const s = pics.size(nb.bk.im), c = el('canvas'), x = c.getContext('2d'); c.width = 132; c.height = 187; x.scale(.132, .132); if (s) pics.back(x, { pics: [back.make(nb.bk.im, s.width, s.height)] }); rule2D(x, nb); $('nbv').replaceChildren(c); }
    const pb = el('button', 'tb' + (nb.bk ? ' on' : ''), nb.bk ? $t('เอารูปพื้นหลังออก') : $t('ใช้รูปเป็นพื้นหลัง')); pb.type = 'button'; pb.id = 'nbBk'; pb.onclick = () => { if (nb.bk) { nb.bk = null; show(); } else askFile('nback', 'image/*', false); }; $('nbB').replaceChildren(pb); $('nbC').replaceChildren(...COV.map((c, k) => { const x = el('button', 'sw' + (nb.cov === k ? ' on' : '')), i = el('i'); x.type = 'button'; i.style.background = c; x.ariaLabel = $t('สีปก ') + (k + 1); x.append(i); x.onclick = () => { nb.cov = k; show(); }; return x; })); };
  nb.show = show; show(); paperPick($('nbR'), $('nbP'), nb, show, $('nbM'), v => { if (nb.mt === v.id) { nb.mt = ''; nb.rule = 3; } else Object.assign(nb, { mt: v.id, tpl: '', paper: v.paper, rule: v.rule }); show(); }); $('nbM').scrollLeft = 0; $('sheet').hidden = false; if (!navigator.maxTouchPoints) $('nbT').focus();
}
async function nbBack(f) { const n = nb; try { const q = await pics.add(f, 2200); if (nb === n && !$('sheet').hidden) { nb.bk = q; nb.show(); } } catch (e) { console.warn('back', e); toast($t('เปิดรูปนี้ไม่ได้ ลองใช้ไฟล์ JPG หรือ PNG')); } }
$('nbX').onclick = () => $('sheet').hidden = true; $('sheet').onclick = e => { if (e.target === $('sheet')) $('sheet').hidden = true; }; $('nbT').onkeydown = e => { if (e.key !== 'Enter') e.stopPropagation(); };
$('nb').onsubmit = async e => { e.preventDefault(); $('sheet').hidden = true; const b = { id: uid(), title: $('nbT').value.trim() || $('nbT').placeholder, cov: nb.cov, pages: [], at: Date.now() }; let i = 0; if (nb.plan) { b.pages = Plan.pages(nb.y, nb.ws, Object.keys(PAPERS).indexOf(nb.paper), Math.random().toString(36).slice(2, 8).padEnd(6, '0')); const k = Plan.today({ y: nb.y }); i = k ? b.pages.findIndex(id => id.endsWith('-' + k)) : 0; } else { const f = nb.mt && packs.fill(nb.mt) || {}, p = newPage({ ...f, pics: [...(nb.bk ? [back.make(nb.bk.im, nb.bk.w, nb.bk.h)] : Back.of(f)), ...Back.rest(f)], paper: nb.paper, rule: nb.rule, ...(nb.tpl ? { tpl: nb.tpl } : {}) }); b.pages = [p.id]; await Store.put('pages', p); } b.last = i; await Store.put('books', b); books.push(b); if (libV.startsWith('f:')) sset('f_' + b.id, libV.slice(2)); openBook(b, i); if (nb.plan && !prefs.plTip) { prefs.plTip = 1; savePrefs(); setTimeout(() => toast($t('แตะวันที่หรือแถบเดือน เพื่อไปหน้านั้น')), 900); } };
// ภาพย่อโดยถอดรูปพื้นหลังแค่ขนาดเล็ก ไม่ดึงหน้าเต็มเข้าแรม
async function mini(id) {
  if (page && id === page.id) return thumb(page); let p = cache.get(id) || await peek(id); if (!p || p.bgId && !p.bg) p = await getPage(id); if (p.pics.length) await pics.load(p); let b = null; if (p.bg && !p.bmp) { b = await createImageBitmap(p.bg, { resizeWidth: 300, resizeHeight: 424, resizeQuality: 'medium' }).catch(() => null); p = { ...p, bmp: b }; } const c = thumb(p); if (b) b.close(); return c;
}
// เส้นบรรทัดบนรูปพื้นหลัง ตำแหน่งตรงกับที่การ์ดจอวาดบนกระดาษเปล่า
function rule2D(g, p) {
  const k = p.rule, q = PAPERS[p.paper] || PAPERS.white; if (!k) return; g.save(); g.strokeStyle = g.fillStyle = `rgb(${q.rule.map(v => Math.round(v * 255))})`; g.globalAlpha = .85; g.lineWidth = 1.1; g.beginPath(); const h = (x, y, z) => { g.moveTo(x, y); g.lineTo(z, y); }, v = (x, a, b) => { g.moveTo(x, a); g.lineTo(x, b); };
  if (k === 1) for (let y = 120; y < 1380; y += 34) h(0, y, PW); else if (k === 2) { for (let x = 25; x < PW; x += 25) v(x, 0, PH); for (let y = 7; y < PH; y += 25) h(0, y, PW); } else if (k === 3) { for (let x = 25; x < PW; x += 25) for (let y = 7; y < PH; y += 25) { g.moveTo(x + 1.3, y); g.arc(x, y, 1.3, 0, Math.PI * 2); } g.fill(); } else if (k === 4) { for (let y = 120; y < 1160; y += 34) h(280, y, PW); v(280, 0, 1170); h(0, 1174, PW); }
  if (k !== 3) g.stroke(); g.restore();
}
function thumb(p) {
  const c = el('canvas'); c.width = 300; c.height = 424; const x = c.getContext('2d'), k = .3, q = PAPERS[p.paper] || PAPERS.white; x.fillStyle = css3(q); x.fillRect(0, 0, 300, 424); x.scale(k, k); const bk = pics.back(x, p); if (p.bmp) { if (bk) x.globalCompositeOperation = 'multiply'; x.drawImage(p.bmp, 0, 0, PW, PH); x.globalCompositeOperation = 'source-over'; } else if (tplOf(p)) paintTpl(x, p); x.globalAlpha = 1;
  x.strokeStyle = x.fillStyle = `rgb(${q.rule.map(v => v * 255)})`; x.globalAlpha = .55; x.lineWidth = 1.6; if (p.rule === 1 || p.rule === 4 || p.rule === 2) { x.beginPath(); for (let y = 120; y < PH - 30; y += p.rule === 2 ? 50 : 34) { x.moveTo(p.rule === 4 ? 280 : 0, y); x.lineTo(PW, y); } if (p.rule === 2) for (let a = 0; a < PW; a += 50) { x.moveTo(a, 0); x.lineTo(a, PH); } x.stroke(); }
  x.globalAlpha = 1; x.lineCap = x.lineJoin = 'round'; paint2D(x, p, k, inkThin(3)); return c;
}
// วิธีวาดเส้นแบบเบา: ลำดับอยู่ในช่วง lo ถึง hi , al = ความทึบ
const inkThin = min => (x, p, lo, hi, al = 1) => { const dark = (PAPERS[p.paper] || {}).dark; for (const pass of [1, 0]) for (const s of p.strokes) { const z = s.z || 0; if (z < lo && lo >= 0 || z >= hi || (s.b === B.HL) !== !!pass) continue; x.globalAlpha = (s.b === B.SMEAR ? .1 : 1) * al; x.globalCompositeOperation = pass && !dark ? 'multiply' : 'source-over'; x.strokeStyle = s.b === B.HOLO ? '#b9a4ff' : hex(s.c); x.lineWidth = Math.max(min, s.w * (s.b === B.HL ? 1 : .85)); x.lineCap = x.lineJoin = 'round'; x.beginPath(); if (s.p[2] < 0) { for (let i = 0; i < s.p.length; i += PS) if (s.p[i + 2] < 0) x.moveTo(s.p[i], s.p[i + 1]); else x.lineTo(s.p[i], s.p[i + 1]); } else for (let i = 0; i < s.p.length; i += PS * 3) x.lineTo(s.p[i], s.p[i + 1]); if (s.p[s.p.length - PS + 2] > 0) x.lineTo(s.p[s.p.length - PS], s.p[s.p.length - PS + 1]); x.stroke(); } x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; };
// ทั้งหน้าบนผืนภาพธรรมดา: ทีละเลเยอร์จากล่างขึ้นบน ไฮไลต์ของเลเยอร์จางวาดตรงๆ จะได้ยังโปร่งเหมือนหมึกจริง ส่วนเทปอยู่บนสุดเสมอ
function paint2D(x, p, k, ink) {
  if (!Lay.has(p)) { pics.layers(x, p, k, (lo, hi) => ink(x, p, lo, hi)); drawObjs2D(x, p); return; }
  p.layers.forEach((y, r) => { if (y.off) return; const q = { ...Lay.only(p, r), tapes: [] }, a = Lay.alpha(y); if (a < 1) { ink(x, { ...q, strokes: q.strokes.filter(s => s.b === B.HL) }, -1, Infinity, a); q.strokes = q.strokes.filter(s => s.b !== B.HL); } Lay.fade(x, a, g => { pics.layers(g, q, k, (lo, hi) => ink(g, q, lo, hi)); drawObjs2D(g, q); }); });
  drawObjs2D(x, { ...p, objs: [] });
}
function cut2D(x, p, z, f) { const h = pics.holes(p, z); x.save(); for (const q of h) { x.beginPath(); x.rect(-99, -99, PW + 198, PH + 198); q.forEach((v, i) => x[i ? 'lineTo' : 'moveTo'](...v)); x.closePath(); x.clip('evenodd'); } f(); x.restore(); }
function text2D(x, o, p) { cut2D(x, p, o.z, () => { x.font = `400 ${o.size}px ${own.css(o.f)}`; x.fillStyle = hex(o.c); x.textBaseline = 'middle'; wrapText(o).forEach((l, i) => x.fillText(l, o.x, o.y + (i + .5) * o.size * 1.45)); }); }
// skip = ข้อความที่อยู่ในพื้นหลังแล้ว (lowOf)
function drawObjs2D(x, p, skip) {
  const al = o => { x.globalAlpha = Lay.alpha(Lay.at(p, o.z)); }; for (const o of p.objs || []) if (Lay.seen(p, o.z) && !(skip && skip.has(o))) { al(o); text2D(x, o, p); } x.globalAlpha = 1;
  for (const t of p.tapes) if (!t.up && Lay.seen(p, t.z)) cut2D(x, p, t.z, () => { al(t); x.translate(t.x, t.y); x.rotate(t.a); x.fillStyle = PATC[t.pat]; x.fillRect(0, -t.h / 2, t.len, t.h); });
}

/* ---------- สำรองและกู้คืน ---------- */
// ระบบขาย (store/shop.js) มีเฉพาะรุ่นที่เปิดขายแล้ว ที่อื่น shop เป็น null และสร้างสมุดได้ไม่จำกัด
// นับเฉพาะสมุดที่ผู้ใช้สร้างเอง สมุดตัวอย่าง (รหัสขึ้นต้น eg-) สมุดในถังขยะ และสมุดที่มีก่อนเปิดขาย ไม่นับ  การเปิด เขียน กู้คืน และซิงก์ไม่มีเพดาน
const counted = () => books.filter(b => !b.sample && !b.trash && !b.id.startsWith('eg-') && !(prefs.had || []).includes(b.id)).length, room = (n, next, part) => !shop || shop.room(n, next, part);
const DAYMS = 864e5, mine = () => books.filter(b => !b.sample && !b.trash), alone = () => !!cloud && ['none', 'paused', 'off', 'login'].includes(cloud.S.state);
const saveFile = async (name, blob) => { if (downloads) return downloads.save({ filename: name, data: blob }); const a = el('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); };
function startVault() {
  vault = makeVault({ kit: () => packs, own: own.vault, okFont: own.okF, uid, study, voice, pics, papers: PAPERS, plan: Plan.ok, wrote, folderOf, marked, make: (b, c, w, p, s) => mkStroke(b, c, w, p, s),
    // โหลดของที่ยังไม่อยู่ในเครื่องให้ครบก่อนเก็บลงไฟล์
    async page(id) { const p = await peek(id); if (!p) return null; if (p.bgId && !p.bg && cloud) await cloud.bg(p); if (pics.missing(p)) { for (let i = 0; i < 40 && pics.missing(p); i++) { await pics.load(p); if (!pics.missing(p) || !cloud || !p.pics.some(o => o.u)) break; await nap(200); } } return p; },
    async audio(r, i) { return await voice.getSeg(r.id, i) || (r.segs[i].a && cloud ? await cloud.audio(r, i) : null); },
    async keep(b, ps, x) { if (b.pages.some(Plan.virt)) { b.up = {}; for (const p of ps) b.up[p.id] = 1; } for (const p of ps) await Store.put('pages', named(p)); await Store.put('books', b); books.push(b); if (x.folder) sset('f_' + b.id, makeFolder(x.folder)); x.marks.forEach(id => setMark(id, true)); } });
}
let backing = false;
async function backup(l, all) {
  if (backing) return; backing = true; stopEdit(); await flush(); const d = new Date(), z = n => String(n).padStart(2, '0'), day = `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
  try {
    const { blob, miss } = await vault.save(l, (i, n) => toast($t`กำลังเก็บหน้า ${i} จาก ${n}`), all && hand.dump()), one = l.length === 1; await saveFile(`${one ? l[0].title.replace(/[\\/:*?"<>|]/g, ' ') : $t('สำรองสมุด')} ${day}.zip`, blob);
    if (!one || mine().length === 1) { if (!miss) prefs.backAt = Date.now(); savePrefs(); } toast(miss ? $t`บันทึกแล้ว แต่มี ${miss} รายการที่ยังโหลดมาไม่ครบ ลองใหม่เมื่อมีเน็ต` : $t('บันทึกไฟล์แล้ว เก็บไว้นอกเครื่องนี้จะปลอดภัยที่สุด')); if (!$('shelf').hidden) safeBar();
  } catch (e) { console.warn('backup', e); toast(e && e.code === 'declined' ? $t('ยังไม่ได้บันทึกไฟล์') : e && e.code === 'host_unavailable' ? $t('แอพนี้บันทึกไฟล์ไม่ได้ เปิดลิงก์ในเบราว์เซอร์แทน') : e && (e.name === 'big' || e.code === 'too_large') ? $t('ไฟล์ใหญ่เกินไป ลองบันทึกทีละเล่มจากเมนูของสมุด') : $t('สำรองไม่สำเร็จ ลองใหม่อีกครั้ง')); } finally { backing = false; }
}
$('bHelp').onclick = () => Help.open();
function backPop() { openPop($('bBack'), () => { H($t('สำรองและกู้คืน')); const n = mine().length; pop.append(el('p', '', (prefs.backAt ? $t`สำรองล่าสุด ${ago(prefs.backAt)} ` : '') + $t('ไฟล์เดียวเก็บครบทั้งลายมือ รูป เสียง โฟลเดอร์ และลายมือที่สอนไว้')));
  if (!framed || downloads) { if (n) { const b = el('button', 'tb go', $t`สำรอง ${n} เล่ม`); b.id = 'bkGo'; b.onclick = () => { closePop(); backup(mine(), true); }; pop.append(b); } else pop.append(el('p', '', $t('ยังไม่มีสมุดของคุณให้สำรอง'))); }
  if (side.auto.can) { const A = side.auto; H($t('สำรองเองอัตโนมัติ')); if (!A.on) { pop.append(el('p', '', $t('เลือกโฟลเดอร์ครั้งเดียว สมุดที่เปลี่ยนจะถูกเก็บลงไปเอง ถ้าเลือกโฟลเดอร์ของ Google Drive, OneDrive หรือ Dropbox ก็จะมีสำเนาอยู่นอกเครื่องด้วย'))); li($t('เลือกโฟลเดอร์'), '', () => { closePop(); A.choose().then(v => v && drawLib()); }).id = 'autoGo'; } else { pop.append(el('p', '', !A.ok ? $t('ต้องอนุญาตโฟลเดอร์อีกครั้งก่อน') : A.S.last ? $t('เก็บลงโฟลเดอร์ล่าสุด ') + ago(A.S.last) : $t('เปิดอยู่'))); if (!A.ok) li($t('อนุญาตโฟลเดอร์'), '', () => { closePop(); A.allow(); }); li($t('เปลี่ยนโฟลเดอร์'), '', () => { closePop(); A.choose(); }); li($t('ปิด', 'turn'), '', () => { closePop(); A.stop(); toast($t('ปิดแล้ว ไฟล์ที่เก็บไว้ยังอยู่ในโฟลเดอร์')); }); } H($t('จากไฟล์')); }
  li($t('กู้คืนจากไฟล์'), '', () => { closePop(); askFile('vault', '.zip,application/zip', false); }); }, true); }
// ไม่มีซิงก์ สมุดมีอยู่ที่เดียว จึงเตือนให้สำรองเมื่อมีงานใหม่เกินสัปดาห์
function safeBar() { const A = side && side.auto; if (A && A.on && !A.ok && A.dir && libV !== 'trash') { const b = el('button', 'tb go', $t('อนุญาต')); b.onclick = () => A.allow(); $('safe').replaceChildren(el('p', '', $t('สำรองอัตโนมัติหยุดอยู่ เบราว์เซอร์ต้องการให้อนุญาตโฟลเดอร์สำรองอีกครั้ง')), b); $('safe').hidden = false; return; } if (A && A.on && A.ok) { $('safe').hidden = true; return; } const d = $('safe'), l = mine(), old = Date.now() - (prefs.backAt || 0) > 7 * DAYMS && l.some(b => b.at > (prefs.backAt || 0)); d.hidden = !(alone() && l.length && old && libV !== 'trash' && (!framed || downloads)) || prefs.noSafe > Date.now(); if (d.hidden) return; const b = el('button', 'tb go', $t('สำรองตอนนี้')), x = el('button', 'tb', $t('ไว้ทีหลัง')), link = cloud.S.state === 'off'; b.onclick = () => backup(mine(), true); if (link) { b.className = 'tb'; b.textContent = $t('สำรองเป็นไฟล์'); } x.onclick = () => { prefs.noSafe = Date.now() + 3 * DAYMS; savePrefs(); safeBar(); }; d.replaceChildren(el('p', '', link ? $t('สมุดอยู่ในเครื่องนี้ที่เดียว เปิดซิงก์กับ Google Drive หรือสำรองเป็นไฟล์ไว้ ถ้าเครื่องหายจะได้เอากลับมาได้') : $t('สมุดอยู่ในเครื่องนี้ที่เดียว สำรองเป็นไฟล์ไว้ ถ้าเครื่องหายหรือล้างเบราว์เซอร์จะได้เอากลับมาได้')), x, b); if (link) { const g = el('button', 'tb go', $t('เปิดซิงก์')); g.onclick = () => syncPop(g); d.append(g); } }
let rs = null; const closeRs = () => { rs = null; $('rst').hidden = true; }; $('rsX').onclick = closeRs; $('rst').onclick = e => { if (e.target === $('rst') && !(rs && rs.busy)) closeRs(); };
async function openVault(f) {
  if (await packs.isFile(f)) return packs.receive(f);
  toast($t('กำลังเปิดไฟล์')); let F; try { F = await vault.open(f); } catch (e) { console.warn('vault', e); toast({ newer: $t('ไฟล์นี้มาจากแอพรุ่นใหม่กว่า อัปเดตแอพก่อนแล้วลองอีกครั้ง'), broken: $t('ไฟล์นี้เสีย เปิดไม่ได้ ลองใช้ไฟล์สำรองอื่น') }[e && e.name] || $t('ไฟล์นี้ไม่ใช่ไฟล์สำรองของแอพนี้')); return; }
  rs = { F, on: new Set() }; const l = F.M.books, have = new Set(books.map(b => b.id)), at = +F.M.at; $('rsD').textContent = $t`${isFinite(at) ? $t`สำรองเมื่อ ${ago(at)} ` : ''}สมุดที่กู้คืนจะเพิ่มเป็นเล่มใหม่ ไม่เขียนทับของเดิม`; if (!l.length) { toast($t('ไฟล์นี้ไม่มีสมุดอยู่ข้างใน')); return; }
  const go = $('rsGo'), hn = hand.count(F.M.hand), lab = () => { go.textContent = rs.on.size ? $t`กู้คืน ${rs.on.size} เล่ม` : rs.hand ? $t('กู้คืนลายมือ') : rs.kit ? $t('กู้คืนสติกเกอร์และแม่แบบ') : $t('เลือกสมุดก่อน'); go.disabled = !rs.on.size && !rs.hand && !rs.kit; }, kn = F.z.has('kit.zip') ? Math.max(1, F.M.kit | 0) : 0;
  $('rsL').replaceChildren(...l.map((b, i) => { const w = el('label', 'rsb'), c = el('input'), t = el('span'); c.type = 'checkbox'; c.checked = !have.has(b.id); if (c.checked) rs.on.add(i); c.onchange = () => { c.checked ? rs.on.add(i) : rs.on.delete(i); lab(); }; t.append(el('b', '', String(b.title || $t('ไม่มีชื่อ'))), el('small', '', $t`${b.pages.length} หน้า${have.has(b.id) ? $t(' · มีอยู่ในเครื่องนี้แล้ว') : ''}`)); w.append(c, t); return w; })); if (hn) { const w = el('label', 'rsb'), c = el('input'), t = el('span'); c.type = 'checkbox'; c.id = 'rsH'; rs.hand = c.checked = true; c.onchange = () => { rs.hand = c.checked; lab(); }; t.append(el('b', '', $t('ลายมือที่สอนไว้')), el('small', '', $t`${hn} ตัว เติมเฉพาะตัวที่ยังไม่มีในเครื่องนี้`)); w.append(c, t); $('rsL').append(w); } if (kn) { const w = el('label', 'rsb'), c = el('input'), t = el('span'); c.type = 'checkbox'; c.id = 'rsK'; rs.kit = c.checked = true; c.onchange = () => { rs.kit = c.checked; lab(); }; t.append(el('b', '', $t('สติกเกอร์และแม่แบบ')), el('small', '', $t`${kn} ชิ้น เติมเฉพาะที่ยังไม่มีในเครื่องนี้`)); w.append(c, t); $('rsL').append(w); } lab(); $('rsX').hidden = false; $('rst').hidden = false;
  go.onclick = async () => {
    if (!rs || rs.busy) return; const me = rs, L = [...me.on].sort((a, b) => a - b).map(i => l[i]); me.busy = true; go.disabled = true; $('rsX').hidden = true; let ok = 0; const bad = [];
    for (const [i, b] of L.entries()) { go.textContent = $t`กำลังกู้คืน ${i + 1} จาก ${L.length}`; try { await vault.restore(me.F, b, String(b.title || '') + (have.has(b.id) ? $t(' (กู้คืน)') : '')); ok++; } catch (e) { console.warn('restore', e); bad.push(String(b.title || $t('ไม่มีชื่อ')).slice(0, 30)); } }
    const got = me.hand ? await hand.refill(me.F.M.hand) : 0; let gk = 0; if (me.kit) try { gk = await packs.restore(new Blob([await me.F.z.get('kit.zip')])); } catch (e) { console.warn('restore kit', e); } closeRs(); recChanged(); await showShelf(); if (libV === 'trash') { libV = 'all'; drawLib(); } toast(bad.length ? $t`กู้คืนได้ ${ok} เล่ม ที่ไฟล์เสียคือ ${bad.join(', ')}` : [ok && $t`กู้คืนแล้ว ${ok} เล่ม`, me.hand && (got ? $t`เติมลายมือ ${got} ตัว` : $t('ลายมือมีครบอยู่แล้ว')), me.kit && gk && $t`เติมสติกเกอร์และแม่แบบ ${gk} ชิ้น`].filter(Boolean).join(' ')); if (cloud) cloud.kick(0);
  };
}

/* ---------- รายการหน้า ---------- */
function glowAt(x) { glow = { id: x.id, bb: x.r.map(r => r.bb) }; const b = x.r[0].bb; view = { ...view, y: Math.min(view.y, E.h * .45 - (b[1] + b[3]) / 2 * view.s) }; applyView(); need(); }
let onlyM = false, phit = new Map(), pRun = 0, pT, reading2 = null;
async function filterPages() {
  const q = $('pq').value.trim(), run = ++pRun, l = q ? await study.search(q, [book]) : [], nz = s => s.replace(/\s+/g, '').toLowerCase(), byName = new Set(q ? book.pages.filter(id => Plan.virt(id) && nz(Plan.label(id, true)).includes(nz(q))) : []); if (run !== pRun) return; phit = new Map(l.map(x => [x.id, x]));
  for (const d of $('thumbs').children) { const x = phit.get(d.dataset.p); d.hidden = d.classList.contains('none') ? !q || l.length > 0 || byName.size > 0 : !!q && !x && !byName.has(d.dataset.p) || onlyM && !(d.dataset.p && marked(d.dataset.p)); const s = d.querySelector('small'); if (s) s.textContent = x ? study.snip(x) : ''; }
}
// ชวนเปิดค้นลายมือ และบอกความคืบหน้าของการอ่าน
function readOffer(d) { const b = el('button', 'tb go', $t('เปิดค้นหาลายมือ')); b.onclick = () => { reader.turn(true); if (!$('shelf').hidden) drawLib(); }; d.replaceChildren(el('p', '', $t`ให้แอพอ่านลายมือในเครื่องนี้ แล้วค้นคำที่เขียนได้ ลายมือไม่ถูกส่งออกไปไหน โหลดตัวอ่านครั้งเดียว ${Math.round(reader.S.size / 1e6)}\u00a0MB`), b); return d; }
let rdT = 0, rdLast = 0;
function readState(S) {
  if (!$('pages').hidden) localBar(); const n = Date.now(), end = !S.left; clearTimeout(rdT); if (end || n - rdLast > 2500) { rdLast = n; again(); } else rdT = setTimeout(() => { rdLast = Date.now(); again(); }, 2500);
  function again() { if (!$('pages').hidden && $('pq').value.trim()) filterPages(); if (!$('shelf').hidden && $('q').value.trim()) drawLib(); }
}
function localBar() {
  const d = $('rd'), S = reader.S; d.hidden = S.on && S.state === 'idle'; if (d.hidden) return; if (!S.on) { readOffer(d); return; }
  const w = S.state === 'wait', t = w ? $t('ยังโหลดตัวอ่านลายมือไม่ได้ ต่อเน็ตแล้วแอพจะลองใหม่เอง') : S.state === 'read' ? $t`กำลังอ่านลายมือ เหลืออีก ${S.left} หน้า เขียนต่อได้ตามปกติ` : $t`กำลังเตรียมตัวอ่านลายมือ ${S.got ? Math.min(99, Math.round(S.got / S.size * 100)) + '%' : ''}`, k = w ? $t('ลองตอนนี้') : $t('ปิด');
  if (d.dataset.k !== k || !d.firstChild || !d.lastChild || d.childNodes.length !== 2) { const b = el('button', 'tb', k); b.onclick = () => w ? reader.go() : reader.turn(false); d.replaceChildren(el('p'), b); d.dataset.k = k; } d.firstChild.textContent = t;
}
async function readBar() {
  if (reader) { delete $('rd').dataset.k; localBar(); return; }
  const d = $('rd'); if (reading2) return; const b = book, l = await study.unread(b); await study.ready; if (b !== book || reading2) return; d.hidden = !l.length || study.off; if (d.hidden) return;
  if (!study.can) { d.replaceChildren(el('p', '', $t('ตอนนี้ค้นได้เฉพาะข้อความที่พิมพ์และข้อความใน PDF') + (window.claude ? $t(' ถ้าจะค้นลายมือ ให้เปิดแอพจากลิงก์บน claude.ai') : ''))); return; }
  const go = el('button', 'tb go', $t`ให้ Claude อ่าน ${l.length} หน้า`); go.id = 'rdGo'; d.replaceChildren(el('p', '', $t`ลายมือใน${l.length === b.pages.length ? $t('สมุดนี้') : $t` ${l.length} หน้า`}ยังค้นไม่ได้ ให้ Claude อ่านครั้งเดียวก็ค้นได้ทุกเครื่อง ภาพหน้าจะถูกส่งให้ Claude และใช้โควตาของคุณ`), go);
  go.onclick = async () => {
    const ctl = reading2 = new AbortController(), p = el('p', '', $t('กำลังเริ่มอ่าน')), x = el('button', 'tb', $t('หยุด')); x.onclick = () => ctl.abort(); d.replaceChildren(p, x); let m;
    try { m = await study.read(l, (i, n) => { p.textContent = $t`Claude กำลังอ่าน ${Math.min(n, i + 1)} จาก ${n} หน้า`; filterPages(); }, ctl.signal); } catch (e) { console.warn('read', e); m = $t('อ่านไม่สำเร็จ ลองใหม่อีกครั้ง'); }
    reading2 = null; toast(m || (ctl.signal.aborted ? $t('หยุดอ่านแล้ว') : $t('อ่านครบแล้ว ค้นหาได้เลย'))); if (!$('pages').hidden) { readBar(); filterPages(); }
  };
}
let thIO = null, pgOpen = null;
function watchThumbs(l) {
  if (thIO) thIO.disconnect(); const big = l.length > 60, Q = new Set(); let on = false; const me = thIO = new IntersectionObserver(es => { for (const e of es) { const b = e.target; if (e.isIntersecting) { if (!b.querySelector('canvas')) Q.add(b); } else { Q.delete(b); if (big) { const c = b.querySelector('canvas'); if (c) { c.width = 0; c.remove(); } } } } run(); }, { root: $('pages'), rootMargin: '700px 0px' });
  async function run() { if (on) return; on = true; while (Q.size && thIO === me && !$('pages').hidden) { const b = Q.values().next().value; Q.delete(b); try { const c = await mini(b.dataset.id); if (!b.querySelector('canvas')) b.prepend(c); } catch (e) { console.warn('thumb', e); } } on = false; }
  for (const d of l) { const b = d.querySelector('button[data-id]'); if (b) me.observe(b); }
}
async function showPages(find) {
  if (rep || flip) return; closePop(); stopEdit(); if ($('pages').hidden) $('pq').value = ''; $('pages').hidden = false; readBar(); markBtn(); if (find === true) $('pq').focus(); const out = [], ids = [...book.pages];
  for (const [i, id] of ids.entries()) {
    const d = el('div', 'th' + (i === pi ? ' on' : '')), b = el('button'); b.ariaLabel = $t`ไปหน้า ${i + 1}`; b.dataset.id = id; if (marked(id)) b.append(el('i', 'rb')); b.onclick = async () => { const x = phit.get(id); if (i !== pi) { const p = await getPage(id); if (book.pages[i] !== id) return; usePage(p, i); near(); } $('pages').hidden = true; need(); if (x) glowAt(x); }; d.dataset.p = id;
    const r = el('div', 'bi'), t = el('div', '', Plan.virt(id) && Plan.label(id) || $t`หน้า ${i + 1}`), m = el('button', 'ib'); m.ariaLabel = $t`ตัวเลือกหน้า ${i + 1}`; m.append(svgI('more')); t.append(el('small')); r.append(t, m); d.append(b, r); out.push(d);
    m.onclick = async () => { const p = id === page.id ? page : await getPage(id); openPop(m, () => {
      const mv = j => { const c = page.id; book.pages.splice(j, 0, book.pages.splice(i, 1)[0]); pi = book.pages.indexOf(c); done(); };
      li(marked(id) ? $t('เอาที่คั่นออก') : $t('คั่นหน้านี้ไว้'), '', () => { setMark(id, !marked(id)); if (p === page) drawTapes(); closePop(); showPages(); });
      if (i) li($t('ย้ายไปก่อนหน้า'), '', () => mv(i - 1)); if (i < ids.length - 1) li($t('ย้ายไปถัดไป'), '', () => mv(i + 1));
      li($t('ทำสำเนา'), '', async () => { const n = { ...slim(p), id: uid(), ...(Plan.virt(id) && p.tpl === undefined ? { tpl: id.replace(/^(pl\d{4}[ms])\d[a-z0-9]+-/, '$1-') } : {}), sy: undefined, bgId: undefined, ghost: undefined, tapes: p.tapes.map(t => ({ ...t, id: uid() })), objs: p.objs.map(o => ({ ...o, id: uid() })), pics: p.pics.map(o => ({ ...o, id: uid() })) }; await Store.put('pages', n); book.pages.splice(i + 1, 0, n.id); if (i < pi) pi++; done(); });
      if (ids.length > 1) { let arm = 0; li($t('ลบหน้านี้'), '', async (s, x) => { if (!arm) { arm = 1; x.firstChild.textContent = $t('กดอีกครั้งเพื่อลบถาวร'); return; } dirtyPages.delete(p); if (cloud && (!Plan.virt(id) || wrote(book, id))) cloud.dropPage(p); cache.delete(id); book.pages.splice(i, 1); await Store.del('pages', id); sweep(); const j = clamp(i < pi ? pi - 1 : pi, 0, book.pages.length - 1); usePage(await getPage(book.pages[j]), j); done(); }, true); }
    }, true); };
  }
  const d = el('div', 'th'), a = el('button', 'add'); a.ariaLabel = $t('เพิ่มหน้า'); a.style.display = 'grid'; a.append(el('span', '', $t('เพิ่มหน้า'))); a.onclick = async () => { const p = newPage(like(page)); await Store.put('pages', p); book.pages.push(p.id); done(); }; d.append(a); const no = el('p', 'none', reader && reader.S.on ? $t('ไม่พบคำนี้ในสมุดเล่มนี้') : $t('ไม่พบคำนี้ในหน้าที่อ่านแล้ว')); no.hidden = true; out.push(d, no); $('thumbs').replaceChildren(...out); const was = $('pages').scrollTop; watchThumbs(out); filterPages(); if (pgOpen !== book.id) { pgOpen = book.id; if (pi > 5) out[pi].scrollIntoView({ block: 'center' }); } else $('pages').scrollTop = was;
  async function done() { closePop(); await keepBook(); pageNo(); showPages(); }
}
const markBtn = () => { const n = book.pages.filter(marked).length; if (!n) onlyM = false; $('pgMark').hidden = !n; $('pgMark').textContent = $t`ที่คั่นไว้ ${n}`; $('pgMark').classList.toggle('on', onlyM); $('pgMark').ariaPressed = onlyM; }; $('pgMark').onclick = () => { onlyM = !onlyM; markBtn(); filterPages(); };
$('bPages').onclick = () => showPages(); $('pq').oninput = () => { clearTimeout(pT); pT = setTimeout(filterPages, 150); }; $('pq').onkeydown = e => { e.stopPropagation(); if (e.key === 'Escape') $('pgClose').click(); }; $('pgClose').onclick = () => { $('pages').hidden = true; pgOpen = null; if (thIO) thIO.disconnect(); need(); };

/* ---------- ทบทวนจากเทป ---------- */
let rv = null; const nap = ms => new Promise(r => setTimeout(r, ms));
async function openReview(all) { hand.close();
  if (rep || flip || !book) return; stopPly(); stopEdit(); clearSel(); const l = await study.deck(book); if (!l.length) { toast($t('ปิดคำตอบด้วยเทปก่อน แล้วกลับมาทบทวนที่นี่')); return; }
  const q = all === true ? l : study.due(l); rv = { b: book, q, n: q.length, ok: new Set(), bad: new Set(), shots: new Map(), all: l }; $('rev').hidden = false; $('rvX').focus(); rvNext();
}
async function rvNext() {
  const s = rv, x = s.x = s.q.shift(); s.open = false; if (!x) return rvEnd(); $('rvN').textContent = $t`เหลือ ${s.q.length + 1} ใบ`; $('rvP').style.width = 100 * (1 - (s.q.length + 1) / Math.max(s.n, s.q.length + 1)) + '%';
  const p = await fullPage(x.id); if (rv !== s || s.x !== x) return; let c = s.shots.get(x.id); if (!c) { c = shotPage(p, 1500); const g = c.getContext('2d'); g.scale(c.width / PW, c.width / PW); drawObjs2D(g, { ...p, tapes: [] }, lowOf(p)); s.shots.set(x.id, c); if (s.shots.size > 3) s.shots.delete(s.shots.keys().next().value); }
  const box = $('rvC'), t = x.t, W = box.clientWidth, Hh = box.clientHeight, R = Math.max(t.x, t.x + Math.cos(t.a) * t.len) + 30, cy = t.y + Math.sin(t.a) * t.len / 2,
    L = Math.min(t.x, ...p.strokes.filter(q => q.b !== B.HL && Math.abs((q.bb[1] + q.bb[3]) / 2 - t.y) < t.h * .7 && q.bb[3] - q.bb[1] < t.h * 2.5).map(q => q.bb[0]), ...p.objs.filter(o => Math.abs(o.y + o.size * .7 - t.y) < t.h).map(o => o.x)) - 30, k = Math.max(Math.min(1.3, W / PW), Math.min(1.3, W / (R - L))), vw = W / k, vh = Hh / k, i = el('div');
  i.style.transform = `scale(${k}) translate(${vw >= PW ? (vw - PW) / 2 : -clamp(L, 0, PW - vw)}px,${vh >= PH ? (vh - PH) / 2 : -clamp(cy - vh * .5, 0, PH - vh)}px)`; i.append(c);
  for (const o of p.tapes) { if (!Lay.seen(p, o.z)) continue; const d = tapeEl({ ...o, up: false }); if (o.id === t.id) { d.classList.add('now'); d.onclick = rvOpen; } i.append(d); } box.replaceChildren(i); const b = el('button', 'tb go', $t('เปิดคำตอบ')); b.id = 'rvO'; b.onclick = rvOpen; $('rvB').replaceChildren(b);
}
function rvOpen() {
  if (!rv || !rv.x || rv.open) return; const d = document.querySelector('#rvC .now'); if (!d) return; rv.open = true; d.classList.add('up'); audio(); whoosh(1400, 5200, .26, .2);
  const f = (n, c, ok) => { const b = el('button', 'tb' + c, n); b.onclick = () => rvAns(ok); return b; }; $('rvB').replaceChildren(f($t('ยังไม่ได้'), '', false), f($t('จำได้'), ' go', true));
}
async function rvAns(ok) { const s = rv, x = s && s.x; if (!x || !s.open) return; s.open = false; s.x = null; if (ok) { if (!s.bad.has(x.t.id)) s.ok.add(x.t.id); } else { s.bad.add(x.t.id); s.q.push(x); } await study.answer(s.b, x, ok); if (rv === s) rvNext(); }
function rvEnd() {
  const s = rv, n = s.ok.size + s.bad.size, d = el('div', 'fin'), nx = Math.min(...s.all.map(x => x.st[1]).filter(t => t > Date.now())), day = isFinite(nx) ? new Date(nx).toLocaleDateString(LOC, { weekday: 'long', day: 'numeric', month: 'long' }) : ''; $('rvN').textContent = ''; $('rvP').style.width = '100%';
  d.append(el('h2', '', n ? $t('ทบทวนครบแล้ว') : $t('วันนี้ไม่มีใบที่ต้องทบทวน')), el('p', '', (n ? $t`จำได้ตั้งแต่ครั้งแรก ${s.ok.size} จาก ${n} ใบ ` : '') + (day ? $t('รอบถัดไป ') + day : ''))); $('rvC').replaceChildren(d);
  const b = el('button', 'tb', $t('ทบทวนทุกใบอีกรอบ')); b.onclick = () => openReview(true); $('rvB').replaceChildren(b);
}
$('rvX').onclick = () => { rv = null; $('rev').hidden = true; $('rvC').replaceChildren(); need(); };

/* ---------- เสียงคู่กับโน้ต ---------- */
const sk = s => Math.fround(s.s), clock = ms => { const s = Math.floor(ms / 1000), m = Math.floor(s / 60), h = Math.floor(m / 60), z = n => String(n).padStart(2, '0'); return h ? `${h}:${z(m % 60)}:${z(s % 60)}` : `${m}:${z(s % 60)}`; };
const recName = m => m.title || $t('เสียง ') + ago(m.at);
const askedMic = () => { try { const t = +sessionStorage.muekMic; delete sessionStorage.muekMic; return Date.now() - t < 60000; } catch (e) { return false; } };
function startVoice() {
  voice = makeVoice({
    fail: e => { console.error(e); toast($t('บันทึกเสียงลงเครื่องไม่สำเร็จ พื้นที่อาจเต็ม')); }, lost: () => toast($t('ไมค์ถูกตัด หยุดอัดและบันทึกให้แล้ว')), silent: () => toast($t('ยังไม่ได้ยินเสียงเลย ลองดูว่าไมค์ปิดอยู่หรือเปล่า')),
    recState() { const on = voice.on; $('recb').hidden = !on; $('recP').textContent = voice.paused ? $t('อัดต่อ') : $t('พัก'); $('recb').classList.toggle('off', voice.paused); $('bRec').classList.toggle('live', on); },
    recTick(t, lv) { $('recT').textContent = clock(t); $('lv').style.transform = `scale(${1 + lv * 1.1})`; },
    changed: () => recChanged(), kick: () => cloud && cloud.kick(), pieceDone: () => cloud && cloud.kick(4000), dropRec: m => cloud && cloud.dropRec(m), fetchAudio: (m, i) => cloud ? cloud.audio(m, i) : null, stopPlay: () => stopPly(),
    playState() { if (!ply) return; icon($('plP'), voice.playing ? 'pause' : 'play'); $('plP').ariaLabel = voice.playing ? $t('หยุดชั่วคราว') : $t('เล่น'); $('play').classList.toggle('wait', voice.busy); need(); },
    playFail: n => toast(n === 'missing' ? $t('เสียงช่วงนี้ยังส่งมาไม่ถึง ลองใหม่เมื่อมีเน็ต') : n === 'NotAllowedError' ? $t('กดเล่นอีกครั้งเพื่อเริ่มเสียง') : $t('เบราว์เซอร์นี้เปิดเสียงนี้ไม่ได้'))
  });
}
function recChanged() { $('bRec').classList.toggle('has', !!book && voice.of(book.id).length > 0); }
async function startRec() { hand.quiet();
  stopPly(); if (rep) $('rpEnd').click(); if (reading) setRead(false); try { sessionStorage.muekMic = Date.now(); } catch (e) {} const clear = () => { try { delete sessionStorage.muekMic; } catch (e) {} };
  try { await voice.start(book.id, page.id); clear(); if (book.sample) await keepBook(); toast($t('กำลังอัด เขียนไปได้เลย เสียงจะผูกกับทุกเส้น')); }
  catch (e) { console.warn('mic', e && e.name); setTimeout(() => { clear(); recPop($('bAdd'), e && e.name === 'NotFoundError' ? $t('ไม่พบไมค์ในเครื่องนี้') : e && e.name === 'NotSupported' ? $t('เบราว์เซอร์นี้อัดเสียงไม่ได้ ลองใช้ Chrome, Edge หรือ Safari รุ่นล่าสุด') : $t('ยังใช้ไมค์ไม่ได้ ดูว่าอนุญาตไมค์ให้หน้านี้แล้ว') + (window.claude ? $t(' ถ้าอยู่ในแอพ Claude บน iPad หรือมือถือ ให้เปิดลิงก์ใน Safari หรือ Chrome แทน') : '')); }, 1800); }
}
function recPop(a, err) {
  if (!book) return; if (popFor === a) closePop(); openPop(a, () => {
    H($t('เสียงคู่กับโน้ต')); if (err) pop.append(el('p', 'err', err)); const l = voice.of(book.id);
    const b = el('button', 'tb go', voice.on ? $t('หยุดและบันทึก') : $t('เริ่มอัดเสียง')); b.id = 'recGo'; b.onclick = () => { closePop(); voice.on ? stopRec() : startRec(); }; pop.append(b);
    if (!l.length) pop.append(el('p', '', $t('อัดระหว่างเรียนหรือประชุมแล้วจดไปด้วย กลับมาแตะลายมือตรงไหน ก็ได้ยินเสียงช่วงที่เขียนตรงนั้น'))); else if (!voice.on) { H($t('เสียงในสมุดนี้')); for (const m of l) { const d = el('div', 'rw'), t = li(recName(m), clock(m.len), () => { closePop(); startPly(m, 0); }), o = el('button', 'ib'); o.ariaLabel = $t('ตัวเลือกของ ') + recName(m); o.append(svgI('more')); o.onclick = () => recMenu(m); d.append(t, o); pop.append(d); } pop.append(el('p', '', $t('ในโหมดอ่าน แตะลายมือเพื่อฟังได้เลย'))); }
  }, true);
}
function recMenu(m) {
  pop.replaceChildren(); H(recName(m)); const i = el('input', 'in'); i.value = m.title; i.placeholder = $t('ตั้งชื่อเสียงนี้'); i.maxLength = 60; i.ariaLabel = $t('ชื่อเสียง'); const ok = () => { closePop(); voice.rename(m, i.value.trim()); }; i.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') ok(); }; const k = el('button', 'tb go', $t('บันทึกชื่อ')); k.onclick = ok; pop.append(i, k);
  let arm = 0; li($t('ลบเสียงนี้'), '', (s, x) => { if (!arm) { arm = 1; x.firstChild.textContent = $t('กดอีกครั้งเพื่อลบถาวร'); return; } closePop(); voice.remove(m.id); toast($t('ลบเสียงแล้ว ลายมือยังอยู่ครบ')); }, true);
}
async function stopRec() { const m = await voice.stop(); toast(m ? $t`บันทึกเสียง ${clock(m.len)} แล้ว แตะปุ่มไมค์เพื่อฟัง` : $t('สั้นเกินไป ไม่ได้บันทึก')); }
$('bRec').onclick = () => recPop($('bRec')); $('recP').onclick = () => voice.pause(); $('recS').onclick = stopRec;

function startPly(m, t) { hand.close();
  if (voice.on || flip || !m) return; if (rep) $('rpEnd').click(); stopEdit(); clearSel(); closePop(); const idx = new Map(); for (const [p, k, a] of m.marks || []) { if (!idx.has(p)) idx.set(p, new Map()); if (!idx.get(p).has(k)) idx.get(p).set(k, a); }
  ply = { rec: m, idx, k: -1, pid: null }; voice.load(m); $('play').hidden = false; $('dock').classList.add('away'); stage.classList.add('read'); stage.style.cursor = 'pointer'; $('plX').textContent = $t('1 เท่า'); $('plR').max = m.len; sync(); voice.seek(t, true);
}
function stopPly() { if (!ply) return; ply = null; voice.unload(); $('play').hidden = true; E.limit = null; stage.classList.toggle('read', reading); stage.style.cursor = ''; $('dock').classList.toggle('away', reading || !!rep); sync(); }
// เส้นที่ไม่มีเสียงอยู่ก่อน แล้วตามด้วยเส้นที่มีเสียงเรียงตามเวลา จะได้เผยทีละเส้นตามเสียง
function plyOrder() {
  const m = ply.idx.get(page.id), a = [], b = []; for (const s of page.strokes) { if (!seen(s)) continue; const t = m && m.get(sk(s)); t === undefined ? a.push(s) : b.push([t, s]); } b.sort((x, y) => x[0] - y[0]); const n = s => Math.max(1, s.p.length / PS - 1), base = [0, 0]; a.forEach(s => base[+(s.b === B.HL)] += n(s));
  ply.base = base; ply.ev = b.map(([t, s]) => ({ a: t, d: s.p[s.p.length - 1] || 0, n: n(s), hl: +(s.b === B.HL), s })); ply.k = -1; return [...a, ...b.map(x => x[1])];
}
function stepPly() {
  const t = voice.step(), L = [...ply.base]; let k = 0; for (const e of ply.ev) { if (t >= e.a + e.d) { L[e.hl] += e.n; k++; continue; } if (t > e.a) { let i = 0; while (i < e.n && e.s.p[i * PS + 4] < t - e.a) i++; L[e.hl] += i; k += .5; } break; }
  if (!E.limit || L[0] !== E.limit[0] || L[1] !== E.limit[1]) { E.limit = L; E.dirty = true; }
  if (k !== ply.k) { ply.k = k; const g = ply.ghost = new Path2D(); for (const e of ply.ev.slice(Math.floor(k))) { const p = e.s.p; g.moveTo(p[0], p[1]); for (let i = PS * 2; i < p.length; i += PS * 2) g.lineTo(p[i], p[i + 1]); } }
  const m = ply.idx.get(page.id); if (m) { for (const d of document.querySelectorAll('#objs .tx')) { const a = m.get(d.dataset.o); d.style.opacity = a !== undefined && a > t ? .22 : d.dataset.a || ''; } }
  if (document.activeElement !== $('plR') || voice.playing) $('plR').value = t; $('plT').textContent = `${clock(t)} / ${clock(ply.rec.len)}`;
  let pid = null; for (const [a, p] of ply.rec.nav || []) if (a <= t + 50) pid = p; if (pid && pid !== ply.pid && !flip && !live) { ply.pid = pid; const j = book.pages.indexOf(pid); if (j >= 0 && j !== pi) { if (Math.abs(j - pi) === 1 && voice.playing && !voice.busy) go(j - pi); else { const me = ply; getPage(pid).then(p => { if (ply === me && !flip) { usePage(p, j); near(); } }); } } }
}
$('plP').onclick = () => { const t = voice.time(); voice.playing ? voice.seek(t, false) : voice.seek(t >= ply.rec.len - 50 ? 0 : t, true); };
$('plR').oninput = e => { ply.pid = null; voice.seek(+e.target.value, voice.playing); }; $('plB').onclick = () => { ply.pid = null; voice.seek(voice.time() - 10000); }; $('plE').onclick = stopPly;
$('plX').onclick = () => { const o = [1, 1.25, 1.5, 2, .75], k = o[(o.indexOf(voice.rate) + 1) % 5]; voice.rate = k; $('plX').textContent = k + $t(' เท่า'); };
function tapAt(cx, cy) {
  if (!book || voice.on) return; const [x, y] = toPage(cx, cy), R = 18 / view.s, l = ply ? [ply.rec] : voice.of(book.id); if (!l.length) return; let best = null, bd = R;
  const find = k => { for (const m of l) for (const q of m.marks || []) if (q[0] === page.id && q[1] === k) return [m, q[2]]; return null; };
  for (const s of page.strokes) { if (!seen(s) || x < s.bb[0] - R || x > s.bb[2] + R || y < s.bb[1] - R || y > s.bb[3] + R) continue; let d = 1e9, at = 0; for (let i = 0; i < s.p.length; i += PS) { const q = Math.hypot(s.p[i] - x, s.p[i + 1] - y) - s.p[i + 2]; if (q < d) { d = q; at = s.p[i + 4]; } } if (d < bd) { const f = find(sk(s)); if (f) { bd = d; best = [f[0], f[1] + at]; } } }
  if (!best) for (const o of page.objs) { const w = wrapText(o); if (seen(o) && x > o.x - 6 && y > o.y && y < o.y + w.length * o.size * 1.45 && x < o.x + Math.max(...w.map(v => mctx.measureText(v).width)) + 6) { const f = find(o.id); if (f) best = f; } }
  if (!best) { if (ply) toast($t('ตรงนี้ไม่ได้เขียนระหว่างอัดเสียงนี้')); return; } const t = Math.max(0, best[1] - 1000); if (ply) { ply.pid = null; voice.seek(t, true); } else startPly(best[0], t);
}

/* ---------- ซิงก์ข้ามเครื่อง ---------- */
const DRV = window.muekDrive || null;
const cloudText = () => { const c = cloud ? cloud.S : { state: 'start' }, ex = c.noBg ? $t(' รูปหรือ PDF บางหน้าส่งขึ้นไปไม่ได้ จึงเห็นเฉพาะเครื่องนี้') : c.recFull ? $t(' ที่เก็บเสียงเต็ม เสียงบางส่วนจึงอยู่ในเครื่องนี้เท่านั้น') : ''; return {
  start: [$t('กำลังเชื่อมต่อ'), $t('สมุดเก็บในเครื่องนี้ไว้ก่อน แล้วจะซิงก์ให้เมื่อเชื่อมต่อได้')], busy: [c.left > 1 ? $t`เหลือ ${c.left} หน้า` : $t('กำลังซิงก์'), $t('เขียนต่อได้ตามปกติ')], ok: !books.some(b => !b.sample) ? [$t('พร้อมซิงก์'), $t('ยังไม่มีสมุดของคุณให้ส่ง สมุดตัวอย่างจะเริ่มซิงก์เมื่อคุณเขียนหรือแก้มัน')] : [$t('ซิงก์แล้ว'), (c.at ? $t`ล่าสุด ${ago(c.at)} ` : '') + (DRV ? $t`เปิดแอพบนเครื่องอื่นแล้วเชื่อม Google Drive บัญชีเดียวกัน${DRV.mail ? ' (' + DRV.mail + ')' : ''} สมุดจะตามไปเอง` : $t('เปิดลิงก์เดียวกันด้วยบัญชี Claude เดียวกันบนเครื่องอื่น สมุดจะตามไปเอง')) + ex],
  offline: [$t('ออฟไลน์'), $t('เขียนต่อได้ ทุกอย่างเก็บในเครื่องนี้และจะซิงก์เมื่อกลับมาออนไลน์')], retry: [$t('จะลองใหม่'), $t('ซิงก์รอบล่าสุดไม่สำเร็จ งานยังอยู่ในเครื่องนี้ครบ กำลังจะลองใหม่ให้เอง')], full: [$t('พื้นที่เต็ม'), DRV ? $t('พื้นที่ Google Drive ของคุณเต็ม สมุดยังอยู่ในเครื่องนี้ครบ เพิ่มที่ว่างใน Google แล้วจะซิงก์ต่อเอง') : $t('พื้นที่ซิงก์เต็มแล้ว สมุดยังอยู่ในเครื่องนี้ ลบสมุดที่ไม่ใช้ในถังขยะแบบถาวรเพื่อเพิ่มที่ว่าง')],
  off: [$t('ยังไม่ได้เปิดซิงก์'), $t('เชื่อม Google Drive ของคุณ แล้วสมุด รูป และเสียงจะตามไปทุกเครื่องที่เชื่อมบัญชีเดียวกัน แอพเห็นเฉพาะข้อมูลที่ตัวเองเก็บไว้ ไม่เห็นไฟล์อื่นใน Drive ของคุณ')], login: [$t('ต้องเชื่อมใหม่'), $t('Google หยุดการเชื่อมต่อของแอพ สมุดยังอยู่ในเครื่องนี้ครบ เชื่อมอีกครั้งแล้วจะซิงก์ต่อจากเดิม')],
  paused: [$t('หยุดไว้'), $t('เครื่องนี้ไม่รับส่งสมุดกับเครื่องอื่น')], none: !window.claude ? [$t('เก็บในเครื่องนี้'), $t('สมุดอยู่ในเครื่องนี้ที่เดียว ใช้สำรองและกู้คืนในคลังสมุดเพื่อกันหายหรือย้ายไปเครื่องอื่น')] : [$t('ไม่พร้อมใช้'), $t('สมุดเก็บในเครื่องนี้เท่านั้น ถ้าต้องการซิงก์ ให้เปิดแอพจากลิงก์บน claude.ai โดยลงชื่อเข้าใช้ และใช้เบราว์เซอร์รุ่นล่าสุด')], other: [$t('คนละบัญชี'), $t('สมุดในเครื่องนี้เคยซิงก์กับอีกบัญชี จึงยังไม่ส่งขึ้นบัญชีที่ใช้อยู่ตอนนี้')] }[c.state]; };
function drawCloud() { waitNote(); const s = cloud ? cloud.S.state : 'start', [t] = cloudText(); for (const b of [$('bSync'), $('bCloud')]) { b.className = 'ib cl ' + s; b.title = b.ariaLabel = $t('ซิงก์: ') + t; icon(b, { ok: 'cloudok', busy: 'cloudup', start: 'cloudup' }[s] || 'cloudoff'); } }
function syncPop(a) { openPop(a, () => { const [t, d] = cloudText(), s = cloud ? cloud.S.state : 'start'; H($t('ซิงก์ข้ามเครื่อง')); pop.append(el('b', '', t), el('p', '', d)); const go = (n, f) => { const b = el('button', 'tb go', n); b.onclick = () => { closePop(); f(); }; pop.append(b); };
  if (s === 'paused') go($t('เปิดซิงก์'), () => cloud.pause(false)); else if (s === 'off') go($t('เชื่อม Google Drive'), () => linkDrive()); else if (s === 'login') go($t('เชื่อมอีกครั้ง'), () => linkDrive(DRV.mail)); else if (s === 'other') go($t('ซิงก์เข้าบัญชีนี้'), () => cloud.adopt()); else if (s !== 'none' && s !== 'start') { li($t('ซิงก์ตอนนี้'), '', () => { closePop(); flush().then(() => cloud.kick(0)); }); li($t('หยุดซิงก์บนเครื่องนี้'), '', () => { closePop(); cloud.pause(true); }); }
  if (DRV && !['off', 'none', 'start'].includes(s)) li($t('เลิกเชื่อม Google Drive'), '', () => { closePop(); cloud.leave(); toast($t('เลิกเชื่อมเครื่องนี้แล้ว สมุดยังอยู่ในเครื่องครบ')); }); }, true); }
$('bSync').onclick = () => syncPop($('bSync')); $('bCloud').onclick = () => syncPop($('bCloud'));
let libT; const redrawLib = () => { clearTimeout(libT); libT = setTimeout(() => { if (!$('shelf').hidden && pop.hidden) drawLib(); if (!$('pages').hidden && pop.hidden) showPages(); }, 250); };
// รูปที่ซิงก์ไว้: รุ่นที่ขายเอาจาก Google Drive ของผู้ใช้ รุ่นบน claude.ai เอาจากที่เก็บของหน้านั้น
async function getBlob(id) { if (DRV) return DRV.blob(id); const r = await fetch('/_blob/' + id); if (!r.ok) throw Error('blob ' + r.status); return r.blob(); }
async function linkDrive(hint) { if (voice.on) return toast($t('หยุดอัดเสียงก่อน แล้วค่อยเชื่อม Google Drive')); if (navigator.onLine === false) return toast($t('ต้องต่อเน็ตก่อนจึงจะเชื่อม Google Drive ได้')); window.muekLeave = Date.now(); await flush(); window.muekLeave = Date.now(); await DRV.connect(hint); }
// ฟอนต์กับของในชุดเครื่องเขียนส่งด้วยทางเดียวกัน แยกกันที่รหัส: ของในชุดขึ้นต้นด้วย k_
const both = { of: id => id.startsWith('k_') ? packs.sync : own.sync, async up(has) { return [...await own.sync.up(has), ...await packs.sync.up(has)]; }, async down() { return [...await own.sync.down(), ...await packs.sync.down()]; }, sent(id, u) { this.of(id).sent(id, u); }, skip(id) { this.of(id).skip(id); }, got(id, b) { return this.of(id).got(id, b); } };
function startCloud() {
  cloud = makeSync({
    getBlob, said: m => toast({ ok: $t('เชื่อม Google Drive แล้ว กำลังซิงก์สมุด'), denied: $t('ยังไม่ได้เชื่อม Google Drive เชื่อมภายหลังได้จากเมนูซิงก์'), fail: $t('เชื่อม Google Drive ไม่สำเร็จ ลองอีกครั้ง') }[m] || ''),
    prefs, savePrefs, voice, study, hand: () => hand && hand.sync, pics, usedPics, recChanged, books: () => books, hold: grab, flush: () => live ? 0 : flush(), make: (b, c, w, p, s) => mkStroke(b, c, w, p, s),
    status: drawCloud, isOpen: p => p === page, isOpenId: id => +(!!page && page.id === id), isOpenBook: b => +(b === book),
    async idle(all) { for (let i = 0; (live && (all || i < 50)) || flip || (all && (rep || queue.length || editing || pan || P.size || sel)); i++) { if (sel && !live && i > 25) clearSel(); await nap(160); } },
    putPage: p => Store.put('pages', slim(p)), putBook: b => Store.put('books', b, true),
    own: () => own && packs && both, shelfMerged() { own.merged(); if (page && book) drawTapes(); redrawLib(); if (shop) shop.merged(); },
    pageMerged(p, d) { typedM.delete(p.id); if (p === page) { waitNote(); if (d.changed) { for (const q of [...undo, ...redo]) SyncCore.patchShot(q, p, d); selText = null; if (d.props) setPaper(); sync(); } } else if (p.pics.length) pics.load(p); if (d.changed) redrawLib(); },
    async bgReady(p) { p.bmp = await createImageBitmap(p.bg).catch(() => null); if (p === page) refreshBg(); redrawLib(); },
    async bookMerged(b, gone) {
      if (b === book) { if (!b.pages.length) { const p = newPage(); await Store.put('pages', p); b.pages.push(p.id); } const i = b.pages.indexOf(page.id); if (i < 0) { const j = clamp(pi, 0, b.pages.length - 1); usePage(await getPage(b.pages[j]), j); toast($t('หน้านี้ถูกลบจากอีกเครื่องแล้ว')); } else pi = i; if (document.activeElement !== $('title')) $('title').value = b.title; pageNo(); need(); }
      for (const k of gone) { study.del('text', k); cache.delete(k); await Store.del('pages', k); } await Store.put('books', b, true); redrawLib();
    },
    async bookGone(b) { if (voice.same(b.id)) await voice.stop(); const open = b === book; books = books.filter(x => x !== b); if (open) { book = null; $('shelf').hidden = false; toast($t('สมุดเล่มนี้ถูกลบจากอีกเครื่องแล้ว')); } for (const k of b.pages) { study.del('text', k); cache.delete(k); await Store.del('pages', k); } study.del('cards', b.id); await Store.del('books', b.id); for (const m of voice.of(b.id)) await voice.wipe(m); redrawLib(); },
    async dropSamples() {
      const o = books.filter(b => !b.sample && !b.trash).sort((x, y) => y.at - x.at)[0]; if (book && book.sample && o) { await this.idle(true); if (book.sample && !dirtyPages.size) { const lib = !$('shelf').hidden; await openBook(o); $('shelf').hidden = !lib; } }
      const l = books.filter(b => b.sample && b !== book); if (!l.length) return; books = books.filter(b => !l.includes(b)); for (const b of l) { for (const k of b.pages) { cache.delete(k); await Store.del('pages', k); } await Store.del('books', b.id); } redrawLib(); }
  }); cloud.start();
}

/* ---------- คีย์ลัด ---------- */
addEventListener('keydown', e => {
  if ($('hw')) { if (e.key === 'Escape') $('hwX').click(); return; }
  if (!$('rev').hidden) { const k = e.key; if (k === 'Escape') $('rvX').click(); else if (rv && rv.open && (k === '1' || k === 'ArrowLeft')) rvAns(false); else if (rv && rv.open && (k === '2' || k === 'ArrowRight')) rvAns(true); else if (k === ' ' && rv && rv.x && !rv.open) { e.preventDefault(); rvOpen(); } return; }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f' && book && $('sheet').hidden) { e.preventDefault(); if (!$('shelf').hidden) $('q').focus(); else showPages(true); return; }
  if (e.target.matches && e.target.matches('input:not([type=range]),textarea,[contenteditable]')) return; if (!$('rst').hidden) { if (e.key === 'Escape' && !(rs && rs.busy)) closeRs(); return; } if (!$('sheet').hidden || !$('shelf').hidden || !$('pages').hidden) { if (e.key === 'Escape') { closePop(); if (!$('sheet').hidden) $('sheet').hidden = true; else if (!$('pages').hidden) $('pages').hidden = true; } return; } const k = e.key.toLowerCase(), c = e.ctrlKey || e.metaKey;
  if (c && k === 'c' && sel) { e.preventDefault(); copySel(); return; } if (c && k === 'x' && sel) { e.preventDefault(); copySel(true); return; } if (c && k === 'd' && sel) { e.preventDefault(); place(grabSel(), 24, 24); return; }
  if (sel && !c && !live && k.startsWith('arrow')) { e.preventDefault(); const n = e.shiftKey ? 20 : 3, cp = a => a.map(o => ({ ...o })); if (!e.repeat) mark(); xform({ s: sel.list, o: cp(sel.objs), ob: sel.objs.map(obox), t: cp(sel.tapes), g: cp(sel.pics) }, { k: 1, th: 0, cx: 0, cy: 0, dx: k === 'arrowleft' ? -n : k === 'arrowright' ? n : 0, dy: k === 'arrowup' ? -n : k === 'arrowdown' ? n : 0 }); bounds(); refreshBg(); placeSel(); touch(); need(); return; }
  if (c && k === 'z') { e.preventDefault(); $(e.shiftKey ? 'bRedo' : 'bUndo').click(); } else if (c && k === 'y') { e.preventDefault(); $('bRedo').click(); }
  else if (c && (k === '=' || k === '+' || k === '-' || k === '0')) { e.preventDefault(); k === '0' ? fit() : zoomAt(E.w / 2, E.h / 2, k === '-' ? 1 / 1.25 : 1.25); } else if (c) return;
  else if (k === ' ' && e.target === document.body) { e.preventDefault(); space = true; stage.style.cursor = 'grab'; }
  else if (/^[0-9]$/.test(k)) { const l = Object.keys(T); setTool(l[(+k + 9) % 10]); } else if (e.target.type !== 'range' && k === 'arrowright') go(1); else if (e.target.type !== 'range' && k === 'arrowleft') go(-1);
  else if (k === 'escape') { if (hand.on && pop.hidden && !sel) hand.close(); closePop(); clearSel(); $('pages').hidden = true; need(); } else if ((k === 'delete' || k === 'backspace') && sel) { killSel(); } else if ((k === 'delete' || k === 'backspace') && selText && tool.id === 'text') { mark(); page.objs = page.objs.filter(o => o !== selText); selText = null; drawTapes(); touch(); } else if ((k === '[' || k === ']') && tool.r) { setWidth(tool.w * (k === ']' ? 1.12 : 1 / 1.12)); need(); }
});
addEventListener('keyup', e => { if (e.key === ' ') { space = false; if (!pan) stage.style.cursor = ''; } });

/* ---------- สมุดตัวอย่าง ---------- */
function draw(b, c, w, pts, o = {}) { const s = new StrokeBuilder(b, c, w); let t = 0; pts.forEach(([x, y, p]) => { s.v = o.v ?? .5; s.add(x, y, p ?? .55, t += 9); }); const r = s.finish(); r.born = undefined; return r; }
const path = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n)), PI = Math.PI, DK = 0x25304d;
const sup = (cx, cy, a, b, n) => ({ cx, cy, a, b, n, at: t => { const c = Math.cos(t), s = Math.sin(t), q = 2 / n; return [cx + a * Math.sign(c) * Math.abs(c) ** q, cy + b * Math.sign(s) * Math.abs(s) ** q]; }, half: y => { const v = Math.abs((y - cy) / b); return v >= 1 ? 0 : a * (1 - v ** n) ** (1 / n); } });
function kit() {
  const S = [], K = { S, tx: (t, x, y, size, o = {}) => S.push(...textToStrokes(t, { x, y, size, b: B.BALL, c: DK, w: size * .075, ...o })), hl: (c, x, y, l, w = 32) => S.push(draw(B.HL, c, w, [[x + w / 2, y], [x + l / 2, y + 1.5], [x + l - w / 2, y]])),
    // ความกว้างจริงของข้อความอังกฤษ (ภาษาไทยใช้เลขที่จัดไว้แล้ว)
    wd: (t, size, th) => LANG === 'en' ? Math.max(0, ...textToStrokes(t, { x: 0, y: 0, size, b: B.BALL, c: DK, w: 1 }).map(s => s.bb[2])) : th, ring: (o, c, w) => S.push(draw(B.BALL, c, w, path(150, u => o.at(u * 2 * PI + .3)))), line: (a, b, c, d, col, w) => S.push(draw(B.BALL, col, w, path(8, u => [a + (c - a) * u, b + (d - b) * u]))),
    fill: (o, c, not = [], w = 10) => { for (let y = o.cy - o.b + w / 2; y <= o.cy + o.b - w / 2 + 1; y += w * .7) { const h = Math.min(o.half(y - w / 2), o.half(y + w / 2)) - w / 2; if (h <= 1) continue; let r = [[o.cx - h, o.cx + h]]; for (const n of not) { const g = Math.max(n.half(y - w / 2), n.half(y + w / 2), n.half(y)); if (!g) continue; r = r.flatMap(([a, b]) => [[a, Math.min(b, n.cx - g - w / 2 + 3)], [Math.max(a, n.cx + g + w / 2 - 3), b]].filter(q => q[1] > q[0])); } for (const [a, b] of r) S.push(draw(B.HL, c, w, [[a, y], [(a + b) / 2, y], [b, y]])); } } };
  return K;
}
function sampleBio() {
  const K = kit(), { tx, hl, ring, line, fill, S, wd } = K, G = 0x2f7d6b, V = 0x8a5bd1, BL = 0x3565e0, R = 0xd6455d;
  hl(0xbdeccb, 80, 172, wd($t('เซลล์พืช'), 78, 290) + 32, 44); tx($t('เซลล์พืช'), 96, 184, 78, { w: 6 }); tx($t('ชีววิทยา บทที่ 3'), 640, 176, 32, { c: 0x7d7c85 });
  const cell = sup(330, 490, 238, 200, 5), vac = sup(275, 500, 108, 118, 2.6), nuc = sup(472, 420, 52, 50, 2), chl = [[470, 580, 42, 24], [300, 335, 44, 22], [170, 632, 40, 23], [340, 655, 42, 22]].map(q => sup(...q, 2));
  fill(cell, 0xdff5d3, [vac, nuc]); fill(vac, 0xcfe6ff); fill(nuc, 0xe3d4ff); chl.forEach(c => fill(c, 0xa9dd94, [], 8));
  ring(cell, G, 5); ring(sup(330, 490, 226, 188, 5), G, 2.2); ring(vac, BL, 3); ring(nuc, V, 3); ring(sup(480, 424, 15, 15, 2), V, 5); chl.forEach(c => { ring(c, G, 2.6); for (const d of [-14, 0, 14]) line(c.cx + d - 4, c.cy + 9, c.cx + d + 4, c.cy - 9, G, 2.2); });
  [[562, 350, 326, $t('ผนังเซลล์'), 0xffd5a8], [524, 420, 422, $t('นิวเคลียส'), 0xdccbff], [383, 505, 518, $t('แวคิวโอล'), 0xbfe3ff], [512, 582, 614, $t('คลอโรพลาสต์'), 0xbdeccb]].forEach(([x, y, ly, t, c]) => { line(x, y, 640, ly, 0x7d7c85, 1.8); hl(c, 648, ly + 2, wd(t, 36, t.replace(/[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/g, '').length * 23 - 2) + 24, 34); tx(t, 660, ly + 13, 36); });
  hl(0xffc2d9, 80, 778, wd($t('จำให้ได้'), 44, 146) + 32, 38); tx($t('จำให้ได้'), 96, 790, 44, { c: R, w: 3.6 });
  [$t('ผนังเซลล์ ทำจากเซลลูโลส ช่วยให้คงรูป'), $t('คลอโรพลาสต์ สร้างอาหารด้วยแสง'), $t('แวคิวโอล เก็บน้ำและสารต่างๆ')].forEach((t, i) => { ring(sup(108, 852 + i * 58, 6, 6, 2), R, 4); tx(t, 134, 864 + i * 58, 36); });
  hl(0xfff08a, 80, 1068, wd($t('ทดสอบตัวเอง'), 40, 250) + 32, 38); tx($t('ทดสอบตัวเอง'), 96, 1080, 40, { w: 3.4 }); tx($t('เซลล์สัตว์ไม่มีอะไรบ้าง'), 96, 1146, 36); tx($t('ผนังเซลล์ และ คลอโรพลาสต์'), 480, 1146, 36, { c: G }); tx($t('สร้างอาหารที่ไหน'), 96, 1214, 36); tx($t('คลอโรพลาสต์'), 480, 1214, 36, { c: G });
  return newPage({ rule: 3, strokes: S, tapes: [{ x: 468, y: 1134, a: -.006, len: wd($t('ผนังเซลล์ และ คลอโรพลาสต์'), 36, 474) + 28, h: 54, pat: 0, up: false }, { x: 468, y: 1202, a: .005, len: wd($t('คลอโรพลาสต์'), 36, 234) + 28, h: 54, pat: 1, up: false }] });
}
function samplePlan() {
  const { S, tx, hl, line, ring, wd } = kit(), n = new Date(), y = n.getFullYear(), m = n.getMonth(), first = (new Date(y, m, 1).getDay() + 6) % 7, days = new Date(y, m + 1, 0).getDate(), x0 = 64, y0 = 250, w = 125, rows = Math.ceil((first + days) / 7), h = 112;
  tx(n.toLocaleDateString(LOC, { month: 'long' }), 70, 160, 76, { w: 5.5, c: 0x8a5bd1 }); tx(String(yearOf(y)), 800, 156, 44, { c: 0x7d7c85 });
  [$t('จ'), $t('อ'), $t('พ'), $t('พฤ'), $t('ศ'), $t('ส'), $t('อา')].forEach((d, i) => { hl(i > 4 ? 0xffc2d9 : 0xdccbff, x0 + i * w + 6, 222, w - 12, 38); tx(d, x0 + i * w + w / 2 - wd(d, 32, d.length * 16) / 2, 233, 32); });
  for (let r = 0; r <= rows; r++) line(x0, y0 + r * h, x0 + w * 7, y0 + r * h, 0xb9b8c2, 1.8); for (let c = 0; c <= 7; c++) line(x0 + c * w, y0, x0 + c * w, y0 + rows * h, 0xb9b8c2, 1.8);
  const ev = { 4: [$t('ส่งรายงาน'), 0xfff08a], 9: [$t('ประชุม'), 0xbfe3ff], 13: [$t('วิ่ง 5 กม.'), 0xbdeccb], 17: [$t('หาหมอฟัน'), 0xffd5a8], 21: [$t('ดูหนัง'), 0xffc2d9], 26: [$t('ไปทะเล'), 0xbfe3ff] };
  for (let d = 1; d <= days; d++) { const k = first + d - 1, x = x0 + (k % 7) * w, t = y0 + (k / 7 | 0) * h; tx(String(d), x + 10, t + 34, 28, { c: k % 7 > 4 ? 0xd6455d : DK }); if (ev[d]) { hl(ev[d][1], x + 5, t + 76, w - 10, 34); tx(ev[d][0], x + 12, t + 85, 23, { w: 2 }); } }
  const b = y0 + rows * h + 80; tx($t('ต้องทำสัปดาห์นี้'), 70, b, 42, { c: 0x8a5bd1, w: 3.4 }); [$t('อ่านบทที่ 3 ให้จบ'), $t('ซื้อของเข้าบ้าน'), $t('โทรหาแม่')].forEach((t, i) => { const q = b + 62 + i * 58; ring(sup(88, q - 11, 14, 14, 7), 0x8a5bd1, 2.6); if (!i) S.push(draw(B.BALL, 0x2f7d6b, 4.5, [[80, q - 13], [87, q - 4], [104, q - 28]])); tx(t, 122, q, 36); }); return newPage({ rule: 0, strokes: S });
}
function sampleTwo() {
  const S = []; let sd = 5; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647; const mx = 690, my = 360;
  for (let r = 6; r < 132; r += 7) S.push(draw(B.METAL, 0xd9a13a, 8.5, path(60, u => [mx + Math.cos(u * 6.4 + r) * r, my + Math.sin(u * 6.4 + r) * r, .6])));
  for (let i = 0; i < 70; i++) { const x = 60 + rnd() * 880, y = 60 + rnd() * 640, r = 3 + rnd() * 11; if (Math.hypot(x - mx, y - my) < 170) continue; for (const a of [0, PI / 2]) S.push(draw(rnd() > .7 ? B.HOLO : B.METAL, 0xc9ced8, 2.6, path(4, u => [x + Math.cos(a) * r * (u * 2 - 1), y + Math.sin(a) * r * (u * 2 - 1), .2 + .6 * Math.sin(u * PI)]))); }
  const ridge = (y, amp, sd, b, c, w, n) => { for (let k = 0; k < n; k++) S.push(draw(b, c, w, path(120, u => [40 + u * 920, y + k * 15 - amp * (Math.abs(Math.sin(u * 5.2 + sd)) * .7 + Math.abs(Math.sin(u * 11.3 + sd * 2)) * .3) * Math.pow(.86, k) + Math.sin(u * 40 + k) * 2, .35 + .4 * Math.abs(Math.sin(u * 9 + k))]))); };
  ridge(900, 230, 1, B.METAL, 0x5b8fdc, 3.4, 9); ridge(1030, 170, 2.4, B.HOLO, 0xc9ced8, 3.2, 8); ridge(1150, 110, .5, B.METAL, 0xd9a13a, 3.6, 7);
  S.push(...textToStrokes($t('คืนนี้ใช้หมึกทอง'), { x: 90, y: 1350, size: 74, b: B.METAL, c: 0xd9a13a, w: 6.5 })); return newPage({ paper: 'black', rule: 0, strokes: S });
}
const peek = async id => { const p = cache.get(id) || await Store.get('pages', id); if (p) { p.objs = p.objs || []; p.pics = p.pics || []; } return p; };
function startStudy() {
  // อ่านลายมือในเครื่อง มีเฉพาะรุ่นที่แถมตัวอ่านมา (ดู store/build.py)
  if (window.MUEK_READ && window.makeReader !== undefined && !window.claude) { let hand = 0; reader = makeReader({ ...MUEK_READ, PS, HL: B.HL, prefs, save: savePrefs, peek, sig: s => SyncCore.sig(s).k, busy: () => { const n = Date.now(); if (live || flip || pan || rep) hand = n; return n - hand < 1200; }, pages: all => books.filter(b => all || !b.trash).sort((x, y) => (y === book) - (x === book) || y.at - x.at).flatMap(b => b.pages), changed: readState }); }
  study = makeStudy({ el, PW, PH, HL: B.HL, peek, getPage: fullPage, shot: shotPage, kick: () => cloud && cloud.kick(), ink: reader ? (q, ids) => reader.search(q, ids) : null,
    async typed(id) { if (!typedM.has(id) || cache.has(id)) { const p = await peek(id); typedM.set(id, (p ? p.objs : []).map(o => { const w = wrapText(o); return { txt: o.txt, bb: [o.x, o.y, o.x + Math.max(...w.map(v => mctx.measureText(v).width)), o.y + w.length * o.size * 1.45] }; })); } return typedM.get(id); } });
}
// สติกเกอร์ที่มีมาให้ วาดด้วยหมึกเดียวกับที่ใช้เขียน จึงซึมและวาวเหมือนกัน
let kitS = null;
function starters() {
  if (kitS) return kitS; const box = s => ({ s, o: [], t: [], g: [], bb: s.reduce((b, q) => [Math.min(b[0], q.bb[0]), Math.min(b[1], q.bb[1]), Math.max(b[2], q.bb[2]), Math.max(b[3], q.bb[3])], [1e9, 1e9, -1e9, -1e9]) }), star = (r0, r1, n = 5) => Array.from({ length: n * 2 + 1 }, (_, i) => { const a = i / n * PI - PI / 2, r = i % 2 ? r1 : r0; return [Math.cos(a) * r, Math.sin(a) * r]; });
  const edge = (v, m) => v.slice(1).flatMap((q, i) => path(m, u => [v[i][0] + (q[0] - v[i][0]) * u, v[i][1] + (q[1] - v[i][1]) * u])), rays = (v, b, c, w) => { const S = []; for (let k = .12; k < 1; k += .16) S.push(draw(b, c, w, edge(v.map(q => q.map(z => z * k)), 6))); return S; }, heart = k => path(60, u => { const a = u * 2 * PI; return [16 * Math.sin(a) ** 3 * k, -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * k]; });
  const T1 = (t, y, sz, c, w) => textToStrokes(t, { x: 0, y, size: sz, b: B.BALL, c, w });
  return kitS = [
    box([...rays(star(58, 24), B.METAL, 0xd9a13a, 9), draw(B.METAL, 0xd9a13a, 7, edge(star(58, 24), 8))]),
    box([draw(B.BRUSH, 0x2f9d6b, 20, [...path(8, u => [u * 26, 30 + u * 30, .5 + u * .4]), ...path(14, u => [26 + u * 66, 60 - u * 84, .9 - u * .6])])]),
    box([draw(B.HL, 0xfff08a, 44, LANG === 'en' ? [[14, 22], [100, 23], [kit().wd($t('สำคัญ'), 50) - 8, 22]] : [[14, 22], [90, 23], [150, 22]]), ...T1($t('สำคัญ'), 36, 50, 0xd6455d, 4.4)]),
    box([.5, 1.1, 1.7, 2.3, 2.9, 3.5].map(k => draw(B.HOLO, HOLO, 13, heart(k)))),
    box([draw(B.BALL, 0xd6455d, 5, path(24, u => [u * 120, 60 - Math.sin(u * 2.4) * 50])), draw(B.BALL, 0xd6455d, 5, [[98, 12], [108, 18], [121, 26], [112, 38], [103, 50]])]),
    box([0, 1, 2].flatMap(i => [draw(B.BALL, 0x3565e0, 3, edge([[0, i * 46], [26, i * 46], [26, i * 46 + 26], [0, i * 46 + 26], [0, i * 46]], 5)), draw(B.BALL, 0xb9b8c2, 2, path(12, u => [42 + u * 190, i * 46 + 26]))])),
    box([draw(B.FOUNTAIN, 0x25304d, 4, [...path(40, u => { const a = 1.9 + u * 5.6; return [110 + Math.cos(a) * 110, 52 + Math.sin(a) * 52]; }), ...path(5, u => [148 - u * 78, 101 + u * 36]), ...path(5, u => [70 + u * 4, 137 - u * 36])])]),
    box([...T1('100', 70, 92, 0xd6455d, 7), draw(B.BALL, 0xd6455d, 5, path(10, u => [0 + u * 150, 92 - u * 4])), draw(B.BALL, 0xd6455d, 5, path(10, u => [14 + u * 140, 106 - u * 4]))])
  ];
}
function placeAt(c) { const [x, y] = midView(), b = c.bb; if (reading) setRead(false); place(c, x - (b[0] + b[2]) / 2, y - (b[1] + b[3]) / 2); audio(); whoosh(2400, 900, .2, .12); }
function startSide() {
  deco = makeDeco({ el, svgI, prefs, savePrefs, closePop, put: addDeco }); let dT = 0; Deco.onFont = () => { clearTimeout(dT); dT = setTimeout(() => page && page.pics.some(o => Deco.info(o.im)) && refreshBg(true), 60); };
  back = makeBack({ el, pop, H, li, toast, uid, PW, PH, pics, openPop, closePop, mark, page: () => page, ask: () => askFile('back', 'image/*', false), edit: o => photo.open(o), many: () => !!book && book.pages.length > 1 && !book.pages.some(Plan.virt),
    done(re) { sync(); refreshBg(); touch(); if (re) need(); }, low: () => Math.min(0, ...Back.rest(page).filter(mineF()).map(o => o.z || 0)) - 1, async calm() { for (let i = 0; i < 40 && (live || flip); i++) await nap(100); },
    loose(o) { if (held()) return; setTool('lasso'); clearSel(); mark(); page.pics = [o, ...Back.rest(page)]; sync(); refreshBg(); setSel([], [], [], [o]); touch(); },
    // ทุกหน้าในเล่ม หน้าที่เปิดอยู่เลิกทำได้
    async each(f) { const b = book; let n = 0; await flush(); for (const id of [...b.pages]) { const p = await getPage(id); if (book !== b) break; if (p.ghost && !p.pics.length && !p.strokes.length) continue; if (p === page) mark(); if (f(p)) { n++; if (p === page) { sync(); refreshBg(); } dirtyPages.add(p); if (dirtyPages.size > 6) await flush(); } } await flush(); redrawLib(); return n; } });
  spics = makeStudyPics({ el, svgI, prefs, savePrefs, toast, closePop, put: addStudyPic });
  photo = makePhoto({ el, svgI, toast, closePop, pics, page: () => page, put: swapPic });
  packs = makeKit({ el, prefs, savePrefs, toast, uid, sget, sset, pics, side: () => side, own: () => own, vault: () => vault, PW, PH, B, thumb, sweep, saveFile, askFile, closePop, pdf: (...a) => study.pdf(...a), changed: () => redrawLib(), make: (b, c, w, p, s) => mkStroke(b, c, w, p, s) });
  side = makeSide({ kit: () => packs, el, svgI, uid, PW, PH, B, HOLO, prefs, savePrefs, toast, pop, H, li, openPop, closePop, pics, vault, flush, fullPage, fit, dockBottom, addSnip, usePen, placeAt, starters, mine, make: (b, c, w, p, s) => mkStroke(b, c, w, p, s), tool: () => tool, toolName: f => f.pid ? own.name(f.pid) : T[f.id].n, penOf: id => own.pen(id), books: () => books, book: () => book, pi: () => pi, busy: () => !!(live || flip || queue.length || pan),
    libBar() { if (!$('shelf').hidden) safeBar(); }, openAt: (b, i) => openBook(b, i),
    picture(p, W) { const c = shotPage(p, W), x = c.getContext('2d'), k = c.width / PW; x.scale(k, k); drawObjs2D(x, p, lowOf(p)); x.setTransform(1, 0, 0, 1, 0, 0); need(); return c; },
    sketch(x, p, k) { paint2D(x, p, k, (x, p, lo, hi, al = 1) => { x.globalAlpha = al; for (const pass of [1, 0]) for (const s of p.strokes) { const z = s.z || 0; if (z < lo && lo >= 0 || z >= hi || (s.b === B.HL) !== !!pass) continue; x.lineCap = x.lineJoin = 'round'; if (s.b === B.METAL || s.b === B.HOLO) { const g = x.createLinearGradient(s.bb[0], s.bb[1], s.bb[2] + 1, s.bb[3] + 1), c = s.b === B.HOLO ? ['#ff9fc4', '#ffe38a', '#8fe8bd', '#8ac4ff', '#cfa0ff'] : [hex(s.c), '#fff3cf', hex(s.c), hex(s.c)]; c.forEach((v, i) => g.addColorStop(i / (c.length - 1), v)); x.strokeStyle = g; } else x.strokeStyle = hex(s.c); for (let i = 0; i + PS < s.p.length; i += PS) { if (s.p[i + 2] < 0 || s.p[i + PS + 2] < 0 && Math.hypot(s.p[i] - s.p[i + PS], s.p[i + 1] - s.p[i + PS + 1]) > .1) continue; x.lineWidth = s.b === B.HL && s.p[2] > 0 ? s.w : Math.max(1.2, s.p[i + 2] * 2); x.beginPath(); x.moveTo(s.p[i], s.p[i + 1]); x.lineTo(s.p[i + PS], s.p[i + PS + 1]); x.stroke(); } } x.globalAlpha = 1; }); } });
  return side.boot();
}
async function firstLook() {
  const say = m => { const e = $('spT'); if (e) e.textContent = m; }, t0 = Date.now(); say($t('กำลังหาสมุดของคุณ')); startCloud();
  for (;;) { await nap(120); const s = cloud.S.state, n = Date.now() - t0, b = books.filter(b => !b.trash).sort((x, y) => y.at - x.at)[0]; if (b) { say(cloud.S.left > 1 ? $t`เจอสมุดของคุณแล้ว กำลังโหลด เหลือ ${cloud.S.left} หน้า` : $t('เจอสมุดของคุณแล้ว กำลังโหลด')); const p = await peek(b.pages[b.last || 0]); if (p && !p.ghost || n > 20000) return; } if (s === 'ok' || ['none', 'other', 'offline', 'retry', 'full'].includes(s) && !b || !b && n > 9000) return; }
}
// สถานะของแอพตอนแจ้งปัญหา มีแต่จำนวนและชื่อเครื่องมือ ไม่มีชื่อสมุดหรือสิ่งที่เขียน
function facts() {
  const g = E && E.gl, x = g && g.getExtension('WEBGL_debug_renderer_info'), l = books.filter(b => !b.trash), S = cloud && cloud.S, p = page;
  return [$t`การ์ดจอ ${g ? g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER) : '?'}`, $t`สมุด ${l.length} เล่ม ${l.reduce((a, b) => a + b.pages.length, 0)} หน้า${Store.db ? '' : $t(' เก็บลงเครื่องไม่ได้')}`,
    p ? $t`หน้าที่เปิด ${p.strokes.length} เส้น ${p.pics.length} รูป ${p.objs.length} ข้อความ${p.bgId || p.bg ? $t(' จาก PDF') : ''}${tplOf(p) ? $t(' แม่แบบ') : ''}${Lay.has(p) ? $t` ${p.layers.length} เลเยอร์` : ''} ซูม ${view.s.toFixed(2)}` : $t('ไม่มีหน้าที่เปิด'),
    $t`เครื่องมือ ${tool.id}${reading ? $t(' โหมดอ่าน') : ''}${penSeen ? $t(' เคยใช้ปากกา') : ''}${desk() ? $t(' โต๊ะจริง') : ''}${side && side.ref ? $t(' เปิดจอเทียบ') : ''}, ซิงก์ ${S ? S.state : $t('ไม่มี')}${S && S.left ? $t(' ค้าง ') + S.left : ''}${shop ? $t`, สิทธิ์ ${shop.on ? $t('ปลดล็อก', 'own') : $t('ฟรี ') + counted()}` : ''}`];
}
async function boot() {
  try { E = new InkEngine($('gl'), prefs.fast === true); } catch (e) { console.error(e); document.body.replaceChildren(el('p', '', $t('เบราว์เซอร์นี้ไม่รองรับ WebGL2 ลองเปิดด้วย Chrome, Edge หรือ Safari รุ่นล่าสุด'))); const b = el('button', 'tb', $t('แจ้งปัญหา')); b.onclick = Help.open; document.body.append(b); return; }
  E.gloss = prefs.gloss === true;
  own = makeOwn({ el, svgI, prefs, savePrefs, toast, uid, sget, sset, HOLO, INKS, PAPERS, T, colBg, pop, H, li, slide, openPop, closePop, setTool, setWidth, keepTool, drawOpts, askFile, tool: () => tool, page: () => page, drawCase: () => side && side.drawCase(),
    // ฟอนต์เพิ่งโหลดเสร็จหรือหายไป จัดหน้าที่เปิดอยู่ใหม่
    fontReady(f) { typedM.clear(); if (!page) return; if (tool.id === 'text') { const b = $('foB'); if (b) b.style.fontFamily = tool.f ? own.css(tool.f) : ''; } if (editing || !page.objs.some(o => o.f && (!f || o.f === f))) return; refreshBg(true); drawTapes(); if (sel) { bounds(); need(); } } });
  T.text.f = own.okF(prefs.tf); own.boot(); pics = makePics({ PW, PH, uid, getBlob, text: text2D, page: () => page, rule: rule2D, tpl: p => tplOf(p) ? g => paintTpl(g, p) : null, ready(p) { if (p === page) refreshBg(); redrawLib(); } }); page = newPage(); E.paper = { ...PAPERS.white, kind: 3 }; setScene(); layout(); drawTray(); hist(); $('hud').hidden = !prefs.hud; startVoice(); startStudy(); await Promise.all([Store.open(), pics.boot()]); books = await Store.all('books');
  // แม่แบบวาดตัวหนังสือลงภาพ ฟอนต์มาถึงทีหลังจึงต้องวาดใหม่ และข้ามวันแล้ววงวันนี้ต้องย้าย
  if (document.fonts) Promise.all([400, 500, 600].map(w => document.fonts.load(`${w} 20px Anuphan`, 'กข12'))).then(() => { if (tplOf(page)) refreshBg(true); redrawLib(); }).catch(() => {}); document.addEventListener('visibilitychange', () => { if (!document.hidden && !flip && !live && tplOf(page)) refreshBg(); });
  startVault(); await voice.boot(); await study.boot(); await startHand(); if (reader) await reader.boot(); await startSide();
  // เครื่องใหม่: ดูก่อนว่าบัญชีนี้มีสมุดอยู่แล้วไหม ค่อยตัดสินใจว่าต้องใส่สมุดตัวอย่างหรือเปล่า
  const EG = [[$t('สรุปชีววิทยา'), 2, [sampleBio, () => newPage({ rule: 3 })]], [$t('แพลนเนอร์ของฉัน'), 4, [samplePlan, () => newPage({ rule: 1 })]], [$t('สมุดสเก็ตช์'), 5, [sampleTwo, () => newPage({ rule: 0 })]]];
  const fresh = prefs.seeded !== 2; if (fresh && !books.length && window.claude && !prefs.nosync) await firstLook();
  if (fresh) {
    if (!books.length) { await Promise.race([Promise.all([document.fonts.load('88px Mali', 'กขคสวัสดี'), document.fonts.load('88px Mali', '0123')]), new Promise(r => setTimeout(r, 3500))]); const now = Date.now();
      for (const [i, [title, cov, mk]] of EG.entries()) { const ps = mk.map(f => f()); for (const p of ps) { await Store.put('pages', p); cache.set(p.id, p); } const b = { id: 'eg-' + uid(), title, cov, pages: ps.map(p => p.id), at: now - i, last: 0, sample: true, star: i === 0 }; await Store.put('books', b); books.push(b); } }
    prefs.seeded = 2; savePrefs();
  }
  // เปลี่ยนภาษาแล้ว: วาดสมุดตัวอย่างที่ยังไม่เคยถูกแก้ใหม่ในภาษานั้น เล่มที่ผู้ใช้เขียนหรือเปลี่ยนชื่อแล้วไม่แตะ
  if ((prefs.egL || 'th') !== LANG) {
    if (!fresh && window.MUEK_EN) for (const [title, , mk] of EG) for (const b of books.filter(b => b.sample && b.title !== title && b.title === (LANG === 'en' ? Object.keys(MUEK_EN).find(k => MUEK_EN[k] === title) : MUEK_EN[title]))) {
      const id = b.pages[0], was = await Store.get('pages', id); if (!was || b.pages.length !== mk.length) continue; try { await document.fonts.load('88px Mali', 'กAa'); } catch (e) {} const p = { ...mk[0](), id }; await Store.put('pages', p); cache.delete(id); b.title = title; await Store.put('books', b);
    }
    prefs.egL = LANG; savePrefs();
  }
  if (window.makeShop && window.MUEK_SHOP) { if (!prefs.had) { prefs.had = fresh ? [] : books.filter(b => !b.sample).map(b => b.id); savePrefs(); } shop = makeShop({ el, svgI, sget, sset, count: counted, synced: () => !!cloud && !['none', 'off', 'login', 'paused', 'other'].includes(cloud.S.state), sync: () => syncPop($('bSync').offsetParent ? $('bSync') : $('bMore')), changed: () => { if (!$('shelf').hidden) shop.bar(); }, toast }); }
  const o = books.filter(b => !b.trash).sort((a, b) => b.at - a.at)[0]; if (o) await openBook(o); else await showShelf(); $('splash').remove(); tour = makeTour({ el, svgI, prefs, savePrefs, closePop, studyPics: spics.can, write() { if (reading) setRead(false); } });
  // คนที่ยังไม่มีสมุดของตัวเองคือคนเพิ่งเริ่มใช้
  const ask = () => { if (o) hand.invite().catch(e => console.warn('invite', e)); }; if (o && o.sample && !prefs.hi && tour.fresh()) tour.start().then(ask); else ask();
  Help.info = facts; if (Help.died && Date.now() - (prefs.hpAt || 0) > 864e5) { prefs.hpAt = Date.now(); savePrefs(); toast($t('ครั้งก่อนแอพปิดไปเอง แจ้งเราได้ในเมนูจุดสามจุด')); }
  new ResizeObserver(layout).observe(stage); recChanged(); if (!cloud) startCloud(); if (askedMic()) toast($t('อนุญาตไมค์แล้ว กดปุ่มไมค์เพื่อเริ่มอัด'));
  if (!framed && navigator.storage && navigator.storage.persist && mine().length) navigator.storage.persist().catch(() => {});   // ขอไม่ให้เบราว์เซอร์ล้างสมุดเองเมื่อพื้นที่น้อย
  $('gl').addEventListener('webglcontextlost', e => { e.preventDefault(); Help.note('c', 'webgl context lost'); flush().then(() => location.reload()); });
  window.muek = { get own() { return own; }, get packs() { return packs; }, get photo() { return photo; }, get back() { return back; }, get spics() { return spics; }, get tour() { return tour; }, get deco() { return deco; }, addDeco, hitSel, sides, refreshBg, useTpl, keepTpl, like, get shop() { return shop; }, counted, take, importFiles, syncPop: () => syncPop($('bMore')), get side() { return side; }, get reader() { return reader; }, get hand() { return hand; }, get queue() { return queue; }, get beam() { return beam; }, get lays() { return lays; }, get low() { return low; }, curL, lowOf, thumb, held, toLayer, startReplay, Store, neaten, usePen, get job() { return job; }, get pics() { return pics; }, get sel() { return sel; }, get clip() { return clip; }, addPics, addNote, paste, setTool, setSel, get study() { return study; }, get glow() { return glow; }, backup, openVault, get vault() { return vault; }, setMark, sset, sget, folders, shotPage, showPages, openReview, exportPDF, get voice() { return voice; }, get ply() { return ply; }, startPly, tapAt, get cloud() { return cloud; }, get books() { return books; }, get book() { return book; }, openBook, go, follow, linkAt, jump, tplOf, newBook, get trail() { return trail; }, get E() { return E; }, get page() { return page; }, M, draw, sync, need, B, fit, get view() { return view; }, set view(v) { view = v; applyView(); } };
}
// หน้าเปิดรุ่นก่อนยังไม่รู้จักไฟล์เลเยอร์ (กำลังเปลี่ยนรุ่นพอดี) โหลดเองก่อนเริ่ม
(typeof Lay === 'undefined' ? script('layers.js') : Promise.resolve()).then(boot).catch(e => { console.error(e); if (!document.querySelector('#splash button:not(#spH)') && !muekAgain()) muekStop($t('เปิดแอพไม่สำเร็จ สมุดยังอยู่ในเครื่อง')); });
}
