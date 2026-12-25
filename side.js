'use strict';
/* ของข้างโต๊ะ: กล่องดินสอ จอเทียบ สติกเกอร์ที่เก็บไว้ใช้ซ้ำ และสำรองลงโฟลเดอร์เอง
   เก็บในฐานข้อมูลแยก muek-kit  items = สติกเกอร์  misc = โฟลเดอร์สำรอง */
function makeSide(app) {
  const { el, svgI, uid, PW, PH, B, prefs, savePrefs, toast } = app, $ = id => document.getElementById(id), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), nap = ms => new Promise(r => setTimeout(r, ms));
  let db = null, items = []; const run = (st, mode, f) => new Promise((r, j) => { const t = db.transaction(st, mode), q = f(t.objectStore(st)); t.oncomplete = () => r(q && q.result); t.onerror = t.onabort = () => j(t.error); });
  async function boot() {
    await new Promise(r => { try { const q = indexedDB.open('muek-kit', 1); q.onupgradeneeded = () => { for (const s of ['items', 'misc']) q.result.createObjectStore(s, { keyPath: 'id' }); }; q.onsuccess = () => { db = q.result; r(); }; q.onerror = () => r(); } catch (e) { r(); } });
    if (db) try { items = (await run('items', 'readonly', s => s.getAll())).sort((a, b) => b.at - a.at); } catch (e) { console.warn('kit', e); } drawCase(); auto.boot();
  }

  /* ---------- กล่องดินสอ: ปากกาที่ใช้บ่อยพร้อมสีและขนาด แตะเดียวหยิบได้ ---------- */
  const DEF = [['fountain', 0x25304d, 3.8], ['ball', 0xd6455d, 2.6], ['pencil', 0x3a3a40, 4], ['hl', 0xfff08a, 26], ['metal', 0xd9a13a, 6]], hex = c => '#' + c.toString(16).padStart(6, '0'), RB = '<linearGradient id="rb"><stop stop-color="#ff9fc4"/><stop offset=".35" stop-color="#ffe38a"/><stop offset=".65" stop-color="#8fe8bd"/><stop offset="1" stop-color="#8ac4ff"/></linearGradient>';
  const favs = () => { if (!prefs.fav) prefs.fav = DEF.map(([id, c, w]) => ({ id, c, w })); const l = prefs.fav.filter(f => !f.pid || app.penOf(f.pid)); if (l.length < prefs.fav.length) prefs.fav.splice(0, 99, ...l); return prefs.fav; };
  // ปากกาวาดเป็นรูปทรงของแต่ละชนิด หัวหันเข้าหากระดาษ
  function penArt(f) {
    const c = f.c === app.HOLO ? 'url(#rb)' : hex(f.c), sh = '<path d="M0 5h78" stroke="#fff" stroke-opacity=".35" stroke-width="2.4"/>', body = {
      fountain: `<path d="M0 2h50q5 0 7 2v12q-2 2-7 2H0z" fill="#2c2e38"/><path d="M42 2h4v16h-4z" fill="#d9a13a"/><path d="M57 4.500h7v11h-7z" fill="#15161b"/><path d="M64 5.500 78 10l-14 4.500z" fill="#e8c36a"/><path d="M66 10h12" stroke="#8a6a20" stroke-width="1"/><path d="M8 2h9v16H8z" fill="${c}"/>`,
      ball: `<path d="M0 3.500h54v13H0z" fill="${c}"/><path d="M36 3h18v14H36z" fill="#0003"/><path d="M54 4.500 70 8.500v3L54 15.500z" fill="#c9ced8"/><path d="M70 9h5v2h-5z" fill="${c}"/>`,
      pencil: `<path d="M0 3h54v14H0z" fill="${c}"/><path d="M0 7.500h54v5H0z" fill="#fff3"/><path d="M54 3 70 8v4l-16 5q2.500-7 0-14z" fill="#e9c795"/><path d="M69 7.700 77 10l-8 2.300z" fill="${c}"/>`,
      brush: `<path d="M0 6q30-3 46-1v10q-16 2-46-1z" fill="#b98b52"/><path d="M46 4.500h9v11h-9z" fill="#c9ced8"/><path d="M55 4.500q14 0 23 6.500-11 5-23 4.500z" fill="${c}"/>`,
      hl: `<path d="M0 0h48v20H0z" fill="#f4f3f0"/><path d="M0 0h34v20H0z" fill="${c}"/><path d="M48 3h11v14H48z" fill="#44464f"/><path d="M59 5h11l5 9H59z" fill="${c}"/>`,
      mine: `<path d="M0 2.500h50v15H0z" fill="#fbfaf7"/><path d="M0 2.500h12v15H0z" fill="${c}"/><path d="M12 2.500h3v15h-3z" fill="#d9a13a"/><path d="m30 5 1.500 3.500 3.500.4-2.600 2.300.8 3.500-3.200-1.800-3.200 1.800.8-3.500L25 8.900l3.500-.4z" fill="${c}"/><path d="M50 4 68 8.500v3L50 16z" fill="#8f939e"/><path d="M68 9h7v2h-7z" fill="${c}"/>`,
      metal: `<path d="M0 3h52v14H0z" fill="${c}"/><path d="M0 5.500h52v3.500H0z" fill="#fff9"/><path d="M52 4 68 8.500v3L52 16z" fill="#8f939e"/><path d="M68 9h7v2h-7z" fill="${c}"/>` }[f.id];
    return `<svg viewBox="0 0 80 20"><defs>${f.c === app.HOLO ? RB : ''}</defs>${body}${sh}</svg>`;
  }
  const same = f => { const t = app.tool(); return t.id === f.id && (t.pid || '') === (f.pid || '') && t.c === f.c && Math.abs(t.w - f.w) < .06; }, caseOn = () => prefs.pcase ?? innerWidth > 820;
  function drawCase() {
    const d = $('case'); d.hidden = !caseOn(); if (d.hidden) return; const l = favs(), t = app.tool(), has = l.some(same);
    d.replaceChildren(...l.map((f, i) => { const b = el('button', same(f) ? 'on' : ''); b.innerHTML = penArt(f); b.title = b.ariaLabel = $t`${app.toolName(f)} ขนาด ${f.w.toFixed(1)}`; b.onclick = () => same(f) ? menu(b, i) : app.usePen(f); return b; }));
    if (t.b !== undefined && !has && l.length < 9) { const b = el('button', 'add'); b.append(svgI('plus')); b.title = b.ariaLabel = $t('เก็บปากกาที่ถืออยู่ลงกล่องดินสอ'); b.onclick = () => { l.push({ id: t.id, c: t.c, w: +t.w.toFixed(2), ...(t.pid ? { pid: t.pid } : {}) }); savePrefs(); drawCase(); }; d.append(b); }
  }
  function menu(b, i) { app.openPop(b, () => { const l = favs(), mv = j => { app.closePop(); l.splice(j, 0, l.splice(i, 1)[0]); savePrefs(); drawCase(); }; app.H($t('ปากกาในกล่อง')); if (i) app.li($t('เลื่อนขึ้น'), '', () => mv(i - 1)); if (i < l.length - 1) app.li($t('เลื่อนลง'), '', () => mv(i + 1)); app.li($t('เอาออกจากกล่อง'), '', () => { app.closePop(); l.splice(i, 1); savePrefs(); drawCase(); }); }, true); }

  /* ---------- จอเทียบ: เปิดสมุดหรือหนังสืออีกเล่มไว้ข้างๆ ระหว่างเขียน ---------- */
  let R = null; const rp = new Map(), box = () => $('ref').getBoundingClientRect();
  const hold = (x, e) => { try { x.setPointerCapture(e.pointerId); } catch (_) {} };
  const lid = c => { const b = el('button', 'ib'); b.append(svgI(c)); return b; };
  function build() {
    const r = $('ref'), h = el('div', 'rh'), t = el('button', 'tb'), v = el('div', 'rv'), c = el('div', 'rc'), s = el('i', 'rs'), f = el('div', 'rf'), z = el('i', 'rz'), n = el('button', 'tb'), a = lid('prev'), b = lid('next'), cut = el('button', 'tb', $t('ตัดภาพ')), sw = el('button', 'tb', $t('สลับ')), x = lid('close');
    t.id = 'refB'; n.id = 'refN'; cut.id = 'refS'; sw.id = 'refW'; x.id = 'refX'; a.id = 'refP'; b.id = 'refF'; a.ariaLabel = $t('หน้าก่อนในจอเทียบ'); b.ariaLabel = $t('หน้าถัดไปในจอเทียบ'); x.ariaLabel = $t('ปิดจอเทียบ'); sw.title = $t('สลับไปเขียนหน้านี้'); cut.title = $t('ลากกรอบรอบส่วนที่ต้องการ แล้วภาพจะไปแปะในหน้าที่เขียนอยู่'); s.hidden = true;
    h.append(t, el('span'), x); f.append(a, n, b, el('span'), cut, sw); v.append(c, s); r.replaceChildren(h, v, f, z);
    t.onclick = () => pickBook(t); x.onclick = close; a.onclick = () => turn(-1); b.onclick = () => turn(1); n.onclick = () => askPage(n); cut.onclick = () => { R.cut = !R.cut; cut.classList.toggle('on', R.cut); v.classList.toggle('cut', R.cut); if (R.cut) toast($t('ลากกรอบรอบส่วนที่ต้องการ')); };
    sw.onclick = async () => { const o = { b: app.book(), i: app.pi() }, me = R; if (app.busy()) return; await app.openAt(me.b, me.i); if (R === me) open(o.b, o.i); };
    const grab = (e, k) => { if (e.target.closest('button')) return; e.preventDefault(); const t = e.currentTarget, q = box(), X = e.clientX, Y = e.clientY; hold(t, e); t.onpointermove = m => { const dx = m.clientX - X, dy = m.clientY - Y; k ? set({ l: q.left, t: q.top, w: q.width + dx, h: q.height + dy }) : set({ l: q.left + dx, t: q.top + dy, w: q.width, h: q.height }); lay(); }; t.onpointerup = t.onpointercancel = () => { t.onpointermove = null; prefs.refBox = { ...R.box, W: innerWidth, H: innerHeight }; savePrefs(); }; };
    h.onpointerdown = e => grab(e, 0); z.onpointerdown = e => grab(e, 1);
    const at = e => { const q = v.getBoundingClientRect(); return [e.clientX - q.left, e.clientY - q.top]; }, mid = () => { const l = [...rp.values()]; return [l.reduce((n, p) => n + p[0], 0) / l.length, l.reduce((n, p) => n + p[1], 0) / l.length, l.length > 1 ? Math.hypot(l[0][0] - l[1][0], l[0][1] - l[1][1]) : 0]; }; let st = null;
    v.onpointerdown = e => { hold(v, e); rp.set(e.pointerId, at(e)); if (R.cut && rp.size === 1) { st = { cut: at(e) }; return; } s.hidden = true; st = { m: mid(), v: { ...R.v } }; };
    v.onpointermove = e => { if (!rp.has(e.pointerId) || !st) return; rp.set(e.pointerId, at(e)); if (st.cut) { const [x, y] = at(e), [a, b] = st.cut; s.hidden = false; Object.assign(s.style, { left: Math.min(a, x) + 'px', top: Math.min(b, y) + 'px', width: Math.abs(x - a) + 'px', height: Math.abs(y - b) + 'px' }); return; } const m = mid(), k = st.m[2] && m[2] ? m[2] / st.m[2] : 1, S = clamp(st.v.s * k, R.min, R.min * 9), r = S / st.v.s; R.v = { s: S, x: m[0] - (st.m[0] - st.v.x) * r, y: m[1] - (st.m[1] - st.v.y) * r }; lay(); };
    v.onpointerup = v.onpointercancel = e => { if (!rp.delete(e.pointerId)) return; if (st && st.cut) { const a = st.cut, z = at(e); st = null; s.hidden = true; if (e.type === 'pointerup') snip(a, z); return; } st = rp.size ? { m: mid(), v: { ...R.v } } : null; };
    v.onwheel = e => { e.preventDefault(); if (e.ctrlKey || e.metaKey) { const [x, y] = at(e), S = clamp(R.v.s * Math.exp(-e.deltaY * .0022 * (e.deltaMode ? 20 : 1)), R.min, R.min * 9), r = S / R.v.s; R.v = { s: S, x: x - (x - R.v.x) * r, y: y - (y - R.v.y) * r }; } else { R.v.x -= e.shiftKey ? e.deltaY : e.deltaX; R.v.y -= e.shiftKey ? 0 : e.deltaY; } lay(); };
  }
  function set(b) { const w = clamp(b.w, 240, innerWidth - 12), h = clamp(b.h, 200, innerHeight - 64); R.box = { w, h, l: clamp(b.l, 6, innerWidth - w - 6), t: clamp(b.t, app.dockBottom() + 6, Math.max(app.dockBottom() + 6, innerHeight - h - 6)) }; }
  function lay() {
    if (!R) return; const r = $('ref'), v = r.querySelector('.rv'), b = R.box; Object.assign(r.style, { left: b.l + 'px', top: b.t + 'px', width: b.w + 'px', height: b.h + 'px' }); const W = v.clientWidth, H = v.clientHeight, old = R.min; R.min = Math.min(W / PW, H / PH); if (R.v.s < R.min || R.fitW && !old) R.v.s = R.min;
    const g = room(); $('pager').style.left = g && !g.y ? g.x + g.w / 2 + 'px' : '';
    const w = PW * R.v.s, h = PH * R.v.s; R.v.x = w <= W ? (W - w) / 2 : clamp(R.v.x, W - w, 0); R.v.y = h <= H ? (H - h) / 2 : clamp(R.v.y, H - h, 0); r.querySelector('.rc').style.transform = `translate(${R.v.x}px,${R.v.y}px) scale(${R.v.s})`;
  }
  async function open(b, i) {
    if (!b) return; const first = !R, r = $('ref'); if (first) { build(); r.hidden = false; const q = prefs.refBox, dk = app.dockBottom(); R = { v: { x: 0, y: 0, s: 0 }, min: 0 }; if (q && q.W === innerWidth && q.H === innerHeight) set(q); else if (innerWidth > 820) { const w = Math.min(innerWidth * .44, 620); set({ l: innerWidth - w - 10, t: dk + 10, w, h: innerHeight - dk - 24 }); } else set({ l: 6, t: dk + 6, w: innerWidth - 12, h: innerHeight * .4 }); }
    R.b = b; R.i = clamp(i ?? b.last ?? 0, 0, b.pages.length - 1); R.v = { x: 0, y: 0, s: 0 }; lay(); R.v.s = Math.max(R.min, ($('ref').querySelector('.rv').clientWidth) / PW); R.v.y = 0; if (first) app.fit(); await paint();
  }
  const memo = new Map();
  async function paint() {
    const me = R, id = me.b.pages[me.i], r = $('ref'); $('refB').textContent = me.b.title; $('refN').textContent = `${me.i + 1} / ${me.b.pages.length}`; $('refP').disabled = !me.i; $('refF').disabled = me.i >= me.b.pages.length - 1; lay(); let c = memo.get(id);
    if (!c) { r.classList.add('wait'); const p = await app.fullPage(id); for (let k = 0; k < 200 && app.busy(); k++) await nap(50); if (R !== me || me.b.pages[me.i] !== id || !p) return; c = app.picture(p, 1500); memo.set(id, c); if (memo.size > 4) memo.delete(memo.keys().next().value); }
    if (R !== me || me.b.pages[me.i] !== id) return; r.classList.remove('wait'); me.c = c; r.querySelector('.rc').replaceChildren(c); lay();
  }
  function turn(d) { const j = R.i + d; if (j < 0 || j >= R.b.pages.length) return; R.i = j; R.v.y = 0; paint(); }
  function close() { if (!R) return; R = null; rp.clear(); $('pager').style.left = ''; $('ref').hidden = true; $('ref').replaceChildren(); memo.clear(); app.fit(); }
  function askPage(a) { app.openPop(a, () => { app.H($t('ไปหน้า')); const i = el('input', 'in'), k = el('button', 'tb go', $t('ไป')); i.type = 'number'; i.min = 1; i.max = R.b.pages.length; i.value = R.i + 1; const ok = () => { const n = parseInt(i.value); app.closePop(); if (n > 0) { R.i = clamp(n - 1, 0, R.b.pages.length - 1); R.v.y = 0; paint(); } }; i.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') ok(); }; k.onclick = ok; app.pop.append(i, k); i.focus(); i.select(); }, true); }
  function pickBook(a) { app.openPop(a, () => { app.H($t('เปิดเล่มไหนไว้เทียบ')); const now = app.book(), l = app.books().filter(b => !b.trash).sort((x, y) => (y === now) - (x === now) || y.at - x.at); for (const b of l) app.li(b === now ? b.title + $t(' (เล่มนี้)') : b.title, b.pages.length + $t(' หน้า'), () => { app.closePop(); open(b, b === now ? (app.pi() ? app.pi() - 1 : Math.min(1, b.pages.length - 1)) : b.last || 0); }); }); }
  async function snip(a, z) {
    const f = ([x, y]) => [clamp((x - R.v.x) / R.v.s, 0, PW), clamp((y - R.v.y) / R.v.s, 0, PH)], p = f(a), q = f(z), x = Math.min(p[0], q[0]), y = Math.min(p[1], q[1]), w = Math.abs(p[0] - q[0]), h = Math.abs(p[1] - q[1]); if (w * R.v.s < 12 || h * R.v.s < 12 || !R.c) return;
    const k = R.c.width / PW, c = el('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k); c.getContext('2d').drawImage(R.c, x * k, y * k, w * k, h * k, 0, 0, c.width, c.height); R.cut = false; $('refS').classList.remove('on'); $('ref').querySelector('.rv').classList.remove('cut');
    const s = Math.min(1, 620 / w, 700 / h); await app.addSnip(await new Promise(r => c.toBlob(r, 'image/png')), w * s, h * s);
  }
  // หน้าที่เปิดเทียบอยู่ถูกแก้ ให้วาดใหม่
  const fresh = ids => { for (const id of ids) memo.delete(id); if (R && ids.includes(R.b.pages[R.i])) paint(); };
  // ที่ว่างข้างจอเทียบ ให้กระดาษหลบไปอยู่ตรงนั้น
  function room() { if (!R) return null; const b = R.box, l = b.l, r = innerWidth - b.l - b.w; if (innerWidth <= 820) return b.t < app.dockBottom() + 40 ? { x: 0, w: innerWidth, y: b.t + b.h + 8 } : null; return Math.max(l, r) < 320 ? null : l >= r ? { x: 0, w: l } : { x: b.l + b.w, w: r }; }

  /* ---------- สติกเกอร์: เก็บสิ่งที่วาดไว้ใช้ซ้ำ ---------- */
  function mini(k) {
    const c = el('canvas'), [x0, y0, x1, y1] = k.bb, W = 132, H = 96, s = Math.min((W - 14) / Math.max(1, x1 - x0), (H - 14) / Math.max(1, y1 - y0), 1.4); c.width = W * 2; c.height = H * 2; const x = c.getContext('2d'); x.scale(2, 2); x.translate(W / 2 - (x0 + x1) / 2 * s, H / 2 - (y0 + y1) / 2 * s); x.scale(s, s); app.sketch(x, { strokes: k.s, objs: k.o || [], tapes: k.t || [], pics: k.g || [], paper: 'white' }, s * 2); return c;
  }
  const unpack = async v => ({ s: v.ink ? SyncCore.decInk(v.ink, app.make) : [], o: v.o || [], t: v.t || [], g: v.g || [], bb: v.bb });
  async function put(v) { items = [v, ...items.filter(q => q.id !== v.id)].sort((a, b) => b.at - a.at); if (db) try { await run('items', 'readwrite', s => s.put(v)); } catch (e) { console.warn('kit', e); items = items.filter(q => q !== v); return false; } return true; }
  async function del(id) { items = items.filter(q => q.id !== id); if (db) await run('items', 'readwrite', s => s.delete(id)).catch(e => console.warn('kit', e)); }
  async function keep(c) { const v = { id: uid(), at: Date.now(), ink: SyncCore.encInk(c.s), o: c.o, t: c.t, g: c.g.map(({ u, ...o }) => o), bb: c.bb }; toast(await app.kit().put(v) ? $t('เก็บเป็นสติกเกอร์แล้ว หยิบได้จากปุ่มเพิ่ม') : $t('บันทึกลงเครื่องไม่สำเร็จ พื้นที่อาจเต็ม')); }
  function stickers(a) {
    app.openPop(a, async () => {
      let del = false; app.H($t('สติกเกอร์ของฉัน')); const g = el('div', 'kit'); app.pop.append(g);
      const use = c => { app.closePop(); app.placeAt(c); }, mine = async () => { const l = []; for (const v of items.filter(v => v.k !== 'page')) { const c = await unpack(v); if (c.g.length) await app.pics.load({ pics: c.g }); const b = el('button', del ? 'del' : ''); b.ariaLabel = del ? $t('ลบสติกเกอร์นี้') : $t('วางสติกเกอร์นี้'); b.append(mini(c)); b.onclick = async () => { if (!del) return use(c); await app.kit().drop(v.id); mine(); }; l.push(b); } g.replaceChildren(...l); if (!l.length) g.append(el('p', '', $t('ใช้บ่วงเลือกสิ่งที่วาดไว้ แล้วกด "เก็บเป็นสติกเกอร์"'))); ed.hidden = !l.length; };
      const ed = app.li($t('ลบสติกเกอร์'), '', s => { del = !del; s.textContent = del ? $t('แตะอันที่จะลบ') : ''; mine(); }), n = el('div', 'kit'); app.pop.insertBefore(ed, g.nextSibling); app.li($t('จัดการหรือส่งให้เพื่อน'), '', () => app.kit().open()).id = 'stKit'; app.H($t('พร้อมใช้')); n.append(...app.starters().map(c => { const b = el('button'); b.ariaLabel = $t('วางสติกเกอร์พร้อมใช้'); b.append(mini(c)); b.onclick = () => use(c); return b; })); app.pop.append(n); await mine();
    });
  }

  /* ---------- สำรองลงโฟลเดอร์เอง: เล่มละไฟล์ เขียนใหม่เฉพาะเล่มที่เปลี่ยน ---------- */
  const auto = (() => {
    const can = window.top === window && !!window.showDirectoryPicker, S = prefs.auto || (prefs.auto = { on: false, at: {}, name: {} }); let dir = null, ok = false, busy = false, slow = 0; const safe = t => t.replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').trim().slice(0, 50) || $t('สมุด');
    const due = () => app.mine().filter(b => b.at > (S.at[b.id] || 0));
    async function boot() { if (!can || !S.on || !db) return; try { dir = (await run('misc', 'readonly', s => s.get('dir')) || {}).h || null; ok = !!dir && await dir.queryPermission({ mode: 'readwrite' }) === 'granted'; } catch (e) { console.warn('auto', e); } app.libBar(); }
    async function choose() { try { dir = await showDirectoryPicker({ id: 'muek', mode: 'readwrite' }); } catch (e) { return false; } ok = true; S.on = true; S.at = {}; S.name = {}; savePrefs(); if (db) await run('misc', 'readwrite', s => s.put({ id: 'dir', h: dir })).catch(e => console.warn('auto', e)); toast($t('จะสำรองให้เองทุกครั้งที่มีอะไรใหม่')); go(true); return true; }
    async function allow() { try { ok = await dir.requestPermission({ mode: 'readwrite' }) === 'granted'; } catch (e) { ok = false; } app.libBar(); if (ok) go(true); }
    function stop() { S.on = false; dir = null; ok = false; savePrefs(); if (db) run('misc', 'readwrite', s => s.delete('dir')).catch(() => {}); app.libBar(); }
    async function go(now) {
      if (!S.on || !ok || busy || !now && Date.now() < slow) return; busy = true; try {
        await app.flush(); for (const b of due()) {
          if (!now && Date.now() - b.at < 15000) continue; while (app.busy()) await nap(300); const at = b.at, t0 = Date.now(), { blob, miss } = await app.vault.save([b], () => {}); if (miss) continue; const n = `${safe(b.title)} ${b.id.slice(0, 6)}.zip`, w = await (await dir.getFileHandle(n, { create: true })).createWritable(); await w.write(blob); await w.close();
          const old = S.name[b.id]; if (old && old !== n) await dir.removeEntry(old).catch(() => {}); S.name[b.id] = n; S.at[b.id] = at; S.last = Date.now(); if (!due().length) prefs.backAt = Date.now(); savePrefs(); slow = Date.now() + Math.max((Date.now() - t0) * 20, blob.size > 3e7 ? 6e5 : 0); await nap(50);
        }
      } catch (e) { console.warn('auto', e); if (e && ['NotAllowedError', 'NotFoundError', 'SecurityError'].includes(e.name)) { ok = false; app.libBar(); } } finally { busy = false; }
    }
    setInterval(() => go(false), 30000); document.addEventListener('visibilitychange', () => document.hidden && go(true));
    return { can, boot, choose, allow, stop, go, S, get on() { return S.on; }, get ok() { return ok; }, get dir() { return dir; }, set dir(d) { dir = d; ok = true; } };
  })();
  return { boot, drawCase, caseOn, open, close, pickBook, fresh, room, lay: () => { if (R) { set(R.box); lay(); } }, keep, stickers, put, del, unpack, mini, auto, get ref() { return R; }, get items() { return items; }, pics: () => items.flatMap(v => v.g || []) };
}
