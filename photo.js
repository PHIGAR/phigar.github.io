'use strict';
/* แต่งรูปที่วางบนหน้า: ครอป หมุน ปรับสี ฟิลเตอร์ ลบพื้นหลัง และลดขนาดไฟล์
   - ทำในเครื่องทั้งหมด ไม่ส่งรูปออกไปไหน
   - ได้รูปใหม่เสมอ รูปเดิมไม่ถูกเขียนทับ กดเลิกทำบนหน้าจึงได้รูปเดิมคืน
   - ในเครื่องที่แต่งจะเก็บรูปก่อนแต่งกับค่าที่ตั้งไว้คู่กัน เปิดแต่งซ้ำจึงเริ่มจากรูปเดิม ไม่เสียความคมสะสม
   - ลำดับ: รูปเดิม → หน้ากากพื้นหลัง → หมุน/กลับ/ครอป → สี → บีบอัด */
const Photo = (() => {
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), SIZE = [1600, 1100, 700, 420], Q = [.87, .82, .78, .72];
  const fresh = () => ({ r: 0, fx: 0, fy: 0, t: 0, c: [0, 0, 1, 1], b: 0, k: 0, s: 0, w: 0, d: 0, h: 0, o: 1, f: '', a: 1, z: 0 });
  const num = (v, a, b, d) => typeof v === 'number' && isFinite(v) ? clamp(v, a, b) : d;
  function clean(p) {
    const q = fresh(); if (!p || typeof p !== 'object') return q; q.r = (num(p.r, 0, 3, 0) | 0); q.fx = p.fx ? 1 : 0; q.fy = p.fy ? 1 : 0; q.t = num(p.t, -20, 20, 0); for (const k of ['b', 'k', 's', 'w', 'd']) q[k] = num(p[k], -1, 1, 0); q.h = num(p.h, 0, 1, 0); q.o = num(p.o, .05, 1, 1); q.a = num(p.a, 0, 1, 1); q.z = num(p.z, 0, 3, 0) | 0; q.f = typeof p.f === 'string' && Object.hasOwn(LOOK, p.f) ? p.f : '';
    if (Array.isArray(p.c) && p.c.length === 4) { const c = p.c.map((v, i) => num(v, 0, 1, i > 1 ? 1 : 0)); if (c[2] - c[0] > .01 && c[3] - c[1] > .01) q.c = c; } return q;
  }
  // ฟิลเตอร์ = ชุดค่าปรับสีสำเร็จรูป หรือวิธีวาดเฉพาะ (x)
  const LOOK = { mono: { s: -1 }, ink: { s: -1, k: .55, b: .08 }, doc: { x: 'doc' }, docbw: { x: 'docbw' }, vivid: { s: .4, k: .18 }, warm: { w: .5, b: .06, s: .08 }, cool: { w: -.45, s: -.05 }, soft: { s: -.22, k: -.32, b: .16, d: .2 }, film: { s: -.18, w: .22, k: -.18, m: 1 }, sepia: { x: 'sepia' }, draw: { x: 'draw' } };

  /* ---------- ตำแหน่ง ---------- */
  const dims = (P, w, h) => P.r % 2 ? [h, w] : [w, h];
  function matrix(P, w, h, k = 1) { const [W, H] = dims(P, w, h), t = P.t * Math.PI / 180, z = Math.cos(t) + Math.abs(Math.sin(t)) * Math.max(W / H, H / W); return new DOMMatrix().scale(k).translate(W / 2, H / 2).rotate(P.t).scale(z).scale(P.fx ? -1 : 1, P.fy ? -1 : 1).rotate(P.r * 90).translate(-w / 2, -h / 2); }
  const turn = P => { const [a, b, c, d] = P.c; return { ...P, r: (P.r + 1) % 4, fx: P.fy, fy: P.fx, c: [1 - d, a, 1 - b, c] }; };   // หมุนตามเข็ม 90°
  const flip = (P, v) => { const [a, b, c, d] = P.c; return v ? { ...P, fy: 1 - P.fy, t: -P.t, c: [a, 1 - d, c, 1 - b] } : { ...P, fx: 1 - P.fx, t: -P.t, c: [1 - c, b, 1 - a, d] }; };
  const outSize = (P, w, h) => { const [W, H] = dims(P, w, h); return [(P.c[2] - P.c[0]) * W, (P.c[3] - P.c[1]) * H]; };
  function place(img, w, h, P, max, full) {
    const [W, H] = dims(P, w, h), c = full ? [0, 0, 1, 1] : P.c, cw = (c[2] - c[0]) * W, ch = (c[3] - c[1]) * H, k = Math.min(1, max / Math.max(cw, ch)), o = document.createElement('canvas'); o.width = Math.max(1, Math.round(cw * k)); o.height = Math.max(1, Math.round(ch * k));
    const g = o.getContext('2d', { willReadFrequently: true }), m = matrix(P, w, h, k); g.imageSmoothingQuality = 'high'; g.setTransform(m.a, m.b, m.c, m.d, m.e - c[0] * W * k, m.f - c[1] * H * k); g.drawImage(img, 0, 0, w, h); g.setTransform(1, 0, 0, 1, 0, 0); return o;
  }

  /* ---------- สี ---------- */
  function blur1(src, w, h, r) {   // เบลอกล่องช่องเดียว
    const t = new Float32Array(src.length), o = new Float32Array(src.length), n = 2 * r + 1; for (let y = 0; y < h; y++) { let a = 0; const i = y * w; for (let x = -r; x <= r; x++) a += src[i + clamp(x, 0, w - 1)]; for (let x = 0; x < w; x++) { t[i + x] = a / n; a += src[i + Math.min(w - 1, x + r + 1)] - src[i + Math.max(0, x - r)]; } }
    for (let x = 0; x < w; x++) { let a = 0; for (let y = -r; y <= r; y++) a += t[clamp(y, 0, h - 1) * w + x]; for (let y = 0; y < h; y++) { o[y * w + x] = a / n; a += t[Math.min(h - 1, y + r + 1) * w + x] - t[Math.max(0, y - r) * w + x]; } } return o;
  }
  // สีของกระดาษรอบ ๆ แต่ละจุด: ส่วนที่สว่างสุดในละแวกนั้น ใช้หักเงาและแสงไม่เท่ากันออก
  function paper(cv) {
    const w = cv.width, h = cv.height, k = Math.min(1, 150 / Math.max(w, h)), W = Math.max(1, Math.round(w * k)), H = Math.max(1, Math.round(h * k)), s = document.createElement('canvas'); s.width = W; s.height = H; const g = s.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(cv, 0, 0, W, H); const m = g.getImageData(0, 0, W, H), d = m.data, R = 5;
    for (let c = 0; c < 3; c++) { let a = new Float32Array(W * H); for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3] < 128 ? 0 : d[i * 4 + c]; const t = new Float32Array(a.length), o = new Float32Array(a.length);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let v = 0; for (let j = Math.max(0, x - R); j <= Math.min(W - 1, x + R); j++) v = Math.max(v, a[y * W + j]); t[y * W + x] = v; } for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let v = 0; for (let j = Math.max(0, y - R); j <= Math.min(H - 1, y + R); j++) v = Math.max(v, t[j * W + x]); o[y * W + x] = v; }
      a = blur1(o, W, H, 4); for (let i = 0; i < a.length; i++) d[i * 4 + c] = a[i]; } for (let i = 3; i < d.length; i += 4) d[i] = 255;
    g.putImageData(m, 0, 0); const b = document.createElement('canvas'); b.width = w; b.height = h; const q = b.getContext('2d', { willReadFrequently: true }); q.imageSmoothingQuality = 'high'; q.drawImage(s, 0, 0, w, h); return q.getImageData(0, 0, w, h).data;
  }
  function tone(d, A) {
    const { b = 0, k = 0, s = 0, w = 0, d: sh = 0, m = 0 } = A; if (!b && !k && !s && !w && !sh && !m) return; const L = [0, 1, 2].map(c => { const t = new Uint8ClampedArray(256); for (let i = 0; i < 256; i++) { let v = i / 255 * (c === 0 ? 1 + w * .16 : c === 2 ? 1 - w * .2 : 1); v = Math.pow(clamp(v, 0, 1), Math.pow(2, -b * 1.2)); v += sh * v * (1 - v) * (1 - v) * 1.5; v = .5 + (v - .5) * (k > 0 ? 1 + k * 1.3 : 1 + k * .75); if (m) v = .07 + v * .88; t[i] = v * 255; } return t; }), S = 1 + (s > 0 ? s * 1.3 : s);
    for (let i = 0; i < d.length; i += 4) { if (!d[i + 3]) continue; let r = L[0][d[i]], g = L[1][d[i + 1]], e = L[2][d[i + 2]]; if (S !== 1) { const y = r * .299 + g * .587 + e * .114; r = y + (r - y) * S; g = y + (g - y) * S; e = y + (e - y) * S; } d[i] = r; d[i + 1] = g; d[i + 2] = e; }
  }
  const grey = d => { const y = new Float32Array(d.length / 4); for (let i = 0; i < y.length; i++) y[i] = d[i * 4] * .299 + d[i * 4 + 1] * .587 + d[i * 4 + 2] * .114; return y; };
  function look(cv, d, f, a) {
    const L = LOOK[f]; if (!L || !a) return; const o = a < 1 ? d.slice() : null, w = cv.width, h = cv.height, big = Math.max(w, h);
    if (!L.x) tone(d, L);
    else if (L.x === 'sepia') for (let i = 0; i < d.length; i += 4) { const y = d[i] * .299 + d[i + 1] * .587 + d[i + 2] * .114; d[i] = y * .86 + 38; d[i + 1] = y * .82 + 22; d[i + 2] = y * .7 + 8; }
    else if (L.x === 'draw') { const y = grey(d), n = blur1(blur1(y, w, h, Math.max(1, Math.round(big / 260))), w, h, Math.max(1, Math.round(big / 260))); for (let i = 0; i < y.length; i++) { let v = Math.min(1, y[i] / Math.max(1, n[i])); v = clamp((v - .62) / .36, 0, 1); d[i * 4] = 38 + v * 217; d[i * 4 + 1] = 38 + v * 217; d[i * 4 + 2] = 43 + v * 212; } }
    else { const B = paper(cv), bw = L.x === 'docbw'; for (let i = 0; i < d.length; i += 4) { let r = d[i] / Math.max(40, B[i]), g = d[i + 1] / Math.max(40, B[i + 1]), e = d[i + 2] / Math.max(40, B[i + 2]); if (bw) r = g = e = r * .299 + g * .587 + e * .114; const y = Math.max(r, g, e), lo = bw ? .42 : .2, q = clamp((y - lo) / (.9 - lo), 0, 1) / Math.max(.05, y); d[i] = r * q * 255; d[i + 1] = g * q * 255; d[i + 2] = e * q * 255; } }
    if (o) for (let i = 0; i < d.length; i++) d[i] = o[i] + (d[i] - o[i]) * a;
  }
  // แก้สีบนผืนภาพที่จัดตำแหน่งแล้ว คืนว่ามีส่วนใสไหม
  function paint(cv, P) {
    const g = cv.getContext('2d', { willReadFrequently: true }), w = cv.width, h = cv.height, m = g.getImageData(0, 0, w, h), d = m.data; let holes = P.o < 1; tone(d, P); if (P.f) { if (LOOK[P.f].x && LOOK[P.f].x.startsWith('doc')) g.putImageData(m, 0, 0); look(cv, d, P.f, P.a); }
    if (P.h) { const y = grey(d), n = blur1(y, w, h, Math.max(1, Math.round(Math.max(w, h) / 800))), a = P.h * 1.6; for (let i = 0; i < y.length; i++) { const v = (y[i] - n[i]) * a; d[i * 4] += v; d[i * 4 + 1] += v; d[i * 4 + 2] += v; } }
    if (P.o < 1) for (let i = 3; i < d.length; i += 4) d[i] *= P.o; else for (let i = 3; i < d.length; i += 4) if (d[i] < 250) { holes = true; break; } g.putImageData(m, 0, 0); return holes;
  }

  /* ---------- ลบพื้นหลัง: คืนหน้ากากใหม่ 0 = ลบ 255 = เก็บ ---------- */
  // how: tap = ผืนที่ติดกันจากจุดที่แตะ  all = สีนี้ทั้งรูป  edge = พื้นรอบนอก  line = เหลือแต่ลายเส้น
  function cut(cv, S, old, how, x, y, tol) {
    const w = cv.width, h = cv.height, N = w * h, out = new Uint8Array(N), T = 10 + tol * 120;
    if (how === 'line') { const B = paper(cv), lo = .05 + tol * .28, hi = lo + .2; for (let i = 0; i < N; i++) { const j = i * 4, v = Math.max(1 - S[j] / Math.max(40, B[j]), 1 - S[j + 1] / Math.max(40, B[j + 1]), 1 - S[j + 2] / Math.max(40, B[j + 2])), a = clamp((v - lo) / (hi - lo), 0, 1) * 255; out[i] = Math.min(a, old ? old[i] : 255); } return out; }
    const hit = new Uint8Array(N), st = new Int32Array(N), at = (x, y) => { let r = 0, g = 0, b = 0, n = 0; for (let v = Math.max(0, y - 2); v <= Math.min(h - 1, y + 2); v++) for (let u = Math.max(0, x - 2); u <= Math.min(w - 1, x + 2); u++) { const j = (v * w + u) * 4; if (S[j + 3] < 20) continue; r += S[j]; g += S[j + 1]; b += S[j + 2]; n++; } return n ? [r / n, g / n, b / n] : null; };
    const far = (j, c) => { const r = S[j] - c[0], g = S[j + 1] - c[1], b = S[j + 2] - c[2]; return Math.sqrt(r * r * .8 + g * g * 1.3 + b * b * .9); };
    // ไล่จากจุดเริ่มไปทุกจุดที่สีใกล้กัน ยอมให้สีค่อย ๆ เปลี่ยนตามเงาได้เล็กน้อย
    const flood = (list, c) => { let n = 0; for (const i of list) if (!hit[i] && (S[i * 4 + 3] < 20 || far(i * 4, c) < T)) { hit[i] = 1; st[n++] = i; } while (n) { const i = st[--n], x = i % w, j = i * 4; for (const q of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) { if (q < 0 || q >= N || hit[q]) continue; const e = q * 4; if (S[e + 3] >= 20) { const f = far(e, c); if (f >= T && !(f < T * 1.7 && Math.abs(S[e] - S[j]) + Math.abs(S[e + 1] - S[j + 1]) + Math.abs(S[e + 2] - S[j + 2]) < 9)) continue; } hit[q] = 1; st[n++] = q; } } };
    if (how === 'edge') { const rim = []; for (let x = 0; x < w; x++) rim.push(x, (h - 1) * w + x); for (let y = 1; y < h - 1; y++) rim.push(y * w, y * w + w - 1); const mid = [0, 1, 2].map(c => { const v = rim.filter(i => S[i * 4 + 3] >= 20).map(i => S[i * 4 + c]).sort((a, b) => a - b); return v[v.length >> 1] || 0; }); flood(rim, mid); for (const [x, y] of [[0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1]]) { const c = at(x, y); if (c && Math.hypot(c[0] - mid[0], c[1] - mid[1], c[2] - mid[2]) < 95) flood([y * w + x], c); } }
    else { const c = at(x, y); if (!c) return null; if (how === 'all') { for (let i = 0; i < N; i++) if (far(i * 4, c) < T) hit[i] = 1; } else flood([y * w + x], c); }
    // ขยายหนึ่งจุดกันขอบสีพื้นติดมา แล้วเกลี่ยขอบให้นุ่ม
    const g = new Uint8Array(N), W = w - 1, H = h - 1; for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) g[i] = hit[i] || x && hit[i - 1] || x < W && hit[i + 1] || y && hit[i - w] || y < H && hit[i + w] ? 0 : 1;
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { let v = g[i] * 255; if (v && x && x < W && y && y < H) { const n = g[i - w - 1] + g[i - w] + g[i - w + 1] + g[i - 1] + 1 + g[i + 1] + g[i + w - 1] + g[i + w] + g[i + w + 1]; if (n < 9) v = n * 28; } out[i] = old && old[i] < v ? old[i] : v; } return out;
  }
  const toBlob = (c, t, q) => new Promise(r => c.toBlob(r, t, q));
  // รูปทึบเป็น JPEG รูปมีส่วนใสเป็น WebP (เล็กกว่า PNG มาก) เครื่องที่ทำ WebP ไม่ได้จะได้ PNG
  async function encode(cv, holes, z) { return holes ? await toBlob(cv, 'image/webp', Math.max(.8, Q[z])) : await toBlob(cv, 'image/jpeg', Q[z]); }
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  return { clean, fresh, matrix, dims, turn, flip, outSize, place, paint, cut, encode, SIZE, LOOK, same, clamp };
})();

