'use strict';
/* เครดิตและสิทธิ์การใช้ของงานคนอื่นที่อยู่ในแอพ  เพิ่มของใหม่เมื่อไรต้องเพิ่มที่นี่และใน store/licenses.txt ด้วย */
const Credit = (() => {
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
  const MIT = who => `MIT License

Copyright (c) ${who}

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.`;
  // [ใช้ทำอะไร, ชื่อ, เจ้าของ, สัญญา, ที่อยู่ของสัญญา, ที่อยู่ต้นทาง, สัญญาฉบับเต็ม]
  const list = () => { const more = $t('และผู้ร่วมพัฒนา'), OFL = 'https://openfontlicense.org', AP = 'https://www.apache.org/licenses/LICENSE-2.0', L = [
    [$t('รูปอิโมจิในหมวดของตกแต่ง'), 'Fluent Emoji', 'Microsoft Corporation', 'MIT License', '', 'https://github.com/microsoft/fluentui-emoji', MIT('Microsoft Corporation.')],
    [$t('ฟอนต์ในแอพ'), 'Anuphan, Mali, Itim', 'Cadson Demak ' + more, 'SIL Open Font License 1.1', OFL, 'https://fonts.google.com/?query=Cadson+Demak'],
    [$t('ฟอนต์อื่นที่คุณเลือกเพิ่ม'), 'Google Fonts', $t('เจ้าของแต่ละฟอนต์ ผ่าน Google Fonts'), 'SIL Open Font License 1.1', OFL, 'https://fonts.google.com'],
    [$t('ตัวเปิดไฟล์ PDF'), 'pdf.js 3.11.174', 'Mozilla ' + more, 'Apache License 2.0', AP, 'https://github.com/mozilla/pdf.js']];
    if (!window.claude) L.push([$t('รูปประกอบการเรียน'), 'Wikimedia Commons', $t('ผู้สร้างแต่ละรูป ดูชื่อได้ก่อนวางรูป'), $t('สาธารณสมบัติ CC0 CC BY หรือ CC BY-SA ตามที่ระบุในแต่ละรูป'), 'https://creativecommons.org/licenses/', 'https://commons.wikimedia.org']);
    if (window.MUEK_CUT) L.push([$t('ลบพื้นหลังอัตโนมัติ'), 'U²-Net (u2netp)', 'Xuebin Qin ' + more, 'Apache License 2.0', AP, 'https://github.com/xuebinqin/U-2-Net']);
    if (window.MUEK_READ) L.push([$t('ค้นหาลายมือ'), 'PP-OCRv5', 'PaddlePaddle ' + more, 'Apache License 2.0', AP, 'https://github.com/PaddlePaddle/PaddleOCR']);
    if (window.MUEK_READ || window.MUEK_CUT) L.push([window.MUEK_CUT ? $t('ตัวคำนวณสำหรับลบพื้นหลัง') : $t('ค้นหาลายมือ'), 'ONNX Runtime Web 1.31.1', 'Microsoft Corporation', 'MIT License', '', 'https://github.com/microsoft/onnxruntime', MIT('Microsoft Corporation')]);
    return L; };
  let box = null, from = null; const key = e => { e.stopPropagation(); if (e.key === 'Escape') shut(); };
  function shut() { if (!box) return; removeEventListener('keydown', key, true); box.remove(); box = null; if (from && from.isConnected) from.focus({ preventScroll: true }); }
  const link = (t, u) => { const a = el('a', '', t); a.href = u; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a; };
  function open() {
    if (box) return; from = document.activeElement; box = el('div', 'dim'); box.id = 'cre'; const f = el('div', 'box'), h = el('h2', '', $t('เครดิตและสิทธิ์การใช้')), ul = el('ul'); h.id = 'creH'; f.setAttribute('role', 'dialog'); f.ariaModal = 'true'; f.setAttribute('aria-labelledby', 'creH'); f.tabIndex = -1;
    for (const [use, n, who, lic, lu, src, full] of list()) { const li = el('li'), p = el('p'); li.append(el('small', '', use), el('b', '', n), el('span', '', who)); p.append(lu ? link(lic, lu) : el('span', '', lic), link($t('หน้าต้นทาง'), src)); li.append(p); if (full) { const d = el('details'); d.append(el('summary', '', $t('อ่านสัญญาฉบับเต็ม')), el('pre', '', full)); li.append(d); } ul.append(li); }
    const ac = el('div', 'acts'), x = el('button', 'tb go', $t('ปิด')); x.id = 'creX'; x.type = 'button'; x.onclick = shut; ac.append(x);
    f.append(h, el('p', '', $t('แอพนี้ใช้ผลงานของคนอื่นดังนี้ ขอบคุณทุกคนที่เปิดให้ใช้ฟรี')), ul, el('p', '', $t('กรอบ ป้าย ไอคอน ลายไทย และเครื่องเขียนอื่นในแอพวาดขึ้นเอง') + ' ' + $t('เจ้าของผลงานเหล่านี้ไม่ได้ร่วมทำหรือรับรองแอพนี้')), ac);
    box.append(f); box.onclick = e => { if (e.target === box) shut(); }; document.body.append(box); addEventListener('keydown', key, true); f.focus({ preventScroll: true });
  }
  return { open, shut, list };
})();
