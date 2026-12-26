'use strict';
/* เลเยอร์ของหน้า
   - page.layers = [{ id, n, off, lock, a }] เรียงจากล่างขึ้นบน (n ชื่อ, off ซ่อน, lock ล็อก, a ความทึบ 0.1–1 ไม่มี = 1)
     t = รหัสแม่แบบที่เลเยอร์นี้มาจาก (kit.js)
     ไม่มีหรือว่าง = หน้าปกติชั้นเดียว ทุกอย่างทำงานเหมือนก่อนมีเลเยอร์ อาร์เรย์นี้ไม่ถูกแก้ของเดิม เปลี่ยนเมื่อไรสร้างใหม่
   - เส้น ข้อความ เทป และรูปทุกชิ้นมี z อยู่แล้ว จึงฝากเลขเลเยอร์ไว้ในนั้น: z = id × 100000 + ลำดับภายในเลเยอร์
     สลับลำดับเลเยอร์จึงไม่ต้องแก้เส้นเลย และแอพรุ่นก่อนยังอ่านหน้าได้ครบ
   - ของที่เลเยอร์หายไปแล้ว (อีกเครื่องลบพอดี) ถือว่าอยู่เลเยอร์ล่างสุด ไม่มีอะไรหาย */
const Lay = (() => {
  const STEP = 1e5, LOW = 2e4, MAX = 5, ONE = [{ id: 0 }], memo = new WeakMap(), lim = (v, a, b) => Math.max(a, Math.min(b, v));
  const has = p => !!(p.layers && p.layers.length), all = p => has(p) ? p.layers : ONE;
  const slot = z => Math.floor(((z || 0) + LOW) / STEP), zi = z => (z || 0) - slot(z) * STEP, z = (id, i) => id * STEP + i;
  const map = L => { let m = memo.get(L); if (!m) memo.set(L, m = new Map(L.map((l, i) => [l.id, i]))); return m; };
  const rank = (p, v) => has(p) ? map(p.layers).get(slot(v)) || 0 : 0, at = (p, v) => all(p)[rank(p, v)];
  const eff = (p, v) => has(p) ? rank(p, v) * STEP + zi(v) : v || 0;                                        // ลำดับจริงบนหน้า ใช้เทียบว่าใครอยู่บนใคร
  const gz = (p, v) => has(p) ? rank(p, v) * 1000 + lim(Math.round(zi(v)), -200, 799) : v || 0;             // แบบย่อสำหรับ GPU
  const seen = (p, v) => !at(p, v).off, alpha = l => l.a || 1;
  // ข้อมูลให้เอนจินหมึก  flat = เล่นย้อนหลังหรือเล่นตามเสียง วาดรวมเป็นชั้นเดียวตามเวลา
  const view = (p, id, flat) => has(p) ? { L: p.layers.map(l => ({ off: !!l.off, a: alpha(l) })), act: Math.max(0, p.layers.findIndex(l => l.id === id)), rank: v => rank(p, v), gz: v => gz(p, v), flat: !!flat } : null;
  // ของในเลเยอร์เดียว ทำเป็นหน้าธรรมดาไว้วาดภาพย่อ
  const only = (p, r) => { const f = l => (l || []).filter(o => rank(p, o.z) === r); return { ...p, layers: undefined, strokes: f(p.strokes), objs: f(p.objs), tapes: f(p.tapes), pics: f(p.pics).filter(o => !o.bk) }; };
  // รับจากอีกเครื่องหรือไฟล์สำรอง เก็บเฉพาะค่าที่รู้จัก
  function clean(v) {
    const ids = new Set(), out = []; for (const l of Array.isArray(v) ? v : []) { if (!l || typeof l !== 'object' || !Number.isInteger(l.id) || l.id < 0 || l.id > 1e6 || ids.has(l.id) || out.length > 11) continue; ids.add(l.id); const a = lim(+l.a || 1, .1, 1); out.push({ id: l.id, ...(l.n ? { n: String(l.n).slice(0, 40) } : {}), ...(l.off ? { off: 1 } : {}), ...(l.lock ? { lock: 1 } : {}), ...(typeof l.t === 'string' && /^[\w-]{4,60}$/.test(l.t) ? { t: l.t } : {}), ...(a < 1 ? { a } : {}) }); } return out;
  }
  // วาดของกลุ่มหนึ่งให้จางพร้อมกันทั้งกลุ่ม ไม่ใช่จางทีละชิ้น
  function fade(g, a, body) {
    if (a >= 1) return body(g); const c = document.createElement('canvas'); c.width = g.canvas.width; c.height = g.canvas.height; const q = c.getContext('2d'); q.setTransform(g.getTransform()); q.lineCap = g.lineCap; q.lineJoin = g.lineJoin; body(q);
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = a; g.globalCompositeOperation = 'source-over'; g.drawImage(c, 0, 0); g.restore(); c.width = 0;
  }
  const name = l => l.n || $t`เลเยอร์ ${l.id + 1}`;
  return { STEP, MAX, ONE, has, all, slot, zi, z, rank, at, eff, gz, seen, alpha, view, only, clean, fade, name };
})();

