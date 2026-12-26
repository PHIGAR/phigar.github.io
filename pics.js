'use strict';
/* รูปและโน้ตแปะบนหน้ากระดาษ
   - บนหน้าเก็บแค่ตำแหน่ง {id, im, x, y, w, h, a, st, z, u} โดย x y คือจุดกึ่งกลาง ตัวไฟล์รูปอยู่ในฐานข้อมูล muek-pics
   - ทุกอย่างบนหน้ามีชั้น z: รูปที่มี ov ปิดหมึก ข้อความ และเทปที่ชั้นต่ำกว่า สิ่งที่เขียนหลังแปะจะได้ชั้นเท่ากับรูปบนสุดจึงอยู่บนรูป
     รูปที่แปะก่อนมีระบบนี้ไม่มี ov หมึกทุกเส้นจึงยังอยู่บนรูปเหมือนเดิม
   - หน้าที่มีหลายเลเยอร์ (layers.js) เลขเลเยอร์อยู่ใน z ด้วย ที่นี่จึงเทียบลำดับผ่าน Lay.eff เสมอ
   - im ที่ขึ้นต้นด้วย n คือกระดาษโน้ต ขึ้นต้นด้วย d- คือของตกแต่ง (deco.js) วาดเองทั้งคู่ ไม่มีไฟล์ (noFile) */
