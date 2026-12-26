'use strict';
/* ช่วยคนที่เพิ่งเริ่มใช้ให้รู้จักปุ่มต่างๆ เอง
   1 ทัวร์สั้นตอนเปิดครั้งแรก (ข้ามได้)  2 คำอธิบายบรรทัดเดียวตอนใช้เครื่องมือแต่ละอันครั้งแรก
   3 คู่มือปุ่มที่ค้นหาได้ กดแล้วพาไปชี้ปุ่มจริง  4 แตะถาม: แตะปุ่มไหนก็บอกว่าทำอะไร โดยไม่ทำงานจริง
   เพิ่มปุ่มใหม่ในแอพเมื่อไร ให้เพิ่มใน LIST ด้วย */
function makeTour(app) {
  const { el, svgI, prefs, savePrefs } = app, $ = id => document.getElementById(id), seen = prefs.seen || (prefs.seen = {});
  // [หมวด, ปุ่มบนจอ, ไอคอน, ชื่อ, ทำอะไรและใช้ยังไง, อยู่ในเมนู (ถ้าไม่ได้เป็นปุ่มของตัวเอง), คำค้นอื่น]
  const PEN = $t('เขียนและวาด'), FIX = $t('แก้ไขและจัดวาง'), ADD = $t('เพิ่มลงหน้า'), PAGE = $t('หน้าและสมุด'), MORE = $t('อื่นๆ'), plus = $t('ปุ่มบวก'), dots = $t('ปุ่มสามจุด');
  const LIST = [
    [PEN, 't-fountain', 'fountain', $t('ปากกาหมึกซึม'), $t('เส้นหนาบางตามแรงกดและทิศที่ลาก แตะซ้ำเพื่อปรับขนาด')],
    [PEN, 't-ball', 'ball', $t('ปากกาเจล'), $t('เส้นเท่ากันตลอด อ่านง่าย เหมาะกับจดเร็ว')],
    [PEN, 't-pencil', 'pencil', $t('ดินสอ'), $t('เส้นมีเนื้อกระดาษ เอียงปากกาเพื่อแรเงา')],
    [PEN, 't-brush', 'brush', $t('พู่กัน'), $t('กดแรงเส้นใหญ่ กดเบาเส้นเล็ก ปลายเส้นเรียว')],
    [PEN, 't-hl', 'hl', $t('ไฮไลต์'), $t('ลากทับข้อความเพื่อเน้น ตัวหนังสือยังชัดเหมือนเดิม')],
    [PEN, 't-metal', 'metal', $t('หมึกโลหะ'), $t('หมึกทอง เงิน และรุ้ง ใช้เขียนหัวข้อให้เด่น')],
    [PEN, 't-mine', 'mine', $t('ปากกาของฉัน'), $t('ออกแบบปากกาเอง ทั้งเส้นประ ลายคลื่น และแสตมป์')],
    [PEN, 'bRuler', 'ruler', $t('ไม้บรรทัด'), $t('วางไม้บรรทัดบนหน้า แล้วเขียนตามขอบจะได้เส้นตรง'), '', $t('ขีดเส้นตรง')],
    [PEN, 't-laser', 'laser', $t('ปากกาชี้'), $t('เส้นแสงที่หายไปเอง ใช้ชี้ตอนสอนหรือนำเสนอ'), '', $t('เลเซอร์')],
    [PEN, '', 'ball', $t('วาดรูปทรงให้ตรง'), $t('วาดวงกลม สี่เหลี่ยม หรือเส้นตรง แล้วค้างปลายปากกาไว้ รูปจะเรียบให้เอง'), '', $t('วงกลม สี่เหลี่ยม')],
    [FIX, 't-erase', 'erase', $t('ยางลบ'), $t('ลบเฉพาะจุดหรือทั้งเส้น หรือใช้ปากกาขีดฆ่าไปมาทับคำก็ลบได้')],
    [FIX, 'bUndo', 'undo', $t('เลิกทำ'), $t('ย้อนสิ่งที่เพิ่งทำทีละขั้น กดได้หลายครั้ง'), '', $t('ย้อนกลับ')],
    [FIX, 'bRedo', 'redo', $t('ทำซ้ำ'), $t('เอาสิ่งที่เพิ่งเลิกทำกลับมา')],
    [FIX, 't-lasso', 'lasso', $t('เลือกและย้าย'), $t('วาดวงรอบสิ่งที่ต้องการ แล้วลาก ย่อขยาย เปลี่ยนสี หรือคัดลอก'), '', $t('บ่วง คัดลอก ย้าย')],
    [FIX, 't-text', 'text', $t('พิมพ์ข้อความ'), $t('แตะบนหน้าแล้วพิมพ์ เลือกฟอนต์และสีได้'), '', $t('ฟอนต์')],
    [FIX, 't-tape', 'tape', $t('เทปปิดคำตอบ'), $t('ลากทับคำตอบเพื่อปิดไว้ แตะเทปเพื่อเปิดดู ใช้ท่องสอบ'), '', $t('ท่องจำ ซ่อน')],
    [FIX, 't-smudge', 'smudge', $t('นิ้วปาดหมึก'), $t('ปาดดินสอหรือหมึกที่เพิ่งเขียนให้เลอะนุ่มๆ ใช้แรเงา')],
    [FIX, 't-gap', 'gap', $t('แทรกที่ว่าง'), $t('ลากลงเพื่อดันทุกอย่างด้านล่างลงไป จะได้มีที่เขียนเพิ่ม')],
    [FIX, 'bLay', 'layers', $t('เลเยอร์'), $t('แยกงานเป็นชั้นๆ ซ่อนหรือล็อกแต่ละชั้นได้'), '', $t('ชั้น')],
    [ADD, 'bAdd', 'plus', $t('วางรูปบนหน้านี้'), $t('เลือกรูปจากเครื่อง แล้วลาก ย่อขยาย ใส่กรอบ หรือลบพื้นหลังได้'), plus, $t('ใส่รูปภาพ ลบพื้นหลัง')],
    ...(app.studyPics ? [[ADD, 'bAdd', 'find', $t('รูปประกอบการเรียน'), $t('ค้นภาพสมอง กล้ามเนื้อ เซลล์ แผนที่ ด้วยคำไทย แล้ววางลงหน้า'), plus, $t('กายวิภาค ชีวะ')]] : []),
    [ADD, 'bAdd', 'plus', $t('รูปพื้นหลังของหน้า'), $t('ใช้รูปของคุณเองเป็นลายกระดาษ ปรับให้จางได้'), plus, $t('พื้นหลัง กระดาษ')],
    [ADD, 'bAdd', 'plus', $t('ของตกแต่ง'), $t('กรอบ ป้าย ไอคอน อิโมจิ และลายไทย'), plus, $t('สติกเกอร์')],
    [ADD, 'bAdd', 'mine', $t('พิมพ์หรือพูดเป็นลายมือ'), $t('พิมพ์หรือพูด แล้วแอพเขียนออกมาเป็นลายมือของคุณเอง'), plus, $t('ลายมือ พูด')],
    [ADD, 'bAdd', 'plus', $t('แปะกระดาษโน้ต'), $t('แปะโน้ตสีๆ แล้วเขียนทับได้ ย้ายไปไหนตัวหนังสือไปด้วย'), plus],
    [ADD, 'bAdd', 'pdf', $t('นำเข้า PDF หรือรูปเป็นหน้าใหม่'), $t('เปิดชีตเรียนหรือสไลด์ แล้วเขียนทับได้เลย'), plus, $t('ชีต สไลด์')],
    [ADD, 'bAdd', 'plus', $t('แม่แบบและกระดาษ'), $t('เปลี่ยนลายเส้น สีกระดาษ หรือใช้แม่แบบตาราง แผนงาน และแม่แบบของคุณ'), plus, $t('เส้นบรรทัด ตาราง')],
    [ADD, 'bRec', 'mic', $t('เสียงคู่กับโน้ต'), $t('อัดเสียงอาจารย์ไปพร้อมกับจด แตะตรงที่เขียนเพื่อฟังตอนนั้น'), '', $t('อัดเสียง')],
    [PAGE, 'bNext', 'next', $t('หน้าถัดไป'), $t('กดลูกศรหรือปัดด้วยนิ้ว ถ้าเป็นหน้าสุดท้ายจะได้หน้าใหม่'), '', $t('เพิ่มหน้า')],
    [PAGE, 'bPages', 'grid', $t('หน้าทั้งหมด'), $t('ดูทุกหน้าเป็นภาพเล็ก ย้าย ทำสำเนา หรือลบหน้า')],
    [PAGE, 'bShelf', 'prev', $t('คลังสมุด'), $t('กลับไปดูสมุดทุกเล่ม สร้างเล่มใหม่ จัดโฟลเดอร์ และค้นหา')],
    [PAGE, 'bRef', 'split', $t('เปิดสมุดอีกเล่มเทียบ'), $t('ดูอีกเล่มข้างๆ ไปพร้อมกับเขียน')],
    [PAGE, 'bRead', 'read', $t('โหมดอ่าน'), $t('เลื่อนอ่านได้โดยไม่เผลอเขียนโดน')],
    [PAGE, '', 'find', $t('ซูมและเลื่อน'), $t('ใช้สองนิ้วกางเพื่อซูม ลากเพื่อเลื่อน'), '', $t('ขยาย')],
    [MORE, 'bCloud', 'cloudup', $t('ซิงก์ข้ามเครื่อง'), $t('ให้สมุดชุดเดียวกันอยู่ทุกเครื่องของคุณ')],
    [MORE, 'bMore', 'more', $t('ส่งออก PDF และรูป'), $t('ส่งงานหรือพิมพ์ เก็บเป็น PDF หรือรูปได้'), dots, $t('ส่งงาน พิมพ์ แชร์')],
    [MORE, 'bMore', 'more', $t('ตั้งค่า'), $t('เขียนด้วยนิ้ว เสียงปากกา ภาษา และหมึกวาว'), dots, $t('เสียง นิ้ว ภาษา')]
  ];
  const at = id => LIST.find(l => l[1] === id && !l[5]);

  /* ---------- ชี้ปุ่ม ---------- */
  let spot = null; function off() { if (!spot) return; clearTimeout(spot.t); removeEventListener('resize', spot.f); spot.ring.remove(); if (spot.card) spot.card.remove(); spot = null; }
  // วางการ์ดใกล้ปุ่มโดยไม่บังปุ่มและไม่ล้นจอ
  function near(card, r) { const w = card.offsetWidth, h = card.offsetHeight, W = innerWidth, H = innerHeight, below = r.bottom + h + 20 < H || r.top < H / 2; card.style.left = Math.max(10, Math.min(W - w - 10, r.left + r.width / 2 - w / 2)) + 'px'; card.style.top = Math.max(10, Math.min(H - h - 10, below ? r.bottom + 14 : r.top - h - 14)) + 'px'; }
  function point(t, card) { off(); const ring = el('div', 'tring'), f = () => { const r = t.getBoundingClientRect(); Object.assign(ring.style, { left: r.left - 5 + 'px', top: r.top - 5 + 'px', width: r.width + 10 + 'px', height: r.height + 10 + 'px' }); if (card) near(card, r); }; document.body.append(ring); if (card) document.body.append(card); t.scrollIntoView && t.closest('#tray') && t.scrollIntoView({ block: 'nearest', inline: 'center' }); spot = { ring, card, f, t: 0 }; f(); addEventListener('resize', f); return spot; }
  const shown = id => { const t = id && $(id); return t && t.getBoundingClientRect().width > 4 ? t : null; };

  /* ---------- 1 ทัวร์ ---------- */
  const STEPS = () => [['tray', $t('เลือกปากกาแล้วเขียนได้เลย'), $t('แต่ละแท่งให้เส้นไม่เหมือนกัน แตะแท่งเดิมซ้ำเพื่อปรับขนาดและน้ำหนัก')], ['opts', $t('สีและขนาดเส้น'), $t('แตะสีที่ชอบ หรือวงกลมสีรุ้งเพื่อผสมสีเอง')], ['bUndo', $t('เขียนผิดก็ถอยได้'), $t('ปุ่มนี้ย้อนทีละขั้น หรือใช้ปากกาขีดฆ่าไปมาทับคำเพื่อลบ')], ['bAdd', $t('อยากใส่อะไรเพิ่ม กดบวก'), app.studyPics ? $t('รูป ภาพประกอบการเรียน พื้นหลัง ของตกแต่ง PDF และพิมพ์ให้เป็นลายมือคุณ') : $t('รูป พื้นหลัง ของตกแต่ง PDF และพิมพ์ให้เป็นลายมือคุณ')], ['bNext', $t('ไปหน้าถัดไป'), $t('กดลูกศรหรือปัดด้วยนิ้ว ถ้าสุดเล่มแล้วจะได้หน้าใหม่เอง')], ['bMore', $t('จำไม่ได้ว่าปุ่มไหนทำอะไร'), $t('กดสามจุด แล้วเลือก คู่มือปุ่ม ค้นหาได้ทุกอย่าง')]];
  let touring = null; function stop() { if (!touring) return; const then = touring; touring = null; off(); try { localStorage.muekTour = '1'; } catch (e) {} removeEventListener('keydown', esc, true); then(); }
  const esc = e => { if (e.key === 'Escape') { e.stopPropagation(); stop(); } };
  function start() {
    stop(); app.closePop(); app.write(); return new Promise(done => { touring = done; addEventListener('keydown', esc, true); const S = STEPS().filter(s => shown(s[0])); let i = 0; if (!S.length) return stop();
      const show = () => { const [id, h, p] = S[i], c = el('section', 'tcard'), a = el('div', 'acts'), no = el('button', 'tb', $t('ข้าม')), go = el('button', 'tb go', i === S.length - 1 ? $t('เริ่มใช้เลย') : $t('ต่อไป')); c.setAttribute('role', 'dialog'); c.ariaLabel = h; no.type = go.type = 'button'; no.id = 'tNo'; go.id = 'tGo'; no.onclick = stop; go.onclick = () => { if (++i >= S.length) stop(); else show(); }; const d = el('span', 'tdots'); S.forEach((_, k) => d.append(el('i', k === i ? 'on' : ''))); a.append(d); if (i < S.length - 1) a.append(no); a.append(go); c.append(el('b', '', h), el('p', '', p), a); point($(id), c); go.focus({ preventScroll: true }); }; show(); });
  }
  const fresh = () => { try { return !localStorage.muekTour; } catch (e) { return false; } };

  /* ---------- 2 คำอธิบายตอนใช้ครั้งแรก ---------- */
  let tip = null; function hush() { if (tip) { clearTimeout(tip.t); tip.w.remove(); tip = null; } }
  function first(id) { if (touring || asking || seen[id]) return; const l = at(id); if (!l) return; seen[id] = 1; savePrefs(); hush(); const w = el('div', 'ttip'), r = $('dock').getBoundingClientRect(); w.setAttribute('role', 'status'); w.append(el('b', '', l[3]), el('span', '', l[4])); document.body.append(w); w.style.top = r.top < innerHeight / 2 ? r.bottom + 10 + 'px' : 'auto'; w.style.bottom = r.top < innerHeight / 2 ? 'auto' : innerHeight - r.top + 10 + 'px'; tip = { w, t: setTimeout(hush, 6500) }; }
  $('stage').addEventListener('pointerdown', hush, true);

  /* ---------- 4 แตะถาม ---------- */
  let asking = null; const LOOK = '#top button,#dock button,#case button,#nav button,#bPrev,#bNext';
  function ask() {
    leave(); app.closePop(); app.write(); const bar = el('div', 'task'), x = el('button', 'tb go', $t('เสร็จ')); x.type = 'button'; x.id = 'askX'; x.onclick = leave; bar.append(el('span', '', $t('แตะปุ่มที่อยากรู้')), x); document.body.append(bar); const dk = $('dock').getBoundingClientRect(); if (dk.top > innerHeight / 2) bar.style.bottom = innerHeight - dk.top + 12 + 'px';   // แถบเครื่องมืออยู่ล่าง อย่าบังปุ่ม
    document.body.classList.add('asking'); const dim = [...document.querySelectorAll(LOOK)].filter(b => b.disabled); dim.forEach(b => b.disabled = false);   // ปุ่มที่ปิดอยู่ไม่ส่งการแตะมาให้
    const on = e => { if (bar.contains(e.target)) return; e.preventDefault(); e.stopPropagation(); if (e.type !== 'click') return; const b = e.target.closest && e.target.closest(LOOK); if (!b) return off(); const l = at(b.id), c = el('section', 'tcard'); c.append(el('b', '', l ? l[3] : b.ariaLabel || b.title || b.textContent)); if (l) c.append(el('p', '', l[4])); if (b.id === 'bAdd' || b.id === 'bMore') { const k = LIST.filter(q => q[1] === b.id && q[5]); c.firstChild.textContent = b.title; const p = c.querySelector('p') || c.appendChild(el('p')); p.textContent = $t('ข้างในมี ') + k.map(q => q[3]).join(', '); } point(b, c); };
    for (const k of ['pointerdown', 'pointerup', 'click', 'contextmenu']) addEventListener(k, on, true); const key = e => { if (e.key === 'Escape') { e.stopPropagation(); leave(); } }; addEventListener('keydown', key, true); asking = () => { for (const k of ['pointerdown', 'pointerup', 'click', 'contextmenu']) removeEventListener(k, on, true); removeEventListener('keydown', key, true); bar.remove(); dim.forEach(b => b.disabled = true); document.body.classList.remove('asking'); off(); };
  }
  function leave() { if (asking) { const f = asking; asking = null; f(); } }

  /* ---------- 3 คู่มือ ---------- */
  let dlg = null; function shut() { if (!dlg) return; removeEventListener('keydown', dlg.key, true); dlg.w.remove(); dlg = null; }
  const flat = s => s.toLowerCase().replace(/\s+/g, '');
  function lead(l) { shut(); app.write(); const t = shown(l[1]); if (!t) return; const c = el('section', 'tcard'); c.append(el('b', '', l[3]), el('p', '', l[5] ? $t`กด ${l[5]} แล้วเลือก ${l[3]}` : l[4])); const s = point(t, c); s.t = setTimeout(off, 6000); setTimeout(() => addEventListener('pointerdown', off, { capture: true, once: true }), 50); }
  function open() {
    shut(); off(); app.closePop(); const w = el('div', 'dim'), box = el('div', 'box dc gd'), top = el('div', 'dct'), q = el('input', 'in'), row = el('div', 'g'), ul = el('div', 'gdl'), x = el('button', 'ib'), a = el('button', 'tb', $t('แตะถามบนจอ')), t = el('button', 'tb', $t('ดูทัวร์แนะนำอีกครั้ง')); w.id = 'gd'; box.setAttribute('role', 'dialog'); box.ariaModal = 'true'; box.ariaLabel = $t('คู่มือปุ่ม'); box.tabIndex = -1; x.append(svgI('close')); x.ariaLabel = $t('ปิด'); x.id = 'gdX'; x.onclick = shut; q.type = 'search'; q.id = 'gdQ'; q.placeholder = $t('อยากทำอะไร เช่น ลบ อัดเสียง ใส่รูป'); q.ariaLabel = $t('ค้นหาในคู่มือ'); q.maxLength = 40; q.autocomplete = 'off'; a.type = t.type = 'button'; a.id = 'gdA'; t.id = 'gdT'; a.onclick = () => { shut(); ask(); }; t.onclick = () => { shut(); start(); };
    top.append(el('h2', '', $t('คู่มือปุ่ม')), x); row.append(a, t); box.append(top, q, row, ul); w.append(box); document.body.append(w); w.onclick = e => { if (e.target === w) shut(); }; const key = e => { e.stopPropagation(); if (e.key === 'Escape') shut(); }; addEventListener('keydown', key, true); dlg = { w, key };
    const paint = () => { const v = flat(q.value), l = LIST.filter(o => !v || flat([o[3], o[4], o[6] || ''].join(' ')).includes(v)); let g = ''; ul.replaceChildren(); for (const o of l) { if (o[0] !== g) ul.append(el('h3', '', g = o[0])); const can = shown(o[1]), b = el(can ? 'button' : 'div', 'gdi'), d = el('div'); if (can) { b.type = 'button'; b.onclick = () => lead(o); } d.append(el('b', '', o[3]), el('span', '', o[4])); if (o[5]) d.append(el('small', '', $t`อยู่ใน${o[5]}`)); b.append(svgI(o[2]), d); ul.append(b); } if (!l.length) ul.append(el('p', 'dcn', $t('ไม่พบ ลองคำสั้นๆ เช่น รูป สี เสียง'))); ul.scrollTop = 0; };
    q.oninput = paint; paint(); (matchMedia('(pointer:fine)').matches ? q : box).focus({ preventScroll: true });
  }
  return { open, start, fresh, first, ask, leave, stop, shut, hush, LIST, get on() { return !!touring; }, get asking() { return !!asking; } };
}