/* แผงเลเยอร์  app ให้หน้าปัจจุบันกับวิธีบันทึก ส่วนนี้ดูแลปุ่ม แถวของแต่ละเลเยอร์ และสิ่งที่ทำกับเลเยอร์ */
function makeLayers(app) {
  const { el, svgI, toast, pop } = app; let btn = null, on = false, edit = false, shots = 0;
  const L = () => Lay.all(app.page()), cur = () => app.cur(), row = id => pop.querySelector(`.ly[data-id="${id}"]`);
  const top = (p, id) => { let m = -1; const r = Lay.has(p) ? p.layers.findIndex(l => l.id === id) : 0; for (const k of ['strokes', 'objs', 'tapes', 'pics']) for (const o of p[k]) if (Lay.rank(p, o.z) === r) m = Math.max(m, Lay.zi(o.z)); return m; };
  const count = (p, r) => ['strokes', 'objs', 'tapes', 'pics'].reduce((n, k) => n + p[k].filter(o => !o.bk && Lay.rank(p, o.z) === r).length, 0);

  /* ---------- สิ่งที่ทำกับเลเยอร์ ---------- */
  // เลขใหม่ไม่ซ้ำกับที่เคยมีของค้างอยู่ จะได้ไม่มีของเก่าโผล่มาในเลเยอร์ใหม่
  function fresh() { const p = app.page(); let m = Math.max(...L().map(l => l.id)); for (const k of ['strokes', 'objs', 'tapes', 'pics']) for (const o of p[k]) m = Math.max(m, Lay.slot(o.z)); return m + 1; }
  function add(quiet) {
    if (L().length >= Lay.MAX) { toast($t`หน้าละไม่เกิน ${Lay.MAX} เลเยอร์`); return null; } if (!quiet) app.mark();
    const p = app.page(), id = fresh(), l = [...L()], i = l.findIndex(x => x.id === cur().id); l.splice(i + 1, 0, { id }); p.layers = l; app.use(id); if (!quiet) app.done(); return id;
  }
  // ซ่อน ล็อก จาง ชื่อ ไม่นับเป็นขั้นของการเลิกทำ จึงแก้ให้ประวัติด้วย เลิกทำเส้นแล้วเลเยอร์จะไม่เด้งกลับไปซ่อน
  function tweak(id, v) {
    const p = app.page(), f = l => Lay.clean((l && l.length ? l : Lay.ONE).map(x => x.id === id ? { ...x, ...v } : x)); p.layers = f(p.layers); for (const s of app.past()) if (!s.l || !s.l.length ? id === 0 : s.l.some(x => x.id === id)) s.l = f(s.l);
    if (p.layers.length === 1 && Lay.slot(0) === p.layers[0].id && !Object.keys(p.layers[0]).some(k => k !== 'id')) p.layers = [];
    app.done();
  }
  function move(id, to) { const l = [...L()], i = l.findIndex(x => x.id === id); to = Math.max(0, Math.min(l.length - 1, to)); if (i < 0 || i === to) return false; app.mark(); l.splice(to, 0, l.splice(i, 1)[0]); app.page().layers = l; app.done(); return true; }
  function drop(id) {
    const p = app.page(), l = L(), r = l.findIndex(x => x.id === id); if (r < 0 || l.length < 2) return; const n = count(p, r); app.mark(); for (const k of ['strokes', 'objs', 'tapes', 'pics']) p[k] = p[k].filter(o => o.bk || Lay.rank(p, o.z) !== r);
    p.layers = l.filter(x => x.id !== id); app.use(p.layers[Math.max(0, r - 1)].id); app.done(); toast(n ? $t('ลบเลเยอร์แล้ว กดเลิกทำเพื่อเอาคืนได้') : $t('ลบเลเยอร์แล้ว'));
  }
  // รวมลงเลเยอร์ล่าง: ของที่อยู่บนยังอยู่บน และลำดับภายในไม่เปลี่ยน
  function merge(id) {
    const p = app.page(), l = L(), r = l.findIndex(x => x.id === id); if (r < 1) return; const a = l[r], b = l[r - 1], mine = o => !o.bk && Lay.rank(p, o.z) === r, m = Math.max(0, top(p, b.id)), pz = p.pics.filter(o => Lay.rank(p, o.z) === r - 1).reduce((n, o) => Math.max(n, Lay.zi(o.z)), 0); app.mark();
    const has = p.pics.some(mine), lo = has ? Math.min(...['strokes', 'objs', 'tapes', 'pics'].flatMap(k => p[k].filter(mine).map(o => Lay.zi(o.z)))) : 0, f = o => Lay.z(b.id, has ? m + 1 + Lay.zi(o.z) - lo : pz), g = o => mine(o) ? { ...o, z: f(o), ...('im' in o ? { ov: 1 } : {}), _g: null } : o;
    p.strokes = p.strokes.map(g); for (const k of ['objs', 'tapes', 'pics']) p[k] = p[k].map(o => { const q = g(o); if (q !== o) delete q._g; return q; }); p.layers = l.filter(x => x !== a); app.use(b.id); app.done(); toast(Lay.alpha(a) !== Lay.alpha(b) ? $t('รวมแล้ว ใช้ความทึบของเลเยอร์ล่าง') : $t('รวมเลเยอร์แล้ว'));
  }

  /* ---------- แผง ---------- */
  const ib = (n, t, f, dis) => { const b = el('button', 'ib'); b.type = 'button'; b.title = b.ariaLabel = t; b.append(svgI(n)); b.disabled = !!dis; b.onclick = e => { e.stopPropagation(); f(b); }; return b; };
  function open(a) { app.openPop(a, () => { pop.classList.add('lp'); on = true; edit = false; draw(); }); on = !pop.hidden && pop.classList.contains('lp'); }
  function draw() {
    const p = app.page(), l = L(), c = cur(), at = pop.scrollTop, h = el('div', 'lh2'), ad = el('button', 'tb', $t('เพิ่มเลเยอร์')), box = el('div', 'lys'); ad.id = 'lyAdd'; ad.prepend(svgI('plus')); ad.disabled = l.length >= Lay.MAX; ad.onclick = () => { add(); }; h.append(el('h3', '', $t('เลเยอร์')), ad); shots++;
    for (let r = l.length - 1; r >= 0; r--) box.append(line(p, l, r, l[r] === c)); const out = [h, box]; if (ad.disabled) out.push(el('p', '', $t`หน้าละไม่เกิน ${Lay.MAX} เลเยอร์ เพื่อให้เขียนลื่น`)); else if (l.length < 2) out.push(el('p', '', $t('แยกหัวข้อ ภาพร่าง หรือเฉลยไว้คนละเลเยอร์ แล้วซ่อนหรือล็อกแยกกันได้'))); pop.replaceChildren(...out); pop.scrollTop = at; paint(p, l);
  }
  function line(p, l, r, act) {
    const y = l[r], d = el('div', 'ly' + (act ? ' on' : '') + (y.off ? ' off' : '')), m = el('div', 'lm'), pk = el('button', 'lk'), c = el('canvas'), t = el('span', 'ln'), g = el('button', 'lg'); d.dataset.id = y.id; c.width = 84; c.height = 118;
    pk.type = 'button'; pk.ariaPressed = act; pk.ariaLabel = act ? $t`${Lay.name(y)} กำลังเขียนอยู่` : $t`เขียนใน ${Lay.name(y)}`; t.append(el('b', '', Lay.name(y)));
    const st = [y.off ? $t('ซ่อนอยู่') : '', y.lock ? $t('ล็อกอยู่') : '', y.a ? $t`ทึบ ${Math.round(y.a * 100)}%` : ''].filter(Boolean).join(' · '); if (st) t.append(el('small', '', st)); pk.append(c, t); pk.onclick = () => { if (!act) { edit = false; app.use(y.id); app.done(true); } };
    if (l.length > 1) { g.type = 'button'; g.ariaLabel = $t`ย้ายลำดับ ${Lay.name(y)}`; g.title = $t('ลากเพื่อสลับลำดับ'); g.append(svgI('grip')); g.onkeydown = e => { const k = { ArrowUp: 1, ArrowDown: -1 }[e.key]; if (!k) return; e.preventDefault(); e.stopPropagation(); if (move(y.id, r + k)) { const q = row(y.id); if (q) q.querySelector('.lg').focus(); } }; g.onpointerdown = e => drag(e, d, y.id); m.append(g); }
    m.append(pk, ib(y.off ? 'eyeoff' : 'eye', y.off ? $t('แสดงเลเยอร์นี้') : $t('ซ่อนเลเยอร์นี้'), () => tweak(y.id, { off: !y.off })), ib(y.lock ? 'lock' : 'unlock', y.lock ? $t('ปลดล็อกเลเยอร์นี้') : $t('ล็อกเลเยอร์นี้'), () => tweak(y.id, { lock: !y.lock }))); d.append(m); if (!act) return d;
    const x = el('div', 'lx'), i = el('input'), v = el('span', '', Math.round(Lay.alpha(y) * 100) + '%'), a = el('div', 'la'); i.type = 'range'; i.min = 10; i.max = 100; i.value = Lay.alpha(y) * 100; i.id = 'lyA'; i.ariaLabel = $t('ความทึบของเลเยอร์'); let wait = 0;
    i.oninput = () => { v.textContent = i.value + '%'; if (!wait) wait = requestAnimationFrame(() => { wait = 0; app.dim(y.id, i.value / 100); }); }; i.onchange = () => { cancelAnimationFrame(wait); wait = 0; tweak(y.id, { a: i.value / 100 }); };
    if (edit) { const n = el('input', 'in'), ok = () => { if (!edit) return; edit = false; tweak(y.id, { n: n.value.trim() === $t`เลเยอร์ ${y.id + 1}` ? '' : n.value.trim() }); }; n.id = 'lyN'; n.maxLength = 40; n.value = Lay.name(y); n.ariaLabel = $t('ชื่อเลเยอร์'); n.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') ok(); else if (e.key === 'Escape') { edit = false; draw(); } }; n.onblur = ok; x.append(n); setTimeout(() => { n.focus(); n.select(); }); }
    const tb = (n, f, dis, id) => { const b = el('button', 'tb', n); b.type = 'button'; b.id = id; b.disabled = !!dis; b.onclick = f; a.append(b); }, o = el('label', 'lo'); o.append(el('span', '', $t('ความทึบ')), i, v); x.append(o);
    tb($t('เปลี่ยนชื่อ'), () => { edit = true; draw(); }, false, 'lyR'); if (l.length > 1) { const b = l[r - 1]; tb($t('รวมลงล่าง'), () => merge(y.id), !r || y.off || y.lock || b.off || b.lock, 'lyM'); tb($t('ลบ'), () => drop(y.id), y.lock, 'lyD'); } x.append(a); d.append(x); return d;
  }
  // ลากแถวขึ้นลง แถวอื่นหลบให้เห็นก่อนปล่อย
  function drag(e, d, id) {
    if (e.button) return; e.preventDefault(); e.stopPropagation(); const box = d.parentNode, R = [...box.children], i = R.indexOf(d), H = R.map(x => x.offsetHeight + 6), mid = R.map(x => x.offsetTop + x.offsetHeight / 2), g = e.currentTarget, y0 = e.clientY; let to = i; try { g.setPointerCapture(e.pointerId); } catch (_) {} d.classList.add('dr');
    const mv = m => { const dy = m.clientY - y0, y = mid[i] + dy; to = i; R.forEach((x, k) => { if (k < i && y < mid[k]) to = Math.min(to, k); if (k > i && y > mid[k]) to = Math.max(to, k); }); d.style.transform = `translateY(${dy}px)`; R.forEach((x, k) => { if (x !== d) x.style.transform = k < i && k >= to ? `translateY(${H[i]}px)` : k > i && k <= to ? `translateY(${-H[i]}px)` : ''; }); };
    const end = m => { g.onpointermove = g.onpointerup = g.onpointercancel = null; if (m.type === 'pointercancel' || to === i || !move(id, R.length - 1 - to)) draw(); }; g.onpointermove = mv; g.onpointerup = g.onpointercancel = end;
  }
  async function paint(p, l) { const me = shots; for (let r = l.length - 1; r >= 0; r--) { await new Promise(q => setTimeout(q, 0)); if (me !== shots || pop.hidden || p !== app.page()) return; const d = row(l[r].id), c = d && d.querySelector('canvas'); if (c) app.small(c, Lay.only(p, Lay.has(p) ? r : 0)); } }
  // ปุ่มบนแถบเครื่องมือบอกเลขของเลเยอร์ที่กำลังเขียน (เลขเดียวกับชื่อ)เมื่อมีมากกว่าหนึ่ง
  function badge() { const b = btn || (btn = document.getElementById('bLay')); if (!b) return; const l = L(), c = cur(), s = b.querySelector('em'); s.textContent = l.length > 1 ? c.id + 1 : ''; s.hidden = l.length < 2; b.classList.toggle('no', !!(c.off || c.lock)); b.title = b.ariaLabel = l.length > 1 ? $t`เลเยอร์: กำลังเขียนใน ${Lay.name(c)}` : $t('เลเยอร์'); }
  function changed() { badge(); on = on && !pop.hidden && pop.classList.contains('lp'); if (on && !edit) draw(); }
  // เมนูย้ายสิ่งที่เลือก
  function pick(a, go) { app.openPop(a, () => { pop.append(el('h3', '', $t('ย้ายไปเลเยอร์'))); const l = L(), c = cur(); for (let r = l.length - 1; r >= 0; r--) { const y = l[r], b = app.li(Lay.name(y), y === c ? $t('อยู่ที่นี่') : y.lock ? $t('ล็อกอยู่') : y.off ? $t('ซ่อนอยู่') : '', () => { app.closePop(); go(y.id); }); b.disabled = y === c || !!y.lock || !!y.off; } if (l.length < Lay.MAX) app.li($t('เลเยอร์ใหม่'), '', () => { app.closePop(); go(null); }).id = 'lyNew'; }, true); }
  return { open, add, tweak, move, drop, merge, badge, changed, pick };
}
