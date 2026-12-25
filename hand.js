'use strict';
/* เขียนเป็นลายมือเจ้าของ: จำตัวอักษรที่เจ้าของเขียนให้ดูตัวละไม่กี่แบบ แล้วเรียงเป็นข้อความด้วยเส้นหมึกจริง
   หน่วยของตัวอักษร: 1 = ความสูงของตัว ก, y = 0 ที่เส้นบรรทัด ขึ้นข้างบนเป็นลบ
   แบบหนึ่งของตัวอักษร = { s: [[x, y, แรงกด, เวลา, ...], ...], m } เก็บเป็นจำนวนเต็ม m = 1 เมื่อเขียนด้วยนิ้วหรือเมาส์ที่ไม่มีแรงกดจริง
   สระและวรรณยุกต์บนล่างเขียนทับตัว อ สีจาง จึงเก็บ x เทียบกับขอบขวาของ อ */
const HandCore = (() => {
  const CONS = [...'กขคฆงจฉชซฌญฎฏฐฑฒณดตถทธนบปผฝพฟภมยรลวศษสหฬอฮ'], VOW = [...'ะาเโใไฤๆฯ'], UP = [...'\u0e31\u0e34\u0e35\u0e36\u0e37\u0e47\u0e4d\u0e4c'], TONE = [...'\u0e48\u0e49\u0e4a\u0e4b'], LOW = [...'\u0e38\u0e39'];
  const NUM = [...'0123456789'], PUN = [...'.,-()/:?!+=%"'], ABC = [...'abcdefghijklmnopqrstuvwxyz'], CAP = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
  const SETS = [['th', $t('พยัญชนะ'), CONS], ['vow', $t('สระ วรรณยุกต์'), [...VOW, ...UP, ...TONE, ...LOW]], ['num', $t('ตัวเลข'), [...NUM, ...PUN]], ['abc', $t('อังกฤษ'), [...ABC, ...CAP]]];
  const ALL = new Set(SETS.flatMap(s => s[2])), MARK = new Set([...UP, ...TONE, ...LOW]), up = new Set([...UP, '\u0e4e']), tone = new Set(TONE), low = new Set([...LOW, '\u0e3a']);
  const isCons = c => c >= '\u0e01' && c <= '\u0e2e', clamp = (v, a, b) => Math.max(a, Math.min(b, v)), QX = 200, QP = 100;
  const shard = c => { const s = SETS.find(q => q[2].includes(c)); return s ? s[0] : 'num'; };

  /* ---------- เก็บและอ่านแบบ ---------- */
  // จุดดิบ [x, y, แรงกด, เวลา ms] → เกลี่ยสั่นเล็กน้อย เว้นระยะเท่า ๆ กัน แล้วเก็บเป็นจำนวนเต็ม
  function pack(strokes, sim) {
    const s = []; let n = 0;
    for (const q of strokes) {
      if (!q.length) continue; const sm = q.map((p, i) => i && i < q.length - 1 ? [(q[i - 1][0] + 2 * p[0] + q[i + 1][0]) / 4, (q[i - 1][1] + 2 * p[1] + q[i + 1][1]) / 4, p[2], p[3]] : p), o = []; let l = null, t = 0;
      sm.forEach((p, i) => { if (l && i < sm.length - 1 && Math.hypot(p[0] - l[0], p[1] - l[1]) < .045) return; const dt = l ? clamp(Math.round(p[3] - l[3]), 1, 120) : 0; t += dt; o.push(Math.round(p[0] * QX), Math.round(p[1] * QX), Math.round(clamp(p[2], 0, 1) * QP), dt); l = p; });
      n += o.length / 4; if (n > 700) break; s.push(o);
    }
    return s.length ? { s, m: sim ? 1 : 0 } : null;
  }
  // ตรวจแบบที่มาจากเครื่องอื่นหรือไฟล์สำรอง
  function clean(v) {
    if (!v || !Array.isArray(v.s) || !v.s.length || v.s.length > 24) return null; const s = [];
    for (const q of v.s) { if (!Array.isArray(q) || q.length < 4 || q.length % 4 || q.length > 2800) return null; const o = q.map(Number); if (o.some(n => !isFinite(n) || Math.abs(n) > 2000)) return null; s.push(o.map(Math.round)); }
    return { s, m: v.m ? 1 : 0 };
  }
  // → [[x, y, แรงกด, เวลา], ...] ต่อเส้น ถ้าไม่มีแรงกดจริง เดาจากความเร็ว: ลากเร็วเส้นบาง
  function open(v) {
    return v.s.map(q => {
      const o = []; let t = 0; for (let i = 0; i < q.length; i += 4) { t += q[i + 3]; o.push([q[i] / QX, q[i + 1] / QX, q[i + 2] / QP, t]); }
      if (v.m && o.length > 1) { const sp = o.map((p, i) => i ? Math.hypot(p[0] - o[i - 1][0], p[1] - o[i - 1][1]) / Math.max(4, p[3] - o[i - 1][3]) : 0); sp[0] = sp[1]; const m = sp.reduce((a, b) => a + b, 0) / sp.length || 1; let e = .5; o.forEach((p, i) => { e += (clamp(.6 - .2 * (sp[i] / m - 1), .34, .78) - e) * .3; const u = i / (o.length - 1); p[2] = e * (u < .12 ? .8 + u * 1.67 : u > .85 ? 1 - (u - .85) * 1.6 : 1); }); }
      return o;
    });
  }
  const box = l => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const s of l) for (const p of s) { if (p[0] < a) a = p[0]; if (p[0] > c) c = p[0]; if (p[1] < b) b = p[1]; if (p[1] > d) d = p[1]; } return [a, b, c, d]; };
  const med = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s.length & 1 ? s[s.length >> 1] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2 : 0; };
  // ขนาดตัวจริงของเจ้าของ จากพยัญชนะที่ไม่มีหางบนล่าง ใช้ปรับทุกตัวให้เท่ากันโดยยังเหลือความต่างเล็กน้อยของแต่ละตัว
  const FLAT = new Set('กขคฆงจฉชซฌญฐฑฒณดตถทธนบผพภมยรลวษหฬอฮ'), LAT = new Set('acemnorsuvwxz');
  function measure(get, set) { const H = [], Y = []; for (const c of set) for (const v of get(c) || []) { const b = box(open(v)); if (b[3] - b[1] > .3) { H.push(b[3] - b[1]); Y.push(b[3]); } } return H.length < 4 ? null : { k: clamp(1 / med(H), .5, 2.2), y: med(Y) }; }

  /* ---------- เรียงตัว ---------- */
  // ตัดข้อความเป็นกลุ่ม: พยัญชนะกับสระวรรณยุกต์ที่เกาะอยู่ หรือตัวที่ยืนเดี่ยว
  function groups(t) {
    const out = []; let b = null;
    for (const c of t.replace(/\u0e33/g, '\u0e4d\u0e32').replace(/\u0e40\u0e40/g, '\u0e41')) {
      if (up.has(c) || tone.has(c) || low.has(c)) { if (!b) out.push(b = { c: '', up: '', tone: '', low: '' }); if (up.has(c)) { if (c === '\u0e4c') b.tone = b.tone || c; else b.up = c; } else if (tone.has(c)) b.tone = c; else b.low = c; continue; }
      out.push(b = { c, up: '', tone: '', low: '' });
    } return out;
  }
  const NB = 14, Y0 = -2.2, BH = .25, bandOf = y => clamp(Math.floor((y - Y0) / BH), 0, NB - 1);
  // ขอบซ้ายขวาของหมึกแยกตามความสูง ใช้ชิดตัวอักษรเหมือนคนเขียน ไม่ใช่เว้นเท่ากันทุกตัว
  function sides(l) { const L = Array(NB).fill(1e9), R = Array(NB).fill(-1e9); for (const s of l) for (let i = 0; i < s.length; i++) { const p = s[i], q = s[i + 1] || p, a = bandOf(Math.min(p[1], q[1])), z = bandOf(Math.max(p[1], q[1])); for (let b = a; b <= z; b++) { L[b] = Math.min(L[b], p[0], q[0]); R[b] = Math.max(R[b], p[0], q[0]); } } return [L, R]; }
  const as = (s, q) => { if (s.fb) q.fb = 1; return q; }, shift = (l, dx, dy) => l.map(s => as(s, s.map(p => [p[0] + dx, p[1] + dy, p[2], p[3]])));   // fb = ตัวสำเร็จรูป ใช้บอกว่ายังไม่ได้สอน
  const span = (l, x0, x1) => { let a = 1e9, z = -1e9; for (const s of l) for (let i = 0; i < s.length; i++) for (const p of s[i + 1] ? [s[i], [(s[i][0] + s[i + 1][0]) / 2, (s[i][1] + s[i + 1][1]) / 2]] : [s[i]]) if (p[0] >= x0 && p[0] <= x1) { a = Math.min(a, p[1]); z = Math.max(z, p[1]); } return [a, z]; };

  /* pick(c) → เส้นของตัวอักษรหนึ่งแบบที่ปรับขนาดแล้ว หรือ null
     คืน { l: เส้นทั้งหมด, body: เฉพาะตัวฐาน } โดย x เริ่มที่ 0 */
  function build(g, pick) {
    let base = g.c ? pick(g.c) : []; if (!base) { if (g.c === '\u0e41') { const a = pick('\u0e40'), b = pick('\u0e40'); if (a && b) { const w = box(a)[2] - box(a)[0]; base = [...shift(a, -box(a)[0], 0), ...shift(b, w + .16 - box(b)[0], 0)]; } } if (!base) return null; }
    if (base.length) { const b = box(base); base = shift(base, -b[0], 0); }
    // ญ ฐ ไม่มีเชิงเมื่อมีสระล่าง
    if (g.low && (g.c === 'ญ' || g.c === 'ฐ') && base.length > 1) { const q = base.filter(s => box([s])[1] < -.06); if (q.length) base = q; }
    const bb = base.length ? box(base) : [0, -1, .6, 0]; let right = bb[0]; for (const s of base) for (const p of s) if (p[1] > -.92 && p[1] < -.08) right = Math.max(right, p[0]); if (right <= bb[0]) right = bb[2];
    const marks = []; let roof = null;
    const put = (c, over) => {
      let m = pick(c); if (!m || !m.length) return; let b = box(m); const cx = (b[0] + b[2]) / 2, want = clamp(cx, -.95, .3); let dx = right + want - cx, dy = 0; const w = right - bb[0];
      if (w < .75 && !over) dx += (.75 - w) * .3;   // ตัวแคบอย่าง ง ร ให้เครื่องหมายอยู่กลางตัวขึ้นอีกนิด
      if (over) { dx = clamp(dx, over[0] - b[0], 9); const [t] = span(marks.flat(), b[0] + dx - .06, b[2] + dx + .06), top = t < 1e8 ? t : over[1]; dy = Math.min(0, top - .1 - b[3]); if (b[3] + dy > over[1] + .18) dy = over[1] + .18 - b[3]; }
      else {
        const [t] = span(base, b[0] + dx - .05, b[2] + dx + .08);
        if (t < -1.28) { let tail = 1e9; for (const s of base) for (const p of s) if (p[1] < -1.2) tail = Math.min(tail, p[0]); const need = b[2] + dx + .07 - tail; if (need > 0 && need < .75) dx -= need; }   // ป ฝ ฟ มีหาง ให้หลบไปทางซ้าย
        const [u] = span(base, b[0] + dx - .04, b[2] + dx + .04); if (u < 1e8) dy = Math.min(0, u - .1 - b[3]); if (dy < -.7) dy = -.7;
      }
      m = shift(m, dx, dy); marks.push(m); roof = box(m);
    };
    if (g.low) { let m = pick(g.low); if (m && m.length) { const b = box(m), cx = (b[0] + b[2]) / 2, dx = right + clamp(cx, -.7, .15) - cx, [, z] = span(base, b[0] + dx - .06, b[2] + dx + .06), dy = z > -1e8 ? Math.max(0, z + .1 - b[1]) : 0; m = shift(m, dx, Math.min(dy, .8)); marks.push(m); } }
    if (g.up) put(g.up); if (g.tone) put(g.tone, g.up ? roof : null);
    return { base, marks: marks.flat(), right };
  }
  const glue = /^[\u0e46\u0e2f,.!?:;)\]}”’"'%]+$/;
  // แบ่งบรรทัดตามคำไทย เครื่องหมายปิดท้ายไม่ขึ้นบรรทัดใหม่เอง
  let sg = null; function words(t) { if (!sg && typeof Intl !== 'undefined' && Intl.Segmenter) sg = new Intl.Segmenter('th', { granularity: 'word' }); const w = sg ? [...sg.segment(t)].map(s => s.segment) : t.split(/(\s+)/).filter(Boolean), o = []; for (const s of w) if (o.length && glue.test(s) && !/^\s/.test(o[o.length - 1])) o[o.length - 1] += s; else o.push(s); return o; }

  /* text → เส้นหมึกบนหน้ากระดาษ
     o: { pick, body, lead, x0, x1, x, y, yMax, rnd } คืน { s: [{ p: [[x, y, แรงกด, เวลา]], c }], x, y, rest } rest = ข้อความที่ยังไม่พอที่ */
  function lay(text, o) {
    const R = o.rnd || Math.random, k = o.body, out = [], W = (o.x1 - o.x0) / k; let x = (o.x - o.x0) / k, y = o.y, at = 0, prev = null, ph = R() * 6.28, sl = (R() - .5) * .006, full = false, fresh = x < .01;
    const gap = o.gap || .2, wave = u => Math.sin(u * .55 + ph) * .022 + u * sl, nl = () => { x = 0; y += o.lead; prev = null; fresh = true; ph = R() * 6.28; sl = (R() - .5) * .006; if (y > o.yMax) full = true; };
    const gs = w => groups(w).map(g => ({ g, b: g.c === ' ' || g.c === '\t' || g.c === '\u00a0' ? null : build(g, o.pick) }));
    // ระยะไปตัวถัดไป: ชิดเข้าหากันจนหมึกห่างพอดี แต่ไม่ให้ซ้อนกันมาก
    const next = (a, b) => { if (!a) return 0; const [L] = b.sd, R0 = a.sd[1]; let d = -1e9; for (let i = 0; i < NB; i++) for (let j = Math.max(0, i - 1); j <= Math.min(NB - 1, i + 1); j++) if (R0[i] > -1e8 && L[j] < 1e8) d = Math.max(d, R0[i] - L[j]); const w = Math.max(...R0); return Math.max(d + gap, w * .72, .12); };
    const run = (l, x, prev) => { const o = []; for (const q of l) { if (!q.b) { x += prev ? Math.max(...prev.sd[1]) * (prev.done ? 0 : 1) + .62 : .62; prev = null; o.push({ x }); continue; } const a = q.b; if (!a.sd) { a.sd = sides(a.base.length ? a.base : a.marks); a.ms = a.marks.length ? sides(a.marks) : null; }
      let dx = next(prev, a); if (prev && prev.ms && a.ms) for (let i = 0; i < NB; i++) for (let j = Math.max(0, i - 1); j <= Math.min(NB - 1, i + 1); j++) if (prev.ms[1][i] > -1e8 && a.ms[0][j] < 1e8) dx = Math.max(dx, Math.min(dx + .3, prev.ms[1][i] - a.ms[0][j] + .05));
      x += dx; o.push({ x, b: a, g: q.g }); prev = a; } return { o, x, prev, end: prev ? x + Math.max(...prev.sd[1]) : x }; };
    const ink = r => { for (const q of r.o) if (q.b) { const a = (R() - .5) * .045 + sl, ca = Math.cos(a), sa = Math.sin(a), f = 1 + (R() - .5) * .06, dy = wave(q.x) + (R() - .5) * .05, f1 = R() * 6.28, f2 = R() * 6.28, am = .014 + R() * .012;
      for (const s of [...q.b.base, ...q.b.marks]) out.push({ c: q.g.c, p: as(s, s.map(p => { const u = p[0] * f + Math.sin(p[1] * 2.6 + f1) * am, v = p[1] * f + Math.sin(p[0] * 2.9 + f2) * am; return [o.x0 + (q.x + u * ca - v * sa) * k, y + (dy + u * sa + v * ca) * k, clamp(p[2], 0, 1), p[3]]; })) }); } };
    if (y > o.yMax) return { s: out, x: o.x, y, rest: text };
    for (const w of words(text)) {
      if (w.includes('\n')) { for (const _ of w.match(/\n/g)) if (!full) nl(); at += w.length; if (full) break; continue; }
      if (!w.trim()) { if (!fresh) { x = (prev ? x + Math.max(...prev.sd[1]) : x) + .62 * Math.min(3, w.length); prev = null; } at += w.length; continue; }
      let l = gs(w), r = run(l, x, prev);
      if (r.end > W && !fresh) { nl(); if (full) break; l = gs(w); r = run(l, 0, null); }
      if (r.end > W) {   // คำเดียวยาวกว่าบรรทัด ตัดตรงที่เต็ม
        let part = []; for (const q of l) { const t = run([...part, q], x, prev); if (t.end > W && part.length) { const p = run(part, x, prev); ink(p); nl(); if (full) break; part = [q]; } else part.push(q); }
        if (full) { at += w.length; break; } r = run(part, x, prev);
      }
      ink(r); x = r.x; prev = r.prev; fresh = false; at += w.length;
    }
    return { s: out, x: o.x0 + (prev ? x + Math.max(...prev.sd[1]) + .1 : x) * k, y, rest: full ? text.slice(at).replace(/^\s+/, '') : '' };
  }
  return { SETS, ALL, MARK, CONS, FLAT, LAT, pack, clean, open, box, measure, groups, build, words, lay, shard, isCons, clamp };
})();
if (typeof module !== 'undefined') module.exports = HandCore;

