'use strict';
/* แม่แบบของฉัน และชุดเครื่องเขียนที่ส่งให้เพื่อน
   - แม่แบบกับสติกเกอร์อยู่ที่เดียวกันใน muek-kit (side.js) แม่แบบมี k = 'page' พร้อมกระดาษ เลเยอร์ และรูปพื้นหลัง
   - หน้าที่สร้างจากแม่แบบได้สำเนาของทุกอย่างในเลเยอร์ที่ล็อกไว้ แล้วมีเลเยอร์ว่างให้เขียนทับ ยางลบจึงไม่โดนแม่แบบ
     เลเยอร์จำรหัสแม่แบบไว้ใน t หน้าถัดไปจึงได้แม่แบบเดียวกัน ลบแม่แบบแล้วหน้าที่ใช้ไปก็ยังอยู่ครบ
   - ไฟล์ชุดเป็น PDF หนึ่งหน้าที่เห็นของข้างในได้ทุกเครื่อง มี zip แนบอยู่ในตัว (kit.json, ink/, img/, bg/)
   - ไฟล์มาจากคนอื่นได้เสมอ จึงรับเฉพาะชนิดและช่วงที่รู้จัก รูปทุกรูปได้รหัสใหม่ ไม่มีทางทับของที่มีอยู่
   - ซิงก์ทีละชิ้น: prefs.shelf ช่อง k_<รหัส> = {u: ไฟล์} n = ชื่อที่เปลี่ยนทีหลัง ค่า null คือลบแล้ว */