function makePhoto(app) {
  const { el, svgI, pics } = app, { clamp } = Photo; let ed = null;
  const kb = n => n < 1e6 ? $t`${Math.max(1, Math.round(n / 1000))} KB` : $t`${(n / 1e6).toFixed(1)} MB`;
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

  async function open(o) {
    if (ed) return; ed = { wait: true }; app.closePop(); let src, msk = null, P, had, v; try {
      v = await pics.rec(o.im); if (!v || !v.b) throw Error('no file'); const b = await createImageBitmap(v.raw || v.b), k = Math.min(1, 1600 / Math.max(b.width, b.height)); src = canvas(Math.max(1, Math.round(b.width * k)), Math.max(1, Math.round(b.height * k))); src.getContext('2d', { willReadFrequently: true }).drawImage(b, 0, 0, src.width, src.height); b.close(); P = Photo.clean(v.raw && v.ed);
      if (v.raw && v.cut) { const m = await createImageBitmap(v.cut), c = canvas(src.width, src.height); c.getContext('2d').drawImage(m, 0, 0, c.width, c.height); m.close(); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; msk = new Uint8Array(c.width * c.height); for (let i = 0; i < msk.length; i++) msk[i] = d[i * 4 + 3]; }
    } catch (e) { console.warn('photo', e); ed = null; app.toast($t('ยังเปิดรูปนี้ไม่ได้ รอให้รูปโหลดเสร็จก่อน')); return; } had = JSON.stringify(P); const m0 = msk;

    const w = src.width, h = src.height, was = Photo.outSize(P, w, h), P0 = P, page = app.page().id, mc = canvas(w, h), sc = canvas(w, h), mg = mc.getContext('2d'), sg = sc.getContext('2d'); let S = null, tab = 'crop', ratio = 0, tool = 'tap', whole = false, tol = .3, brush = .35, last = null, raw = false, view = { s: 1, x: 0, y: 0 }, tick = 0, busy = false, sizeT = 0, base = null, quick = false, cost = 0, armed = false, noteT = 0;
    const pixels = () => S || (S = src.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data);
    // sc = รูปที่ตัดพื้นแล้ว  วาดใหม่เฉพาะช่องที่เปลี่ยน
    function recut(x = 0, y = 0, W = w, H = h) { x = Math.max(0, Math.floor(x)); y = Math.max(0, Math.floor(y)); W = Math.min(w - x, Math.ceil(W)); H = Math.min(h - y, Math.ceil(H)); if (W <= 0 || H <= 0) return; sg.save(); sg.beginPath(); sg.rect(x, y, W, H); sg.clip(); sg.clearRect(x, y, W, H); sg.drawImage(src, x, y, W, H, x, y, W, H); if (msk) { sg.globalCompositeOperation = 'destination-in'; sg.drawImage(mc, x, y, W, H, x, y, W, H); } sg.restore(); }
    function setMask(m) { msk = m; if (m) { const d = mg.createImageData(w, h); for (let i = 0; i < m.length; i++) d.data[i * 4 + 3] = m[i]; mg.putImageData(d, 0, 0); } recut(); }

    /* ---------- หน้าต่าง ---------- */
    const wr = el('div'), box = el('section'), hd = el('header'), ttl = el('h2', '', $t('แต่งรูป')), ib = (id, n, i, f) => { const b = el('button', 'ib'); b.type = 'button'; b.id = id; b.title = b.ariaLabel = n; b.append(svgI(i)); b.onclick = f; return b; };
    wr.id = 'pz'; box.setAttribute('role', 'dialog'); box.ariaModal = 'true'; box.ariaLabel = $t('แต่งรูป'); box.tabIndex = -1; const bU = ib('pzU', $t('เลิกทำ'), 'undo', () => back(-1)), bR = ib('pzR', $t('ทำซ้ำ'), 'redo', () => back(1)), bC = el('button', 'tb', $t('ดูรูปเดิม')); bC.type = 'button'; bC.id = 'pzC'; bC.title = $t('กดค้างเพื่อเทียบกับรูปก่อนแต่ง');
    const cmp = on => { if (raw === on) return; raw = on; bC.classList.toggle('on', on); draw(); }; bC.onpointerdown = e => { try { bC.setPointerCapture(e.pointerId); } catch (_) {} cmp(true); }; bC.onpointerup = bC.onpointercancel = bC.onblur = () => cmp(false); bC.onkeydown = e => { if (e.key === ' ' || e.key === 'Enter') cmp(true); }; bC.onkeyup = () => cmp(false); bC.oncontextmenu = e => e.preventDefault();
    hd.append(ttl, bU, bR, bC, ib('pzX', $t('ปิด'), 'close', leave));
    const st = el('div', 'pzs'), vw = el('div', 'pzv'), cv = el('canvas'), cr = el('div', 'pzc'), ring = el('i', 'pzr'), fit = el('button', 'tb', $t('พอดีจอ')); fit.type = 'button'; fit.id = 'pzF'; fit.onclick = () => { view = { s: 1, x: 0, y: 0 }; lay(); }; for (const k of ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']) cr.append(el('b', k)); vw.append(cv, cr); st.append(vw, ring, fit); ring.hidden = true;
    const side = el('div', 'pzp'), tabs = el('div', 'pzt'), body = el('div', 'pc'), acts = el('div', 'acts'), note = el('p'), re = el('button', 'tb', $t('เริ่มใหม่')), go = el('button', 'tb go', $t('เสร็จ')); tabs.setAttribute('role', 'tablist'); re.type = go.type = 'button'; re.id = 'pz0'; go.id = 'pzGo'; note.setAttribute('role', 'status'); re.onclick = () => { P = Photo.fresh(); ratio = 0; last = null; if (msk) setMask(null); view = { s: 1, x: 0, y: 0 }; commit(); form(); draw(); }; go.onclick = done; acts.append(note, re, go);
    for (const [k, n] of [['crop', $t('ครอป')], ['tone', $t('ปรับสี')], ['look', $t('ฟิลเตอร์')], ['cut', $t('ลบพื้นหลัง')], ['size', $t('ขนาดไฟล์')]]) { const b = el('button', 'tb', n); b.type = 'button'; b.dataset.k = k; b.setAttribute('role', 'tab'); b.onclick = () => { tab = k; view = { s: 1, x: 0, y: 0 }; form(); draw(); }; tabs.append(b); }
    side.append(tabs, body); box.append(hd, st, side, acts); wr.append(box); document.body.append(wr);
    const say = (t, keep) => { note.textContent = t; clearTimeout(noteT); if (!keep) noteT = setTimeout(() => { note.textContent = ''; armed = false; }, 4500); };

    /* ---------- ย้อนกลับในหน้าต่างนี้ ---------- */
    let hist = [{ p: had, m: msk }], hi = 0; const dirty = () => hist[hi].p !== had || hist[hi].m !== m0, hb = () => { bU.disabled = !hi; bR.disabled = hi === hist.length - 1; };
    function commit() { const p = JSON.stringify(P), q = hist[hi]; if (q.p === p && q.m === msk) return; hist.length = hi + 1; hist.push({ p, m: msk }); if (hist.length > 24) hist.shift(); hi = hist.length - 1; hb(); }
    function back(n) { if (busy || drag || !hist[hi + n]) return; hi += n; P = JSON.parse(hist[hi].p); last = null; if (msk !== hist[hi].m) setMask(hist[hi].m); hb(); form(); draw(); }
    function leave() { if (busy) return; if (dirty() && !armed) { armed = true; say($t('ยังไม่ได้บันทึก กดปิดอีกครั้งเพื่อทิ้งที่แก้ไว้')); return; } shut(); }
    function shut() { if (!ed) return; ed = null; cancelAnimationFrame(tick); clearTimeout(sizeT); clearTimeout(noteT); removeEventListener('keydown', key, true); ro.disconnect(); wr.remove(); S = null; for (const c of [src, mc, sc]) c.width = c.height = 1; }
    const key = e => { e.stopImmediatePropagation(); const c = e.ctrlKey || e.metaKey, k = e.key.toLowerCase(); if (k === 'escape') { e.preventDefault(); leave(); } else if (c && (k === 'z' || k === 'y')) { e.preventDefault(); back(k === 'y' || e.shiftKey ? 1 : -1); } else if (k === 'tab') { const l = [...box.querySelectorAll('button:not(:disabled),input')].filter(q => q.offsetParent), i = l.indexOf(document.activeElement); if (e.shiftKey ? i <= 0 : i === l.length - 1) { e.preventDefault(); l.at(e.shiftKey ? -1 : 0).focus(); } } };

    /* ---------- วาดตัวอย่าง ---------- */
    const uncut = () => tab === 'crop' || raw;
    function lay() {   // ขนาดบนจอ
      const W = st.clientWidth - 28, H = st.clientHeight - 28, k = Math.min(W / cv.width, H / cv.height), a = Math.max(1, cv.width * k), b = Math.max(1, cv.height * k); vw.style.width = a + 'px'; vw.style.height = b + 'px'; vw.style.transform = `translate(${view.x}px,${view.y}px) scale(${view.s})`; fit.hidden = view.s === 1 && !view.x && !view.y;
      cr.hidden = tab !== 'crop' || raw; if (!cr.hidden) { const c = P.c; cr.style.left = c[0] * 100 + '%'; cr.style.top = c[1] * 100 + '%'; cr.style.width = (c[2] - c[0]) * 100 + '%'; cr.style.height = (c[3] - c[1]) * 100 + '%'; }
    }
    const fine = () => clamp(Math.max(st.clientWidth, st.clientHeight) * Math.min(2, devicePixelRatio || 1), 480, 1000);
    // ระหว่างลากแปรง: ภาพที่ลงสีแล้วครั้งเดียวต่อเส้น ตัดด้วยหน้ากากล่าสุด จึงลื่นแม้เครื่องช้า
    function sweepOn() { if (!base) { base = Photo.place(src, w, h, P, fine()); Photo.paint(base, P); } const g = cv.getContext('2d'), k = base.width / (Photo.dims(P, w, h)[0] * (P.c[2] - P.c[0])), m = Photo.matrix(P, w, h, k), [W, H] = Photo.dims(P, w, h); if (cv.width !== base.width || cv.height !== base.height) { cv.width = base.width; cv.height = base.height; } g.globalCompositeOperation = 'copy'; g.drawImage(base, 0, 0); g.globalCompositeOperation = 'destination-in'; g.setTransform(m.a, m.b, m.c, m.d, m.e - P.c[0] * W * k, m.f - P.c[1] * H * k); g.drawImage(mc, 0, 0); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; }
    function render() { tick = 0; if (!ed) return; if (drag && drag.k === 'rub') return sweepOn(); base = null; const t0 = performance.now(), max = quick && cost > 45 ? 560 : fine(), q = raw ? { ...P0, ...Photo.fresh() } : P, c = Photo.place(raw ? src : sc, w, h, q, max, uncut()); if (!raw) Photo.paint(c, P); cv.width = c.width; cv.height = c.height; cv.getContext('2d').drawImage(c, 0, 0); lay(); if (!quick) cost = performance.now() - t0; if (tab === 'size') weigh(); }
    const draw = () => { if (!tick) tick = requestAnimationFrame(render); };

    /* ---------- แผงเครื่องมือ ---------- */
    const chips = (t, l, on, f) => { const g = el('div', 'pg'); if (t) body.append(el('h3', '', t)); body.append(g); for (const [k, n, id] of l) { const b = el('button', 'tb' + (on(k) ? ' on' : ''), n); b.type = 'button'; b.dataset.k = k; if (id) b.id = id; b.ariaPressed = !!on(k); b.onclick = () => f(k, b); g.append(b); } return g; };
    const bar = (id, n, v, f, lab, lo = 0, hi = 100, end = () => { commit(); }) => { const d = el('label', 'ps'), i = el('input'), o = el('em'); i.type = 'range'; i.min = lo; i.max = hi; i.id = 'pz-' + id; i.value = v; const put = () => { o.textContent = lab ? lab(+i.value) : Math.round(i.value); }; i.oninput = () => { quick = true; f(+i.value); put(); }; i.onchange = () => { quick = false; end(); draw(); }; if (lo < 0) i.ondblclick = () => { i.value = 0; i.oninput(); i.onchange(); }; d.append(el('span', '', n), i, o); put(); return d; };
    const R = [[0, $t('อิสระ')], [-1, $t('เท่ารูปเดิม')], [1, '1:1'], [4 / 3, '4:3'], [3 / 4, '3:4'], [16 / 9, '16:9'], [210 / 297, 'A4']], asp = () => { const [W, H] = Photo.dims(P, w, h); return (ratio === -1 ? W / H : ratio) / (W / H); };   // สัดส่วนในหน่วย 0–1 ของรูป
    function form() {
      const at = form.t === tab ? body.scrollTop : 0; form.t = tab; body.replaceChildren(); st.dataset.t = tab; st.dataset.k = tool; ring.hidden = true; for (const b of tabs.children) { const on = b.dataset.k === tab; b.classList.toggle('on', on); b.ariaSelected = on; }
      if (tab === 'crop') {
        chips($t('สัดส่วน'), R, k => k === ratio, k => { ratio = k; if (k) { const a = asp(), [x0, y0, x1, y1] = P.c, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; let W = x1 - x0, H = y1 - y0; if (W / H > a) W = H * a; else H = W / a; if (P.c.join() === '0,0,1,1') { W = Math.min(1, a); H = Math.min(1, 1 / a); } P = { ...P, c: [cx - W / 2, cy - H / 2, cx + W / 2, cy + H / 2].map(v => clamp(v, 0, 1)) }; } commit(); form(); lay(); });
        chips($t('หมุนและกลับ'), [['l', $t('หมุนซ้าย')], ['r', $t('หมุนขวา')], ['h', $t('กลับซ้ายขวา')], ['v', $t('กลับบนล่าง')]], () => 0, k => { P = k === 'r' ? Photo.turn(P) : k === 'l' ? Photo.turn(Photo.turn(Photo.turn(P))) : Photo.flip(P, k === 'v'); if (k === 'l' || k === 'r') ratio = 0; commit(); form(); draw(); });
        const d = el('div', 'pr'); d.append(bar('t', $t('ทำให้ตรง'), P.t * 10, v => { P = { ...P, t: v / 10 }; draw(); }, v => (v / 10).toFixed(1) + '°', -200, 200)); body.append(el('h3', '', $t('รูปเอียง')), d);
      } else if (tab === 'tone') {
        const d = el('div', 'pr'); for (const [k, n, lo] of [['b', $t('ความสว่าง'), -100], ['k', $t('ความต่างแสง'), -100], ['d', $t('ส่วนมืด'), -100], ['s', $t('ความสดของสี'), -100], ['w', $t('อุ่น / เย็น'), -100], ['h', $t('ความคม'), 0], ['o', $t('ความทึบ'), 5]]) d.append(bar(k, n, P[k] * 100, v => { P = { ...P, [k]: v / 100 }; draw(); }, null, lo)); body.append(d);
      } else if (tab === 'look') {
        const g = el('div', 'pzl'), base = Photo.place(sc, w, h, P, 150); body.append(g); for (const [k, n] of [['', $t('ไม่ใช้')], ['mono', $t('ขาวดำ')], ['ink', $t('ขาวดำเข้ม')], ['doc', $t('เอกสารสี')], ['docbw', $t('เอกสารขาวดำ')], ['draw', $t('ภาพร่างดินสอ')], ['vivid', $t('สีสด')], ['soft', $t('พาสเทล')], ['film', $t('ฟิล์มเก่า')], ['warm', $t('โทนอุ่น')], ['cool', $t('โทนเย็น')], ['sepia', $t('ซีเปีย')]]) { const b = el('button', P.f === k ? 'on' : ''), c = canvas(base.width, base.height); c.getContext('2d', { willReadFrequently: true }).drawImage(base, 0, 0); Photo.paint(c, { ...P, h: 0, f: k, a: 1 }); b.type = 'button'; b.dataset.k = k; b.ariaPressed = P.f === k; b.append(c, el('span', '', n)); b.onclick = () => { P = { ...P, f: k, a: 1 }; commit(); form(); draw(); }; g.append(b); }
        if (P.f) { const d = el('div', 'pr'); d.append(bar('a', $t('ความแรงของฟิลเตอร์'), P.a * 100, v => { P = { ...P, a: v / 100 }; draw(); })); body.append(d); }
        if (P.f.startsWith('doc')) body.append(el('p', 'pzn', $t('หักเงาและทำพื้นกระดาษให้ขาว เหมาะกับรูปถ่ายชีตหรือกระดาน')));
      } else if (tab === 'cut') {
        if (Cut.can) { const b = el('button', 'tb go pza', $t('ลบพื้นหลังให้อัตโนมัติ')); b.type = 'button'; b.id = 'pzAuto'; b.onclick = magic; body.append(b); }
        chips(Cut.can ? $t('ลบตามสี') : $t('ลบให้เลย'), [['edge', $t('ลบพื้นรอบนอก'), 'pzEdge'], ['line', $t('เหลือแต่ลายเส้น'), 'pzLine']], k => last && last.how === k, k => wipe(k));
        chips($t('ลบเอง'), [['tap', $t('แตะสีเพื่อลบ')], ['rub', $t('แปรงลบ')], ['back', $t('แปรงคืน')]], k => k === tool, k => { tool = k; form(); });
        const d = el('div', 'pr'); if (tool === 'tap' || last) d.append(bar('tol', $t('ความไวในการลบ'), tol * 100, v => { tol = v / 100; if (last) again(); }, null, 0, 100, () => { if (last) { again(true); } })); if (tool !== 'tap') d.append(bar('br', $t('ขนาดแปรง'), brush * 100, v => { brush = v / 100; }, () => Math.round(rad() * 2), 0, 100, () => {})); body.append(d);
        if (tool === 'tap') { const l = el('label', 'sr'), i = el('input'); i.type = 'checkbox'; i.id = 'pzAll'; i.checked = whole; i.onchange = () => { whole = i.checked; }; l.append(i, el('span', '', $t('ลบสีนี้ทั้งรูป ไม่ใช่เฉพาะที่ติดกัน'))); body.append(l); }
        body.append(el('p', 'pzn', $t('ใช้ได้ดีกับรูปพื้นเรียบ ลายเซ็น และภาพวาด ถ้าพื้นรก ให้ใช้แปรงช่วย กางสองนิ้วเพื่อซูม')));
      } else {
        chips($t('ขนาดรูป'), [[0, $t('เต็ม')], [1, $t('กลาง', 'photo')], [2, $t('เล็ก', 'photo')], [3, $t('เล็กมาก')]], k => k === P.z, k => { P = { ...P, z: k }; commit(); form(); draw(); });
        const i = el('p', 'pzw'); i.id = 'pzW'; i.textContent = $t('กำลังคำนวณ'); body.append(i, el('p', 'pzn', P.z ? $t('แบบย่อจะไม่เก็บรูปก่อนแต่งไว้ เพื่อประหยัดที่จริง ๆ แต่ยังกดเลิกทำบนหน้าได้จนกว่าจะเปลี่ยนหน้า') : $t('แบบเต็มเก็บรูปก่อนแต่งไว้ในเครื่องนี้ด้วย จึงกลับมาแก้ต่อได้'))); weigh();
      }
      body.scrollTop = at; note.textContent = ''; armed = false;
    }
    async function build(q) { const c = Photo.place(sc, w, h, q, Photo.SIZE[q.z]), holes = Photo.paint(c, q), b = await Photo.encode(c, holes, q.z); if (!b) throw Error('encode'); return { b, w: c.width, h: c.height, holes }; }
    function weigh() { clearTimeout(sizeT); sizeT = setTimeout(async () => { const q = P; try { const r = await build(q), i = body.querySelector('#pzW'); if (ed && i && q === P) i.textContent = $t`เดิม ${kb(v.b.size)} → ใหม่ ${kb(r.b.size)} (${r.w} × ${r.h} จุด)`; } catch (e) { console.warn('photo size', e); } }, 180); }

    /* ---------- ลบพื้นหลัง ---------- */
    function wipe(how, x = 0, y = 0) { const m = Photo.cut(src, pixels(), msk, how, x, y, tol); if (!m) return say($t('ตรงนี้ใสอยู่แล้ว')); last = { how, x, y, old: msk }; setMask(m); commit(); form(); draw(); }
    // ให้ตัวช่วยหาสิ่งที่เด่นในรูป แล้วเก็บขอบต่อด้วยแปรงได้
    async function magic() { if (busy || drag) return; busy = true; go.disabled = true; const b = body.querySelector('#pzAuto'); if (b) b.disabled = true; say($t('กำลังหาวัตถุในรูป'), true); let m = null, bad = false; try { m = await Cut.run(src, n => say($t`เตรียมตัวช่วยครั้งแรก ${n}%`, true)); } catch (e) { console.warn('cut', e); bad = true; } busy = false; if (!ed || ed.w !== wr) return; go.disabled = false; if (b) b.disabled = false; if (m) { last = null; setMask(m); commit(); form(); draw(); } say(m ? $t('ลบแล้ว ใช้แปรงเก็บขอบต่อได้') : bad ? $t('ต้องต่อเน็ตครั้งแรกเพื่อโหลดตัวช่วย ลองใหม่ หรือลบตามสีไปก่อน') : $t('หาวัตถุที่เด่นไม่เจอ ลองแตะสีหรือใช้แปรงแทน')); }
    let aT = 0; function again(now) { cancelAnimationFrame(aT); const f = () => { if (!ed || !last) return; const m = Photo.cut(src, pixels(), last.old, last.how, last.x, last.y, tol); if (!m) return; const l = last; setMask(m); if (now) { if (hist[hi].m !== l.old) { hist[hi] = { p: JSON.stringify(P), m }; hb(); } else commit(); } draw(); }; if (now) f(); else aT = requestAnimationFrame(f); }
    const rad = () => 4 + brush * brush * 90;   // รัศมีแปรงบนจอ
    const spot = e => { const r = vw.getBoundingClientRect(), [W, H] = Photo.dims(P, w, h), c = P.c, u = c[0] + (e.clientX - r.left) / r.width * (c[2] - c[0]), q = c[1] + (e.clientY - r.top) / r.height * (c[3] - c[1]), p = matrixInv().transformPoint(new DOMPoint(u * W, q * H)); return [p.x, p.y]; }, matrixInv = () => Photo.matrix(P, w, h).inverse();
    const srcR = () => { const r = vw.getBoundingClientRect(), [W] = Photo.dims(P, w, h), m = Photo.matrix(P, w, h); return rad() * (P.c[2] - P.c[0]) * W / r.width / Math.hypot(m.a, m.b); };
    function rub(a, b, r) { if (!msk) { mg.globalCompositeOperation = 'source-over'; mg.fillStyle = '#000'; mg.fillRect(0, 0, w, h); msk = new Uint8Array(0); } mg.globalCompositeOperation = tool === 'rub' ? 'destination-out' : 'source-over'; mg.strokeStyle = '#000'; mg.lineCap = 'round'; mg.lineWidth = r * 2; mg.beginPath(); mg.moveTo(...a); mg.lineTo(b[0] + .01, b[1]); mg.stroke(); mg.globalCompositeOperation = 'source-over'; draw(); }
    function rubbed() { const d = mg.getImageData(0, 0, w, h).data, m = new Uint8Array(w * h); for (let i = 0; i < m.length; i++) m[i] = d[i * 4 + 3]; msk = m; last = null; recut(); commit(); draw(); }

    /* ---------- นิ้ว ปากกา เมาส์ บนรูป ---------- */
    const pts = new Map(); let drag = null, pin = null;
    const grab = e => { const r = vw.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height, dx = 26 / r.width, dy = 26 / r.height, [a, b, c, d] = P.c; if (x < a - dx || x > c + dx || y < b - dy || y > d + dy) return null; const near = (v, p, q, s) => { const i = Math.abs(v - p), j = Math.abs(v - q), k = Math.min(s, (q - p) / 3); return i <= j ? i < s && (v < p || i < k) ? 0 : 1 : j < s && (v > q || j < k) ? 2 : 1; }; return { how: [near(x, a, c, dx), near(y, b, d, dy)], x, y, c: P.c }; };
    function crop(x, y) {
      const { how: [i, j], c: [a, b, c, d] } = drag, m = 24 / Math.min(vw.offsetWidth, vw.offsetHeight), dx = x - drag.x, dy = y - drag.y; let A = a, B = b, C = c, D = d;
      if (i === 1 && j === 1) { const u = clamp(dx, -a, 1 - c), v = clamp(dy, -b, 1 - d); P = { ...P, c: [a + u, b + v, c + u, d + v] }; return lay(); }
      if (i === 0) A = clamp(a + dx, 0, c - m); if (i === 2) C = clamp(c + dx, a + m, 1); if (j === 0) B = clamp(b + dy, 0, d - m); if (j === 2) D = clamp(d + dy, b + m, 1);
      if (ratio) { const q = asp(); let W = C - A, H = D - B; if (i === 1) W = H * q; else if (j === 1) H = W / q; else if (W / H > q) W = H * q; else H = W / q; const mx = i === 0 ? c : i === 2 ? 1 - a : 2 * Math.min((a + c) / 2, 1 - (a + c) / 2), my = j === 0 ? d : j === 2 ? 1 - b : 2 * Math.min((b + d) / 2, 1 - (b + d) / 2), z = Math.min(1, mx / W, my / H); W *= z; H *= z; if (i === 0) A = c - W; else if (i === 2) C = a + W; else { A = (a + c - W) / 2; C = A + W; } if (j === 0) B = d - H; else if (j === 2) D = b + H; else { B = (b + d - H) / 2; D = B + H; } }
      P = { ...P, c: [A, B, C, D].map(v => clamp(v, 0, 1)) }; lay();
    }
    const cursor = e => { const on = tab === 'cut' && tool !== 'tap' && e && e.type !== 'pointerleave' && !pin; ring.hidden = !on; if (!on) return; const r = st.getBoundingClientRect(), s = rad() * 2; ring.style.width = ring.style.height = s + 'px'; ring.style.transform = `translate(${e.clientX - r.left - s / 2}px,${e.clientY - r.top - s / 2}px)`; };
    const mid = () => { const [a, b] = [...pts.values()], r = st.getBoundingClientRect(); return { x: (a[0] + b[0]) / 2 - r.left - r.width / 2, y: (a[1] + b[1]) / 2 - r.top - r.height / 2, d: Math.max(20, Math.hypot(a[0] - b[0], a[1] - b[1])) }; };
    const zoom = (x, y, k, dx = 0, dy = 0) => { const s = clamp(view.s * k, 1, 8), q = s / view.s; view = s === 1 && k <= 1 ? { s: 1, x: 0, y: 0 } : { s, x: x - (x - view.x) * q + dx, y: y - (y - view.y) * q + dy }; const lx = Math.max(0, vw.offsetWidth * s / 2), ly = Math.max(0, vw.offsetHeight * s / 2); view.x = clamp(view.x, -lx, lx); view.y = clamp(view.y, -ly, ly); lay(); };
    st.onpointerdown = e => {
      if (e.target === fit || busy || e.button) return; e.preventDefault(); try { st.setPointerCapture(e.pointerId); } catch (_) {} pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 2 && tab !== 'crop') { if (drag && drag.k === 'rub') setMask(hist[hi].m); drag = null; pin = mid(); cursor(null); draw(); return; } if (pts.size > 1) return;
      if (tab === 'crop') { const g = grab(e); if (g) drag = { k: 'crop', id: e.pointerId, ...g }; } else if (tab === 'cut') { const p = spot(e), r = srcR(); if (tool === 'tap') drag = { k: 'tap', id: e.pointerId, p, x: e.clientX, y: e.clientY }; else { drag = { k: 'rub', id: e.pointerId, p, r }; rub(p, p, r); } cursor(e); } else if (view.s > 1) drag = { k: 'pan', id: e.pointerId, x: e.clientX, y: e.clientY };
    };
    st.onpointermove = e => {
      if (pts.has(e.pointerId)) pts.set(e.pointerId, [e.clientX, e.clientY]); if (pin) { if (pts.size === 2) { const m = mid(); zoom(pin.x, pin.y, m.d / pin.d, m.x - pin.x, m.y - pin.y); pin = m; } return; } cursor(e); if (!drag || drag.id !== e.pointerId) return;
      if (drag.k === 'crop') { const r = vw.getBoundingClientRect(); crop((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); } else if (drag.k === 'rub') { const l = e.getCoalescedEvents ? e.getCoalescedEvents() : []; for (const q of l.length ? l : [e]) { const p = spot(q); rub(drag.p, p, drag.r); drag.p = p; } } else if (drag.k === 'pan') { zoom(0, 0, 1, e.clientX - drag.x, e.clientY - drag.y); drag.x = e.clientX; drag.y = e.clientY; }
    };
    st.onpointerup = st.onpointercancel = e => {
      pts.delete(e.pointerId); if (pin) { if (pts.size < 2) pin = null; return; } const d = drag; if (!d || d.id !== e.pointerId) return; drag = null; const off = e.type === 'pointercancel';
      if (d.k === 'crop') { if (off) { P = { ...P, c: d.c }; lay(); } else commit(); } else if (d.k === 'rub') { if (off) { setMask(hist[hi].m); draw(); } else rubbed(); } else if (d.k === 'tap' && !off && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 12) { const x = Math.floor(d.p[0]), y = Math.floor(d.p[1]); if (x >= 0 && y >= 0 && x < w && y < h) { if (msk && !msk[y * w + x]) say($t('ตรงนี้ลบไปแล้ว')); else wipe(whole ? 'all' : 'tap', x, y); } }
    };
    st.onpointerleave = cursor; st.addEventListener('wheel', e => { e.preventDefault(); if (tab === 'crop' || pin) return; const r = st.getBoundingClientRect(); zoom(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2, Math.exp(-e.deltaY * (e.deltaMode ? .05 : .0022))); }, { passive: false });

    /* ---------- เสร็จ ---------- */
    async function done() {
      if (busy || drag) return; if (!dirty()) return shut(); busy = true; go.disabled = true; say($t('กำลังบันทึกรูป'), true); await new Promise(r => setTimeout(r, 30));
      try {
        const plain = Photo.same(P, Photo.fresh()) && !msk; if (msk && !msk.some(a => a > 12)) { say($t('ลบจนไม่เหลือรูปแล้ว กดเลิกทำก่อน')); return; }
        const raw0 = v.raw || v.b, r = plain ? { b: raw0 } : await build(P), more = {}; if (!plain && !P.z) { more.raw = raw0; more.ed = P; if (msk) more.cut = await new Promise(r => mc.toBlob(r, 'image/png')); }
        const im = await pics.keep(r.b, more), [nw, nh] = Photo.outSize(P, w, h), U = Math.sqrt(o.w * o.h / (was[0] * was[1])), q = { im, w: Math.max(12, Math.round(nw * U)), h: Math.max(12, Math.round(nh * U)) };
        if (P.r === P0.r && P.fx === P0.fx && P.fy === P0.fy && P.t === P0.t) { const [W, H] = Photo.dims(P, w, h), dx = (P.c[0] + P.c[2] - P0.c[0] - P0.c[2]) / 2 * W * U, dy = (P.c[1] + P.c[3] - P0.c[1] - P0.c[3]) / 2 * H * U, c = Math.cos(o.a), s = Math.sin(o.a); q.dx = dx * c - dy * s; q.dy = dx * s + dy * c; }   // ครอปแล้วส่วนที่เหลืออยู่ที่เดิม
        busy = false; shut(); app.put(page, o.id, q);
      } catch (e) { console.warn('photo save', e); say($t('บันทึกรูปไม่สำเร็จ พื้นที่ในเครื่องอาจเต็ม')); } finally { busy = false; go.disabled = false; }
    }
    const ro = new ResizeObserver(() => { if (tick) return; lay(); }); ro.observe(st); addEventListener('keydown', key, true); ed = { shut, w: wr, get P() { return P; }, get mask() { return msk; }, get view() { return view; }, src, render }; setMask(msk); hb(); form(); draw(); box.focus({ preventScroll: true });
  }
  // ลบพื้นหลังจากบนหน้าเลย ไม่ต้องเปิดหน้าต่าง ค่าที่แต่งไว้เดิมยังอยู่ และเปิดแต่งต่อได้
  let autoing = false;
  async function auto(o) {
    if (ed || autoing) return; autoing = true; const page = app.page().id; app.toast($t('กำลังลบพื้นหลัง'), 60000);
    try {
      const v = await pics.rec(o.im); if (!v || !v.b) { app.toast($t('ยังเปิดรูปนี้ไม่ได้ รอให้รูปโหลดเสร็จก่อน')); return; } const raw = v.raw || v.b, b = await createImageBitmap(raw), k = Math.min(1, 1600 / Math.max(b.width, b.height)), w = Math.max(1, Math.round(b.width * k)), h = Math.max(1, Math.round(b.height * k)), src = canvas(w, h), P = Photo.clean(v.raw && v.ed), g = src.getContext('2d', { willReadFrequently: true }); g.drawImage(b, 0, 0, w, h); b.close();
      const m = await Cut.run(src, n => app.toast($t`เตรียมตัวช่วยครั้งแรก ${n}%`, 60000)); if (!m) { app.toast($t('หาวัตถุที่เด่นในรูปไม่เจอ กด แต่งรูป แล้วลบเองได้')); return; }
      const mc = canvas(w, h), q = mc.getContext('2d'), d = q.createImageData(w, h); for (let i = 0; i < m.length; i++) d.data[i * 4 + 3] = m[i]; q.putImageData(d, 0, 0); g.globalCompositeOperation = 'destination-in'; g.drawImage(mc, 0, 0);
      const c = Photo.place(src, w, h, P, Photo.SIZE[P.z]), holes = Photo.paint(c, P), out = await Photo.encode(c, holes, P.z); if (!out) throw Error('encode'); const im = await pics.keep(out, P.z ? {} : { raw, ed: P, cut: await new Promise(r => mc.toBlob(r, 'image/png')) }); app.put(page, o.id, { im, w: o.w, h: o.h }); app.toast($t('ลบพื้นหลังแล้ว เก็บขอบต่อได้ที่ แต่งรูป'));
    } catch (e) { console.warn('cut', e); app.toast(Cut.ready ? $t('ลบพื้นหลังไม่สำเร็จ ลองใหม่อีกครั้ง') : $t('ต้องต่อเน็ตครั้งแรกเพื่อโหลดตัวช่วยลบพื้นหลัง')); } finally { autoing = false; }
  }
  return { open, auto, get ed() { return ed; }, shut: () => ed && ed.shut && ed.shut() };
}
