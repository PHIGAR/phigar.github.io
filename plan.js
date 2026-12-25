'use strict';
/* แพลนเนอร์และแม่แบบหน้า
   - หน้าไม่ได้เก็บเป็นรูป เก็บแค่ชื่อแบบ แล้ววาดใหม่ด้วยสีของกระดาษทุกครั้ง จึงแทบไม่กินที่และซิงก์ไว
   - หน้าของแพลนเนอร์รู้ตัวเองจากรหัสหน้า pl<ปี><m|s><กระดาษ><รหัสเล่ม>-<y|m01|w01|d0315>
     หน้าที่ยังไม่ได้เขียนจึงไม่ต้องเก็บในเครื่องเลย ทั้งปีมีสี่ร้อยกว่าหน้า */
const Plan = (() => {
  const W = 1000, H = 1414, RE = /^pl(\d{4})([ms])(\d?)([a-z0-9]*)-(y|m\d\d|w\d\d|d\d{4})$/, two = n => String(n).padStart(2, '0');
  const MON = [$t('มกราคม'), $t('กุมภาพันธ์'), $t('มีนาคม'), $t('เมษายน'), $t('พฤษภาคม'), $t('มิถุนายน'), $t('กรกฎาคม'), $t('สิงหาคม'), $t('กันยายน'), $t('ตุลาคม'), $t('พฤศจิกายน'), $t('ธันวาคม')], MO = [$t('ม.ค.'), $t('ก.พ.'), $t('มี.ค.'), $t('เม.ย.'), $t('พ.ค.'), $t('มิ.ย.'), $t('ก.ค.'), $t('ส.ค.'), $t('ก.ย.'), $t('ต.ค.'), $t('พ.ย.'), $t('ธ.ค.')];
  const DAY = [$t('อาทิตย์'), $t('จันทร์'), $t('อังคาร'), $t('พุธ'), $t('พฤหัสบดี'), $t('ศุกร์'), $t('เสาร์')], DA = [$t('อา'), $t('จ'), $t('อ'), $t('พ'), $t('พฤ'), $t('ศ'), $t('ส')];
  const MC = ['#4f84e3', '#e2678a', '#ea7f42', '#d99a1c', '#7fa62c', '#38a071', '#249a9b', '#3587c9', '#6872d4', '#9a62ca', '#c860a8', '#cc4c55'], DC = ['#d43f58', '#cf9b0e', '#dd6b98', '#379657', '#e0782a', '#3786cc', '#8259c0'];   // สีประจำวันแบบไทย
  // วันหยุดที่วันที่ตายตัว และที่ขยับตามจันทรคติของแต่ละปี ปีที่ยังไม่มีประกาศจะไม่ใส่ ดีกว่าใส่ผิด
  const FIX = { '0101': $t('ขึ้นปีใหม่'), '0406': $t('วันจักรี'), '0413': $t('สงกรานต์'), '0414': $t('สงกรานต์'), '0415': $t('สงกรานต์'), '0501': $t('วันแรงงาน'), '0504': $t('วันฉัตรมงคล'), '0603': $t('วันเฉลิมฯ พระราชินี'), '0728': $t('วันเฉลิมฯ ร.10'), '0812': $t('วันแม่'), '1013': $t('วันนวมินทรมหาราช'), '1023': $t('วันปิยมหาราช'), '1205': $t('วันพ่อ'), '1210': $t('วันรัฐธรรมนูญ'), '1231': $t('วันสิ้นปี') };
  if (!INTHAI) for (const k in FIX) if (k !== '0101' && k !== '1231') delete FIX[k];
  const MOVE = !INTHAI ? {} : { 2026: { '0303': $t('มาฆบูชา'), '0531': $t('วิสาขบูชา'), '0601': $t('ชดเชยวิสาขบูชา'), '0729': $t('อาสาฬหบูชา'), '0730': $t('เข้าพรรษา'), '1207': $t('ชดเชยวันพ่อ') }, 2027: { '0221': $t('มาฆบูชา'), '0222': $t('ชดเชยมาฆบูชา'), '0503': $t('ชดเชยวันแรงงาน'), '0520': $t('วิสาขบูชา'), '0718': $t('อาสาฬหบูชา'), '0719': $t('เข้าพรรษา'), '1025': $t('ชดเชยวันปิยะฯ'), '1206': $t('ชดเชยวันพ่อ') } };
  const holiday = d => { const k = two(d.getMonth() + 1) + two(d.getDate()); return FIX[k] || (MOVE[d.getFullYear()] || {})[k] || ''; };

  /* ---------- วันและรหัส ---------- */
  const at = (y, m, d) => new Date(y, m, d, 12), add = (d, n) => at(d.getFullYear(), d.getMonth(), d.getDate() + n), dkey = d => 'd' + two(d.getMonth() + 1) + two(d.getDate()), same = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  const monthDays = (y, m) => at(y, m + 1, 0).getDate(), col = (d, ws) => (d.getDay() - ws + 7) % 7, week1 = (y, ws) => { const a = at(y, 0, 1); return add(a, -col(a, ws)); };
  const weekOf = (d, y, ws) => 1 + Math.floor(Math.round((d - week1(y, ws)) / 864e5) / 7), wkey = n => 'w' + two(n), weeks = (y, ws) => weekOf(at(y, 11, 31), y, ws);
  const virt = id => RE.test(id) && !/^pl\d{4}[ms]-/.test(id);
  function parse(s) {
    const m = RE.exec(s || ''); if (!m) return null; const y = +m[1], ws = m[2] === 'm' ? 1 : 0, k = m[5], o = { y, ws, paper: +m[3] || 0, book: m[4], key: k, t: k[0], base: s.slice(0, s.lastIndexOf('-') + 1) };
    if (o.t === 'm') { o.m = +k.slice(1) - 1; if (o.m < 0 || o.m > 11) return null; } if (o.t === 'w') { o.n = +k.slice(1); if (o.n < 1 || o.n > 54) return null; o.d = add(week1(y, ws), (o.n - 1) * 7); } if (o.t === 'd') { o.d = at(y, +k.slice(1, 3) - 1, +k.slice(3)); if (dkey(o.d) !== k) return null; } return o;
  }
  // รหัสหน้าทั้งเล่ม เรียง ปี เดือน สัปดาห์ วัน ปัดหน้าต่อไปจึงเป็นวันถัดไป
  function pages(y, ws, paper, rand) { const b = `pl${y}${ws ? 'm' : 's'}${paper}${rand}-`, l = ['y']; for (let m = 1; m <= 12; m++) l.push('m' + two(m)); for (let n = 1; n <= weeks(y, ws); n++) l.push(wkey(n)); for (let d = at(y, 0, 1); d.getFullYear() === y; d = add(d, 1)) l.push(dkey(d)); return l.map(k => b + k); }
  const short = d => `${d.getDate()} ${MO[d.getMonth()]}`, range = d => { const e = add(d, 6); return d.getMonth() === e.getMonth() ? `${d.getDate()}–${short(e)}` : `${short(d)} – ${short(e)}`; };
  // ชื่อหน้า: สั้นไว้โชว์ที่แถบเลขหน้า ยาวไว้ค้นหา
  function label(s, long) {
    const o = parse(s); if (!o) return GEN[s] ? GEN[s].n : ''; const be = yearOf(o.y);
    if (o.t === 'y') return $t`ปี ${be}`; if (o.t === 'm') return long ? $t`เดือน${MON[o.m]} ${MO[o.m]} ${be}` : `${MON[o.m]}`; if (o.t === 'w') return long ? $t`สัปดาห์ ${range(o.d)} ${be}` : range(o.d);
    return long ? $t`วัน${DAY[o.d.getDay()]}ที่ ${o.d.getDate()} ${MON[o.d.getMonth()]} ${MO[o.d.getMonth()]} ${be} ${holiday(o.d)}` : `${DA[o.d.getDay()]} ${short(o.d)}`;
  }

  /* ---------- เครื่องมือวาด ---------- */
  const F = 'Anuphan, sans-serif', PI = Math.PI;
  function kit(g, o) {
    const ink = o.dark ? '#ecebf1' : '#33363f', dim = o.dark ? '#a3a3ae' : '#7d818c', line = `rgb(${o.rule.map(v => Math.round(v * 255))})`, L = [];
    const T = (s, x, y, z, c = ink, w = 400, al = 'left', max) => { g.font = `${w} ${z}px ${F}`; g.fillStyle = c; g.textAlign = al; g.textBaseline = 'alphabetic'; if (max) { const n = g.measureText(s).width; if (n > max) { g.font = `${w} ${Math.max(9, z * max / n)}px ${F}`; } } g.fillText(s, x, y); };
    const ln = (x0, y0, x1, y1, c = line, w = 1.6, dash) => { g.strokeStyle = c; g.lineWidth = w; g.setLineDash(dash || []); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.setLineDash([]); };
    const box = (x, y, w, h, r = 12, c = line, s = 1.6) => { g.strokeStyle = c; g.lineWidth = s; g.beginPath(); g.roundRect(x, y, w, h, r); g.stroke(); };
    const fill = (x, y, w, h, r, c, a = 1) => { g.globalAlpha = a; g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); g.globalAlpha = 1; };
    const ruled = (x, y, w, n, gap) => { for (let i = 0; i < n; i++) ln(x, y + i * gap, x + w, y + i * gap); };
    const checks = (x, y, w, n, gap, z = 20) => { for (let i = 0; i < n; i++) { const b = y + i * gap; box(x, b - z - 5, z, z, 5, dim, 1.5); ln(x + z + 14, b, x + w, b); } };
    const dots = (x, y, w, h, s = 25) => { g.fillStyle = line; for (let b = y; b <= y + h; b += s) for (let a = x; a <= x + w; a += s) { g.beginPath(); g.arc(a, b, 1.7, 0, 7); g.fill(); } };
    const head = (s, x, y, c = dim) => T(s, x, y, 19, c, 600);
    const link = (x, y, w, h, to) => { L.push([x, y, w, h, to]); };
    // วงด้วยปากกาแดงรอบวันนี้ เส้นไม่กลมเป๊ะและปลายเลยกันเหมือนมือคนวง
    const ring = (x, y, r) => { g.strokeStyle = '#e0364d'; g.lineWidth = Math.min(4.6, Math.max(1.8, r * .11)); g.lineCap = 'round'; g.beginPath(); for (let i = 0; i <= 44; i++) { const a = -2.2 + i / 44 * 7.1, k = r * (1 + .07 * Math.sin(a * 2 + 1) + i / 44 * .1); g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * k * 1.12, y + Math.sin(a) * k * .94); } g.stroke(); g.lineCap = 'butt'; };
    return { g, ink, dim, line, L, T, ln, box, fill, ruled, checks, dots, head, link, ring };
  }

  /* ---------- หน้าแพลนเนอร์ ---------- */
  function tabs(K, o, cur) {
    const { g, T, fill, link, dim } = K, X = 958, tab = (y, h, s, c, on, to, z = 19) => { fill(on ? X - 8 : X, y, W - X + 30, h, 9, c, on ? 1 : .2); g.save(); g.translate(on ? 976 : 980, y + h / 2); g.rotate(PI / 2); T(s, 0, z * .34, z, on ? '#fff' : c, 600, 'center'); g.restore(); link(X - 10, y, W - X + 10, h, to); };
    tab(30, 74, String(yearOf(o.y)), o.t === 'y' ? '#3f4350' : dim, o.t === 'y', 'y', 18); for (let m = 0; m < 12; m++) tab(114 + m * 92, 84, MO[m], MC[m], m === cur, 'm' + two(m + 1)); tab(1228, 100, $t('วันนี้'), '#e0364d', true, 'today');
  }
  // ปฏิทินย่อ กดได้ทุกวัน
  function mini(K, o, m, x, y, w, rh, z, hot) {
    const { T, link, dim, ink, fill, ring, g } = K, cw = w / 7, f = at(o.y, m, 1), s = col(f, o.ws); for (let i = 0; i < 7; i++) T(DA[(i + o.ws) % 7], x + cw * (i + .5), y, z * .82, DC[(i + o.ws) % 7], 600, 'center');
    for (let d = 1; d <= monthDays(o.y, m); d++) {
      const a = at(o.y, m, d), q = s + d - 1, cx = x + cw * (q % 7 + .5), cy = y + rh * (1 + Math.floor(q / 7)), on = hot && same(a, hot), off = a.getDay() === 0 || holiday(a), k = dkey(a); if (on) fill(cx - z * .95, cy - z * 1.28, z * 1.9, z * 1.9, z * .95, MC[m]);
      T(String(d), cx, cy, z, on ? '#fff' : off ? DC[0] : ink, on ? 600 : 400, 'center'); if (o.done(k)) { g.fillStyle = on ? '#fff' : MC[m]; g.beginPath(); g.arc(cx, cy + z * .42, z * .13, 0, 7); g.fill(); } if (same(a, o.now)) ring(cx, cy - z * .34, z * .98); link(cx - cw / 2, cy - rh * .72, cw, rh, k);
    } void dim;
  }
  const arrows = (K, x, y, a, b) => { const { T, dim, link } = K; if (a) { T('‹', x, y, 44, dim, 400, 'center'); link(x - 26, y - 44, 52, 60, a); } if (b) { T('›', x + 56, y, 44, dim, 400, 'center'); link(x + 30, y - 44, 52, 60, b); } };
  const clip = (d, y) => d.getFullYear() === y ? dkey(d) : null;
  const PG = {
    y(K, o) {
      const { T, link, dim, ink } = K; T(String(yearOf(o.y)), 44, 118, 84, ink, 600); T($t`แพลนเนอร์ ค.ศ. ${o.y}`, 262, 112, 24, dim); const w = 278, gx = 26, h = 306;
      for (let m = 0; m < 12; m++) { const x = 40 + (m % 3) * (w + gx), y = 190 + Math.floor(m / 3) * h; T(MON[m], x + 6, y, 27, MC[m], 600); link(x, y - 32, w, 44, 'm' + two(m + 1)); mini(K, o, m, x, y + 38, w, 33, 17.5); } tabs(K, o, -1);
    },
    m(K, o) {
      const { T, ln, link, dim, ink, box, fill, head, dots, checks, line, ring, g } = K, c = MC[o.m], f = at(o.y, o.m, 1), s = col(f, o.ws), n = monthDays(o.y, o.m), rows = Math.ceil((s + n) / 7), x0 = 62, cw = 125, y0 = 196, rh = Math.floor(890 / rows);
      T(MON[o.m], 60, 118, 74, c, 600); T(String(yearOf(o.y)), 890, 118, 34, dim, 400, 'right'); link(780, 80, 116, 50, 'y'); arrows(K, 700, 120, o.m ? 'm' + two(o.m) : null, o.m < 11 ? 'm' + two(o.m + 2) : null);
      for (let i = 0; i < 7; i++) T($t`วัน${DAY[(i + o.ws) % 7]}`, x0 + cw * (i + .5), y0 - 16, 17, DC[(i + o.ws) % 7], 600, 'center', cw - 8);
      for (let q = 0; q < rows * 7; q++) if ((q % 7 + o.ws) % 7 === 0 || (q % 7 + o.ws) % 7 === 6) fill(x0 + q % 7 * cw, y0 + Math.floor(q / 7) * rh, cw, rh, 0, DC[(q % 7 + o.ws) % 7], .045);
      for (let i = 0; i <= rows; i++) ln(x0, y0 + i * rh, x0 + cw * 7, y0 + i * rh); for (let i = 0; i <= 7; i++) ln(x0 + i * cw, y0, x0 + i * cw, y0 + rows * rh);
      for (let r = 0; r < rows; r++) { const a = weekOf(at(o.y, o.m, Math.max(1, r * 7 - s + 1)), o.y, o.ws); T('›', 40, y0 + r * rh + rh / 2 + 12, 36, c, 600, 'center'); link(16, y0 + r * rh, 45, rh, wkey(a)); }
      for (let d = 1; d <= n; d++) {
        const a = at(o.y, o.m, d), q = s + d - 1, x = x0 + q % 7 * cw, y = y0 + Math.floor(q / 7) * rh, h = holiday(a), k = dkey(a); T(String(d), x + 25, y + 35, 26, h || a.getDay() === 0 ? DC[0] : ink, 600, 'center'); if (h) T(h, x + cw - 8, y + rh - 11, 14, DC[0], 500, 'right', cw - 16);
        if (o.done(k)) { g.fillStyle = c; g.beginPath(); g.arc(x + cw - 15, y + 17, 5, 0, 7); g.fill(); } if (same(a, o.now)) ring(x + 25, y + 26, 21); link(x, y, 58, 52, k);
      }
      const yb = y0 + rows * rh + 40; head($t('เป้าหมายเดือนนี้'), x0, yb, c); checks(x0, yb + 50, 420, 5, 40); head($t('จดไว้'), 522, yb, c); box(522, yb + 16, 415, 208, 12, line); dots(541, yb + 36, 380, 175, 24); tabs(K, o, o.m);
    },
    w(K, o) {
      const { T, ln, link, dim, ink, box, fill, head, checks, ring, line } = K, a = o.d, e = add(a, 6), wn = weeks(o.y, o.ws), my = a.getFullYear() === o.y ? a.getMonth() : 0, mz = e.getFullYear() === o.y ? e.getMonth() : 11, c = MC[mz];
      T(range(a), 44, 104, 54, c, 600); T(my === mz ? `${MON[my]} ${yearOf(o.y)}` : $t`${MON[my]} ถึง ${MON[mz]} ${yearOf(o.y)}`, 46, 142, 22, dim); link(40, 118, 420, 36, 'm' + two(mz + 1)); arrows(K, 846, 112, o.n > 1 ? wkey(o.n - 1) : null, o.n < wn ? wkey(o.n + 1) : null);
      for (let i = 0; i < 8; i++) {
        const x = 44 + (i % 2) * 454, y = 174 + Math.floor(i / 2) * 300, w = 438, h = 284; if (i === 7) { box(x, y, w, h, 14, line); head($t('ต้องทำสัปดาห์นี้'), x + 18, y + 34, c); checks(x + 18, y + 80, w - 36, 6, 37); continue; }
        const d = add(a, i), k = clip(d, o.y), dc = DC[d.getDay()], hd = holiday(d); box(x, y, w, h, 14, line); fill(x, y, w, 46, [14, 14, 0, 0], dc, .13); T(String(d.getDate()), x + 34, y + 33, 28, dc, 600, 'center'); T(DAY[d.getDay()], x + 66, y + 31, 20, k ? ink : dim, 600); if (hd) T(hd, x + w - 16, y + 30, 15, DC[0], 500, 'right', 210);
        if (same(d, o.now)) ring(x + 34, y + 23, 20); for (let j = 1; j <= 6; j++) ln(x + 16, y + 46 + j * 36, x + w - 16, y + 46 + j * 36); if (k) link(x, y, w, 46, k);
      } tabs(K, o, mz);
    },
    d(K, o) {
      const { T, ln, link, dim, ink, box, head, checks, dots, line, ring, g } = K, d = o.d, m = d.getMonth(), c = DC[d.getDay()], hd = holiday(d), n = String(d.getDate()), p = clip(add(d, -1), o.y), q = clip(add(d, 1), o.y), wk = weekOf(d, o.y, o.ws);
      T(n, 40, 142, 124, c, 600); const x = n.length > 1 ? 208 : 134; T($t`วัน${DAY[d.getDay()]}`, x, 88, 38, ink, 600); T(`${MON[m]} ${yearOf(o.y)}`, x, 126, 25, MC[m], 600); link(x - 6, 98, 260, 40, 'm' + two(m + 1)); T(hd || $t('ดูทั้งสัปดาห์'), x, 160, 18, hd ? DC[0] : dim, 500); link(x - 6, 140, 260, 32, wkey(wk)); if (same(d, o.now)) ring(n.length > 1 ? 112 : 74, 100, n.length > 1 ? 67 : 46);
      arrows(K, 520, 112, p, q); mini(K, o, m, 640, 52, 290, 29, 15.5, d);
      head($t('ตารางเวลา'), 44, 262, c); for (let i = 0; i < 17; i++) { const y = 306 + i * 63; T(two(i + 6), 74, y + 6, 18, dim, 500, 'right'); ln(88, y, 474, y); if (i < 16) ln(88, y + 31.5, 474, y + 31.5, line, 1.2, [2, 7]); }
      head($t('สำคัญที่สุดวันนี้'), 510, 262, c); for (let i = 0; i < 3; i++) { const y = 312 + i * 48; T(String(i + 1), 520, y - 4, 22, c, 600, 'center'); ln(544, y, 930, y); }
      head($t('ต้องทำ'), 510, 462, c); checks(510, 512, 420, 8, 44); head($t('จดไว้'), 510, 872, c); box(510, 888, 420, 326, 14, line); dots(532, 910, 380, 288, 25.3);
      head($t('ดื่มน้ำ'), 510, 1258); for (let i = 0; i < 8; i++) { const a = 606 + i * 41, y = 1250; g.strokeStyle = '#4c9fdf'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(a, y - 17); g.bezierCurveTo(a + 4, y - 8, a + 11, y - 2, a + 11, y + 5); g.arc(a, y + 5, 11, 0, PI); g.bezierCurveTo(a - 11, y - 2, a - 4, y - 8, a, y - 17); g.stroke(); }
      head($t('วันนี้รู้สึก'), 510, 1318); for (let i = 0; i < 5; i++) { const a = 646 + i * 62, y = 1311, b = (i - 2) * -4.2; g.strokeStyle = dim; g.lineWidth = 1.7; g.beginPath(); g.arc(a, y, 19, 0, 7); g.stroke(); g.fillStyle = dim; for (const s of [-1, 1]) { g.beginPath(); g.arc(a + s * 6.5, y - 5, 1.9, 0, 7); g.fill(); } g.beginPath(); g.moveTo(a - 8, y + 8 - b * .35); g.quadraticCurveTo(a, y + 8 + b * -1.1, a + 8, y + 8 - b * .35); g.stroke(); }
      tabs(K, o, m);
    }
  };

  /* ---------- แม่แบบทั่วไป ไม่ผูกกับวันที่ ---------- */
  const A = '#3f7fd8', title = (K, s, w = 520) => { K.T(s, 60, 96, 38, K.ink, 600); K.T($t('วันที่'), 940 - 210, 92, 19, K.dim); K.ln(784, 96, 940, 96); void w; };
  const table = (K, y0, y1, rh, cols, names) => { const { ln, T, dim, fill } = K, n = Math.floor((y1 - y0) / rh); fill(60, y0, 880, rh, [10, 10, 0, 0], A, .1); for (let i = 0; i <= n; i++) ln(60, y0 + i * rh, 940, y0 + i * rh); let x = 60; cols.forEach((w, i) => { ln(x, y0, x, y0 + n * rh); T(names[i], x + w / 2, y0 + rh / 2 + 7, 19, dim, 600, 'center', w - 8); x += w; }); ln(940, y0, 940, y0 + n * rh); };
  const GEN = {
    todo: { n: $t('สิ่งที่ต้องทำ'), f(K) { title(K, $t('สิ่งที่ต้องทำ')); K.checks(60, 186, 880, 22, 54, 26); } },
    day: { n: $t('แผนประจำวัน'), f(K) { const { T, ln, head, checks, dots, box, line, dim } = K; title(K, $t('แผนวันนี้')); head($t('ตารางเวลา'), 60, 164, A); for (let i = 0; i < 18; i++) { const y = 212 + i * 66; T(two(i + 5), 92, y + 6, 18, dim, 500, 'right'); ln(106, y, 500, y); if (i < 17) ln(106, y + 33, 500, y + 33, line, 1.2, [2, 7]); } head($t('สำคัญที่สุด'), 540, 164, A); for (let i = 0; i < 3; i++) { T(String(i + 1), 550, 212 + i * 50, 22, A, 600, 'center'); ln(574, 216 + i * 50, 940, 216 + i * 50); } head($t('ต้องทำ'), 540, 384, A); checks(540, 436, 400, 10, 46); head($t('จดไว้'), 540, 906, A); box(540, 924, 400, 414, 14, line); dots(562, 946, 360, 372, 25.5); } },
    week: { n: $t('แผนรายสัปดาห์'), f(K, o) { const { T, box, fill, ln, head, checks, line, ink } = K; title(K, $t('แผนสัปดาห์นี้')); for (let i = 0; i < 8; i++) { const x = 60 + (i % 2) * 448, y = 140 + Math.floor(i / 2) * 306, w = 432, h = 290; box(x, y, w, h, 14, line); if (i === 7) { head($t('ต้องทำสัปดาห์นี้'), x + 18, y + 34, A); checks(x + 18, y + 80, w - 36, 6, 38); continue; } const d = (i + 1) % 7; fill(x, y, w, 46, [14, 14, 0, 0], DC[d], .13); T(DAY[d], x + 20, y + 31, 20, ink, 600); for (let j = 1; j <= 6; j++) ln(x + 16, y + 46 + j * 37, x + w - 16, y + 46 + j * 37); } void o; } },
    class: { n: $t('ตารางเรียน'), f(K) { const { T, ln, fill, dim, head, checks } = K, x = 60, y = 150, cw = 126.6, lw = 120, rh = 86; T($t('ตารางเรียน'), 60, 96, 38, K.ink, 600); T($t('เทอม'), 742, 92, 19, dim); ln(796, 96, 940, 96); for (let i = 0; i < 6; i++) { fill(x + lw + i * cw, y, cw, 46, 0, DC[i + 1], .14); T(DAY[i + 1], x + lw + (i + .5) * cw, y + 31, 19, DC[i + 1], 600, 'center', cw - 8); } for (let i = 0; i <= 10; i++) { ln(x, y + 46 + i * rh, 940, y + 46 + i * rh); if (i < 10) T(`${two(i + 8)}.00`, x + lw / 2, y + 46 + i * rh + 30, 18, dim, 500, 'center'); } ln(x, y, 940, y); for (let i = 0; i <= 7; i++) ln(i ? x + lw + (i - 1) * cw : x, y, i ? x + lw + (i - 1) * cw : x, y + 46 + 10 * rh); head($t('งานที่ต้องส่ง'), 60, 1108, A); checks(60, 1158, 880, 5, 46); } },
    meet: { n: $t('บันทึกประชุม'), f(K) { const { T, ln, head, ruled, checks, dim } = K; title(K, $t('บันทึกการประชุม')); T($t('เรื่อง'), 60, 156, 19, dim); ln(120, 160, 940, 160); T($t('ผู้เข้าร่วม'), 60, 206, 19, dim); ln(150, 210, 940, 210); head($t('คุยอะไรกัน'), 60, 270, A); ruled(60, 318, 880, 14, 40); head($t('สรุปว่า'), 60, 896, A); ruled(60, 944, 880, 4, 40); head($t('ใครทำอะไรต่อ'), 60, 1124, A); checks(60, 1174, 880, 5, 44); } },
    habit: { n: $t('ติดตามนิสัย'), f(K) { const { T, ln, fill, dim } = K, x = 250, cw = 690 / 31, y = 160, rh = 66; T($t('ติดตามนิสัย'), 60, 96, 38, K.ink, 600); T($t('เดือน'), 740, 92, 19, dim); ln(796, 96, 940, 96); fill(60, y - 36, 880, 36, [10, 10, 0, 0], A, .1); for (let i = 0; i < 31; i++) T(String(i + 1), x + (i + .5) * cw, y - 12, 13, dim, 500, 'center'); for (let i = 0; i <= 18; i++) ln(60, y + i * rh, 940, y + i * rh); for (let i = 0; i <= 31; i++) ln(x + i * cw, y - 36, x + i * cw, y + 18 * rh, K.line, 1.1); ln(60, y - 36, 60, y + 18 * rh); } },
    money: { n: $t('รายรับรายจ่าย'), f(K) { title(K, $t('รายรับรายจ่าย')); table(K, 140, 1350, 48, [110, 380, 130, 130, 130], [$t('วันที่'), $t('รายการ'), $t('รับ'), $t('จ่าย'), $t('เหลือ')]); } },
    vocab: { n: $t('คำศัพท์'), f(K) { title(K, $t('คำศัพท์')); table(K, 140, 1350, 60, [230, 200, 450], [$t('คำ'), $t('คำอ่าน'), $t('ความหมายและตัวอย่าง')]); } },
    copy: { n: $t('คัดลายมือ'), f(K) { const { ln, line } = K; for (let y = 90; y < 1330; y += 104) { ln(60, y, 940, y, line, 1.2, [3, 7]); ln(60, y + 24, 940, y + 24); ln(60, y + 60, 940, y + 60); ln(60, y + 82, 940, y + 82, line, 1.2, [3, 7]); } } },
    music: { n: $t('บรรทัดห้าเส้น'), f(K) { for (let s = 0; s < 11; s++) for (let i = 0; i < 5; i++) K.ln(60, 90 + s * 114 + i * 14, 940, 90 + s * 114 + i * 14, K.line, 1.5); } },
    graph: { n: $t('กระดาษกราฟ'), f(K) { const { ln, line } = K; for (let i = 0; i <= 90; i++) ln(50 + i * 10, 57, 50 + i * 10, 1357, line, i % 10 ? .45 : i % 50 ? 1.1 : 1.9); for (let i = 0; i <= 130; i++) ln(50, 57 + i * 10, 950, 57 + i * 10, line, i % 10 ? .45 : i % 50 ? 1.1 : 1.9); } },
    iso: { n: $t('จุดสามมิติ'), f(K) { const { g, line } = K; g.fillStyle = line; for (let r = 0; r < 55; r++) for (let c = 0; c < 31 - r % 2; c++) { g.beginPath(); g.arc(50 + c * 30 + r % 2 * 15, 46 + r * 25.2, 2, 0, 7); g.fill(); } } },
    board: { n: $t('สตอรีบอร์ด'), f(K) { for (let i = 0; i < 6; i++) { const x = 60 + (i % 2) * 450, y = 60 + Math.floor(i / 2) * 440; K.box(x, y, 430, 242, 8, K.line, 1.8); K.T(String(i + 1), x + 6, y + 272, 18, K.dim, 600); K.ruled(x, y + 312, 430, 3, 38); } } }
  };
  const gen = s => typeof s === 'string' && Object.hasOwn(GEN, s), ok = s => gen(s) || !!parse(s);

  /* ---------- วาดและลิงก์ ---------- */
  // g ถูกย่อขยายมาแล้วให้หนึ่งหน้า = 1000 x 1414   o = { rule, dark, now, done(key) }
  function paint(g, s, o) { const q = parse(s), K = kit(g, o); g.save(); if (q) PG[q.t](K, Object.assign(q, { now: o.now || new Date(), done: o.done || (() => false) })); else if (GEN[s]) GEN[s].f(K, o); g.restore(); return K.L; }
  const none = () => ({ width: 0 }), ghost = new Proxy({}, { get: (t, k) => k in t ? t[k] : none, set: (t, k, v) => (t[k] = v, true) }), LK = new Map();
  // พื้นที่กดของหน้าแพลนเนอร์ ได้จากการวาดรอบเดียวกับที่เห็นบนกระดาษ จึงตรงกันเสมอ
  function links(s) { const q = parse(s); if (!q) return []; const k = q.y + '|' + q.ws + q.key; if (!LK.has(k)) { if (LK.size > 40) LK.clear(); LK.set(k, paint(ghost, s, { rule: [0, 0, 0] })); } return LK.get(k); }
  const today = o => { const n = new Date(); return n.getFullYear() === o.y ? dkey(at(o.y, n.getMonth(), n.getDate())) : null; };
  return { parse, virt, pages, label, paint, links, ok, today, weeks, holiday, kinds: Object.keys(GEN).map(k => [k, GEN[k].n]), gen };
})();
