'use strict';
/* ของที่ผู้ใช้ทำเอง: ปากกาที่ออกแบบเอง และฟอนต์ที่เพิ่มเอง
   - ปากกาเก็บใน prefs.shelf ช่อง p_<รหัส> ชื่อฟอนต์เก็บช่อง t_<รหัส> จึงซิงก์ไปกับชั้นหนังสือ รวมกันทีละชิ้น
   - ตัวไฟล์ฟอนต์อยู่ใน IndexedDB "muek-own" รหัสคือลายนิ้วมือของไฟล์ เครื่องอื่นจึงรู้ว่าเป็นไฟล์เดียวกันและไฟล์ไม่เสีย
   - ข้อความจำฟอนต์ในช่อง f:  '' = ปกติ , g:<ชื่อ> = ฟอนต์จากคลัง , u:<รหัส> = ฟอนต์จากไฟล์ */
function makeOwn(app) {
  const { el, svgI, prefs, savePrefs, toast, uid, sget, sset, HOLO, INKS, T, colBg } = app, K = PenKit, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), hex = c => '#' + (c & 0xffffff).toString(16).padStart(6, '0'), J = JSON.stringify;
  const keys = p => Object.keys(prefs.shelf || {}).filter(k => k.startsWith(p) && sget(k)), dark = () => matchMedia('(prefers-color-scheme:dark)').matches;

  /* ---------- ปากกา ---------- */
  const seen = new Map();
  function pen(id) { const v = sget('p_' + id); if (!v) return null; const h = seen.get(id); if (h && h.v === v) return h.P; let P = null; try { P = K.clean(JSON.parse(v)); } catch (e) {} seen.set(id, { v, P }); return P; }
  const pens = () => keys('p_').map(k => ({ id: k.slice(2), P: pen(k.slice(2)), at: prefs.shelf[k][0] })).filter(q => q.P).sort((a, b) => a.id < b.id ? -1 : 1), name = id => { const P = pen(id); return P ? P.n || $t('ปากกาของฉัน') : $t('ปากกาของฉัน'); };
  const COLS = () => ({ [B.PENCIL]: T.pencil.cols, [B.BRUSH]: T.brush.cols, [B.HL]: T.hl.cols, [B.METAL]: T.metal.cols }), range = P => [P.g ? 4 : .8, P.g === 7 ? 100 : 60];
  // ใส่ปากกาลงในช่องเครื่องมือ "ปากกาของฉัน"
  function load(id, c, w) {
    const P = pen(id), t = T.mine; if (!P) { t.pid = ''; t.pen = null; t.n = $t('ปากกาของฉัน'); t.b = B.BALL; return false; } const l = (prefs.mine || {})[id] || [], r = range(P);
    t.pid = id; t.pen = P; t.b = P.b; t.n = P.n || $t('ปากกาของฉัน'); t.r = r; t.cols = COLS()[P.b] || INKS; t.c = c ?? l[0] ?? P.c; if (t.c === HOLO && P.b !== B.METAL) t.c = P.c === HOLO ? INKS[0] : P.c; const m = clamp(w ?? l[1] ?? P.w, ...r); t.ws = [clamp(m * .55, ...r), m, clamp(m * 1.7, ...r)]; t.wi = 1; t.w = m; return true;
  }
  function use(id, c, w) { if (!load(id, c, w)) return false; prefs.pid = id; app.keepTool(T.mine); app.setTool('mine'); return true; }
  function boot() { const l = pens(), id = pen(prefs.pid) ? prefs.pid : l.length ? l[0].id : ''; load(id); prefs.pid = id; fontBoot(); }
  // ปากกาถูกแก้หรือลบจากเครื่องอื่น
  function merged() { const id = T.mine.pid, P = id && pen(id); if (id && !P) { const on = app.tool() === T.mine, l = pens(); load(l.length ? l[0].id : ''); prefs.pid = T.mine.pid; if (on) app.setTool(l.length ? 'mine' : 'fountain'); } else if (P && P !== T.mine.pen) { load(id, T.mine.c, T.mine.w); if (app.tool() === T.mine) app.drawOpts(); } else if (!id && pens().length) load(pens()[0].id); app.drawCase(); needFonts(); }

  // เส้นตัวอย่าง จุดดิบเหมือนมาจากปากกาจริง: ลงเบา กดหนัก แล้วยก
  const wave = (x0, x1, y, h, n = 64) => Array.from({ length: n + 1 }, (_, i) => { const u = i / n; return [x0 + (x1 - x0) * u, y + Math.sin(u * Math.PI * 3.1 + .4) * h, .22 + .72 * Math.sin(Math.PI * Math.min(1, u * 1.08)) ** 1.4, i * 14, 0]; });
  function build(raw, P, c, w, seed, sim) { const b = P.b === B.METAL && c === HOLO ? B.HOLO : P.b, sb = new StrokeBuilder(b, c, w, { pen: P, steady: P.s, sim }); sb.seed = seed; for (const q of raw) sb.add(...q); return sb.finish(); }
  // ภาพย่อของปากกา วาดแบบเบาด้วยผืนผ้าใบธรรมดา
  function sketch(P, c, W, H) {
    const k = Math.min(3, devicePixelRatio || 1), cv = el('canvas'), x = cv.getContext('2d'); cv.width = W * k; cv.height = H * k; cv.style.width = W + 'px'; cv.style.height = H + 'px'; x.scale(k, k); x.fillStyle = '#fdfdfb'; x.fillRect(0, 0, W, H); const w = Math.min(P.w, P.g === 7 ? H * .8 : H * .42), s = build(wave(10 + w / 2, W - 10 - w / 2, H / 2, P.g === 7 ? 0 : H * .2, 40), P, c, w, .4), p = s.p;
    x.lineCap = x.lineJoin = 'round'; if (P.b === B.METAL) { const g = x.createLinearGradient(0, 0, W, H); (c === HOLO ? ['#ff9fc4', '#ffe38a', '#8fe8bd', '#8ac4ff', '#cfa0ff'] : [hex(c), '#fff3cf', hex(c), hex(c)]).forEach((v, i, a) => g.addColorStop(i / (a.length - 1), v)); x.strokeStyle = g; } else x.strokeStyle = hex(c); x.globalAlpha = P.b === B.PENCIL ? .5 + .4 * P.d : 1; if (P.b === B.HL) x.globalCompositeOperation = 'multiply';
    for (let i = 0; i + PS < p.length; i += PS) { const r = p[i + 2], q = p[i + PS + 2]; if (r < 0 || q < 0 && Math.hypot(p[i] - p[i + PS], p[i + 1] - p[i + PS + 1]) > .1) continue; x.lineWidth = Math.max(.7, r * 2); x.beginPath(); x.moveTo(p[i], p[i + 1]); x.lineTo(p[i + PS], p[i + PS + 1] + .01); x.stroke(); } return cv;
  }
  function menu(b) {
    app.openPop(b, () => {
      const l = pens(), t = T.mine, on = app.tool() === t; app.H($t('ปากกาของฉัน')); const g = el('div', 'pl'); app.pop.append(g);
      for (const q of l) { const m = (prefs.mine || {})[q.id] || [], a = el('button', on && t.pid === q.id ? 'on' : ''); a.dataset.id = q.id; a.append(sketch(q.P, q.id === t.pid ? t.c : m[0] ?? q.P.c, 128, 40), el('span', '', name(q.id))); a.onclick = () => { app.closePop(); use(q.id); }; g.append(a); }
      if (t.pid) app.li($t('แก้ปากกานี้'), name(t.pid), () => { app.closePop(); edit(t.pid); }).id = 'peEdit'; app.li($t('สร้างปากกาใหม่'), '', () => { app.closePop(); edit(); }).id = 'peNew';
      if (t.pid && on) { const r = t.r, lab = () => t.w.toFixed(t.w < 10 ? 1 : 0); let out; app.slide('size', $t('ขนาดหัว'), Math.sqrt((t.w - r[0]) / (r[1] - r[0])), v => { app.setWidth(r[0] + (r[1] - r[0]) * v * v); out.textContent = lab(); }); out = el('p', '', lab()); app.pop.append(out); }
    });
  }

  /* ---------- โต๊ะทำปากกา ---------- */
  const MAT = [[B.BALL, $t('เจล')], [B.FOUNTAIN, $t('หมึกซึม')], [B.PENCIL, $t('ดินสอ')], [B.BRUSH, $t('พู่กัน')], [B.HL, $t('ไฮไลต์')], [B.METAL, $t('โลหะ')]], LINE = [$t('เรียบ'), $t('ประ'), $t('จุด'), $t('ลูกปัด'), $t('คลื่น'), $t('ซิกแซก'), $t('เส้นคู่'), $t('ตราประทับ')];
  const SEEDS = [
    { n: $t('ปากกาคัดลายมือ'), b: B.FOUNTAIN, c: 0x25304d, w: 9, p: .15, q: .85, a: 42, d: .85 }, { n: $t('พู่กันปลายเรียว'), b: B.BRUSH, c: 0x26262b, w: 16, p: .8, v: .35, t: .5, d: .95 }, { n: $t('ริบบิ้นทอง'), b: B.METAL, c: 0xd9a13a, w: 13, p: .2, q: .9, a: 60, t: .2 }, { n: $t('หัวใจ'), b: B.BALL, c: 0xd6455d, w: 26, p: .4, g: 7, st: 'heart', sp: .1 },
    { n: $t('ดวงดาว'), b: B.BALL, c: 0xe39a1e, w: 30, p: .5, g: 7, st: 'star', sp: .12, j: .5 }, { n: $t('เส้นประ'), b: B.BALL, c: 0x3565e0, w: 4, p: 0, g: 1, sp: .1 }, { n: $t('ลูกปัด'), b: B.BALL, c: 0x2f7d6b, w: 9, p: .1, g: 3, sp: .1 }, { n: $t('คลื่นขีดเส้นใต้'), b: B.BALL, c: 0xd6455d, w: 9, p: 0, g: 4, sp: .3 },
    { n: $t('รางคู่'), b: B.FOUNTAIN, c: 0x25304d, w: 9, p: .2, g: 6, sp: .3 }, { n: $t('ถ่านหยาบ'), b: B.PENCIL, c: 0x3a3a40, w: 15, p: .6, j: .55, d: .75 }, { n: $t('รอยเท้าแมว'), b: B.BALL, c: 0x8a5bd1, w: 28, p: .3, g: 7, st: 'paw', sp: .25, r: 1 }, { n: $t('ไฮไลต์หัวตัด'), b: B.HL, c: 0xbdeccb, w: 26, p: 0, q: .8, a: 90 }
  ];
  const ST = { heart: $t('หัวใจ'), star: $t('ดาว'), spark: $t('ประกาย'), flower: $t('ดอกไม้'), leaf: $t('ใบไม้'), smile: $t('หน้ายิ้ม'), paw: $t('รอยเท้า'), cloud: $t('เมฆ'), arrow: $t('ลูกศร'), check: $t('เครื่องหมายถูก') };
  function glyph(sh, s = 30) { const NS = 'http://www.w3.org/2000/svg', v = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path'); v.setAttribute('viewBox', '-60 -60 120 120'); v.style.width = v.style.height = s + 'px'; p.setAttribute('d', sh.map(l => 'M' + l.map(q => (q[0] * 100).toFixed(1) + ' ' + (q[1] * 100).toFixed(1)).join('L')).join('')); p.setAttribute('fill', 'none'); p.setAttribute('stroke', 'currentColor'); p.setAttribute('stroke-width', '9'); p.setAttribute('stroke-linecap', 'round'); p.setAttribute('stroke-linejoin', 'round'); v.append(p); return v; }
  let ed = null;
  function edit(id) {
    if (ed) return; app.closePop(); const old = id && pen(id), m = old && (prefs.mine || {})[id] || []; let P = K.clean(old ? { ...old, c: m[0] ?? old.c, w: m[1] ?? old.w } : { ...SEEDS[0], n: '' });
    const w = el('div'), box = el('section'), hd = el('div', 'ph'), nm = el('input'), x = el('button', 'ib'), pad = el('div', 'pd'), cv = el('canvas'), hint = el('span', '', $t('ลองเขียนในช่องนี้ได้เลย')), clr = el('button', 'tb', $t('ล้าง')), body = el('div', 'pc'), acts = el('div', 'acts'); w.id = 'pe'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', $t('ออกแบบปากกา'));
    nm.id = 'peN'; nm.maxLength = 30; nm.placeholder = $t('ตั้งชื่อปากกา'); nm.ariaLabel = $t('ชื่อปากกา'); nm.value = P.n; nm.oninput = () => { P.n = nm.value; named = true; }; nm.onkeydown = e => e.stopPropagation(); let named = !!old; x.id = 'peX'; x.title = x.ariaLabel = $t('ปิด'); x.append(svgI('close')); x.onclick = shut; hd.append(nm, x); clr.id = 'peC'; clr.type = 'button'; clr.onclick = () => { raws = []; hint.hidden = false; paint(); }; pad.append(cv, hint, clr);
    let raws = [], cur = null, eng = null, tick = 0; const say = P => K.clean(P), seed0 = .37;
    // ใช้เอนจินหมึกจริงอีกชุดบนช่องลอง จึงเห็นเนื้อหมึกเหมือนบนกระดาษ
    const size = () => { if (eng) { eng.resize(pad.clientWidth, pad.clientHeight, Math.min(2, devicePixelRatio || 1)); eng.view = { x: -20, y: -20, s: 1 }; paint(); } };
    function draw() { tick = 0; if (!eng) return; const W = pad.clientWidth, H = pad.clientHeight, l = raws.length ? raws : [{ p: wave(56 + P.w / 2, W - 16 - P.w / 2, H / 2 + 20, Math.min(H * .22, 34), 90), s: seed0 }]; eng.setStrokes([...l, ...cur ? [cur] : []].filter(r => r.p.length).map(r => { const s = build(r.p, P, P.c, P.w, r.s, r.sim); s.born = undefined; return s; })); eng.view = { x: -20, y: -20, s: 1 }; eng.frame(); }
    const paint = () => { if (!tick) tick = requestAnimationFrame(draw); };
    const spot = e => { const r = pad.getBoundingClientRect(); return [e.clientX - r.left + 20, e.clientY - r.top + 20, e.pointerType === 'pen' ? e.pressure : .5, e.timeStamp, e.pointerType === 'pen' ? clamp((Math.hypot(e.tiltX || 0, e.tiltY || 0) - 28) / 35, 0, 1) : 0]; };
    cv.onpointerdown = e => { e.preventDefault(); if (cur || e.button) return; try { cv.setPointerCapture(e.pointerId); } catch (_) {} cur = { id: e.pointerId, p: [spot(e)], s: Math.random(), sim: e.pointerType !== 'pen' }; hint.hidden = true; paint(); }; cv.onpointermove = e => { if (!cur || cur.id !== e.pointerId) return; const l = e.getCoalescedEvents ? e.getCoalescedEvents() : []; for (const q of l.length ? l : [e]) cur.p.push(spot(q)); paint(); }; cv.onpointerup = cv.onpointercancel = e => { if (!cur || cur.id !== e.pointerId) return; raws.push(cur); if (raws.length > 14) raws.shift(); cur = null; paint(); };

    const chips = (t, l, on, f) => { const g = el('div', 'pg'); body.append(el('h3', '', t), g); for (const [k, n, i] of l) { const b = el('button', 'tb' + (on(k) ? ' on' : '')); b.type = 'button'; b.dataset.k = k; b.ariaPressed = on(k); if (i) { b.append(i); b.title = b.ariaLabel = n; b.classList.add('gi'); } else b.textContent = n; b.onclick = () => { f(k); form(); paint(); }; g.append(b); } return g; };
    const bar = (id, n, k, v = P[k], f = v => { P[k] = v; }, lab) => { const d = el('label', 'ps'), i = el('input'), o = el('em'); i.type = 'range'; i.max = 100; i.id = 'pe-' + id; i.value = v * 100; const put = () => { o.textContent = lab ? lab() : Math.round(i.value) + '%'; }; i.oninput = () => { f(i.value / 100); P = say(P); put(); paint(); }; d.append(el('span', '', n), i, o); put(); return d; };
    function form() {
      const at = body.scrollTop; body.replaceChildren(); P = say(P); if (!old) { const g = el('div', 'pt'); body.append(el('h3', '', $t('เริ่มจาก')), g); for (const s of [...SEEDS]) { const q = K.clean(s), b = el('button'); b.type = 'button'; b.append(sketch(q, q.c, 104, 38), el('span', '', s.n)); b.onclick = () => { P = K.clean({ ...s, n: named ? P.n : s.n }); nm.value = P.n; form(); paint(); }; g.append(b); } g.scrollLeft = form.x || 0; g.onscroll = () => { form.x = g.scrollLeft; }; }
      chips($t('เนื้อหมึก'), MAT, k => P.b === k, k => { if (k === P.b) return; const o = COLS()[P.b] || INKS, c = COLS()[k] || INKS; if (o !== c && (o.includes(P.c) || P.c === HOLO)) P.c = c[0]; P.b = k; });
      chips($t('ลายเส้น'), LINE.map((n, i) => [i, n]), k => P.g === k, k => { const o = P.g; P.g = k; if (k && !o) P.w = Math.max(P.w, k === 7 ? 26 : k > 2 ? 9 : 5); else if (k === 7 && o !== 7) P.w = Math.max(P.w, 26); });
      if (P.g === 7) { const g = chips($t('รูปตรา'), Object.keys(ST).map(k => [k, ST[k], glyph(K.STAMPS[k])]), k => P.st === k, k => { P.st = k; }), b = el('button', 'tb' + (P.st === 'me' ? ' on' : '')); b.type = 'button'; b.id = 'peMe'; b.append(...P.sh ? [glyph(K.shape({ st: 'me', sh: P.sh }), 26)] : [], el('span', '', $t('วาดเอง'))); b.onclick = () => { mark = true; if (P.sh) P.st = 'me'; form(); paint(); }; g.append(b); if (mark) body.append(stamp()); body.append(sw($t('หมุนตามเส้น'), P.r, v => { P.r = v; })); }
      body.append(el('h3', '', $t('สี'))); const g = el('div', 'g'), cols = COLS()[P.b] || INKS; for (const k of cols) { const b = el('button', 'sw' + (P.c === k ? ' on' : '')), i = el('i'); b.type = 'button'; i.style.background = colBg({ b: P.b }, k); b.ariaLabel = k === HOLO ? $t('ฟอยล์รุ้ง') : $t('สี ') + hex(k); b.append(i); b.onclick = () => { P.c = k; form(); paint(); }; g.append(b); }
      const cu = !cols.includes(P.c), l = el('label', 'sw' + (cu ? ' on' : '')), i = el('i'), n = el('input'); n.type = 'color'; n.id = 'peCol'; n.ariaLabel = $t('เลือกสีเอง'); n.value = cu ? hex(P.c) : '#e07a4f'; i.style.background = cu ? hex(P.c) : 'conic-gradient(#f77,#fd6,#7d9,#6cf,#97f,#f7b,#f77)'; n.oninput = () => { P.c = parseInt(n.value.slice(1), 16); i.style.background = n.value; paint(); }; n.onchange = () => form(); l.append(i, n); g.append(l); body.append(g);
      const [lo, hi] = range(P), d = el('div', 'pr'); body.append(el('h3', '', $t('ปรับแต่ง')), d); d.append(bar('w', $t('ขนาด'), 'w', Math.sqrt((P.w - lo) / (hi - lo)), v => { P.w = lo + (hi - lo) * v * v; }, () => P.w.toFixed(P.w < 10 ? 1 : 0)));
      if (P.g === 1 || P.g === 2 || P.g > 2) d.append(bar('sp', P.g === 6 ? $t('ระยะระหว่างเส้น') : $t('ระยะห่าง'), 'sp')); d.append(bar('p', $t('กดหนัก เส้นหนา'), 'p'), bar('v', $t('เขียนเร็ว เส้นบาง'), 'v')); if (P.g < 4) d.append(bar('q', $t('หัวตัด'), 'q')); if (P.g < 4) d.append(bar('a', $t('องศาหัวตัด'), 'a', P.a / 180, v => { P.a = v * 180; }, () => Math.round(P.a) + '°'));
      d.append(bar('t', $t('ปลายเรียว'), 't'), bar('j', P.g === 7 ? $t('เอียงไปมา') : $t('ขอบไม่เรียบ'), 'j')); if ([B.FOUNTAIN, B.PENCIL, B.BRUSH].includes(P.b)) d.append(bar('d', $t('ความเข้ม'), 'd')); d.append(bar('s', $t('ช่วยให้มือนิ่ง'), 's')); body.scrollTop = at;
    }
    let mark = false; const sw = (n, v, f) => { const b = el('button', 'li'), s = el('span', '', v ? $t('เปิด', 'on') : $t('ปิด', 'off')); b.type = 'button'; b.id = 'peR'; b.append(n, s); b.onclick = () => { v = v ? 0 : 1; f(v); s.textContent = v ? $t('เปิด', 'on') : $t('ปิด', 'off'); paint(); }; return b; };
    // วาดตราเอง: จัดให้พอดีกรอบและลดจุดให้เหลือเท่าที่จำเป็น
    function stamp() {
      const d = el('div', 'pm'), c = el('canvas'), q = el('div'), b = el('button', 'tb', $t('วาดใหม่')), S = 168, k = Math.min(3, devicePixelRatio || 1); c.width = c.height = S * k; c.style.width = c.style.height = S + 'px'; c.id = 'peS'; b.type = 'button'; q.append(el('p', '', $t('วาดรูปเล็กๆ ในกรอบ ปากกาจะประทับรูปนี้ไปตามเส้นที่ลาก')), b); d.append(c, q); let L = [], on = null;
      const show = () => { const g = c.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0); g.fillStyle = '#fdfdfb'; g.fillRect(0, 0, S, S); g.strokeStyle = hex(P.c === HOLO ? 0x8a5bd1 : P.c); g.lineWidth = 6; g.lineCap = g.lineJoin = 'round'; const l = L.length ? L : P.sh ? P.sh.map(l => { const o = []; for (let i = 0; i < l.length; i += 2) o.push([S / 2 + l[i] * 1.3, S / 2 + l[i + 1] * 1.3]); return o; }) : []; for (const s of l) { g.beginPath(); s.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...p)); if (s.length < 2) g.lineTo(s[0][0] + .1, s[0][1]); g.stroke(); } };
      const fit = () => { const a = L.flat(), X = a.map(p => p[0]), Y = a.map(p => p[1]), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y), z = Math.max(x1 - x0, y1 - y0, 12); P.sh = L.slice(0, 8).map(l => { const o = []; let p = null; l.forEach((q, i) => { if (p && i < l.length - 1 && Math.hypot(q[0] - p[0], q[1] - p[1]) < z * .035) return; p = q; if (o.length < 160) o.push(Math.round((q[0] - (x0 + x1) / 2) / z * 100), Math.round((q[1] - (y0 + y1) / 2) / z * 100)); }); return o; }); P.st = 'me'; P = say(P); for (const b of body.querySelectorAll('.pg .gi.on')) { b.classList.remove('on'); b.ariaPressed = false; } const me = document.getElementById('peMe'); if (me) { me.classList.add('on'); me.replaceChildren(glyph(K.shape(P), 26), el('span', '', $t('วาดเอง'))); } paint(); };
      const at = e => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }; c.onpointerdown = e => { e.preventDefault(); if (on) return; try { c.setPointerCapture(e.pointerId); } catch (_) {} on = [at(e)]; L.push(on); show(); }; c.onpointermove = e => { if (on) { on.push(at(e)); show(); } }; c.onpointerup = c.onpointercancel = () => { if (!on) return; on = null; fit(); }; b.onclick = () => { L = []; delete P.sh; P.st = 'heart'; show(); paint(); }; show(); return d;
    }
    const save = () => { P = say(P); P.n = P.n.trim() || $t`ปากกาที่ ${pens().length + 1}`; const k = id || 'n' + Date.now().toString(36) + uid().slice(0, 4); sset('p_' + k, J(P)); if (prefs.mine) delete prefs.mine[k]; shut(); const l = prefs.fav; if (!id && l && l.length < 9) { l.push({ id: 'mine', c: P.c, w: +P.w.toFixed(2), pid: k }); } else if (l) for (const f of l) if (f.pid === k) { f.c = P.c; f.w = P.w; } savePrefs(); use(k); toast(id ? $t('แก้ปากกาแล้ว') : $t('ได้ปากกาใหม่แล้ว อยู่ที่ปุ่มปากกาของฉัน')); };
    const go = el('button', 'tb go', $t('บันทึกปากกา')); go.id = 'peGo'; go.onclick = save; if (old) { const d = el('button', 'tb bad', $t('ลบปากกา')), c = el('button', 'tb', $t('ทำสำเนา')); d.id = 'peDel'; c.id = 'peCopy'; let sure = 0; d.onclick = () => { if (!sure) { sure = 1; d.textContent = $t('แตะอีกครั้งเพื่อลบ'); return; } sset('p_' + id, null); if (prefs.mine) delete prefs.mine[id]; shut(); merged(); toast($t('ลบปากกาแล้ว เส้นที่เขียนไว้ยังอยู่ครบ')); }; c.onclick = () => { id = undefined; P.n = $t`${P.n.slice(0, 22)} สำเนา`; save(); }; acts.append(d, c, el('i')); } acts.append(go);
    function shut() { if (!ed) return; removeEventListener('resize', size); removeEventListener('keydown', key, true); cancelAnimationFrame(tick); if (eng) { const e = eng.gl.getExtension('WEBGL_lose_context'); if (e) e.loseContext(); } eng = null; ed = null; w.remove(); }
    const key = e => { if (e.key === 'Escape') { e.stopPropagation(); shut(); } else if (!/^(INPUT|BUTTON)$/.test(e.target.tagName)) e.stopPropagation(); };
    box.append(hd, pad, body, acts); w.append(box); document.body.append(w); ed = { w, get P() { return P; }, set P(v) { P = K.clean(v); form(); paint(); }, get eng() { return eng; } }; addEventListener('resize', size); addEventListener('keydown', key, true); if (old && P.st === 'me') mark = true; form();
    setTimeout(() => { if (!ed) return; try { eng = new InkEngine(cv); eng.paper = { ...app.PAPERS.white, kind: 0, rough: .16 }; eng.lamp = [200, 0, 520]; size(); } catch (e) { console.warn('pen pad', e); hint.textContent = $t('เครื่องนี้แสดงตัวอย่างไม่ได้ แต่บันทึกปากกาได้'); } }, 30);
  }
  // แตะปุ่มปากกาของฉัน: ยังไม่มีก็สร้างเลย มีแล้วหยิบอันล่าสุด แตะซ้ำเพื่อเปิดรายการ
  function tap(b, reading) { if (!pens().length) return edit(); if (!T.mine.pid) load(pens()[0].id); if (app.tool() === T.mine && !reading) menu(b); else app.setTool('mine'); }

  // ชุดเครื่องเขียน (kit.js): ปากกาจากไฟล์ของคนอื่น อ่านเฉพาะที่ใช้ได้ เติมเฉพาะที่ยังไม่มี
  const readPens = m => m && typeof m === 'object' ? Object.keys(m).slice(0, 200).map(id => ({ id, P: /^[\w]{4,40}$/.test(id) ? K.clean(m[id]) : null })).filter(q => q.P) : [];
  function addPens(l) { let n = 0; for (const q of l) if (!sget('p_' + q.id)) { sset('p_' + q.id, J(q.P)); n++; } if (n) merged(); return n; }
  function remove(id) { sset('p_' + id, null); if (prefs.mine) delete prefs.mine[id]; merged(); }

  /* ---------- ฟอนต์ ---------- */
  const LIB = [['Sarabun', $t('ทางการ')], ['Prompt', $t('ทันสมัย')], ['Kanit', $t('หนาแน่น')], ['Mitr', $t('โค้งมน')], ['Mali', $t('ลายมือเด็ก')], ['Itim', $t('ลายมือกลม')], ['Sriracha', $t('ปากกาเมจิก')], ['Charm', $t('อ่อนช้อย')], ['Charmonman', $t('ลายมือหวัด')], ['Srisakdi', $t('หัวโบราณ')], ['Chonburi', $t('พาดหัว')], ['Pattaya', $t('ป้ายสนุก')]];
  const FX = /^(g:[A-Za-z0-9 ]{2,40}|u:[0-9a-f]{20})$/, okF = f => typeof f === 'string' && FX.test(f) ? f : '', state = new Map(), files = new Map(); let db = null, ready = Promise.resolve();
  const run = (mode, f) => new Promise((r, j) => { const t = db.transaction('fonts', mode), q = f(t.objectStore('fonts')); t.oncomplete = () => r(q && q.result); t.onerror = t.onabort = () => j(t.error); });
  function fontBoot() { ready = new Promise(r => { try { const q = indexedDB.open('muek-own', 1); q.onupgradeneeded = () => q.result.createObjectStore('fonts', { keyPath: 'id' }); q.onsuccess = () => { db = q.result; r(); }; q.onerror = () => r(); } catch (e) { r(); } }).then(async () => { if (db) try { for (const k of await run('readonly', s => s.getAllKeys())) files.set(k, null); } catch (e) { console.warn('fonts', e); } }); }
  const info = id => { try { const o = JSON.parse(sget('t_' + id) || 'null'); return o && typeof o === 'object' ? { n: String(o.n || $t('ฟอนต์ของฉัน')).slice(0, 40), u: /^[\w-]{8,80}$/.test(o.u) ? o.u : '' } : null; } catch (e) { return null; } }, mineF = () => keys('t_').map(k => ({ id: k.slice(2), ...info(k.slice(2)) })).filter(q => /^[0-9a-f]{20}$/.test(q.id) && q.n);
  const fam = f => f[0] === 'g' ? `"${f.slice(2)}"` : 'uf' + f.slice(2), label = f => !f ? $t('ปกติ') : f[0] === 'g' ? f.slice(2) : (info(f.slice(2)) || {}).n || $t('ฟอนต์ที่ไม่มีในเครื่องนี้');
  async function file(id) { await ready; const h = files.get(id); if (h) return h; if (db && files.has(id)) { const r = await run('readonly', s => s.get(id)).catch(() => null); return r ? r.b : null; } return null; }
  // โหลดฟอนต์เมื่อถูกใช้จริง โหลดเสร็จแล้วหน้าที่เปิดอยู่จัดบรรทัดใหม่เอง
  function get(f) {
    if (!f) return Promise.resolve(true); const h = state.get(f); if (h) return h.p; const o = { ok: false }; state.set(f, o); o.p = (async () => {
      try {
        if (f[0] === 'g') { const n = f.slice(2); if (n !== 'Mali' && n !== 'Itim') await new Promise((r, j) => { const l = el('link'); l.rel = 'stylesheet'; l.crossOrigin = 'anonymous'; l.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(n).replace(/%20/g, '+')}&display=swap`; l.onload = r; l.onerror = () => { l.remove(); j(Error('font css')); }; document.head.append(l); }); const q = (await Promise.all([document.fonts.load(`28px ${fam(f)}`, 'กขา'), document.fonts.load(`28px ${fam(f)}`, 'Aa1')])).flat(); if (!q.length) throw Error('no face'); }
        else { const b = await file(f.slice(2)); if (!b) throw Error('no file'); const c = new FontFace(fam(f), await b.arrayBuffer()); await c.load(); document.fonts.add(c); }
        o.ok = true; app.fontReady(f); return true;
      } catch (e) { state.delete(f); if (f[0] === 'g') console.warn('font', f, e.message); return false; }
    })(); return o.p;
  }
  const css = f => { f = okF(f); if (!f) return 'Anuphan, sans-serif'; if (!state.has(f) && !(fails.get(f) > Date.now())) get(f).then(ok => { if (!ok) fails.set(f, Date.now() + 15000); }); return fam(f) + ', Anuphan, sans-serif'; }, fails = new Map();
  const wait = p => Promise.race([Promise.all([...new Set((p.objs || []).map(o => okF(o.f)).filter(Boolean))].map(get)), new Promise(r => setTimeout(r, 5000))]);
  const needFonts = () => { fails.clear(); if (app.page() && app.page().objs.some(o => o.f)) app.fontReady(''); };
  const hash = async a => [...new Uint8Array(await crypto.subtle.digest('SHA-256', a))].slice(0, 10).map(v => v.toString(16).padStart(2, '0')).join('');
  async function store(id, b) { files.set(id, null); try { if (!db) throw Error('no db'); await run('readwrite', s => s.put({ id, b, at: Date.now() })); } catch (e) { files.set(id, b); throw e; } }
  // มีตัวไทยในฟอนต์ไหม: วาดเทียบกับฟอนต์สำรอง ถ้าเหมือนกันทุกจุดแปลว่าไม่มี
  function thai(f) { const c = el('canvas'), x = c.getContext('2d', { willReadFrequently: true }), pic = q => { c.width = 150; c.height = 50; x.font = '34px ' + q; x.fillText('กขคมษ', 4, 36); return x.getImageData(0, 0, 150, 50).data; }, a = pic(fam(f) + ', Anuphan'), b = pic('Anuphan'); for (let i = 3; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) > 40) return true; return false; }
  async function addFont(l) {
    let last = '', bad = 0, no = 0; for (const f of l.slice(0, 20)) try {
      if (f.size > 15e6) { toast($t('ไฟล์ฟอนต์ใหญ่เกิน 15 MB')); return ''; } if (mineF().length >= 60) { toast($t('เพิ่มฟอนต์ได้ไม่เกิน 60 แบบ')); return last; } const a = await f.arrayBuffer(), id = await hash(a), k = 'u:' + id, c = new FontFace('test' + id, a); await c.load(); await ready; await store(id, new Blob([a], { type: 'font/' + (/\.(ttf|otf|woff2?)$/i.exec(f.name || '') || [, 'ttf'])[1].toLowerCase() })).catch(() => toast($t('บันทึกลงเครื่องไม่สำเร็จ พื้นที่อาจเต็ม')));
      state.delete(k); fails.delete(k); const was = info(id); sset('t_' + id, J({ n: String(f.name || '').replace(/\.\w+$/, '').replace(/[_-]+/g, ' ').trim().slice(0, 40) || $t('ฟอนต์ของฉัน'), ...(was && was.u ? { u: was.u } : {}) })); await get(k); if (!thai(k)) no++; last = k;
    } catch (e) { console.warn('font file', e); bad++; }
    if (bad) toast(last ? $t`มี ${bad} ไฟล์ที่เปิดเป็นฟอนต์ไม่ได้` : $t('เปิดไฟล์นี้เป็นฟอนต์ไม่ได้ ใช้ไฟล์ .ttf .otf หรือ .woff')); else if (last) toast(no ? $t('เพิ่มฟอนต์แล้ว ฟอนต์นี้ไม่มีตัวไทย ตัวไทยจะใช้ฟอนต์ปกติแทน') : $t('เพิ่มฟอนต์แล้ว')); return last;
  }
  let after = null; const pickFile = f => { after = f; app.askFile('font', '.ttf,.otf,.woff,.woff2,font/ttf,font/otf,font/woff,font/woff2', true); }, took = async l => { const f = after; after = null; const k = await addFont(l); if (k && f) f(k); };
  // รายการฟอนต์ แต่ละชื่อเขียนด้วยฟอนต์นั้นเอง  own = แสดงปุ่มลบของฟอนต์จากไฟล์
  function fonts(anchor, cur, pick, first) {
    app.openPop(anchor, () => {
      const row = (f, n, sub) => { const b = el('button', 'li fo' + (cur === f ? ' on' : '')), s = el('b', '', n); b.dataset.f = f; s.style.fontFamily = f && f !== first ? css(f) : ''; b.append(s, el('span', '', cur === f ? $t('ใช้อยู่') : sub || '')); b.onclick = () => { app.closePop(); pick(f); }; return b; }, l = mineF();
      if (l.length) { app.H($t('ฟอนต์ของฉัน')); for (const q of l) { const d = el('div', 'fr'), x = el('button', 'ib'); x.append(svgI('close')); x.title = x.ariaLabel = $t`ลบฟอนต์ ${q.n}`; let sure = 0; x.onclick = () => { if (!sure) { sure = 1; x.replaceChildren($t('ลบ?')); x.classList.add('bad'); return; } drop(q.id); d.remove(); if (cur === 'u:' + q.id) pick(''); }; d.append(row('u:' + q.id, q.n), x); app.pop.append(d); } }
      app.li($t('เพิ่มฟอนต์จากไฟล์'), '.ttf .otf .woff', () => { app.closePop(); pickFile(pick); }).id = 'foAdd'; app.H($t('คลังฟอนต์ไทย')); if (!first) app.pop.append(row('', $t('ปกติ'))); for (const [n, s] of LIB) if ('g:' + n !== first) app.pop.append(row('g:' + n, LANG === 'en' ? n : s, LANG === 'en' ? s : n)); app.pop.append(el('p', '', $t('ใช้ฟอนต์ที่คุณมีสิทธิ์ใช้เท่านั้น ฟอนต์จากไฟล์เก็บในเครื่องและ Google Drive ของคุณ ไม่ได้ส่งให้ใคร')));
    });
  }
  function drop(id) { const q = info(id); sset('t_' + id, null); if (q && q.u) { (prefs.dropF = prefs.dropF || {})[q.u] = 1; savePrefs(); } wipe(id); toast($t('ลบฟอนต์แล้ว ข้อความที่ใช้อยู่จะเปลี่ยนเป็นฟอนต์ปกติ')); }
  function wipe(id) { files.delete(id); state.delete('u:' + id); for (const c of [...document.fonts]) if (c.family.replace(/"/g, '') === 'uf' + id) document.fonts.delete(c); if (db) run('readwrite', s => s.delete(id)).catch(() => {}); app.fontReady('u:' + id); }

  /* ---------- ซิงก์และสำรอง ---------- */
  const skip = new Set(), sync = {
    async up(has) { await ready; const o = []; for (const q of mineF()) if (files.has(q.id) && !skip.has(q.id) && (!q.u || !has(q.u))) o.push({ id: q.id, get: () => file(q.id) }); return o; }, skip: id => skip.add(id),
    sent(id, u) { const q = info(id); if (q) sset('t_' + id, J({ n: q.n, u })); }, async down() { await ready; for (const id of [...files.keys()]) if (sget('t_' + id) === null && prefs.shelf && prefs.shelf['t_' + id]) wipe(id); return mineF().filter(q => q.u && !files.has(q.id)); },
    async got(id, b) { const a = await b.arrayBuffer(); if (await hash(a) !== id) throw Error('font hash'); await store(id, new Blob([a])); state.delete('u:' + id); fails.delete('u:' + id); app.fontReady('u:' + id); }
  };
  const vault = {
    async pack(F, all) { const o = { fonts: {}, pens: {} }, b = []; for (const f of all ? mineF().map(q => 'u:' + q.id) : [...F].filter(f => f[0] === 'u')) { const id = f.slice(2), d = await file(id); if (!d) continue; o.fonts[id] = (info(id) || {}).n || $t('ฟอนต์ของฉัน'); b.push([`font/${id}`, d]); } if (all) for (const q of pens()) o.pens[q.id] = q.P; return { o, b }; },
    async open(M, read) { if (M.fonts && typeof M.fonts === 'object') for (const id of Object.keys(M.fonts).slice(0, 60)) if (/^[0-9a-f]{20}$/.test(id) && !(sget('t_' + id) && files.has(id))) try { const a = await read('font/' + id); if (await hash(a) !== id) continue; await new FontFace('test' + id, a).load(); await store(id, new Blob([a])); state.delete('u:' + id); sset('t_' + id, J({ n: String(M.fonts[id]).slice(0, 40) })); } catch (e) { console.warn('font', e); } if (M.pens && typeof M.pens === 'object') for (const id of Object.keys(M.pens).slice(0, 200)) { const P = /^[\w]{4,40}$/.test(id) && !sget('p_' + id) && K.clean(M.pens[id]); if (P) sset('p_' + id, J(P)); } merged(); }
  };
  return { boot, tap, use, edit, menu, pen, pens, name, load, merged, css, okF, label, fam, get, wait, sketch, readPens, addPens, remove, fonts, took, addFont, sync, vault, get editing() { return ed; } };
}