/* ส่วนที่คุยกับแอพ: ที่เก็บ หน้าสอนลายมือ แถบพิมพ์หรือพูดแล้วเขียน และเสียงพูดเป็นข้อความ
   เก็บในฐานข้อมูลแยก muek-hand อักษรละหนึ่งรายการ { id: ตัวอักษร, v: [แบบรอบ 1, 2, 3], t: เวลาที่แก้ล่าสุด } ลบแล้วเหลือ v ว่างไว้บอกเครื่องอื่น */
function makeHand(app) {
  const C = HandCore, { el, svgI, prefs, savePrefs, toast, PW, PH } = app, { clamp } = C, data = new Map(), dirty = new Set(), seen = new Map(), J = JSON.stringify, MARKS = '\u0e2d', nap = ms => new Promise(r => setTimeout(r, ms));
  const set = prefs.hand = { f: 'me', z: 1, now: 1, ...(prefs.hand || {}) }; let db = null, fit = null, shapes = new Map(), last = new Map();
  const run = (mode, f) => new Promise((r, j) => { const t = db.transaction('g', mode), q = f(t.objectStore('g')); t.oncomplete = () => r(q && q.result); t.onerror = t.onabort = () => j(t.error); });
  async function boot() {
    await new Promise(r => { try { const q = indexedDB.open('muek-hand', 1); q.onupgradeneeded = () => q.result.createObjectStore('g', { keyPath: 'id' }); q.onsuccess = () => { db = q.result; r(); }; q.onerror = () => r(); } catch (e) { r(); } });
    if (db) try { for (const v of await run('readonly', s => s.getAll())) { data.set(v.id, v); if (v.up) dirty.add(C.shard(v.id)); } } catch (e) { console.warn('hand', e); }
  }
  const stale = () => { fit = null; shapes.clear(); last.clear(); };
  async function keep(r) { data.set(r.id, r); if (r.up) dirty.add(C.shard(r.id)); stale(); if (db) try { await run('readwrite', s => s.put(r)); } catch (e) { console.warn('hand', e); app.fail(); } }
  const vers = c => { const r = data.get(c); return r ? r.v.filter(Boolean) : []; }, has = c => vers(c).length > 0, count = l => l.reduce((n, c) => n + (has(c) ? 1 : 0), 0), taught = () => count([...C.ALL]);

  /* ---------- รูปร่างของแต่ละตัว ---------- */
  function scale() {
    if (fit) return fit; const get = c => vers(c), th = C.measure(get, C.FLAT), la = C.measure(get, C.LAT), nu = C.measure(get, '0123456789'), P = []; for (const r of data.values()) for (const v of r.v) if (v && !v.m) for (const s of v.s) for (let i = 2; i < s.length; i += 12) P.push(s[i] / 100);
    P.sort((a, b) => a - b); const m = P[P.length >> 1] || .5, k = th ? th.k : 1; return fit = { k, y: th ? th.y : 0, la: la ? la.y : th ? th.y : 0, nu: nu ? nu.y : th ? th.y : 0, p: clamp(.52 / Math.max(.05, m), .7, 2.6) };
  }
  function mine(c) {
    if (shapes.has(c)) return shapes.get(c); const f = scale(), y = /[a-z]/i.test(c) ? f.la : /[0-9]/.test(c) ? f.nu : f.y, mk = C.MARK.has(c);
    const l = vers(c).map(v => { const q = C.open(v); return q.map(s => s.map(p => [p[0] * f.k, mk ? (p[1] + 1) * f.k - 1 : (p[1] - y) * f.k, v.m ? p[2] : clamp(p[2] * f.p, .12, 1), p[3]])); }); shapes.set(c, l); return l;
  }
  // ตัวที่ยังไม่ได้สอน ใช้เส้นจากฟอนต์ลายมือที่มากับแอพ
  const stock = new Map(); let sm = null, was = ''; const pf = () => set.f.startsWith('x:') ? app.own().okF(set.f.slice(2)) : '', FAM = () => { const f = pf(), n = f ? app.own().fam(f) : 'Mali'; if (n !== was) { was = n; stock.clear(); sm = null; } return n; };   // ตัวเขียนสำเร็จรูปใช้ฟอนต์อื่นได้
  function fontInk(t) { return textToStrokes(t, { x: 0, y: 0, size: 100, b: B.BALL, c: 0, w: 1, maxW: 4000, font: FAM() }).map(s => { const o = []; for (let i = 0; i < s.p.length; i += PS * 3) o.push([s.p[i], s.p[i + 1], .5, s.p[i + 4]]); const e = s.p.length - PS; if (s.p.length > PS) o.push([s.p[e], s.p[e + 1], .5, s.p[e + 4]]); return o; }); }
  function spare(c) {
    const ok = document.fonts.check(`88px ${FAM()}`, c); if (stock.has(c) && stock.get(c).ok >= +ok) return stock.get(c).l;
    if (!sm || sm.ok < +ok) { const b = C.box(fontInk('ก')), o = C.box(fontInk(MARKS)); sm = { ok: +ok, h: Math.max(20, -b[1]), r: o[2], t: o[1] }; } const h = sm.h, mk = C.MARK.has(c) || c === '\u0e4e' || c === '\u0e3a';
    let l = fontInk(mk ? MARKS + c : c); if (mk) l = l.filter(s => { const b = C.box([s]); return (b[1] + b[3]) / 2 < sm.t - 2 || b[1] > -2; });
    l = l.slice(0, 40).map(s => { const n = s.length, q = s.map((p, i) => [(p[0] - (mk ? sm.r : 0)) / h, p[1] / h, .52 * (.78 + .32 * Math.sin(Math.PI * Math.min(1, i / Math.max(1, n - 1) * 1.1 + .12))), p[3] * 1.6]); q.fb = 1; return q; }); stock.set(c, { ok: +ok, l }); return l;
  }
  // สลับแบบไม่ให้ซ้ำตัวก่อนหน้า
  function pick(c) {
    const l = set.f === 'me' ? mine(c) : []; if (!l.length) { if (set.f === 'me' && c === '\u0e41' && has('\u0e40')) return null; const s = spare(c); return s.length ? s : C.MARK.has(c) ? [] : null; }
    let i = Math.floor(Math.random() * l.length); if (l.length > 1 && i === last.get(c)) i = (i + 1) % l.length; last.set(c, i); return l[i];
  }
  const tidy = t => t.normalize('NFC').replace(/\r\n?/g, '\n').replace(/[\p{Extended_Pictographic}\u200b-\u200f\ufe0f\u{1f3fb}-\u{1f3ff}]/gu, '').replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/[–—]/g, '-').replace(/\t/g, ' ');
  const fonts = t => Promise.race([Promise.all([document.fonts.load('88px Mali', t + 'กอ'), pf() ? app.own().get(pf()).then(ok => ok && document.fonts.load(`88px ${FAM()}`, t + 'กอ')) : 0]), nap(pf() ? 5000 : 2500)]).catch(() => {});
  function ink(q, t) { const sb = new StrokeBuilder(t.b, t.c, t.w, { pen: t.pen }); const l = q.p[q.p.length - 1], dot = q.p.every(p => Math.hypot(p[0] - l[0], p[1] - l[1]) < t.w * .4); for (const p of q.p) sb.add(p[0], p[1], dot ? Math.max(.7, p[2]) : p[2], p[3]); if (sb.raw.length < 2) sb.add(l[0] + .3, l[1] + .2, Math.max(.7, l[2]), l[3] + 30); const s = sb.finish(); s.born = undefined; return s; }
  const penFor = body => { const t = app.pen(); return { ...t, w: Math.min(t.w, Math.max(1.6, body * (t.b === B.BRUSH ? .28 : t.b === B.PENCIL ? .13 : .16))) }; };

  /* ---------- เขียนลงหน้า ---------- */
  let at = null, jobs = [], busy = false, past = [];   // at = จุดที่จะเขียนตัวถัดไป { id: หน้า, x0: ขอบซ้าย, x, y: เส้นบรรทัด }
  function spec() { const p = app.page(), g = p.rule === 2 || p.rule === 3 ? { u: 25, o: 7, n: [2, 3, 4], b: [17, 25, 35] } : { u: 34, o: 120, n: [1, 2, 3], b: [14, 24, 36] }; return { u: g.u, o: g.o, lead: g.u * g.n[set.z], body: g.b[set.z], x0: p.rule === 4 ? 304 : 90, x1: 925, yMax: p.rule === 4 ? 1150 : 1365 }; }
  const snap = (y, s, f = Math.round) => s.o - 2 + f((y - s.o) / s.u) * s.u;
  function home() { const s = spec(), z = app.bottom(); at = { id: app.page().id, x0: s.x0, x: s.x0, y: Math.max(snap(z ? z + s.body * 1.5 : 0, s, Math.ceil), snap(128 + s.body, s, Math.ceil)) }; }
  const here = () => { const p = app.page(); if (!at || at.id !== p.id) home(); return at; };
  function tap(x, y) { const s = spec(), a = x < s.x0 + 45 ? s.x0 : clamp(x, 20, 820); at = { id: app.page().id, x0: a, x: a, y: clamp(snap(y + s.body * .35, s), s.body * 2, PH - 20) }; app.need(); }
  function write(t, o = {}) { t = tidy(t); if (!t.trim()) return; jobs.push({ t, ...o }); return pump(); }
  async function pump() {
    if (busy) return; busy = true;
    try {
      while (jobs.length) {
        let { t, nl } = jobs.shift(), turns = 0; await fonts(t);
        while (t) {
          await app.calm(); here(); const s = spec(), a = at, from = { ...a }; if (nl && a.x > a.x0 + 2) { a.x = a.x0; a.y += s.lead; } nl = false; if (a.x > a.x0 + 2 && !/^\s/.test(t)) t = ' ' + t; if (a.x <= a.x0 + 2) t = t.replace(/^ +/, '');
          const pen = penFor(s.body), r = C.lay(t, { pick, gap: .19 + pen.w / s.body * .45, body: s.body, lead: s.lead, x0: a.x0, x1: Math.max(s.x1, Math.min(PW - 14, a.x0 + 120)), x: a.x, y: a.y, yMax: s.yMax }); a.x = r.x; a.y = r.y; a.on = 1;
          if (r.s.length) { turns = 0; past.push({ ...from, n: app.page().strokes.length }); if (past.length > 60) past.shift(); await app.play(r.s.map(q => ink(q, pen)), () => jobs.length); } t = r.rest; if (!t) break; if (++turns > 2) break; await app.turn(); home(); if (at.y > s.yMax) at.y = snap(128 + s.body, spec(), Math.ceil);
        }
      }
    } catch (e) { console.error('hand', e); jobs = []; toast($t('เขียนไม่สำเร็จ ลองอีกครั้ง')); } finally { busy = false; app.need(); }
  }
  // เลิกทำแล้วจุดเขียนถอยกลับไปก่อนประโยคนั้นด้วย
  function undone() { const l = past[past.length - 1], p = app.page(); if (l && l.id === p.id && l.n === p.strokes.length) { past.pop(); const { n, ...a } = l; at = a; app.need(); } }
  // ข้อความพิมพ์บนหน้า → เส้นหมึกที่เดิม
  async function convert(o) { await fonts(o.txt); const body = o.size * .5, r = C.lay(tidy(o.txt), { pick, gap: .27, body, lead: o.size * 1.5, x0: o.x + 2, x1: PW - 20, x: o.x + 2, y: o.y + o.size * 1.05, yMax: 1e9 }), pen = { ...penFor(body), c: o.c, w: Math.max(1.6, body * .17) }; return r.s.map(q => ink(q, pen)); }

  /* ---------- เสียงพูด → ข้อความ ---------- */
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition, pol = document.permissionsPolicy || document.featurePolicy, canHear = !!SR && !(pol && pol.allowsFeature && !pol.allowsFeature('microphone')), droid = /Android/i.test(navigator.userAgent);
  const WHY = { 'not-allowed': $t('ยังไม่ได้อนุญาตให้ใช้ไมค์ เปิดได้ที่รูปแม่กุญแจข้างที่อยู่เว็บ หรือในการตั้งค่าของเครื่อง'), 'service-not-allowed': $t('เบราว์เซอร์นี้ไม่ให้แปลงเสียงเป็นข้อความ'), 'audio-capture': $t('ไม่พบไมค์ในเครื่องนี้'), network: $t('แปลงเสียงไม่ได้ ต้องต่ออินเทอร์เน็ตก่อน'), 'language-not-supported': $t('เบราว์เซอร์นี้ยังแปลงเสียงภาษาไทยไม่ได้') };
  const ear = { on: false, r: null, local: false, quick: 0, heard: 0 };
  async function hear() {
    if (ear.on || !canHear) return; ear.on = true; ear.quick = 0; ear.heard = Date.now(); drawBar(); ear.local = false; try { if (SR.available) ear.local = await SR.available({ langs: [SPEAK], processLocally: true }) === 'available'; } catch (e) {} if (ear.on) turnEar();
  }
  function turnEar() {
    const q = ear.r = new SR(), t0 = Date.now(); let sent = 0, tail = '', err = ''; q.lang = SPEAK; q.continuous = !droid; q.interimResults = true; if (ear.local) q.processLocally = true;
    q.onresult = e => {
      if (ear.r !== q) return; ear.heard = Date.now(); ear.quick = 0; let p = '';
      // Android บอกว่าจบประโยคซ้ำหลายรอบด้วยข้อความที่ยาวขึ้นเรื่อย ๆ จึงรอให้รอบนั้นจบจริงก่อนค่อยใช้
      if (droid) for (const x of e.results) { const s = x[0].transcript.trim(); p = s.startsWith(p) ? s : p + ' ' + s; }
      else for (let i = sent; i < e.results.length; i++) { const x = e.results[i]; if (x.isFinal) { said(x[0].transcript); sent = i + 1; p = ''; } else p += x[0].transcript; }
      tail = p; part(p);
    };
    q.onerror = e => { if (WHY[e.error]) err = WHY[e.error]; };
    q.onend = () => { if (ear.r !== q) return; ear.r = null; part(''); if (tail) said(tail); if (Date.now() - t0 < 900) ear.quick++; if (err || ear.quick > 5) return deaf(err || $t('ฟังเสียงไม่ได้ ลองใหม่อีกครั้ง')); if (ear.on && Date.now() - ear.heard > 75000) return deaf($t('หยุดฟังแล้ว เพราะไม่ได้ยินเสียงพูด')); if (ear.on) setTimeout(() => ear.on && !ear.r && turnEar(), droid ? 120 : 250); };
    try { q.start(); } catch (e) { console.warn('ear', e); ear.r = null; deaf($t('ฟังเสียงไม่ได้ ลองใหม่อีกครั้ง')); }
  }
  function deaf(m) { const q = ear.r; ear.on = false; if (q) try { q.stop(); } catch (e) {} note(m || ''); drawBar(); }
  const spoken = t => t.replace(LANG === 'en' ? /\s*\b(new line|new paragraph)\b[.,]?\s*/gi : /\s*(ขึ้นบรรทัดใหม่|บรรทัดใหม่|ย่อหน้าใหม่)\s*/g, '\n').replace(/ {2,}/g, ' ');
  function said(t) { t = spoken(t); if (!t.trim() && !t.includes('\n')) return; const b = ui && ui.t; if (set.now || !b) { if (t.includes('\n') && !t.trim()) { here(); if (at.x > at.x0 + 2) { at.x = at.x0; at.y += spec().lead; app.need(); } return; } write(t); } else { b.value += (b.value && !/\s$/.test(b.value) ? ' ' : '') + t.trim(); size(); drawBar(); } }

  /* ---------- แถบพิมพ์หรือพูด ---------- */
  let ui = null, noteT = '';
  function part(p) { if (ui) { ui.p.textContent = p; ui.p.hidden = !p; place(); } }
  function note(m, k) { noteT = m; if (!ui) { if (m) toast(m); return; } ui.n.textContent = m; ui.n.hidden = !m; ui.n.className = k || ''; place(); }
  const size = () => { const t = ui.t; t.style.height = 'auto'; t.style.height = Math.min(innerHeight * .28, t.scrollHeight + 2) + 'px'; place(); };
  function place() { if (!ui) return; const v = window.visualViewport, up = v ? Math.max(0, innerHeight - v.height - v.offsetTop) : 0; ui.w.style.bottom = (up > 60 ? up + 6 : innerWidth < 641 ? 8 : 16) + 'px'; document.body.style.setProperty('--wr', innerHeight - ui.w.getBoundingClientRect().top + 12 + 'px'); }
  function drawBar() {
    if (!ui) return; const n = taught(), me = set.f === 'me'; ui.f.replaceChildren(el('span', '', !me ? pf() ? app.own().label(pf()) : $t('ตัวเขียนสำเร็จรูป') : n ? $t('ลายมือของฉัน') : $t('ยังไม่ได้สอนลายมือ'))); ui.go.disabled = !ui.t.value.trim(); ui.m.classList.toggle('live', ear.on); ui.m.lastChild.textContent = ear.on ? $t('หยุดฟัง') : $t('พูด'); ui.m.hidden = !canHear; ui.a.hidden = !canHear; ui.a.classList.toggle('on', !!set.now); ui.a.setAttribute('aria-pressed', !!set.now); ui.z.childNodes.forEach((b, i) => { b.classList.toggle('on', i === set.z); b.setAttribute('aria-pressed', i === set.z); }); const miss = me && n ? lacks(ui.t.value).length : 0; ui.l.hidden = !!n && !miss; ui.l.firstChild.textContent = miss ? $t`ข้อความนี้มี ${miss} ตัวที่ยังไม่ได้สอน` : $t('สอนครั้งเดียว แอพจะเขียนเป็นลายมือคุณ ระหว่างนี้ใช้ตัวเขียนสำเร็จรูปไปก่อนได้'); ui.l.lastChild.textContent = miss ? $t`สอน ${miss} ตัวนี้` : $t('สอนลายมือ'); place(); app.need();
  }
  function fontPop() { app.openPop(ui.f, () => { const n = taught(), p = (k, a, b) => { const x = app.li(a, set.f === k ? $t('ใช้อยู่') : b, () => { app.closePop(); set.f = k; savePrefs(); drawBar(); }); }; app.H($t('เขียนด้วย')); p('me', $t('ลายมือของฉัน'), n ? $t`สอนแล้ว ${n} ตัว` : $t('ยังไม่ได้สอน')); p('mali', $t('ตัวเขียนสำเร็จรูป'), ''); if (pf()) p(set.f, app.own().label(pf()), ''); app.li($t('เลือกฟอนต์อื่น'), '', () => { app.closePop(); app.own().fonts(ui.f, pf(), f => { set.f = f ? 'x:' + f : 'mali'; savePrefs(); fonts('กอ'); drawBar(); }, 'g:Mali'); }).id = 'wrFo'; app.li(n ? $t('สอนเพิ่มหรือแก้ลายมือ') : $t('สอนลายมือ'), '', () => { app.closePop(); n ? teach() : quick(ui.t.value); }).id = 'wrTeach'; }); }
  function micTap() {
    if (ear.on) return deaf(); if (app.recording()) return note($t('กำลังอัดเสียงอยู่ หยุดอัดก่อนแล้วค่อยพูดให้เขียน'), 'er'); if (set.ok) { note(''); return hear(); }
    note($t('เสียงที่พูดจะถูกส่งไปให้บริการแปลงเสียงของเบราว์เซอร์ เช่น Google เพื่อแปลงเป็นข้อความ แอพนี้ไม่ได้เก็บเสียงไว้')); const b = el('button', 'tb go', $t('เข้าใจแล้ว เริ่มพูด')); b.id = 'wrOk'; b.onclick = () => { set.ok = 1; savePrefs(); note(''); hear(); }; ui.n.append(b); place();
  }
  function open(text) {
    unask(); if (ui) { if (text) { ui.t.value = text; size(); drawBar(); } return; } const w = el('div'); w.id = 'wr'; const top = el('div', 'wt'), f = el('button', 'tb'), z = el('div', 'wz'), x = el('button', 'ib'), t = el('textarea'), p = el('p', 'wp'), n = el('p'), bot = el('div', 'wt'), m = el('button', 'tb'), a = el('button', 'tb', $t('เขียนทันทีที่พูดจบ')), go = el('button', 'tb go', $t('เขียนลงกระดาษ')), l = el('div', 'wl');
    f.id = 'wrF'; f.setAttribute('aria-haspopup', 'true'); f.onclick = fontPop; [$t('เล็ก'), $t('กลาง'), $t('ใหญ่')].forEach((q, i) => { const b = el('button', 'tb', q); b.ariaLabel = $t`ตัว${q}`; b.onclick = () => { const o = spec(); set.z = i; savePrefs(); if (at && !busy) { if (at.on && at.x > at.x0 + 2) { at.x = at.x0; at.y += Math.max(o.lead, spec().lead); at.y = snap(at.y, spec()); } else if (!at.on) at = null; } here(); drawBar(); }; z.append(b); });
    x.id = 'wrX'; x.title = x.ariaLabel = $t('ปิด'); x.append(svgI('close')); x.onclick = close; t.id = 'wrT'; t.rows = 1; t.maxLength = 4000; t.placeholder = canHear ? $t('พิมพ์ หรือกดพูด') : $t('พิมพ์ข้อความที่จะให้เขียน'); t.oninput = () => { size(); drawBar(); }; t.onkeydown = e => { e.stopPropagation(); if (e.key === 'Escape') close(); else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); go.click(); } };
    p.hidden = n.hidden = true; n.id = 'wrN'; m.id = 'wrM'; m.append(svgI('mic'), el('span', '', $t('พูด'))); m.onclick = micTap; a.id = 'wrA'; a.onclick = () => { set.now = set.now ? 0 : 1; savePrefs(); drawBar(); note(set.now ? '' : $t('ข้อความที่พูดจะมาอยู่ในช่อง แก้ได้ก่อนกดเขียน')); }; go.id = 'wrGo'; go.onclick = () => { const v = t.value; if (!v.trim()) return; t.value = ''; size(); drawBar(); write(v, { nl: true }); };
    const lt = el('button', 'tb go', $t('สอนลายมือ')); lt.id = 'wrL'; lt.onclick = () => quick(t.value); l.append(el('p'), lt);
    top.append(f, z, x); bot.append(m, a, go); w.append(top, l, t, p, n, bot); document.body.append(w); document.body.classList.add('wr-on'); ui = { w, f, z, t, p, n, m, a, go, l }; if (text) t.value = text; here(); size(); drawBar(); app.see(at.x0, at.y - spec().body * 2, at.y + spec().lead); if (!canHear && window.SpeechRecognition === undefined) note($t('พูดได้ด้วยปุ่มไมค์บนคีย์บอร์ดของเครื่อง')); if (!set.tip) { set.tip = 1; savePrefs(); toast($t('แตะบนกระดาษเพื่อเลือกจุดเริ่มเขียน')); }
  }
  function close() { if (!ui) return; if (ear.on) deaf(); noteT = ''; app.closePop(); ui.w.remove(); ui = null; document.body.classList.remove('wr-on'); if (!busy) at = null; past = []; app.need(); }
  if (window.visualViewport) for (const e of ['resize', 'scroll']) visualViewport.addEventListener(e, place); addEventListener('resize', place); document.addEventListener('visibilitychange', () => document.hidden && ear.on && deaf($t('หยุดฟังแล้ว เพราะออกจากแอพ')));
  function caret() { if (!ui || !app.page() || document.getElementById('hw')) return null; const a = here(), s = spec(); return { x: a.x, y: a.y, h: s.body, x1: Math.max(s.x1, a.x0 + 120), on: busy, off: a.y > s.yMax }; }

  /* ---------- หน้าสอนลายมือ ---------- */
  const ROUNDS = 3, UP = 1.42, FULL = 3.2, css = v => getComputedStyle(document.documentElement).getPropertyValue(v);
  let guide = null; function guideFor(x, u) { if (!guide || guide.ok !== document.fonts.check('100px Mali', MARKS)) { x.font = '100px Mali, Itim, sans-serif'; const m = x.measureText(MARKS); guide = { ok: document.fonts.check('100px Mali', MARKS), h: m.actualBoundingBoxAscent, r: m.actualBoundingBoxRight }; } return { font: `${100 * u / guide.h}px Mali, Itim, sans-serif`, r: guide.r * u / guide.h }; }
  function sketch(x, l, u, ox, oy, col, dim, th = u) { x.lineCap = x.lineJoin = 'round'; for (const s of l) { x.strokeStyle = x.fillStyle = s.fb && dim ? dim : col; if (s.length === 1) { x.beginPath(); x.arc(ox + s[0][0] * u, oy + s[0][1] * u, th * .06, 0, 7); x.fill(); continue; } for (let i = 1; i < s.length; i++) { x.lineWidth = th * .075 * (.55 + .9 * (s[i][2] || .5)); x.beginPath(); x.moveTo(ox + s[i - 1][0] * u, oy + s[i - 1][1] * u); x.lineTo(ox + s[i][0] * u, oy + s[i][1] * u); x.stroke(); } } }
  // ช่องเขียนตัวอักษร ใช้ทั้งหน้าสอนครบและทางลัด
  function tools(w) {
    let pen = false, penAt = -1e9;
    // มือที่วางบนจอระหว่างเขียนด้วยปากกาไม่กดปุ่มหรือขีดเอง
    const palm = e => e.pointerType === 'touch' && (performance.now() - penAt < 600); w.addEventListener('click', e => { if (palm(e)) { e.stopPropagation(); e.preventDefault(); } }, true); w.addEventListener('pointermove', e => { if (e.pointerType === 'pen') penAt = performance.now(); }, true); w.addEventListener('contextmenu', e => e.preventDefault());
    function cell(c, W, H2, rd, inked, saved) {
      const d = el('div', 'hc'), cv = el('canvas'), x = cv.getContext('2d'), k = Math.min(3, devicePixelRatio || 1), mk = C.MARK.has(c), u = H2 / FULL, oy = Math.round(H2 * (UP + .98) / FULL), lb = el('b', '', mk ? MARKS + c : c), del = el('button', 'ib'), r = data.get(c), v = r && r.v[rd], o = { c, l: v ? C.open({ ...v, m: 0 }).map(s => s.map(p => [...p])) : [], sim: v ? v.m : 0 }; let cur = null, id = null, T = 0;
      cv.width = Math.round(W * k); cv.height = Math.round(H2 * k); d.style.height = H2 + 'px'; const G = guideFor(x, u), ox = mk ? Math.round(W * .5 + G.r / 2) : Math.round(W * .3); d.dataset.c = c;
      const draw = () => {
        x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, W, H2); const ink = css('--ink') ? getComputedStyle(w).color : '#222'; x.globalAlpha = .28; x.strokeStyle = ink; x.lineWidth = 1; x.setLineDash([3, 5]); for (const y of [oy, oy - u]) { x.beginPath(); x.moveTo(10, Math.round(y) + .5); x.lineTo(W - 10, Math.round(y) + .5); x.stroke(); } x.setLineDash([]);
        if (mk) { x.globalAlpha = .2; x.fillStyle = ink; x.font = G.font; x.textBaseline = 'alphabetic'; x.fillText(MARKS, ox - G.r, oy); } x.globalAlpha = 1; sketch(x, cur ? [...o.l, cur] : o.l, u, ox, oy, ink); del.hidden = !o.l.length; d.classList.toggle('ok', !!o.l.length);
      };
      const pt = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left - ox) / u, (e.clientY - r.top - oy) / u, e.pointerType === 'pen' ? e.pressure || .3 : .5, e.timeStamp - T]; };
      cv.onpointerdown = e => { if (e.pointerType === 'pen') { pen = true; penAt = performance.now(); } else if (e.pointerType === 'touch' && pen || e.button) return; if (cur) return; e.preventDefault(); id = e.pointerId; try { cv.setPointerCapture(id); } catch (_) {} T = e.timeStamp; cur = [pt(e)]; if (e.pointerType !== 'pen') o.sim = 1; draw(); };
      cv.onpointermove = e => { if (!cur || e.pointerId !== id) return; const l = e.getCoalescedEvents ? e.getCoalescedEvents() : []; for (const q of l.length ? l : [e]) cur.push(pt(q)); draw(); };
      const end = e => { if (!cur || e.pointerId !== id) return; if (e.pointerType === 'pen') penAt = performance.now(); const s = cur, b = C.box([s]); cur = null; if (e.type !== 'pointercancel' && (o.l.length || b[2] - b[0] + b[3] - b[1] > .06 || ".,:!?'\"%-ij\u0e4d\u0e47".includes(c))) { o.l.push(s); clearTimeout(o.t); o.t = setTimeout(save, 500); } draw(); if (o.l.length === 1) inked(); };
      cv.onpointerup = cv.onpointercancel = cv.onlostpointercapture = end;
      async function save() { clearTimeout(o.t); o.t = 0; const r = data.get(c) || { id: c, v: [] }, v = [...r.v]; while (v.length < rd) v.push(null); v[rd] = o.l.length ? C.pack(o.l, o.sim) : null; if (!v.some(Boolean)) v.length = 0; await keep({ id: c, v, t: Math.max(Date.now(), (r.t || 0) + 1), up: 1 }); if (w.isConnected) saved(); }
      o.flush = () => o.t && save(); o.busy = () => !!(o.t || cur); del.append(svgI('undo')); del.title = del.ariaLabel = $t`เขียนตัว ${c} ใหม่`; del.onclick = () => { o.l = []; o.sim = 0; draw(); save(); }; d.append(cv, lb, del); draw(); o.d = d; o.draw = draw; return o;
    }
    // ขนาดและจำนวนช่องที่พอดีจอ
    const fit = (g, tall = 1.08) => { const W = g.clientWidth, H2 = g.clientHeight, small = W < 600, min = small ? pen || app.pens() ? 110 : 150 : 150, cols = Math.max(2, Math.min(8, Math.floor((W + 10) / (min + 10)))), cw = Math.min(200, Math.floor((W - (cols - 1) * 10) / cols)), rows = Math.max(1, Math.floor((H2 + 10) / (cw * tall + 10))), ch = Math.floor(Math.min(cw * 1.3, (H2 - (rows - 1) * 10) / rows)); g.style.gridTemplateColumns = `repeat(${cols},${cw}px)`; return { per: cols * rows, cw, ch }; };
    return { cell, fit };
  }
  function teach(si) {
    if (document.getElementById('hw')) return; unask(); document.getElementById('toast').classList.remove('on'); if (ear.on) deaf(); app.closePop(); const S = C.SETS; const DUO = LANG === 'en' ? [[3, 2], [0, 1]] : [[0, 1], [2, 3]], ORD = DUO.flat();   // ชุดหลักของภาษาที่ใช้มาก่อน อีกคู่เลือกสอนเพิ่มได้
    if (si === undefined) { si = ORD.find(i => count(S[i][2]) < S[i][2].length) ?? -1; if (DUO[1].includes(si) && !DUO[1].some(i => count(S[i][2]))) si = -1; }
    const w = el('section'), hd = el('div', 'ht'), tabs = el('div', 'hs'), g = el('div', 'hg'), ft = el('div', 'hf'), n = el('span'), x = el('button', 'tb', $t('เสร็จ')), prev = el('button', 'tb', $t('ก่อนหน้า')), next = el('button', 'tb', $t('ถัดไป')), no = el('span'); w.id = 'hw'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-label', $t('สอนลายมือ')); x.id = 'hwX'; x.onclick = () => done(); g.id = 'hwG'; prev.id = 'hwP'; next.id = 'hwN';
    hd.append(el('b', '', $t('สอนลายมือ')), n, x); ft.append(prev, no, next); w.append(hd, tabs, g, ft); document.body.append(w); let pg = 0, rd = 0, per = 6, cells = [], K = tools(w), sample = set.say || $t('วันนี้อากาศดี ฉันนั่งเขียนโน้ตที่ร้านกาแฟ แล้วก็ได้ไอเดียใหม่ ๆ เยอะเลย');
    const list = () => si < 0 ? [] : S[si][2], pages = () => Math.max(1, Math.ceil(list().length / per)), full = () => cells.length && cells.every(c => c.l.length);
    function head() {
      const a = DUO[0].flatMap(i => S[i][2]), k = count(a); n.textContent = si < 0 ? '' : si === 1 && !count(S[1][2].filter(c => C.MARK.has(c))) && cells.some(c => C.MARK.has(c.c)) ? $t('เขียนเฉพาะสระ ทับบนตัว อ สีจาง') : !k ? $t('เขียนในช่องแบบที่เขียนปกติ') : k < a.length ? $t`ภาษาไทย ${k} จาก ${a.length} ตัว` : $t('ภาษาไทยครบแล้ว');
      const tl = el('div', 'hst'), side = el('div', 'hsr'), sm = el('button', 'tb' + (si < 0 ? ' on' : ''), $t('ดูตัวอย่าง')); sm.id = 'hwS'; sm.onclick = () => { si = -1; show(); };
      tl.append(...ORD.map(i => { const s = S[i], b = el('button', 'tb' + (i === si ? ' on' : ''), s[1]); b.append(el('small', '', ` ${count(s[2])}/${s[2].length}`)); b.onclick = () => { si = i; pg = 0; show(); }; return b; }));
      if (si >= 0) { const r = el('div', 'wz'); r.id = 'hwR'; for (let i = 0; i < ROUNDS; i++) { const b = el('button', 'tb' + (i === rd ? ' on' : ''), i ? String(i + 1) : $t('รอบ 1')); b.ariaLabel = $t('รอบ ') + (i + 1); b.onclick = () => { rd = i; pg = 0; show(); }; r.append(b); } side.append(r); }
      const keepX = tabs.firstChild ? tabs.firstChild.scrollLeft : 0; side.append(sm); tabs.replaceChildren(tl, side); tl.scrollLeft = keepX; const on = tl.querySelector('.on'); if (on && (on.offsetLeft < tl.scrollLeft || on.offsetLeft + on.offsetWidth > tl.scrollLeft + tl.clientWidth)) tl.scrollLeft = on.offsetLeft - 20;
      prev.disabled = si < 0 || !pg && si === ORD[0]; next.classList.toggle('go', si >= 0 && !!full()); next.hidden = prev.hidden = si < 0; no.textContent = si < 0 ? '' : $t`หน้า ${pg + 1} จาก ${pages()}`;
    }
    function show() {
      cells.forEach(c => c.flush()); cells = []; g.replaceChildren(); g.className = si < 0 ? 'hp' : 'hg'; head(); if (si < 0) return look();
      const z = K.fit(g); per = z.per; pg = Math.min(pg, pages() - 1); cells = list().slice(pg * per, pg * per + per).map(c => K.cell(c, z.cw, z.ch, rd, () => next.classList.toggle('go', !!full()), head)); g.append(...cells.map(c => c.d)); head(); if (rd && !g.dataset.r) { g.dataset.r = 1; toast($t('เขียนซ้ำอีกรอบ แอพจะสลับแบบให้ ตัวซ้ำจึงไม่เหมือนกันทุกตัว')); }
    }
    // กระดาษตัวอย่าง: เห็นผลทันทีก่อนเอาไปใช้จริง
    async function look() {
      const box = el('div', 'hl'), cv = el('canvas'), t = el('textarea'), p = el('p'), a = el('div', 'acts'), use = el('button', 'tb go', $t('เขียนลงกระดาษ')), del = el('button', 'tb', $t('ลบลายมือทั้งหมด')); t.id = 'hwT'; t.value = sample; t.maxLength = 400; t.rows = 2; t.ariaLabel = $t('ข้อความตัวอย่าง'); t.onkeydown = e => e.stopPropagation(); use.id = 'hwGo'; del.id = 'hwD'; del.hidden = !taught();
      const paint = () => { const W = Math.min(box.clientWidth || g.clientWidth, 900), k = Math.min(3, devicePixelRatio || 1), body = W < 600 ? 22 : 30, lead = body * 2.9, f = set.f; set.f = 'me'; const r = C.lay(tidy(sample), { pick, body, lead, x0: 18, x1: W - 18, x: 18, y: lead * .85, yMax: 1e9 }); set.f = f; const H3 = Math.round(Math.max(3, Math.ceil((r.y + lead * .3) / lead)) * lead + 10), x = cv.getContext('2d'); cv.width = W * k; cv.height = H3 * k; cv.style.width = W + 'px'; cv.style.height = H3 + 'px'; x.setTransform(k, 0, 0, k, 0, 0); x.fillStyle = '#fffdf8'; x.fillRect(0, 0, W, H3); x.fillStyle = '#b9cbe6'; for (let y = lead * .85 + 2; y < H3; y += lead) x.fillRect(0, Math.round(y), W, 1); const miss = r.s.some(q => q.p.fb); sketch(x, r.s.map(q => q.p), 1, 0, 0, '#25304d', '#9aa3b5', body); p.textContent = !taught() ? $t('ยังไม่ได้สอนตัวไหนเลย ตัวสีจางคือตัวเขียนสำเร็จรูป') : miss ? $t('ตัวสีจางยังไม่ได้สอน จึงใช้ตัวเขียนสำเร็จรูปแทนไปก่อน') : ''; };
      t.oninput = () => { sample = t.value; set.say = sample; savePrefs(); paint(); }; use.onclick = () => { done(); set.f = 'me'; savePrefs(); if (ui) { ui.t.value = sample; size(); drawBar(); } else open(sample); };
      let sure = 0; del.onclick = async () => { if (Date.now() - sure > 5000) { sure = Date.now(); del.textContent = $t('แตะอีกครั้งเพื่อลบ เอาคืนไม่ได้'); del.classList.add('bad'); return; } for (const r of [...data.values()]) if (r.v.length) await keep({ id: r.id, v: [], t: Math.max(Date.now(), r.t + 1), up: 1 }); app.kick(); toast($t('ลบลายมือที่สอนไว้แล้ว')); show(); };
      a.append(del, use); box.append(cv, p, t, a); g.append(box); paint(); await fonts(sample); if (box.isConnected) paint();
    }
    prev.onclick = () => { if (pg) pg--; else if (si >= 0 && si !== ORD[0]) { cells.forEach(c => c.flush()); cells = []; si = ORD[ORD.indexOf(si) - 1]; pg = pages() - 1; } show(); };
    next.onclick = () => { if (pg < pages() - 1) pg++; else { const d = DUO.find(d => d[0] === si); si = d ? d[1] : -1; pg = 0; } show(); };
    let rz; const re = () => { clearTimeout(rz); rz = setTimeout(() => { if (si >= 0 && !cells.some(c => c.t)) show(); }, 200); }; addEventListener('resize', re);
    function done() { cells.forEach(c => c.flush()); removeEventListener('resize', re); w.remove(); app.kick(); drawBar(); app.need(); }
    show(); fonts(MARKS).then(() => { if (w.isConnected && si >= 0) cells.some(c => C.MARK.has(c.c)) && cells.every(c => !c.t) && show(); });
  }

  /* ---------- ทางลัด: พิมพ์หนึ่งประโยค สอนเฉพาะตัวที่ประโยคนั้นใช้ แล้วเห็นเป็นลายมือตัวเองทันที ---------- */
  const TRY = LANG === 'en' ? ['Today is a good day', 'I love my cat', 'You can do this'] : ['วันนี้ฝนตก อยากกินชานมไข่มุก', 'ตั้งใจเรียนนะ', 'รักแม่ที่สุดเลย'];
  // ตัวที่ต้องใช้ในข้อความ: ตัวที่ยืนเองก่อน สระและวรรณยุกต์ที่เขียนทับ อ ไว้ท้าย
  function uses(t) { const l = [...new Set(tidy(t).replace(/\u0e33/g, '\u0e4d\u0e32').replace(/\u0e41/g, '\u0e40'))].filter(c => C.ALL.has(c)); return [...l.filter(c => !C.MARK.has(c)), ...l.filter(c => C.MARK.has(c))]; }
  const lacks = t => uses(t).filter(c => !has(c));
  // สุ่มแบบซ้ำได้ วาดใหม่กี่รอบตัวหนังสือก็อยู่ที่เดิม
  const steady = () => { let a = 7; return () => { a = a * 16807 % 2147483647; return a / 2147483647; }; };
  function lineUp(t, W, max, min, rows) { const f = set.f, o = { pick, x0: 0, x: 0 }; set.f = 'me'; const one = C.lay(tidy(t), { ...o, body: 100, lead: 1, x1: 1e6, y: 0, yMax: 1e9, rnd: steady() }), body = clamp((W - 40) / Math.max(1, one.x / 100), min, max), lead = body * 2.7, y0 = body * 2.55, r = C.lay(tidy(t), { ...o, body, lead, x0: 20, x: 20, x1: W - 14, y: y0, yMax: y0 + lead * (rows - 1) + 1, rnd: steady() }); set.f = f; return { s: r.s.map(q => q.p), body, h: Math.round(Math.min(r.y, y0 + lead * (rows - 1)) + body * 1.05) }; }
  function paper(cv, W, H3) { const k = Math.min(3, devicePixelRatio || 1), x = cv.getContext('2d'); cv.width = W * k; cv.height = H3 * k; cv.style.width = W + 'px'; cv.style.height = H3 + 'px'; x.setTransform(k, 0, 0, k, 0, 0); x.fillStyle = '#fffdf8'; x.fillRect(0, 0, W, H3); return x; }
  function quick(text) {
    if (document.getElementById('hw')) return; unask(); document.getElementById('toast').classList.remove('on'); if (ear.on) deaf(); app.closePop();
    const own = !ui, given = !!(text && text.trim()), w = el('section'), hd = el('div', 'ht'), n = el('span'), x = el('button', 'tb', $t('ปิด')), strip = el('div', 'hq'), g = el('div'), ft = el('div', 'hf'), prev = el('button', 'tb', $t('ก่อนหน้า')), no = el('span'), next = el('button', 'tb', $t('ถัดไป'));
    w.id = 'hw'; w.className = 'quick'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-label', $t('สอนลายมือ')); x.id = 'hwX'; g.id = 'hwG'; prev.id = 'hwP'; next.id = 'hwN'; hd.append(el('b', '', $t('สอนลายมือ')), n, x); ft.append(prev, no, next); w.append(hd, strip, g, ft); document.body.append(w);
    let say = given ? tidy(text).trim() : TRY[0], l = [], pg = 0, per = 6, cells = [], warned = false; const K = tools(w), cv = el('canvas'); let paint = () => {};
    // ช่องหนึ่งตัวเปลี่ยนแล้ว: ประโยคด้านบนเปลี่ยนเป็นลายมือเราตาม
    const left = () => l.filter(c => !has(c) && !cells.some(q => q.c === c && q.l.length)), full = () => cells.length && cells.every(c => c.l.length), last = () => (pg + 1) * per >= l.length;
    function head() { const m = left().length; n.textContent = cells.some(c => C.MARK.has(c.c)) ? $t('ช่องที่มี อ สีจาง ให้เขียนเฉพาะสระหรือวรรณยุกต์') : $t('เขียนในช่องแบบที่เขียนปกติ'); no.textContent = $t`${l.length - m} จาก ${l.length} ตัว`; next.textContent = last() ? $t('เขียนลงกระดาษ') : $t('ถัดไป'); next.classList.toggle('go', !!full()); paint(); }
    function sentence() {
      cells.forEach(c => c.flush()); cells = []; strip.hidden = ft.hidden = true; n.textContent = ''; g.className = 'hp'; const box = el('div', 'hl'), h = el('h2', '', $t('พิมพ์ประโยคที่อยากเห็นเป็นลายมือคุณ')), t = el('textarea'), ch = el('div', 'hk'), p = el('p'), a = el('div', 'acts'), all = el('button', 'tb', $t('สอนครบทุกตัว')), go = el('button', 'tb go');
      t.id = 'hwT'; t.value = say; t.maxLength = 60; t.rows = 2; t.ariaLabel = $t('ประโยคที่จะเขียน'); t.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); if (!go.disabled) go.click(); } }; go.id = 'hwGo'; all.id = 'hwAll'; all.onclick = () => { done(); teach(); };
      const re = () => { const m = uses(say), k = lacks(say).length; go.disabled = !m.length; go.textContent = m.length && !k ? $t('เขียนลงกระดาษ') : $t('เริ่มเขียน'); p.textContent = !m.length ? $t('พิมพ์อย่างน้อยหนึ่งตัวอักษร') : k ? $t`เขียนให้ดู ${k} ตัว ที่เหลือแอพเขียนให้` : $t('สอนครบทุกตัวในประโยคนี้แล้ว'); [...ch.children].forEach(b => b.classList.toggle('on', b.textContent === say)); paint(); };
      paint = () => { const W = Math.min(box.clientWidth || g.clientWidth, 900), r = lineUp(say || ' ', W, W < 600 ? 34 : 54, 20, 3), H3 = Math.max(W < 600 ? 92 : 150, r.h); sketch(paper(cv, W, H3), r.s, 1, 0, (H3 - r.h) / 2, '#25304d', '#9aa3b5', r.body); };
      t.oninput = () => { say = t.value.replace(/\s*\n\s*/g, ' '); re(); fonts(say).then(() => box.isConnected && paint()); }; for (const s of TRY) { const b = el('button', 'tb', s); b.onclick = () => { t.value = say = s; re(); fonts(s).then(() => box.isConnected && paint()); }; ch.append(b); }
      go.onclick = () => { say = say.trim(); l = lacks(say); if (l.length) { pg = 0; grid(); } else finish(); }; a.append(all, go); box.append(h, cv, t, ch, p, a); g.replaceChildren(box); re(); fonts(say).then(() => box.isConnected && paint());
    }
    function grid() {
      cells.forEach(c => c.flush()); cells = []; strip.hidden = ft.hidden = false; g.replaceChildren(); g.className = 'hg'; strip.replaceChildren(cv);
      paint = () => { const W = Math.min(strip.clientWidth, 900), low = innerHeight < 620, r = lineUp(say, W, low ? 20 : W < 600 ? 26 : 38, 15, 2); sketch(paper(cv, W, r.h), r.s, 1, 0, 0, '#25304d', '#b4bbc9', r.body); }; paint();
      const z = K.fit(g, .92); per = z.per; pg = Math.min(pg, Math.ceil(l.length / per) - 1); cells = l.slice(pg * per, pg * per + per).map(c => K.cell(c, z.cw, z.ch, 0, () => { next.classList.toggle('go', !!full()); }, head)); g.append(...cells.map(c => c.d)); head();
    }
    prev.onclick = () => { if (pg) { pg--; grid(); } else sentence(); };
    next.onclick = () => { if (!last()) { pg++; return grid(); } const m = left(); if (m.length && !warned) { warned = true; const i = Math.floor(l.indexOf(m[0]) / per); if (i !== pg) { pg = i; grid(); } return toast($t`ยังเหลือ ${m.length} ตัว ถ้ากดเขียนเลย ตัวที่เหลือจะใช้ตัวสำเร็จรูป`); } finish(); };
    let rz; const re = () => { clearTimeout(rz); rz = setTimeout(() => { if (!w.isConnected) return; if (cells.length && !cells.some(c => c.busy())) grid(); else paint(); }, 200); }; addEventListener('resize', re); x.onclick = () => done();
    function done() { cells.forEach(c => c.flush()); cells = []; clearTimeout(rz); removeEventListener('resize', re); w.remove(); app.kick(); drawBar(); app.need(); }
    async function finish() { await Promise.all(cells.map(c => c.flush())); done(); set.f = 'me'; if (own) { set.z = 2; await app.fresh(); } savePrefs(); if (!ui) open(); ui.t.value = ''; size(); drawBar(); write(say, { nl: true }); }
    if (given && lacks(say).length) { l = lacks(say); grid(); fonts(say + MARKS).then(() => w.isConnected && cells.every(c => !c.busy() && !c.l.length) && l.length && !strip.hidden && grid()); } else sentence();
  }

  // การ์ดชวนลองครั้งแรก อยู่จนกว่าจะปิดหรือเริ่มลอง
  let card = null; function unask(keepIt) { if (!card) return; if (!keepIt) { prefs.hi = 1; savePrefs(); } cancelAnimationFrame(card.f); card.w.remove(); card = null; document.body.classList.remove('hi-on'); }
  async function invite() {
    if (card || ui || prefs.hi || taught() || document.getElementById('hw')) return; const t = LANG === 'en' ? 'My own handwriting' : 'พิมพ์แล้วเป็นลายมือฉัน'; await fonts(t); if (card || ui || prefs.hi || taught()) return;
    const w = el('section'), cv = el('canvas'), b = el('div'), x = el('button', 'ib'), go = el('button', 'tb go', $t('ลองเลย')); w.id = 'hi'; w.setAttribute('aria-label', $t('ลองเขียนเป็นลายมือคุณ')); x.id = 'hiX'; x.title = x.ariaLabel = $t('ปิด'); x.append(svgI('close')); x.onclick = () => { unask(); toast($t('เปิดใหม่ได้ที่ปุ่มบวก เลือก ลองเขียนเป็นลายมือคุณ')); }; go.id = 'hiGo'; go.onclick = () => quick();
    b.append(el('b', '', $t('พิมพ์แล้วเป็นลายมือคุณ')), el('p', '', $t('เขียนให้ดูไม่กี่ตัว ก็เห็นผลเลย'))); w.append(cv, b, go, x); document.body.append(w); document.body.classList.add('hi-on'); card = { w, f: 0 };
    const W = cv.clientWidth || 260, r = lineUp(t, W, 40, 12, 1), H3 = Math.max(76, r.h), up = (H3 - r.h) / 2, all = r.s.map(s => s.map(p => [p[0], p[1] + up, p[2], p[3]])), N = all.reduce((a, s) => a + s.length, 0), slow = matchMedia('(prefers-reduced-motion:reduce)').matches; let t0 = 0;
    const step = ts => { if (!card) return; t0 = t0 || ts; const u = slow ? 1 : Math.min(1, (ts - t0) / 3200); let m = Math.ceil(N * u); const o = []; for (const s of all) { if (m <= 0) break; o.push(m >= s.length ? s : s.slice(0, Math.max(1, m))); m -= s.length; } sketch(paper(cv, W, H3), o, 1, 0, 0, '#25304d', '', r.body); if (u < 1) card.f = requestAnimationFrame(step); }; card.f = requestAnimationFrame(step);
  }

  /* ---------- ซิงก์และสำรอง ---------- */
  const wrap = l => Object.fromEntries(l.map(r => [r.id, { t: r.t, v: r.v }]));
  const okay = o => o && typeof o === 'object' ? Object.keys(o).filter(c => C.ALL.has(c) && o[c] && Array.isArray(o[c].v)) : [], tidyV = v => { const l = v.slice(0, ROUNDS).map(C.clean); return l.some(Boolean) ? l : []; };
  async function take(o) {   // รวมทีละตัว ตัวที่แก้ล่าสุดชนะ คืนจำนวนที่เปลี่ยน และบอกว่าเครื่องนี้มีตัวที่ใหม่กว่าไหม
    let n = 0, newer = false; for (const c of okay(o)) { const m = data.get(c), t = +o[c].t; if (!(t > 0) || t > Date.now() + 864e5) continue; if (m && m.t >= t) { if (m.t > t) newer = true; continue; } await keep({ id: c, v: tidyV(o[c].v), t, up: 0 }); n++; } return { n, newer };
  }
  // จากไฟล์สำรอง เติมเฉพาะตัวที่เครื่องนี้ไม่มี
  async function refill(o) { let n = 0; for (const c of okay(o)) { const v = tidyV(o[c].v), m = data.get(c); if (!v.length || has(c)) continue; await keep({ id: c, v, t: Math.max(Date.now(), (m ? m.t : 0) + 1), up: 1 }); n++; } if (n) app.kick(); return n; }
  const sync = {
    async merge(id, r) { if (!r || typeof r.d !== 'string' || seen.get(id) === r.d) return; let o; try { o = JSON.parse(new TextDecoder().decode(await SyncCore.unpack(r.d))); } catch (e) { console.warn('hand sync', e); return; } const q = await take(o); seen.set(id, r.d); if (q.newer || [...data.values()].some(m => C.shard(m.id) === id && !(m.id in o))) dirty.add(id); if (q.n) { if (taught()) unask(1); drawBar(); } },
    want: have => C.SETS.map(s => s[0]).filter(id => dirty.has(id) || !have.has(id) && [...data.values()].some(r => C.shard(r.id) === id)),
    async doc(id) { dirty.delete(id); const l = [...data.values()].filter(r => C.shard(r.id) === id), d = await SyncCore.pack(new TextEncoder().encode(J(wrap(l)))); return { v: 1, d }; },
    async sent(id, d) { seen.set(id, d.d); for (const r of data.values()) if (r.up && C.shard(r.id) === id && !dirty.has(id)) { r.up = 0; if (db) await run('readwrite', s => s.put(r)).catch(() => {}); } },
    fail: id => dirty.add(id), all() { seen.clear(); for (const r of data.values()) { r.up = 1; dirty.add(C.shard(r.id)); } }
  };
  return { boot, open, close, teach, quick, invite, tap, undone, caret, write, convert, sync, refill, count: o => okay(o).filter(c => tidyV(o[c].v).length).length, dump: () => { const l = [...data.values()].filter(r => r.v.length); return l.length ? wrap(l) : null; }, get on() { return !!ui; }, get busy() { return busy; }, get taught() { return taught(); }, get data() { return data; }, get ear() { return ear; }, quiet() { if (ear.on) deaf($t('หยุดฟังแล้ว เพราะเริ่มอัดเสียง')); }, top: () => ui ? ui.w.getBoundingClientRect().top : innerHeight, said, set, spare, pick };
}
