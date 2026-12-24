'use strict';
/* งานคำนวณกับลายมือล้วนๆ ไม่แตะหน้าจอ จึงทดสอบแยกได้
   - scribble: เส้นนี้เป็นการขีดฆ่าไปมาหรือเปล่า ถ้าใช่คืนบริเวณที่ขีดทับ
   - neaten: จัดลายมือที่เอียงหรือเป็นคลื่นให้ตรงบรรทัด โดยไม่แก้รูปตัวอักษร */
const Tidy = (() => {
  const pct = (a, q) => { const b = [...a].sort((x, y) => x - y); return b.length ? b[Math.min(b.length - 1, Math.floor(b.length * q))] : 0; }, med = a => pct(a, .5);
  function hull(P) {
    const p = [...P].sort((a, b) => a[0] - b[0] || a[1] - b[1]), X = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), half = l => { const h = []; for (const q of l) { while (h.length > 1 && X(h[h.length - 2], h[h.length - 1], q) <= 0) h.pop(); h.push(q); } h.pop(); return h; };
    return [...half(p), ...half(p.reverse())];
  }
  const inside = (h, x, y) => { let c = false; for (let i = 0, j = h.length - 1; i < h.length; j = i++) if ((h[i][1] > y) !== (h[j][1] > y) && x < (h[j][0] - h[i][0]) * (y - h[i][1]) / (h[j][1] - h[i][1]) + h[i][0]) c = !c; return c; };
  // นับการกลับทิศที่ระยะไกลพอ การสั่นเล็กน้อยของมือไม่นับ
  function turns(u, th) { let n = 0, d = 0, hi = u[0], lo = u[0]; for (const v of u) { hi = Math.max(hi, v); lo = Math.min(lo, v); if (d >= 0 && v < hi - th) { if (d) n++; d = -1; lo = v; } else if (d <= 0 && v > lo + th) { if (d) n++; d = 1; hi = v; } } return n; }
  function scribble(p, PS) {
    const n = p.length / PS; if (n < 14) return null; const P = []; let cx = 0, cy = 0; for (let i = 0; i < n; i++) { const q = [p[i * PS], p[i * PS + 1]]; P.push(q); cx += q[0] / n; cy += q[1] / n; }
    let a = 0, b = 0, c = 0; for (const [x, y] of P) { a += (x - cx) ** 2; b += (x - cx) * (y - cy); c += (y - cy) ** 2; } const th = .5 * Math.atan2(2 * b, a - c), cs = Math.cos(th), sn = Math.sin(th);
    const u = P.map(([x, y]) => (x - cx) * cs + (y - cy) * sn), v = P.map(([x, y]) => (y - cy) * cs - (x - cx) * sn), eu = Math.max(...u) - Math.min(...u), ev = Math.max(...v) - Math.min(...v);
    if (eu < 22) return null; const long = turns(u, eu * .42), cross = ev >= 14 ? turns(v, ev * .42) : 0; if (long < 4 && cross < 6 || long > 60 || cross > 80) return null;
    const g = 3, h = hull(P.map((_, i) => { const U = u[i] + Math.sign(u[i]) * g, V = v[i] + Math.sign(v[i]) * g; return [cx + U * cs - V * sn, cy + U * sn + V * cs]; })), X = h.map(q => q[0]), Y = h.map(q => q[1]);
    return { h, c: [cx, cy], bb: [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)] };
  }
  // ส่วนของเส้นที่อยู่ในบริเวณนั้น 0 ถึง 1
  function within(r, p, bb, PS) { const b = r.bb; if (bb[0] > b[2] || bb[2] < b[0] || bb[1] > b[3] || bb[3] < b[1]) return 0; let k = 0, n = 0; for (let i = 0; i < p.length; i += PS) { n++; if (inside(r.h, p[i], p[i + 1])) k++; } return k / n; }

  /* บรรทัดลายมือสำหรับให้เครื่องอ่าน คืน [{i: ลำดับของเส้น, m: ความเอียง}]
     ไล่จากซ้ายไปขวา ตัวที่ระดับทับกับแถบของบรรทัดล่าสุดถือเป็นบรรทัดเดียวกัน จึงไม่ขึ้นกับลำดับที่เขียนและเขียนเอียงได้ */
  function lines(L, deep = 0) {
    const S = L.map((s, i) => ({ i, x0: s.bb[0], y0: s.bb[1], x1: s.bb[2], y1: s.bb[3], h: s.bb[3] - s.bb[1] })).sort((a, b) => a.x0 - b.x0), n = S.length; if (!n) return [];
    // ขนาดตัวอักษรวัดจากกลุ่มเส้นที่แตะกัน เพราะตัวเดียวอาจเขียนหลายเส้น หรือถูกยางลบตัดเป็นท่อน
    const up = S.map((_, i) => i), root = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, box = new Map();
    for (let a = 0; a < n; a++) for (let k = a + 1; k < n && S[k].x0 <= S[a].x1; k++) if (S[k].y0 <= S[a].y1 && S[a].y0 <= S[k].y1) up[root(k)] = root(a);
    S.forEach((s, i) => { const r = root(i), b = box.get(r); if (b) { b[0] = Math.min(b[0], s.y0); b[1] = Math.max(b[1], s.y1); } else box.set(r, [s.y0, s.y1]); });
    const h0 = pct(S.map(s => s.h).filter(h => h > 5), .6) || 0, hc = pct([...box.values()].map(b => b[1] - b[0]).filter(h => h > 5), .6) || 0, H = Math.max(9, h0, Math.min(hc, h0 * 3)), fits = s => s.h < H * 3.4 && s.x1 - s.x0 < H * 14, body = s => s.h >= H * .45;
    const G = [], small = [], big = [], put = (g, s) => { g.s.push(s); g.x1 = Math.max(g.x1, s.x1); g.t.push(s.y0); g.b.push(s.y1); if (g.t.length > 9) { g.t.shift(); g.b.shift(); } g.y0 = med(g.t); g.y1 = med(g.b); };
    for (const s of S) {
      if (!fits(s)) { big.push(s); continue; } if (!body(s)) { small.push(s); continue; } let r = null, d = .4;
      for (const g of G) { if (s.x0 - g.x1 > H * 4) continue; const o = (Math.min(g.y1, s.y1) - Math.max(g.y0, s.y0)) / Math.min(g.y1 - g.y0, s.h); if (o > d) { d = o; r = g; } }
      if (!r) G.push(r = { s: [], t: [], b: [], x0: s.x0, x1: s.x1 }); put(r, s);
    }
    // ระดับของบรรทัด ณ ตำแหน่ง x
    const at = (g, x) => { const l = g.s; let a = 0, b = g.n; while (a < b) { const m = a + b >> 1; if (l[m].x0 < x) a = m + 1; else b = m; } const q = l.slice(Math.max(0, Math.min(a, g.n) - 4), Math.min(g.n, a + 4)); return [med(q.map(s => s.y0)), med(q.map(s => s.y1))]; };
    for (const g of G) g.n = g.s.length;
    // บรรทัดเดียวที่ถูกแยกเป็นสองสาย เพราะบางตัวสูงบางตัวเตี้ย ให้รวมกลับ
    for (let again = true, k = 0; again && k < 6; k++) { again = false; G.sort((a, b) => b.n - a.n); for (let i = 0; i < G.length; i++) for (let j = i + 1; j < G.length; j++) {
      const a = G[i], b = G[j]; if (!a.n || !b.n || Math.max(a.x0, b.x0) - Math.min(a.x1, b.x1) > H * 4) continue;
      const x = b.x1 < a.x0 ? [b.x1, a.x0] : b.x0 > a.x1 ? [b.x0, a.x1] : [(Math.max(a.x0, b.x0) + Math.min(a.x1, b.x1)) / 2], [p, q] = at(a, x.length > 1 ? x[1] : x[0]), [u, v] = at(b, x[0]);
      if (Math.min(q, v) - Math.max(p, u) < Math.min(q - p, v - u) * .35 && Math.abs(p + q - u - v) / 2 > H * 1.45) continue; a.s = a.s.concat(b.s).sort((s, t) => s.x0 - t.x0); a.n = a.s.length; a.x0 = Math.min(a.x0, b.x0); a.x1 = Math.max(a.x1, b.x1); b.n = 0; b.s = []; again = true;
    } }
    // สระ วรรณยุกต์ และชิ้นเล็กๆ ไปอยู่กับบรรทัดที่ใกล้ที่สุด
    const home = (l, not) => { const x0 = Math.min(...l.map(s => s.x0)), x1 = Math.max(...l.map(s => s.x1)), y0 = Math.min(...l.map(s => s.y0)), y1 = Math.max(...l.map(s => s.y1)); let r = null, d = H * 1.3; for (const g of G) { if (g === not || !g.n || x1 < g.x0 - H * 1.2 || x0 > g.x1 + H * 1.2) continue; const [a, b] = at(g, (x0 + x1) / 2), e = Math.max(a - y1, y0 - b, 0); if (e < d) { d = e; r = g; } } return r; };
    for (const g of [...G].sort((a, b) => a.n - b.n)) if (g.n < 4 && g.x1 - g.x0 < H * 4) { const k = home(g.s, g); if (k && k.n > g.n) { k.s.push(...g.s); g.n = 0; g.s = []; } }
    for (const s of small) { const g = home([s]); if (g) g.s.push(s); }
    const out = G.filter(g => g.n).map(g => { const q = g.s.slice(0, g.n), k = Math.ceil(q.length / 3), a = q.slice(0, k), b = q.slice(-k), X = l => med(l.map(s => (s.x0 + s.x1) / 2)), Y = l => med(l.map(s => s.y0 + s.y1)) / 2, w = X(b) - X(a), m = q.length > 5 && w > H * 4 ? (Y(b) - Y(a)) / w : 0; return { i: g.s.map(s => s.i), m: Math.abs(m) < .5 ? m : 0 }; });
    if (big.length && big.length < n && deep < 3) for (const g of lines(big.map(s => L[s.i]), deep + 1)) out.push({ i: g.i.map(k => big[k].i), m: g.m });
    return out;
  }

  /* L: [{p, bb, skip}] ตามลำดับที่เขียน  คืนฟังก์ชันย้ายจุดของแต่ละเส้น (null = ไม่ขยับ) หรือ null ทั้งก้อนถ้าไม่ใช่ลายมือเป็นบรรทัด */
  function neaten(L, { rule = 0, PH = 1414 } = {}) {
    const S = L.map((s, i) => ({ i, bb: s.bb, x: (s.bb[0] + s.bb[2]) / 2, y: (s.bb[1] + s.bb[3]) / 2, w: s.bb[2] - s.bb[0], h: s.bb[3] - s.bb[1], skip: s.skip })), ink = S.filter(s => !s.skip); if (ink.length < 4) return null;
    const hs = ink.map(s => s.h).filter(h => h > 5), H = Math.max(9, pct(hs, .6)), text = ink.filter(s => s.h < H * 3.4 && s.w < H * 14); if (text.length < 4 || text.length < ink.length * .6) return null;
    const lines = [], body = s => s.h >= H * .5;
    const slope = l => { const b = l.s.filter(body), x = b.map(s => s.x); if (b.length < 4 || Math.max(...x) - Math.min(...x) < H * 3.5) return l.m0; const m = []; for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) if (Math.abs(b[j].x - b[i].x) > H * 1.5) m.push((b[j].y - b[i].y) / (b[j].x - b[i].x)); return m.length ? Math.max(-.6, Math.min(.6, med(m))) : l.m0; };
    const at = (l, x) => { const b = l.s.filter(body).slice(-10), q = b.length ? b : l.s.slice(-3), m = l.m; return med(q.map(s => s.y + m * (x - s.x))); }, add = (l, s) => { l.s.push(s); l.m = slope(l); l.x = s.x; };
    const best = (s, lim) => { let r = null, d = lim; for (const l of lines) { const e = Math.abs(s.y - at(l, s.x)), x0 = Math.min(...l.s.map(q => q.bb[0])), x1 = Math.max(...l.s.map(q => q.bb[2])), far = Math.max(0, x0 - s.x, s.x - x1); if (e + far * .15 < d) { d = e + far * .15; r = l; } } return r; };
    let cur = null; for (const s of text) {
      if (!cur) { lines.push(cur = { s: [], m: 0, m0: 0 }); add(cur, s); continue; }
      const d = s.y - at(cur, s.x), back = s.x < cur.x - H * 3.5; if (!(back && d > H * .8) && Math.abs(d) < H * 1.3) { add(cur, s); continue; }
      const l = best(s, H * (body(s) ? 1.05 : 1.5)); if (l) { add(l, s); cur = l; continue; } const m0 = cur.m; lines.push(cur = { s: [], m: m0, m0 }); add(cur, s);
    }
    for (const l of [...lines]) if (!l.s.some(body) || l.s.length < 2) { lines.splice(lines.indexOf(l), 1); for (const s of l.s) { const k = best(s, H * 1.8); if (k) k.s.push(s); } }
    if (H > 110 || !lines.some(l => l.s.length > 3)) return null; const out = L.map(() => null);
    for (const l of lines) {
      // แนวฐานตัวอักษรจากขอบล่าง ค่ากลางทำให้หางตัวอักษรอย่าง ฎ ญ g y ไม่ดึงเส้นเพี้ยน
      const b = l.s.filter(body), x = b.map(s => s.x), wide = Math.max(...x) - Math.min(...x) > H * 3 && b.length > 3; let m = 0; if (wide) { const q = []; for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) if (Math.abs(b[j].x - b[i].x) > H * 1.5) q.push((b[j].bb[3] - b[i].bb[3]) / (b[j].x - b[i].x)); if (q.length) m = med(q); } if (Math.abs(m) > .55) m = 0;
      const th = -Math.atan(m), c = Math.cos(th), s = Math.sin(th), X0 = Math.min(...l.s.map(q => q.bb[0])), Y0 = med(b.map(q => q.bb[3] - m * (q.x - X0))); l.rot = (px, py) => [X0 + (px - X0) * c - (py - Y0) * s, Y0 + (px - X0) * s + (py - Y0) * c];
      const R = b.map(q => { const [rx, ry] = l.rot(q.x, q.bb[3]); return [rx, ry]; }).sort((a, z) => a[0] - z[0]), base = med(R.map(q => q[1])), sm = R.map(([rx]) => { const w = R.filter(q => Math.abs(q[0] - rx) < H * 3.5); return [rx, w.length < 4 ? 0 : med(w.map(q => q[1])) - base]; });
      l.drift = rx => { if (!wide) return 0; let i = 0; while (i < sm.length && sm[i][0] < rx) i++; if (!i) return sm[0][1]; if (i === sm.length) return sm[i - 1][1]; const [a, u] = sm[i - 1], [z, v] = sm[i]; return u + (v - u) * (z > a ? (rx - a) / (z - a) : 0); };
      l.b = base; l.left = Math.min(...l.s.map(q => l.rot(q.bb[0], q.y)[0])); l.top = Math.min(...l.s.map(q => q.bb[1]));
    }
    lines.sort((a, z) => a.b - z.b); const g = rule === 1 || rule === 4 ? [120, 34] : rule === 2 ? [7, 25] : null;
    // ระยะห่างปกติคือค่ากลาง ช่องไฟระหว่างย่อหน้าคิดเป็นจำนวนเท่าของระยะนั้น จึงเท่ากันทั้งหน้าและย่อหน้ายังแยกกันอยู่
    const d = lines.slice(1).map((l, i) => l.b - lines[i].b), p = med(d) || (g ? g[1] : 1); if (g) { let k = Math.max(1, Math.round(p / g[1])), u = Math.round((lines[0].b + 2 - g[0]) / g[1]); if (H > g[1] * k * .95) k++; const N = d.reduce((n, v) => n + Math.max(1, Math.round(v / p)), 0); while (k > 1 && g[0] + (u + N * k) * g[1] > PH - 24) k--; lines.forEach((l, i) => { if (i) u += Math.max(1, Math.round(d[i - 1] / p)) * k; l.t = g[0] + u * g[1] - 2; }); }
    else { let y = lines[0].b; lines.forEach((l, i) => { if (i) { const q = d[i - 1] / p, n = Math.max(1, Math.round(q)); y += Math.abs(q - n) < .36 ? n * p : d[i - 1]; } l.t = y; }); const off = lines.reduce((a, l) => a + l.b - l.t, 0) / lines.length; lines.forEach(l => l.t += off); }
    const lx = med(lines.map(l => l.left)); for (const l of lines) l.dx = Math.abs(l.left - lx) < H * 1.5 ? lx - l.left : 0;
    const go = (l, s) => { const [rx] = l.rot(s.x, s.y), dy = l.t - l.b - l.drift(rx); return (px, py) => { const q = l.rot(px, py); return [q[0] + l.dx, q[1] + dy]; }; };
    for (const l of lines) for (const s of l.s) out[s.i] = go(l, s);
    // ไฮไลต์ตามบรรทัดที่มันทับอยู่
    for (const s of S) if (s.skip) { let r = null, d = H * 1.3; for (const l of lines) { const e = Math.abs(l.rot(s.x, s.y)[1] - (l.b - H * .5)); if (e < d) { d = e; r = l; } } if (r) out[s.i] = go(r, s); }
    let lo = 0; for (const l of lines) lo = Math.max(lo, l.t + H - PH + 12); return { f: out, n: lines.length, H, over: lo > 0 };
  }
  return { scribble, within, neaten, lines, inside };
})();
if (typeof module !== 'undefined') module.exports = Tidy;