const NOTES = ['#ffe97a', '#ffc4d6', '#bfe6ff', '#c9efc0', 'scrap'], FRAMES = [$t('เรียบ'), $t('โพลารอยด์'), $t('ติดเทป'), $t('สติกเกอร์'), $t('ขอบฉีก')];
const isNote = o => /^n\d$/.test(o.im), noFile = o => isNote(o) || Deco.is(o.im);
function makePics(app) {
  const { PW, PH } = app, bits = new Map(), meta = new Map(), busy = new Map(), clear = new Set(); let db = null;
  const run = (mode, f) => new Promise((r, j) => { const t = db.transaction('imgs', mode), q = f(t.objectStore('imgs')); t.oncomplete = () => r(q && q.result); t.onerror = t.onabort = () => j(t.error); });
  const boot = () => new Promise(r => { try { const q = indexedDB.open('muek-pics', 1); q.onupgradeneeded = () => q.result.createObjectStore('imgs', { keyPath: 'id' }); q.onsuccess = () => { db = q.result; r(); }; q.onerror = () => r(); } catch (e) { r(); } });
  async function rec(im) { let v = meta.get(im); if (!v && db) { v = await run('readonly', s => s.get(im)).catch(() => null); } return v || null; }
  async function save(v) { if (db) { await run('readwrite', s => s.put(v)); meta.delete(v.id); } else meta.set(v.id, v); }

  // ย่อรูปใหญ่ให้พอดีหน้ากระดาษ รูปพื้นใสเก็บเป็น PNG นอกนั้นเป็น JPEG
  async function add(file, max = 1600) {
    const b = await createImageBitmap(file), k = Math.min(1, max / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(b.width * k)); c.height = Math.max(1, Math.round(b.height * k)); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(b, 0, 0, c.width, c.height); b.close();
    let holes = false; if (!/jpe?g/.test(file.type)) { const d = x.getImageData(0, 0, c.width, c.height).data; for (let i = 3; i < d.length; i += 28) if (d[i] < 250) { holes = true; break; } }
    const blob = await new Promise(r => c.toBlob(r, holes ? 'image/png' : 'image/jpeg', .87)), id = app.uid(); if (holes) clear.add(id); await save({ id, b: blob }); bits.set(id, await createImageBitmap(blob)); return { im: id, w: c.width, h: c.height };
  }
  const want = p => (p.pics || []).filter(o => !noFile(o) && !bits.has(o.im));
  // โหลดรูปของหน้านี้จากในเครื่อง ที่ยังไม่มีค่อยขอจากที่ซิงก์ไว้เบื้องหลัง
  async function load(p) {
    await Deco.ready(p.pics || []); let got = false; for (const o of p.pics || []) if (bits.has(o.im)) { const b = bits.get(o.im); bits.delete(o.im); bits.set(o.im, b); }
    for (const o of want(p)) { const v = await rec(o.im); if (v && v.b) { const b = await createImageBitmap(v.b).catch(() => null); if (b) { bits.set(o.im, b); if (/png|webp/.test(v.b.type)) clear.add(o.im); got = true; } } else if (o.u) fetchPic(o, p); }
    if (bits.size > 14) { const keep = new Set([...(p.pics || []), ...app.page().pics].map(o => o.im)); for (const k of [...bits.keys()]) { if (bits.size <= 14) break; if (!keep.has(k)) bits.delete(k); } } return got;
  }
  function fetchPic(o, p) {
    if (busy.has(o.im) || !/^[\w-]{8,80}$/.test(o.u)) return; const j = (async () => { const b = await app.getBlob(o.u); await save({ id: o.im, b, u: o.u }); if (/png|webp/.test(b.type)) clear.add(o.im); bits.set(o.im, await createImageBitmap(b)); app.ready(p); })();
    busy.set(o.im, j); j.catch(e => console.warn('pic', e.message)).finally(() => setTimeout(() => busy.delete(o.im), bits.has(o.im) ? 0 : 20000));
  }

  /* ---------- วาด ---------- */
  const pad = o => { const m = Math.min(o.w, o.h); return noFile(o) ? [0, 0, 0, 0] : [[0, 0, 0, 0], [m * .06, m * .06, m * .06, m * .22], [m * .03, m * .03 + 8, m * .03, m * .03], [m * .035 + 3, m * .035 + 3, m * .035 + 3, m * .035 + 3], [6, 6, 6, 6]][o.st] || [0, 0, 0, 0]; };
  const corners = o => rim(o, pad(o));
  function rim(o, [l, t, r, b]) { const c = Math.cos(o.a), s = Math.sin(o.a); return [[-o.w / 2 - l, -o.h / 2 - t], [o.w / 2 + r, -o.h / 2 - t], [o.w / 2 + r, o.h / 2 + b], [-o.w / 2 - l, o.h / 2 + b]].map(([x, y]) => [o.x + x * c - y * s, o.y + x * s + y * c]); }
  // ส่วนที่ปิดข้อความพิมพ์ข้างใต้
  const edge = o => { const q = Deco.is(o.im) && Deco.hole(o.im, o.w, o.h); return rim(o, q ? q.map(v => -v) : pad(o)); };
  function hit(o, x, y, near = 12) { const [l, t, r, b] = pad(o), c = Math.cos(o.a), s = Math.sin(o.a), dx = x - o.x, dy = y - o.y, u = dx * c + dy * s, v = -dx * s + dy * c; return u > -o.w / 2 - l && u < o.w / 2 + r && v > -o.h / 2 - t && v < o.h / 2 + b && (!Deco.is(o.im) || Deco.on(o.im, u, v, o.w, o.h, near)); }
  function rough(id, w, h, out) { let s = 7; for (const c of id) s = (s * 31 + c.charCodeAt(0)) % 2147483647; const R = () => (s = s * 16807 % 2147483647) / 2147483647, p = new Path2D(), N = 30, j = Math.min(w, h) * .018 + 1.5; let first = true; const go = (x, y) => { p[first ? 'moveTo' : 'lineTo'](x, y); first = false; };
    for (const [x0, y0, x1, y1, nx, ny] of [[0, 0, 1, 0, 0, 1], [1, 0, 1, 1, -1, 0], [1, 1, 0, 1, 0, -1], [0, 1, 0, 0, 1, 0]]) for (let i = 0; i < N; i++) { const u = i / N, d = R() * j + (i % 5 ? 0 : R() * j * .6) - out; go((x0 + (x1 - x0) * u - .5) * w + nx * d, (y0 + (y1 - y0) * u - .5) * h + ny * d); } p.closePath(); return p; }
  function draw(g, o, K, flat0) {
    const { w, h } = o, m = Math.min(w, h), b = bits.get(o.im), sh = (bl, y, a) => { if (flat0) return; g.shadowColor = `rgba(20,20,30,${a})`; g.shadowBlur = bl * K; g.shadowOffsetX = 0; g.shadowOffsetY = y * K; }, flat = () => { g.shadowColor = 'transparent'; g.shadowBlur = g.shadowOffsetY = 0; };
    g.save(); g.translate(o.x, o.y); g.rotate(o.a); g.imageSmoothingQuality = 'high';
    if (isNote(o)) { const c = NOTES[+o.im[1]] || NOTES[0];
      if (c === 'scrap') { const p = rough(o.id, w, h, 0); sh(9, 3, .3); g.fillStyle = '#fbf8ef'; g.fill(p); flat(); g.save(); g.clip(p); g.fillStyle = '#9fc0e4'; for (let y = -h / 2 + 44; y < h / 2; y += 34) g.fillRect(-w / 2, y, w, 1.3); g.fillStyle = '#e79aa5'; g.fillRect(-w / 2 + Math.min(46, w * .16), -h / 2, 1.5, h); g.restore(); }
      else { const x = w / 2, y = h / 2, cu = m * .035; g.save(); sh(13, 7, .34); g.fillStyle = c; g.beginPath(); g.moveTo(-x * .95, -y * .5); g.lineTo(x * .95, -y * .5); g.lineTo(x * .97, y - cu); g.lineTo(-x * .97, y - cu); g.fill(); g.restore();
        const p = new Path2D(); p.moveTo(-x, -y); p.lineTo(x, -y); p.quadraticCurveTo(x * 1.004, y * .5, x - cu * .3, y - cu * .2); p.quadraticCurveTo(0, y + cu * .5, -x + cu * .2, y); p.quadraticCurveTo(-x * 1.002, y * .4, -x, -y); g.fillStyle = c; g.fill(p); const q = g.createLinearGradient(0, -y, 0, y); q.addColorStop(0, 'rgba(90,60,0,.10)'); q.addColorStop(.16, 'rgba(90,60,0,.045)'); q.addColorStop(.2, 'rgba(255,255,255,0)'); q.addColorStop(.72, 'rgba(255,255,255,.10)'); q.addColorStop(1, 'rgba(255,255,255,.34)'); g.fillStyle = q; g.fill(p); } g.restore(); return; }
    if (Deco.is(o.im)) { Deco.draw(g, o.im, w, h, K, flat0); g.restore(); return; }
    if (!b) { g.fillStyle = 'rgba(130,130,145,.14)'; g.strokeStyle = 'rgba(110,110,125,.6)'; g.lineWidth = 2; g.setLineDash([9, 7]); g.fillRect(-w / 2, -h / 2, w, h); g.strokeRect(-w / 2, -h / 2, w, h); g.setLineDash([]); g.fillStyle = 'rgba(90,90,105,.95)'; g.font = '400 20px Anuphan, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText($t('กำลังรอรูป'), 0, 0, w - 10); g.restore(); return; }
    const img = () => g.drawImage(b, -w / 2, -h / 2, w, h), [l, t, r, d] = pad(o);
    if (o.st === 1) { sh(15, 6, .34); g.fillStyle = '#fdfcf9'; g.beginPath(); g.roundRect(-w / 2 - l, -h / 2 - t, w + l + r, h + t + d, 3); g.fill(); flat(); g.fillStyle = '#e9e7e1'; g.fillRect(-w / 2, -h / 2, w, h); img(); g.strokeStyle = 'rgba(0,0,0,.16)'; g.lineWidth = 1; g.strokeRect(-w / 2, -h / 2, w, h); }
    else if (o.st === 2) { sh(9, 4, .3); g.fillStyle = '#fff'; g.fillRect(-w / 2 - l, -h / 2 - r, w + l + r, h + r + d); flat(); img(); for (const [s, c] of [[-1, '#f6b9c4'], [1, '#bddaf8']]) { g.save(); g.translate(s * w / 2, -h / 2); g.rotate(s * .72); const L = clampN(m * .34, 44, 130), T = L * .3; g.globalAlpha = .82; g.fillStyle = c; sh(3, 1, .25); g.beginPath(); for (let i = 0; i <= 8; i++) g.lineTo(-L / 2 + (i % 2 ? 2.5 : 0), -T / 2 + T * i / 8); for (let i = 8; i >= 0; i--) g.lineTo(L / 2 - (i % 2 ? 2.5 : 0), -T / 2 + T * i / 8); g.fill(); flat(); g.globalAlpha = .3; g.fillStyle = '#fff'; g.fillRect(-L / 2 + 3, -T * .3, L - 6, T * .16); g.fillRect(-L / 2 + 3, T * .16, L - 6, T * .16); g.restore(); } }
    else if (o.st === 3) { const s = Math.min(2, 900 / Math.max(w, h)), R = l * s, c = document.createElement('canvas'); c.width = Math.ceil((w + l * 2) * s); c.height = Math.ceil((h + l * 2) * s); const q = c.getContext('2d'); for (let i = 0; i < 28; i++) q.drawImage(b, R + Math.cos(i / 28 * 6.2832) * R * .96, R + Math.sin(i / 28 * 6.2832) * R * .96, w * s, h * s); q.globalCompositeOperation = 'source-in'; q.fillStyle = '#fff'; q.fillRect(0, 0, c.width, c.height); sh(6, 2.5, .38); g.drawImage(c, -w / 2 - l, -h / 2 - l, w + l * 2, h + l * 2); flat(); img(); }
    else if (o.st === 4) { sh(8, 3, .32); g.fillStyle = '#fff'; g.fill(rough(o.id + 'b', w, h, 5)); flat(); g.save(); g.clip(rough(o.id, w, h, 0)); img(); g.restore(); }
    else img(); g.restore();
  }
  const clampN = (v, a, b) => Math.max(a, Math.min(b, v)), order = (l, p = app.page()) => l.filter(o => !o.bk).sort((a, b) => Lay.eff(p, a.z) - Lay.eff(p, b.z) || (a.id < b.id ? -1 : 1));
  // tx = ข้อความพิมพ์ที่มีหมึกจากเลเยอร์บนทับอยู่ วาดลงพื้นหลังแทนการลอยอยู่บนสุด หมึกจึงทับมันได้จริง
  function all(g, p, K, skip, tx) {
    const l = order(p.pics || [], p).filter(o => !skip || !skip.has(o)); if (!Lay.has(p)) { for (const o of l) draw(g, o, K); return; }
    p.layers.forEach((y, r) => { const at = o => Lay.rank(p, o.z) === r, a = l.filter(at), t = [...tx || []].filter(at); if (y.off || !a.length && !t.length) return; Lay.fade(g, Lay.alpha(y), q => { for (const o of a) draw(q, o, K); for (const o of t) app.text(q, o, p); }); });
  }
  // รูปพื้นหลังที่ผู้ใช้ใส่เอง (back.js) อยู่ล่างสุดเสมอ
  function back(g, p) {
    const l = Back.of(p); if (!l.length) return false; for (const o of l) { const b = bits.get(o.im); g.save(); if (!b) { g.fillStyle = 'rgba(130,130,145,.1)'; g.fillRect(0, 0, PW, PH); g.restore(); continue; } g.imageSmoothingQuality = 'high'; g.globalAlpha = o.bk / 100;
      if (o.bt) { const w = Math.max(20, o.w), h = Math.max(20, o.h), c = document.createElement('canvas'), k = Math.min(1, 2 * w / b.width); c.width = Math.max(1, Math.round(b.width * k)); c.height = Math.max(1, Math.round(b.height * k)); const q = c.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(b, 0, 0, c.width, c.height); const t = g.createPattern(c, 'repeat'); t.setTransform(new DOMMatrix([w / c.width, 0, 0, h / c.height, 0, 0])); g.fillStyle = t; g.fillRect(0, 0, PW, PH); }
      else { g.translate(o.x, o.y); g.rotate(o.a || 0); g.drawImage(b, -o.w / 2, -o.h / 2, o.w, o.h); } g.restore(); } return true;
  }
  // พื้นหลังของหน้า: รูปพื้นหลัง แล้ว PDF ถ้ามี แล้วเส้นบรรทัดหรือแม่แบบ แล้ววางรูปทับ
  function compose(p, skip, bare, tx) {   // bare = ไม่เอาลายของแม่แบบ
    const bk = !bare && Back.of(p).length, l = Back.rest(p).filter(o => !skip || !skip.has(o)), t = !bare && !p.bmp && app.tpl && app.tpl(p); if (!bk && !l.length && !t && !(tx && tx.size)) return p.bmp || null;
    const c = document.createElement('canvas'), K = 2; c.width = PW * K; c.height = PH * K; const g = c.getContext('2d'); g.scale(K, K); if (bk) back(g, p); if (p.bmp) { if (bk) g.globalCompositeOperation = 'multiply'; g.drawImage(p.bmp, 0, 0, PW, PH); g.globalCompositeOperation = 'source-over'; } if (bk && !p.bmp) app.rule(g, p); if (t) t(g); all(g, p, K, skip, tx); return c;
  }
  /* ---------- ชั้น ---------- */
  const solid = o => Deco.is(o.im) ? !!Deco.hole(o.im, o.w, o.h) : isNote(o) || o.st === 1 || o.st === 2 || o.st !== 3 && !clear.has(o.im);
  // รูปในเลเยอร์บนปิดเลเยอร์ล่างเสมอ แม้เป็นรูปรุ่นเก่าที่ไม่มี ov (แต่หมึกในเลเยอร์เดียวกันยังอยู่บนมันเหมือนเดิม)
  const cz = (p, o) => o.ov || !Lay.has(p) ? o.z || 0 : Math.min(o.z || 0, Lay.z(Lay.slot(o.z), 0));
  const covers = (p, skip) => { const l = (p.pics || []).filter(o => !o.bk && !Deco.soft(o.im) && (o.ov || Lay.rank(p, o.z)) && Lay.seen(p, o.z) && !(skip && skip.has(o))); return Lay.has(p) ? l.sort((a, b) => Lay.eff(p, cz(p, a)) - Lay.eff(p, cz(p, b)) || (a.id < b.id ? -1 : 1)) : order(l, p); };
  // แผนที่ปิดหมึกสำหรับ GPU: ชิ้นที่ n จากล่างวาดด้วยความสว่าง n
  function coverMap(p, skip) {
    const l = covers(p, skip); if (!l.length) return null; const K = 1.5, c = document.createElement('canvas'); c.width = PW * K; c.height = PH * K; const g = c.getContext('2d', { alpha: false }); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); g.scale(K, K);
    const R = l.map(o => Lay.rank(p, o.z)), al = l.map(o => Lay.alpha(Lay.at(p, o.z))), dim = al.some(a => a < 1);
    l.forEach((o, i) => { const v = Math.min(64, i + 1), [a, b, d, e] = pad(o), m = 8, W = o.w + a + d + m * 2, H = o.h + b + e + m * 2, k = Math.min(K, 1600 / Math.max(W, H)), t = document.createElement('canvas'); t.width = Math.ceil(W * k); t.height = Math.ceil(H * k); const q = t.getContext('2d'); q.scale(k, k); draw(q, { ...o, x: o.w / 2 + a + m, y: o.h / 2 + b + m, a: 0 }, k, true); q.setTransform(1, 0, 0, 1, 0, 0); if (Deco.is(o.im)) { q.drawImage(t, 0, 0); q.drawImage(t, 0, 0); } q.globalCompositeOperation = 'source-in';
      const put = (c, op) => { q.fillStyle = c; q.fillRect(0, 0, t.width, t.height); g.save(); if (op) g.globalCompositeOperation = op; g.translate(o.x, o.y); g.rotate(o.a); g.drawImage(t, -o.w / 2 - a - m, -o.h / 2 - b - m, W, H); g.restore(); };
      if (al[i] < 1) { put('rgb(0,0,255)', 'multiply'); put(`rgb(${v},${Math.round(al[i] * 255)},0)`, 'lighter'); } else put(`rgb(${v},${v},${v})`); });   // รูปจาง: จำชิ้นทึบที่อยู่ข้างใต้ไว้ในช่องน้ำเงิน
    return { c, z: l.map(o => Lay.gz(p, cz(p, o))), ...(dim ? { f: [...new Set(R.filter((_, i) => al[i] < 1))], n: p.layers.map((_, r) => R.filter(q => q <= r).length) } : {}) };
  }
  // ภาพรวมของรูปที่กำลังยกลาก
  function liftMap(l, max = 2048) {
    const C = l.flatMap(corners), e = 40, x0 = Math.min(...C.map(p => p[0])) - e, y0 = Math.min(...C.map(p => p[1])) - e, W = Math.max(...C.map(p => p[0])) + e - x0, H = Math.max(...C.map(p => p[1])) + e - y0, K = Math.min(2, max / Math.max(W, H)), c = document.createElement('canvas'); c.width = Math.ceil(W * K); c.height = Math.ceil(H * K);
    const g = c.getContext('2d'); g.scale(K, K); g.translate(-x0, -y0); const p = app.page(); if (!Lay.has(p)) for (const o of order(l)) draw(g, o, K); else p.layers.forEach((y, r) => { const a = order(l).filter(o => Lay.rank(p, o.z) === r); if (a.length && !y.off) Lay.fade(g, Lay.alpha(y), q => { for (const o of a) draw(q, o, K); }); }); return { c, box: [x0, y0, W, H] };
  }
  // รูปและข้อความในเลเยอร์ที่สูงกว่าเลเยอร์ r ต้องอยู่บนสิ่งที่กำลังลากในเลเยอร์นั้น
  function above(p, r, skip, tx) {
    if (!Lay.has(p)) return null; const up = o => Lay.rank(p, o.z) > r && Lay.seen(p, o.z); if (!Back.rest(p).some(o => up(o) && !skip.has(o)) && ![...tx || []].some(up)) return null;
    const K = 1.5, c = document.createElement('canvas'); c.width = PW * K; c.height = PH * K; const g = c.getContext('2d'); g.scale(K, K); all(g, { ...p, layers: p.layers.map((y, i) => i > r ? y : { ...y, off: 1 }) }, K, skip, tx); return c;
  }
  // ชั้นบนสุดที่ปิดจุดนี้ และจุดนี้ของสิ่งที่อยู่ชั้น z ถูกปิดหรือไม่
  // f = คิดเฉพาะรูปที่ผ่านตัวกรอง (เลเยอร์ที่กำลังเขียน)  ค่าที่คืนเป็นลำดับจริงตาม Lay.eff
  const coverAt = (p, x, y, f) => { let z = -1; for (const o of p.pics || []) if (o.ov && !Deco.soft(o.im) && (!f || f(o)) && Lay.eff(p, o.z) > z && hit(o, x, y, 0)) z = Lay.eff(p, o.z); return z; }, hidden = (p, x, y, z, f) => coverAt(p, x, y, f) > Lay.eff(p, z);
  // ช่องที่ต้องเจาะออกจากข้อความหรือเทปชั้น z
  const holes = (p, z, skip) => covers(p, skip).filter(o => Lay.eff(p, cz(p, o)) > Lay.eff(p, z) && solid(o) && Lay.alpha(Lay.at(p, o.z)) === 1).map(edge);
  // วาดเรียงชั้นบนผืนภาพธรรมดา ใช้กับภาพย่อ: ink(ต่ำสุด, สูงสุด) วาดสิ่งที่ชั้นอยู่ในช่วงนั้น
  function layers(g, p, K, ink) { let z = -1; for (const o of order(p.pics || [], p)) { if (o.ov && !Deco.soft(o.im)) { ink(z, o.z || 0); z = Math.max(z, o.z || 0); } draw(g, o, K); } ink(z, Infinity); }

  return {
    // เก็บรูปที่แต่งแล้วเป็นรูปใหม่ more = รูปก่อนแต่ง ค่าที่ตั้ง และหน้ากาก เก็บเฉพาะในเครื่องนี้
    rec, async keep(b, more) { const id = app.uid(), m = await createImageBitmap(b); if (/png|webp/.test(b.type)) clear.add(id); await save({ id, b, ...more }); bits.set(id, m); return id; },
    boot, add, load, back, size: im => bits.get(im), compose, all, corners, edge, hit, order, solid, covers, coverMap, liftMap, above, coverAt, hidden, holes, layers, missing: p => want(p).length, has: im => bits.has(im),
    // ซิงก์: หาที่อยู่ของรูปที่ส่งขึ้นไปแล้ว หรือส่งขึ้นไปตอนนี้
    own: async im => !!((await rec(im)) || {}).b,
    async upload(o, up, gone) { const v = await rec(o.im); if (!v) return null; if (!v.u || (gone && gone(v.u))) { v.u = await up(v.b); await save(v); } return v.u; },
    async blob(im) { const v = await rec(im); return v && v.b || null; }, async put(b, id) { if (await rec(id)) return; await save({ id, b }); if (/png|webp/.test(b.type)) clear.add(id); },
    async sweep(used) { for (const k of [...bits.keys()]) if (!used.has(k)) bits.delete(k); if (!db) return; for (const k of await run('readonly', s => s.getAllKeys())) if (!used.has(k)) await run('readwrite', s => s.delete(k)); }
  };
}
