'use strict';
/* รูปพื้นหลังของหน้า: ผู้ใช้เอารูปของตัวเองมาเป็นลายกระดาษ
   - เก็บเป็นรูปชิ้นหนึ่งใน page.pics ที่มี bk (ความเข้ม 5–100) และ bt (1 = ปูซ้ำ) จึงซิงก์ สำรอง และติดไปกับแม่แบบเหมือนรูปอื่น
   - อยู่ล่างสุดเสมอ ไม่ขึ้นกับเลเยอร์ เลือกหรือลบด้วยเครื่องมืออื่นไม่ได้ เส้นบรรทัดและแม่แบบของหน้าวาดทับรูป (pics.back) */
const Back = {
  is: o => !!o.bk, of: p => (p.pics || []).filter(o => o.bk), rest: p => (p.pics || []).filter(o => !o.bk),
  // ค่าที่รับจากอีกเครื่องหรือไฟล์สำรอง
  read: (bk, bt) => typeof bk === 'number' && bk > 0 ? { bk: Math.max(5, Math.min(100, Math.round(bk))), ...(bt ? { bt: 1 } : {}) } : {},
  // ขนาดและตำแหน่ง: fill เต็มหน้า (ส่วนเกินถูกตัด) , fit เห็นทั้งรูป , tile ปูซ้ำ
  fit(how, w, h, PW, PH) { const k = how === 'tile' ? 260 / Math.max(w, h) : Math[how === 'fit' ? 'min' : 'max'](PW / w, PH / h); return { x: PW / 2, y: PH / 2, w: Math.round(w * k), h: Math.round(h * k), a: 0, bt: how === 'tile' ? 1 : 0 }; },
  how(o, PW, PH) { if (o.bt) return 'tile'; if (o.a || Math.abs(o.x - PW / 2) > 1 || Math.abs(o.y - PH / 2) > 1) return ''; const a = Math.abs(o.w - PW) < 2, b = Math.abs(o.h - PH) < 2; return a && o.h >= PH - 2 || b && o.w >= PW - 2 ? 'fill' : a || b ? 'fit' : ''; }
};
function makeBack(app) {
  const { el, pop, H, li, toast, uid, PW, PH, pics } = app, cur = () => Back.of(app.page())[0]; let busy = 0;
  const make = (im, w, h, how = 'fill', bk = 100) => ({ id: uid(), im, st: 0, z: 0, bk, ...Back.fit(how, w, h, PW, PH) });
  function put(o) { app.mark(); const p = app.page(); p.pics = [...(o ? [o] : []), ...Back.rest(p)]; app.done(); }
  // เปลี่ยนค่าโดยได้รหัสใหม่ เครื่องที่ซิงก์อยู่จะไม่เอาค่าเดิมกลับมาปน
  const change = v => { const o = cur(); if (!o) return; const { u, ...q } = o; put({ ...q, ...(u ? { u } : {}), id: uid(), ...v }); };
  async function take(f) {
    const p = app.page(); toast($t('กำลังใส่พื้นหลัง')); let q; try { q = await pics.add(f, 2200); } catch (e) { console.warn('back', e); toast($t('เปิดรูปนี้ไม่ได้ ลองใช้ไฟล์ JPG หรือ PNG')); return null; }
    await app.calm(); if (app.page() !== p) { toast($t('เปลี่ยนหน้าไปก่อน จึงยังไม่ได้วางรูป')); return null; } const o = cur(); put(make(q.im, q.w, q.h, o && Back.how(o, PW, PH) || 'fill', o ? o.bk : 100)); toast($t('ใส่พื้นหลังแล้ว')); return true;
  }
  // รูปที่วางอยู่บนหน้า กลายเป็นพื้นหลัง  keep = อยู่ตรงที่วางไว้
  function from(o, keep) { const s = pics.size(o.im) || o, p = app.page(); app.mark(); const { u, x, y, w, h, a } = o, n = { ...make(o.im, s.width || s.w, s.height || s.h), ...(keep ? { x, y, w, h, a } : {}), ...(u ? { u } : {}) }; p.pics = [n, ...Back.rest(p).filter(q => q !== o)]; app.done(true); toast($t('เป็นพื้นหลังแล้ว แก้ได้จากปุ่มเพิ่ม')); }
  // กลับเป็นรูปธรรมดาเพื่อขยับเอง
  function free() { const o = cur(); if (!o) return; const { bk, bt, id, ...q } = o; app.loose({ ...q, id: uid(), z: app.low(), ov: undefined }); toast($t('ขยับหรือย่อขยายได้เลย เสร็จแล้วกด ทำเป็นพื้นหลัง')); }
  // แต่งรูปเสร็จ (photo.js) ใส่แทนที่เดิม
  function swap(o, q) { const how = Back.how(o, PW, PH), { u, ...r } = o; app.mark(); const p = app.page(); p.pics = p.pics.map(x => x === o ? { ...r, id: uid(), im: q.im, ...(how ? Back.fit(how, q.w, q.h, PW, PH) : { h: Math.round(o.w * q.h / q.w) }) } : x); app.done(); }
  // หน้าใหม่ได้พื้นหลังเดียวกับหน้าก่อน
  const copy = p => Back.of(p).map(o => ({ ...o, id: uid() }));

  function open(a) { app.closePop(); app.openPop(a, draw); }
  function draw() {
    pop.replaceChildren(); pop.classList.add('bkp'); H($t('รูปพื้นหลังของหน้า')); const o = cur(), pick = () => { app.closePop(); app.ask(); };
    if (!o) { const b = el('button', 'tb go', $t('เลือกรูปจากเครื่อง')); b.id = 'bkPick'; b.onclick = pick; pop.append(b, el('p', '', $t('ใช้รูปอะไรก็ได้เป็นพื้นกระดาษ แล้วเขียนทับได้ตามปกติ'))); return; }
    const g = el('div', 'g'), how = Back.how(o, PW, PH); for (const [k, n] of [['fill', $t('เต็มหน้า')], ['fit', $t('เห็นทั้งรูป')], ['tile', $t('ปูซ้ำ')]]) { const b = el('button', 'tb' + (how === k ? ' on' : ''), n); b.dataset.k = k; b.ariaPressed = how === k; b.onclick = () => { const s = pics.size(o.im) || { width: o.w, height: o.h }; change(Back.fit(k, s.width, s.height, PW, PH)); draw(); }; g.append(b); } pop.append(g);
    const range = (id, n, v, lo, hi, f) => { H(n); const i = el('input'); i.type = 'range'; i.id = id; i.ariaLabel = n; i.min = lo; i.max = hi; i.value = v; let first = true; i.oninput = () => { const c = cur(); if (!c) return; if (first) { app.mark(); first = false; } f(cur(), +i.value); if (!busy) busy = setTimeout(() => { busy = 0; app.done(); }, 40); }; i.onchange = () => { first = true; }; pop.append(i); };
    range('bkA', $t('ความเข้มของรูป'), o.bk, 5, 100, (c, v) => c.bk = v); if (o.bt) range('bkT', $t('ขนาดลาย'), Math.max(o.w, o.h), 60, 900, (c, v) => { const k = v / Math.max(c.w, c.h); c.w = Math.max(20, Math.round(c.w * k)); c.h = Math.max(20, Math.round(c.h * k)); });
    li($t('เปลี่ยนรูป'), '', pick).id = 'bkPick'; li($t('แต่งรูป'), $t('ครอปและปรับสี'), () => { app.closePop(); app.edit(cur()); }).id = 'bkEdit'; li($t('ขยับและย่อขยายเอง'), '', () => { app.closePop(); free(); }).id = 'bkFree';
    if (app.many()) li($t('ใช้กับทุกหน้าในเล่มนี้'), '', () => { app.closePop(); every(cur()); }).id = 'bkAll';
    li($t('เอาพื้นหลังออก'), '', () => { app.closePop(); put(null); }, true).id = 'bkOff'; if (app.many()) li($t('เอาออกจากทุกหน้า'), '', () => { app.closePop(); every(null); }, true).id = 'bkNone';
    pop.append(el('p', '', $t('เส้นบรรทัดยังอยู่บนรูป ถ้าไม่อยากเห็นให้เลือกกระดาษไม่มีเส้น หน้าใหม่ที่เพิ่มต่อจากหน้านี้จะได้พื้นหลังเดียวกัน')));
  }
  async function every(o) { const n = await app.each(p => { const had = Back.of(p); if (!o && !had.length) return false; p.pics = [...(o ? [{ ...o, id: uid() }] : []), ...Back.rest(p)]; return true; }); toast(o ? $t`ใส่พื้นหลังแล้ว ${n} หน้า` : $t`เอาพื้นหลังออกแล้ว ${n} หน้า`); }
  return { open, take, from, swap, copy, make, cur };
}