function makeKit(app) {
  const { el, prefs, savePrefs, toast, uid, sget, sset, pics, side, PW, PH, B } = app, C = SyncCore, J = JSON.stringify, SITE = 'phigar.github.io', BR = new Set(Object.values(B)), pend = new Map();
  const all = () => side().items, list = () => all().filter(v => v.k === 'page'), find = id => all().find(v => v.id === id), plain = o => JSON.parse(J(o)), key = id => 'k_' + id, noU = ({ u, ...o }) => o;
  const info = id => { try { return JSON.parse(sget(key(id))) || {}; } catch (e) { return {}; } };

  /* ---------- เก็บและลบ ---------- */
  async function put(v) { if (!await side().put(v)) return false; sset(key(v.id), J({ at: v.at })); return true; }
  async function drop(id) { const q = info(id); sset(key(id), null); if (q.u) (prefs.dropF = prefs.dropF || {})[q.u] = 1; savePrefs(); await side().del(id); shots.delete(id); app.sweep(); }

  /* ---------- แม่แบบ ---------- */
  const things = p => p.strokes.length + p.objs.length + p.tapes.length + p.pics.length, from = p => ((p.layers || []).find(l => l.t) || {}).t || '';
  // ของทุกชิ้นบนหน้ามาจากแม่แบบ ยังไม่ได้เขียนอะไรเพิ่ม
  const blank = p => !p.bg && !p.bgId && !p.ghost && ['strokes', 'objs', 'tapes', 'pics'].every(k => p[k].every(o => o.bk || Lay.has(p) && Lay.at(p, o.z).t));
  async function save(p, n) {
    const f = l => l.filter(o => Lay.seen(p, o.z)), L = Lay.has(p) ? Lay.clean(p.layers.filter(l => !l.off)).map(({ t, lock, ...l }) => l) : [];
    const v = { id: uid(), k: 'page', n: n.slice(0, 60), at: Date.now(), ink: C.encInk(f(p.strokes)), o: plain(f(p.objs)), t: plain(f(p.tapes)), g: plain(f(p.pics).map(noU)), paper: p.paper, rule: p.rule, bb: [0, 0, PW, PH], ...(L.length > 1 ? { layers: L } : {}), ...(Plan.gen(p.tpl) ? { tpl: p.tpl } : {}), ...(p.bg ? { bg: p.bg } : {}) };
    // เหลือเลเยอร์เดียวก็ไม่ต้องมีเลเยอร์ แต่เลขชั้นของของข้างในต้องกลับมาเป็นของหน้าปกติ
    if (L.length < 2) { const z = o => { if (o.z) o.z = Lay.zi(o.z); return o; }; v.o.forEach(z); v.t.forEach(z); v.g.forEach(z); v.ink = C.encInk(f(p.strokes).map(s => ({ ...s, z: Lay.zi(s.z) }))); }
    return await put(v) ? v : null;
  }
  function fill(id) {
    const v = find(id); if (!v || v.k !== 'page') return null; const L = Lay.clean(v.layers), base = L.length ? L : [{ id: 0 }], fresh = l => l.map(o => ({ ...o, id: uid() })), out = { paper: v.paper, rule: v.rule, ...(v.tpl ? { tpl: v.tpl } : {}), strokes: C.decInk(v.ink, app.make), objs: fresh(v.o), tapes: fresh(v.t), pics: fresh(v.g), ...(v.bg ? { bg: v.bg } : {}) };
    const top = Math.max(...base.map(l => l.id), ...['strokes', 'objs', 'tapes', 'pics'].flatMap(k => out[k].map(o => Lay.slot(o.z)))) + 1, lay = base.map(l => ({ ...l, ...(base.length < 2 ? { n: (v.n || $t('แม่แบบ')).slice(0, 40) } : {}), lock: 1, t: v.id })); if (lay.length < Lay.MAX) lay.push({ id: top }); else delete lay[lay.length - 1].lock;
    out.layers = Lay.clean(lay); return out;
  }
  // ภาพย่อ เก็บไว้ใช้ซ้ำตลอดที่เปิดแอพ
  const shots = new Map();
  function thumb(v) {
    const c = el('canvas'); c.width = 300; c.height = 424; let s = shots.get(v.id); if (!s) shots.set(v.id, s = (async () => { const p = { id: v.id, paper: v.paper, rule: v.rule, tpl: v.tpl || '', layers: v.layers, strokes: C.decInk(v.ink, app.make), objs: v.o, tapes: v.t, pics: v.g }; if (v.g.length) await pics.load(p); const b = v.bg ? await createImageBitmap(v.bg, { resizeWidth: 300, resizeHeight: 424, resizeQuality: 'medium' }).catch(() => null) : null; if (b) p.bmp = b; const q = app.thumb(p); if (b) b.close(); return q; })()); c.done = s.then(q => { c.getContext('2d').drawImage(q, 0, 0); return c; }, e => { shots.delete(v.id); console.warn('kit thumb', e); return c; }); return c;
  }
  const pic = async v => { if (v.k === 'page') return thumb(v).done; const c = await side().unpack(v); if (c.g.length) await pics.load({ pics: c.g }); return side().mini(c); };

  /* ---------- ไฟล์ ---------- */
  const EXT = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }, typ = n => /png$/.test(n) ? 'image/png' : /webp$/.test(n) ? 'image/webp' : 'image/jpeg';
  async function zip(l, pens = {}, n = '') {
    const z = app.vault().zipper(), M = { app: 'muek-kit', v: 1, n, at: Date.now(), items: [], imgs: {}, pens }; let miss = 0;
    for (const v of l) { const { ink, bg, ...q } = v; q.g = (q.g || []).map(noU); await z.add('ink/' + v.id, ink, true); if (bg) { q.bg = `bg/${v.id}.${EXT[bg.type] || 'jpg'}`; await z.add(q.bg, bg); } for (const o of q.g) if (!noFile(o) && !M.imgs[o.im]) { const f = await pics.blob(o.im); if (!f) { miss++; continue; } M.imgs[o.im] = `img/${o.im}.${EXT[f.type] || 'jpg'}`; await z.add(M.imgs[o.im], f); } M.items.push(plain(q)); }
    await z.add('kit.json', J(M), true); return { blob: z.end(), miss };
  }
  async function look(f) {
    if (f.size > 3e8) return null; let z; try { z = await app.vault().unzip(f); } catch (e) { return null; } if (!z.has('kit.json')) return null;
    const M = JSON.parse(new TextDecoder().decode(await z.get('kit.json'))); if (M.app !== 'muek-kit' || !Array.isArray(M.items)) return null; if (M.v > 1) throw { name: 'newer' }; return { z, M };
  }
  const num = (v, a, b) => { v = +v; return isFinite(v) ? Math.max(a, Math.min(b, v)) : a; }, okId = id => typeof id === 'string' && /^[\w-]{4,60}$/.test(id);
  // อ่านของในไฟล์ออกมาเป็นรายการแบบเดียวกับที่เก็บในเครื่อง  want = เลือกเฉพาะรหัสที่ต้องการ
  async function read({ z, M }, want) {
    const out = [], im = new Map(), ids = new Set(); let bad = 0;
    for (const q of M.items.slice(0, 500)) try {
      if (!q || typeof q !== 'object' || !okId(q.id) || ids.has(q.id) || want && !want(q.id)) continue; ids.add(q.id);
      const S = C.decInk(await z.get('ink/' + q.id), app.make).filter(s => BR.has(s.b) && s.w > 0 && s.w < 500 && s.p.length && s.p.every(v => isFinite(v) && Math.abs(v) < 1e6)), c = app.vault().clean({ ...q, objs: q.o, tapes: q.t, pics: q.g });
      for (const o of c.pics) if (!noFile(o)) { let k = im.get(o.im); if (k === undefined) { k = ''; const n = M.imgs && M.imgs[o.im]; if (typeof n === 'string' && z.has(n)) { const f = new Blob([await z.get(n)], { type: typ(n) }), b = await createImageBitmap(f).catch(() => null); if (b) { b.close(); k = uid(); await pics.put(f, k); } } im.set(o.im, k); } o.im = k; }
      const g = c.pics.filter(o => o.im), page = q.k === 'page', bb = Array.isArray(q.bb) && q.bb.length === 4 ? q.bb.map(v => num(v, -1e4, 1e4)) : [0, 0, PW, PH]; if (!page && !S.length && !c.objs.length && !c.tapes.length && !g.length) continue;
      const v = { id: q.id, at: num(q.at, 0, Date.now()), ink: C.encInk(S), o: c.objs, t: c.tapes, g, bb }; if (page) { Object.assign(v, { k: 'page', n: String(q.n || '').slice(0, 60), paper: c.paper, rule: c.rule }, c.layers ? { layers: c.layers.map(({ t, lock, off, ...l }) => l) } : {}, Plan.gen(q.tpl) ? { tpl: q.tpl } : {}); if (typeof q.bg === 'string' && z.has(q.bg)) { const f = new Blob([await z.get(q.bg)], { type: typ(q.bg) }), b = await createImageBitmap(f).catch(() => null); if (b) { b.close(); v.bg = f; } } }
      pend.set(v.id, v); out.push(v);
    } catch (e) { bad++; console.warn('kit item', e); }
    return { l: out, bad };
  }
  const free = l => { for (const v of l) pend.delete(v.id); };
  // จากไฟล์สำรอง: เติมเฉพาะที่ยังไม่มี
  async function restore(b) { const F = await look(b); if (!F) return 0; const { l } = await read(F, id => !find(id)); let n = 0; for (const v of l) if (await put(v)) n++; free(l); return n; }

  // ชื่อที่เปลี่ยนทีหลังอยู่ในชั้นหนังสือ ไม่ต้องส่งไฟล์ใหม่
  const named = async v => { const n = info(v.id).n; if (typeof n === 'string' && n && n !== v.n) await side().put({ ...v, n: n.slice(0, 60) }); };

  /* ---------- ซิงก์ รูปแบบเดียวกับฟอนต์ใน own.js ---------- */
  const skip = new Set(), gone = id => sget(key(id)) === null && !!(prefs.shelf && prefs.shelf[key(id)]), sync = {
    async up(has) { const o = []; for (const v of all()) { const u = info(v.id).u; if (!skip.has(v.id) && !gone(v.id) && (!u || !has(u))) o.push({ id: key(v.id), get: async () => (await zip([v])).blob }); } return o; }, skip: id => skip.add(id.slice(2)),
    sent(id, u) { if (find(id.slice(2)) && !gone(id.slice(2))) sset(id, J({ ...info(id.slice(2)), u })); },
    async down() { let n = 0; for (const v of [...all()]) if (gone(v.id)) { await side().del(v.id); shots.delete(v.id); n++; } else await named(v); if (n) app.sweep(); return Object.keys(prefs.shelf || {}).filter(k => k.startsWith('k_') && sget(k) && !find(k.slice(2)) && info(k.slice(2)).u).map(k => ({ id: k, u: info(k.slice(2)).u })); },
    async got(id, b) { const k = id.slice(2), F = await look(b); if (!F) throw Error('kit file'); const { l } = await read(F, q => q === k); try { for (const v of l) if (!find(k) && !gone(k)) { await side().put(v); await named(v); } } finally { free(l); } }
  };

  /* ---------- หน้าต่างชุดเครื่องเขียน: ใช้ทั้งตอนเลือกส่งและตอนรับ ---------- */
  let dlg = null;
  function shut() { if (!dlg || dlg.busy) return; const d = dlg; dlg = null; removeEventListener('keydown', d.key, true); d.w.remove(); if (d.got) { free(d.got); app.sweep(); } }
  function frame(title, note) {
    if (dlg) { dlg.busy = false; shut(); } app.closePop(); const w = el('div', 'dim'), box = el('div', 'box kb'), p = el('p', '', note), body = el('div', 'kl'), acts = el('div', 'acts'); w.id = 'kt'; box.setAttribute('role', 'dialog'); box.ariaModal = 'true'; box.ariaLabel = title; box.tabIndex = -1; box.append(el('h2', '', title), p, body, acts); w.append(box); document.body.append(w);
    const key = e => { if (e.key === 'Escape') { e.stopPropagation(); shut(); } else e.stopPropagation(); }; addEventListener('keydown', key, true); w.onclick = e => { if (e.target === w) shut(); }; dlg = { w, body, acts, key, note: p, on: new Set(), busy: false }; box.focus({ preventScroll: true }); return dlg;
  }
  // ช่องให้เลือกทีละหมวด  G = [[ชื่อหมวด, [{ id, n, pic() }]]]
  function tiles(d, G, change) {
    d.body.replaceChildren(); for (const [t, l] of G) { if (!l.length) continue; const h = el('div', 'kh'), a = el('button', 'tb', $t('เลือกทั้งหมด')), g = el('div', 'kg'); a.type = 'button'; h.append(el('h3', '', t), a); d.body.append(h, g);
      const B1 = l.map(q => { const b = el('button', 'kc' + (q.wide ? '' : ' pg')), s = el('span'); b.type = 'button'; b.dataset.id = q.id; b.ariaLabel = q.n; b.append(s); if (q.cap) b.append(el('small', '', q.n)); q.pic().then(c => s.append(c)).catch(() => {}); b.onclick = () => { d.on.has(q.id) ? d.on.delete(q.id) : d.on.add(q.id); show(); }; g.append(b); return [b, q]; });
      const show = () => { for (const [b, q] of B1) { const v = d.on.has(q.id); b.classList.toggle('on', v); b.ariaPressed = v; } a.textContent = l.every(q => d.on.has(q.id)) ? $t('ไม่เลือก') : $t('เลือกทั้งหมด'); change(); }; a.onclick = () => { const every = l.every(q => d.on.has(q.id)); for (const q of l) every ? d.on.delete(q.id) : d.on.add(q.id); show(); }; show(); }
  }
  const penTile = q => ({ id: 'pen:' + q.id, n: q.P.n || $t('ปากกาของฉัน'), cap: 1, wide: 1, pic: async () => app.own().sketch(q.P, q.P.c, 132, 60) }), groups = (l, P) => [[$t('แม่แบบ'), l.filter(v => v.k === 'page').map(v => ({ id: v.id, n: v.n || $t('แม่แบบ'), cap: 1, pic: () => pic(v) }))], [$t('สติกเกอร์', 'kit'), l.filter(v => v.k !== 'page').map(v => ({ id: v.id, n: $t('สติกเกอร์'), wide: 1, pic: () => pic(v) }))], [$t('ปากกา'), P.map(penTile)]];
  const btn = (t, c, f) => { const b = el('button', 'tb' + (c ? ' ' + c : ''), t); b.type = 'button'; b.onclick = f; return b; };

  function open() {
    const d = frame($t('ชุดเครื่องเขียน'), $t('เลือกแม่แบบ สติกเกอร์ และปากกาที่ทำไว้ แล้วส่งเป็นไฟล์เดียวให้เพื่อนใช้ได้เลย')), pens = () => app.own().pens(); d.w.dataset.m = 'mine'; let made = null;
    const nm = el('input', 'in'), go = btn('', 'go', send), del = btn($t('ลบ'), 'bad', wipe), ren = btn($t('เปลี่ยนชื่อ'), '', rename), get = btn($t('เปิดไฟล์ที่ได้รับ'), '', () => { shut(); app.askFile('kit', '.pdf,.zip,application/pdf,application/zip', false); }), x = btn($t('ปิด'), '', shut); let sure = 0; nm.id = 'ktN'; nm.maxLength = 40; nm.placeholder = $t('ชื่อชุด'); nm.ariaLabel = nm.placeholder; nm.value = prefs.kitN || ''; nm.oninput = () => { made = null; label(); }; go.id = 'ktGo'; del.id = 'ktDel'; get.id = 'ktGet'; ren.id = 'ktRen';
    const phone = !!(navigator.maxTouchPoints && navigator.canShare), chosen = () => all().filter(v => d.on.has(v.id)), penOn = () => pens().filter(q => d.on.has('pen:' + q.id));
    function label() { const n = d.on.size; go.textContent = made ? $t('พร้อมแล้ว แตะเพื่อส่ง') : phone ? $t`ส่งให้เพื่อน ${n} ชิ้น` : $t`บันทึกไฟล์ชุด ${n} ชิ้น`; if (!n) go.textContent = $t('เลือกของก่อน'); go.disabled = !n; del.hidden = nm.hidden = !n; ren.hidden = !(n === 1 && chosen().some(v => v.k === 'page')); del.textContent = sure ? $t('แตะอีกครั้งเพื่อลบ') : $t('ลบ'); }
    function draw() { const l = all(), P = pens(); for (const id of [...d.on]) if (!find(id) && !P.some(q => 'pen:' + q.id === id)) d.on.delete(id); tiles(d, groups(l, P), () => { made = null; sure = 0; label(); }); if (!l.length && !P.length) d.body.append(el('p', 'ke', $t('ยังไม่มีของที่ทำไว้ เก็บหน้าเป็นแม่แบบได้จากปุ่มเพิ่ม หรือใช้บ่วงเลือกสิ่งที่วาดแล้วเก็บเป็นสติกเกอร์'))); label(); }
    async function wipe() { if (d.busy) return; if (!sure) { sure = 1; return label(); } sure = 0; const n = d.on.size; for (const v of chosen()) await drop(v.id); for (const q of penOn()) app.own().remove(q.id); app.changed(); if (dlg === d) draw(); toast($t`ลบแล้ว ${n} ชิ้น หน้าที่ใช้ไปแล้วยังอยู่ครบ`); }
    function rename() { const v = chosen()[0], i = el('input', 'in'), ok = async () => { const n = i.value.trim().slice(0, 60); if (n && n !== v.n) { await side().put({ ...v, n }); sset(key(v.id), J({ ...info(v.id), n })); app.changed(); } if (dlg === d) draw(); }; i.maxLength = 60; i.value = v.n || ''; i.ariaLabel = $t('ชื่อแม่แบบ'); d.body.replaceChildren(el('h3', '', $t('ชื่อแม่แบบ')), i, btn($t('บันทึก'), 'go', ok)); i.onkeydown = e => { if (e.key === 'Enter') ok(); }; ren.hidden = del.hidden = nm.hidden = true; go.disabled = true; i.focus(); i.select(); }
    async function send() {
      if (d.busy) return; const n = nm.value.trim() || $t('ชุดของฉัน'); prefs.kitN = nm.value.trim(); savePrefs(); if (!made) { d.busy = true; go.disabled = true; go.textContent = $t('กำลังทำไฟล์'); try { const l = chosen(), P = penOn(), f = await build(l, P, n); made = new File([f.blob], n.replace(/[\\/:*?"<>|]/g, ' ') + '.pdf', { type: 'application/pdf' }); if (f.miss) toast($t`รูป ${f.miss} รูปยังโหลดมาไม่ครบ จะไม่อยู่ในไฟล์`); else if (l.some(v => v.o.some(o => /^u:/.test(o.f || '')))) toast($t('ฟอนต์ที่เพิ่มจากไฟล์ไม่ได้ส่งไปด้วย เพื่อนจะเห็นเป็นฟอนต์ปกติ')); } catch (e) { console.warn('kit', e); toast($t('ทำไฟล์ชุดไม่สำเร็จ ลองใหม่อีกครั้ง')); return; } finally { d.busy = false; if (dlg === d) label(); } }
      if (dlg !== d) return; try { if (phone && navigator.canShare({ files: [made] })) { await navigator.share({ files: [made] }); } else { await app.saveFile(made.name, made); toast($t('บันทึกไฟล์แล้ว ส่งไฟล์นี้ให้เพื่อนทางไหนก็ได้')); } made = null; } catch (e) { if (e && e.name === 'NotAllowedError') return label(); if (e && (e.name === 'AbortError' || e.code === 'declined')) return; console.warn('share', e); await app.saveFile(made.name, made).then(() => toast($t('บันทึกไฟล์แล้ว ส่งไฟล์นี้ให้เพื่อนทางไหนก็ได้')), () => toast($t('ทำไฟล์ชุดไม่สำเร็จ ลองใหม่อีกครั้ง'))); }
      if (dlg === d) label();
    }
    d.body.after(nm); d.acts.append(x, get, ren, del, go); draw();
  }

  // หน้าปกของไฟล์: เห็นของข้างในได้โดยไม่ต้องมีแอพ และบอกวิธีเปิด
  async function build(l, P, n) {
    const { blob, miss } = await zip(l, Object.fromEntries(P.map(q => [q.id, q.P])), n), W = 1240, H = Math.round(W * PH / PW), c = el('canvas'), x = c.getContext('2d'), F = (w, s) => x.font = `${w} ${s}px Anuphan, sans-serif`, M = 84, IW = W - M * 2; c.width = W; c.height = H; x.fillStyle = '#fbfaf7'; x.fillRect(0, 0, W, H); x.fillStyle = '#25304d'; x.fillRect(0, 0, W, 18); x.textBaseline = 'alphabetic';
    const T = l.filter(v => v.k === 'page'), S = l.filter(v => v.k !== 'page'), box = (X, Y, w, h) => { x.save(); x.shadowColor = '#26262b30'; x.shadowBlur = 14; x.shadowOffsetY = 4; x.fillStyle = '#fff'; x.beginPath(); x.roundRect(X, Y, w, h, 12); x.fill(); x.restore(); };
    F(600, 62); x.fillText(n, M, 126, IW); F(400, 30); x.fillStyle = '#5c5c68'; x.fillText($t`ชุดเครื่องเขียนสำหรับแอพสมุดหมึกจริง ทั้งหมด ${l.length + P.length} ชิ้น`, M, 178, IW); let y = 226, left = 0;
    const row = async (t, a, cols, k, max, draw) => { if (!a.length) return; const gap = 22, w = (IW - gap * (cols - 1)) / cols, h = w * k; F(500, 30); x.fillStyle = '#26262b'; x.fillText(t, M, y + 26); y += 46; const m = Math.min(a.length, max * cols); left += a.length - m; for (let i = 0; i < m; i++) { const X = M + i % cols * (w + gap), Y = y + Math.floor(i / cols) * (h + gap); box(X, Y, w, h); x.save(); x.beginPath(); x.roundRect(X, Y, w, h, 12); x.clip(); try { x.drawImage(await draw(a[i]), X, Y, w, h); } catch (e) { console.warn('kit cover', e); } x.restore(); } y += Math.ceil(m / cols) * (h + gap) + 14; };
    await row($t('แม่แบบ'), T, 4, 424 / 300, 1, pic); await row($t('สติกเกอร์', 'kit'), S, 5, 96 / 132, T.length ? 2 : 4, pic); await row($t('ปากกา'), P, 4, 60 / 132, 2, q => app.own().sketch(q.P, q.P.c, 132, 60)); if (left) { F(400, 26); x.fillStyle = '#5c5c68'; x.fillText($t`และอีก ${left} ชิ้น`, M, y + 14); }
    const by = H - 330; x.fillStyle = '#e8ecf6'; x.beginPath(); x.roundRect(M, by, IW, 250, 22); x.fill(); x.fillStyle = '#25304d'; F(600, 32); x.fillText($t('วิธีใช้'), M + 36, by + 56); F(400, 28); [$t`1. เปิดแอพสมุดหมึกจริง ใช้ฟรีที่ ${SITE}`, $t('2. กดปุ่มเพิ่ม แล้วเลือก "ชุดเครื่องเขียน" และ "เปิดไฟล์ที่ได้รับ"'), $t('3. เลือกไฟล์นี้ แล้วกดเก็บไว้ใช้')].forEach((s, i) => x.fillText(s, M + 36, by + 108 + i * 48, IW - 72));
    const jpg = await new Promise(r => c.toBlob(r, 'image/jpeg', .9)), k = PW / W; return { blob: app.pdf([{ b: jpg, w: W, h: H, links: [[M * k, by * k, IW * k, 250 * k, `https://${SITE}/`]] }], n, { name: 'kit.zip', blob }), miss };
  }

  /* ---------- รับไฟล์ ---------- */
  const isFile = async f => { try { return !!await look(f); } catch (e) { return !!(e && e.name === 'newer'); } };
  async function receive(f) {
    toast($t('กำลังเปิดไฟล์')); let F = null; try { F = await look(f); } catch (e) { console.warn('kit', e); return toast(e && e.name === 'newer' ? $t('ไฟล์นี้มาจากแอพรุ่นใหม่กว่า อัปเดตแอพก่อนแล้วลองอีกครั้ง') : $t('ไฟล์นี้เสีย เปิดไม่ได้ ขอไฟล์ใหม่จากเพื่อนอีกครั้ง')); } if (!F) return toast($t('ไฟล์นี้ไม่ใช่ไฟล์ชุดเครื่องเขียน'));
    const { l, bad } = await read(F), P = app.own().readPens(F.M.pens); if (!l.length && !P.length) return toast(bad ? $t('ไฟล์นี้เสีย เปิดไม่ได้ ขอไฟล์ใหม่จากเพื่อนอีกครั้ง') : $t('ไม่มีของในไฟล์นี้')); $toastOff();
    const have = q => q.k !== undefined || q.ink ? !!find(q.id) : !!app.own().pen(q.id), d = frame(String(F.M.n || $t('ชุดเครื่องเขียน')).slice(0, 60), ''), old = [...l, ...P].filter(have).length; d.w.dataset.m = 'got'; d.got = l; d.note.textContent = $t('เลือกของที่อยากได้ แล้วเก็บไว้ใช้ในแอพนี้') + (old ? $t` มีอยู่แล้ว ${old} ชิ้น` : '') + (bad ? $t` เสีย ${bad} ชิ้น` : ''); for (const v of l) if (!have(v)) d.on.add(v.id); for (const q of P) if (!have(q)) d.on.add('pen:' + q.id);
    const go = btn('', 'go', async () => { if (d.busy) return; d.busy = true; go.disabled = true; let n = 0, no = 0; try { for (const v of l) if (d.on.has(v.id) && !have(v)) { if (await put(v)) n++; else no++; } n += app.own().addPens(P.filter(q => d.on.has('pen:' + q.id) && !have(q))); } finally { d.busy = false; } shut(); app.changed(); toast(no ? $t('บันทึกลงเครื่องไม่สำเร็จ พื้นที่อาจเต็ม') : n ? $t`เก็บแล้ว ${n} ชิ้น หยิบใช้ได้จากปุ่มเพิ่ม` : $t('มีครบอยู่แล้ว')); }); go.id = 'ktGo';
    const label = () => { const n = [...d.on].length; go.textContent = n ? $t`เก็บไว้ใช้ ${n} ชิ้น` : $t('เลือกของก่อน'); go.disabled = !n; }; tiles(d, groups(l, P), label); label(); d.acts.append(btn($t('ยกเลิก'), '', shut), go);
  }
  const $toastOff = () => document.getElementById('toast').classList.remove('on');

  return { save, fill, thumb, list, from, blank, things, put, drop, zip, restore, open, receive, isFile, sync, look, build, all, find, shut, pics: () => [...pend.values()].flatMap(v => v.g || []), get dlg() { return dlg; } };
}
