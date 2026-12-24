'use strict';
/* แจ้งปัญหา: จำข้อผิดพลาดล่าสุดไว้ในเครื่อง และส่งให้ผู้พัฒนาเมื่อผู้ใช้กดส่งเองเท่านั้น
   - ไม่ส่งอะไรเอง และไม่จำเนื้อหาในสมุด ข้อความที่ไม่ใช่ภาษาอังกฤษ อีเมล กุญแจ และที่อยู่เว็บถูกตัดออกก่อนจำ
   - ต้องโหลดก่อนไฟล์อื่น และทำงานได้เองแม้ส่วนอื่นของแอพเปิดไม่ขึ้น
   - window.MUEK_HELP = { v: รุ่น, mail: อีเมลผู้พัฒนา, url: ที่รับเรื่อง } ใส่มาตอนสร้างรุ่น ถ้าไม่มีจะใช้วิธีคัดลอกแทน */
// หน้าแรกรุ่นเก่าที่ค้างอยู่ในเครื่องยังไม่มีไฟล์ภาษา ให้ใช้ไทยไปก่อน
if (!window.$t) { window.LANG = 'th'; window.LOC = window.SPEAK = 'th-TH'; window.INTHAI = true; window.yearOf = y => y + 543; window.$t = (s, ...v) => typeof s === 'string' ? s : s.reduce((a, q, i) => a + v[i - 1] + q); }
const Help = (() => {
  const cfg = window.MUEK_HELP || {}, KEY = 'muek-log', RUN = 'muek-run', OUT = 'muek-out', t0 = Date.now();
  const get = (k, d) => { try { return JSON.parse(localStorage[k]) || d; } catch (e) { return d; } }, set = (k, v) => { try { if (v === null) localStorage.removeItem(k); else localStorage[k] = JSON.stringify(v); } catch (e) {} };
  const list = (v => Array.isArray(v) ? v.filter(q => q && typeof q.m === 'string') : [])(get(KEY, [])), steps = []; let slowN = 0, slowMax = 0, info = null;

  /* ---------- จำ ---------- */
  const scrub = t => String(t).replace(/,?\s*"[\s\S]*"(\.\.\.)?\s*(is not valid JSON)/g, ' $2')
    .replace(/(?:https?|wss?):\/\/[^\s"'()<>]+/g, u => { try { const x = new URL(u); return x.origin === location.origin ? x.pathname.split('/').pop() || '/' : x.host; } catch (e) { return 'url'; } })
    .replace(/(?:blob|data|file|content):[^\s"'()<>]+/g, 'file').replace(/[^\s@"'<>]+@[^\s@"'<>]+\.\w+/g, 'mail').replace(/\b(?:ya29\.|eyJ|1\/\/|Bearer )\S+/g, '~').replace(/[^\x20-\x7e\n]+/g, '~').replace(/[\w~+/=-]{28,}/g, '~').trim();
  const show = a => { if (a instanceof Error || a && typeof a === 'object' && typeof a.message === 'string') { const at = String(a.stack || '').split('\n').filter(l => /:\d+:\d+/.test(l)).slice(0, 3).map(l => scrub(l).replace(/^at /, '')).join(' < '); return scrub(`${a.name || 'Error'}${a.code ? ' ' + a.code : ''}: ${a.message}`).slice(0, 300) + (at ? ' @ ' + at.slice(0, 260) : ''); } return a && typeof a === 'object' ? scrub(a.code || a.name || a.type || 'object').slice(0, 80) : scrub(a).slice(0, 300); };
  let saveT = 0; const save = () => { clearTimeout(saveT); saveT = 0; set(KEY, list); };
  // k: u = พังโดยไม่มีใครรับ, c = แอพปิดไปเอง, w = ผิดพลาดแต่แอพรับมือได้
  function note(k, m) {
    if (!m) return; const o = list.find(q => q.k === k && q.m === m); if (o) { o.n++; o.t = Date.now(); list.splice(list.indexOf(o), 1); list.push(o); } else list.push({ k, m, n: 1, t: Date.now(), v: cfg.v || '' });
    while (list.length > 30) { const i = list.findIndex(q => q.k === 'w'); list.splice(i < 0 ? 0 : i, 1); } if (!saveT) saveT = setTimeout(save, 1200);
  }
  addEventListener('error', e => {
    if (e.target && e.target !== window && e.target.tagName) { const u = e.target.src || e.target.href; if (/^(SCRIPT|LINK)$/.test(e.target.tagName) && u) note('u', 'load ' + scrub(u)); return; }
    if (/ResizeObserver loop/.test(e.message) || /^(chrome|moz|safari-web)-extension:/.test(e.filename || '')) return; note('u', e.error ? show(e.error) : scrub(`${e.message} @ ${e.filename}:${e.lineno}`));
  }, true);
  addEventListener('unhandledrejection', e => { const r = e.reason; if (r && r.name === 'AbortError') return; note('u', 'promise ' + show(r)); });
  for (const f of ['warn', 'error']) { const old = console[f]; console[f] = function (...a) { try { note('w', a.map(show).join(' ').slice(0, 500)); } catch (e) {} return old.apply(console, a); }; }
  // กดอะไรไปบ้าง จำเฉพาะชื่อปุ่มภายในของแอพ ไม่จำข้อความบนปุ่ม
  addEventListener('click', e => { const b = e.target.closest && e.target.closest('button,[id]'); if (!b) return; const h = b.id ? b : b.parentElement && b.parentElement.closest('[id]'); if (!h || h.id === 'help' || h.closest('#help')) return; steps.push(h.id + (b === h ? '' : '.' + [...h.querySelectorAll('button')].indexOf(b))); if (steps.length > 24) steps.shift(); }, true);
  try { new PerformanceObserver(l => { for (const e of l.getEntries()) if (e.duration > 200 && Date.now() - t0 > 8000) { slowN++; slowMax = Math.max(slowMax, Math.round(e.duration)); } }).observe({ type: 'longtask' }); } catch (e) {}

  /* ---------- รู้ว่าครั้งก่อนแอพปิดไปเอง ----------
     ตอนแอพอยู่บนจอจะจดเวลาไว้เรื่อยๆ และลบเมื่อพับหรือปิดตามปกติ ถ้าเปิดมาแล้วยังมีของเก่าค้าง แปลว่าครั้งก่อนไม่ได้ปิดเอง */
  let me = ''; try { me = sessionStorage[RUN] || ''; } catch (e) {} const mineId = me || Math.random().toString(36).slice(2, 8); try { sessionStorage[RUN] = mineId; } catch (e) {}
  let died = false, held = 0; const heap = () => { const m = performance.memory; return m ? Math.round(m.usedJSHeapSize / 1048576) : 0; };
  { const r = get(RUN, {}); for (const k in r) { const v = r[k]; if (!v || typeof v.t !== 'number') { delete r[k]; continue; } if (k !== mineId && Date.now() - v.t < 26000) continue; delete r[k]; if (Date.now() - v.t < 14 * 864e5) { died = true; note('c', `closed by itself after ${Math.round((v.t - v.s) / 60000)} min, heap ${+v.h || 0} MB, steps ${scrub((Array.isArray(v.p) ? v.p : []).join(' ')).slice(0, 160)}`); } } set(RUN, Object.keys(r).length ? r : null); }
  const beat = () => { if (document.hidden || held) return; const r = get(RUN, {}); r[mineId] = { t: Date.now(), s: t0, h: heap(), p: steps.slice(-8) }; set(RUN, r); }, rest = () => { const r = get(RUN, {}); delete r[mineId]; set(RUN, Object.keys(r).length ? r : null); if (saveT) save(); };
  addEventListener('pointerdown', () => { held = 1; }, { capture: true, passive: true }); for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => { held = 0; }, { capture: true, passive: true });
  beat(); setInterval(beat, 10000); addEventListener('pagehide', rest); addEventListener('pageshow', e => { if (e.persisted) beat(); }); document.addEventListener('visibilitychange', () => document.hidden ? rest() : beat());

  /* ---------- สิ่งที่จะแนบ ---------- */
  const bad = () => list.filter(q => q.k !== 'w').reduce((a, q) => a + q.n, 0), when = t => { const d = new Date(t), z = n => String(n).padStart(2, '0'); return `${z(d.getDate())}/${z(d.getMonth() + 1)} ${z(d.getHours())}:${z(d.getMinutes())}`; };
  async function facts() {
    const n = navigator, u = n.userAgentData, L = []; let os = n.userAgent; if (u && u.getHighEntropyValues) try { const h = await u.getHighEntropyValues(['platformVersion', 'model']); os = `${u.platform} ${h.platformVersion}${h.model ? ' ' + h.model : ''}, ${(u.brands || []).filter(b => !/not.*brand/i.test(b.brand)).map(b => b.brand + ' ' + b.version).join(' / ')}`; } catch (e) {}
    L.push($t`รุ่นแอพ ${cfg.v || '-'} ${window.claude ? 'claude' : matchMedia('(display-mode:standalone)').matches ? $t('ติดตั้งแล้ว') : $t('เปิดในเบราว์เซอร์')}`, $t`เครื่อง ${os}`, $t`จอ ${innerWidth}x${innerHeight} @${+(devicePixelRatio || 1).toFixed(2)} สัมผัส ${n.maxTouchPoints || 0} จุด, แรม ${n.deviceMemory || '?'} GB, ซีพียู ${n.hardwareConcurrency || '?'}`);
    try { const e = await n.storage.estimate(); L.push($t`พื้นที่ที่ใช้ ${Math.round(e.usage / 1048576)} จาก ${Math.round(e.quota / 1048576)} MB`); } catch (e) {}
    if (info) try { L.push(...info()); } catch (e) { L.push($t('ดูสถานะแอพไม่ได้ ') + show(e)); } else L.push($t('แอพยังเปิดไม่เสร็จ'));
    L.push($t`เปิดมา ${Math.round((Date.now() - t0) / 60000)} นาที, หน่วยความจำ ${heap() || '?'} MB, สะดุด ${slowN} ครั้ง${slowN ? $t` นานสุด ${slowMax} มิลลิวินาที` : ''}${n.onLine === false ? $t(', ไม่มีเน็ต') : ''}`);
    if (steps.length) L.push($t('ปุ่มที่กดล่าสุด ') + steps.slice(-16).join(' '));
    const e = list.slice(-14).reverse(); L.push(e.length ? $t('ข้อผิดพลาดล่าสุด') : $t('ไม่มีข้อผิดพลาดที่จำไว้')); for (const q of e) L.push(`${when(q.t)} ${{ u: $t('พัง'), c: $t('ปิดไปเอง'), w: $t('เตือน') }[q.k] || ''}${q.n > 1 ? ' x' + q.n : ''}${q.v && q.v !== cfg.v ? $t(' (รุ่น ') + q.v + ')' : ''} ${q.m}`); return L.join('\n').slice(0, 7000);
  }

  /* ---------- ส่ง ---------- */
  const KINDS = [['bug', $t('ใช้ไม่ได้')], ['slow', $t('กระตุก')], ['want', $t('อยากให้มี')], ['other', $t('อื่นๆ')]], draft = { k: 'bug', t: '', c: '', d: true };
  const post = async m => { const r = await fetch(cfg.url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(m), signal: AbortSignal.timeout(20000) }); if (!r.ok) throw Object.assign(new Error('report ' + r.status), { status: r.status }); };
  let going = false; async function later() { if (going || !cfg.url || navigator.onLine === false) return; going = true; try { for (let l; (l = get(OUT, [])).length;) { try { await post(l[0]); } catch (e) { if (e.status !== 400 && e.status !== 413) break; } set(OUT, l.length > 1 ? get(OUT, []).slice(1) : null); } } finally { going = false; } }
  if (cfg.url) { setTimeout(later, 9000); addEventListener('online', () => setTimeout(later, 1500)); }
  async function copy(t) { try { await navigator.clipboard.writeText(t); return true; } catch (e) { const a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0'; (document.getElementById('help') || document.body).append(a); a.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (x) {} a.remove(); return ok; } }
  const forget = () => { list.length = 0; save(); draft.t = ''; };

  /* ---------- หน้าต่าง ---------- */
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };
  let box = null, off = []; const close = () => { if (!box) return; box.remove(); box = null; off.forEach(f => f()); off = []; };
  function open() {
    if (box) return; const from = document.activeElement; box = el('div', 'dim'); box.id = 'help'; const f = el('form', 'box'); f.setAttribute('role', 'dialog'); f.setAttribute('aria-modal', 'true'); f.setAttribute('aria-labelledby', 'hpH'); f.tabIndex = -1; box.append(f);
    const h = el('h2', '', $t('แจ้งปัญหาหรือส่งความเห็น')); h.id = 'hpH'; const g = el('div', 'g'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', $t('เรื่องที่แจ้ง'));
    KINDS.forEach(([k, n]) => { const b = el('button', 'tb', n); b.type = 'button'; const on = () => { b.classList.toggle('on', draft.k === k); b.setAttribute('aria-pressed', draft.k === k); }; on(); b.onclick = () => { draft.k = k; [...g.children].forEach(c => c.sync()); hint(); }; b.sync = on; g.append(b); });
    const la = el('label', ''), ta = el('textarea'); la.htmlFor = ta.id = 'hpT'; ta.rows = 5; ta.maxLength = 3000; ta.value = draft.t; ta.oninput = () => { draft.t = ta.value; er.textContent = ''; }; const hint = () => { la.textContent = draft.k === 'want' ? $t('อยากให้แอพทำอะไรได้') : draft.k === 'other' ? $t('เล่าให้ฟังหน่อย') : $t('เกิดอะไรขึ้น ตอนนั้นกำลังทำอะไรอยู่'); }; hint();
    const er = el('p', 'er'); er.setAttribute('role', 'alert'); const more = []; if (cfg.url) { const lc = el('label', '', $t('อีเมลหรือไลน์ให้ติดต่อกลับ ไม่ใส่ก็ได้')), c = el('input'); lc.htmlFor = c.id = 'hpC'; c.maxLength = 120; c.autocomplete = 'email'; c.value = draft.c; c.oninput = () => { draft.c = c.value; }; more.push(lc, c); }
    const at = el('label', 'rsb'), ck = el('input'), tx = el('span'); ck.type = 'checkbox'; ck.checked = draft.d; ck.onchange = () => { draft.d = ck.checked; }; tx.append(el('b', '', $t('แนบข้อมูลเครื่องและข้อผิดพลาด')), el('small', '', $t('ช่วยให้หาสาเหตุเจอ ไม่มีสิ่งที่เขียนในสมุด'))); at.append(ck, tx);
    const de = el('details'), pre = el('pre', '', $t('กำลังรวบรวม')); de.append(el('summary', '', $t('ดูข้อมูลที่จะแนบ')), pre); const ready = facts().then(t => pre.textContent = t);
    const ac = el('div', 'acts'), x = el('button', 'tb', $t('ปิด')), cp = el('button', 'tb', $t('คัดลอก')), go = el('button', 'tb go', cfg.url ? $t('ส่ง') : $t('เขียนอีเมล')); x.type = cp.type = 'button'; x.id = 'hpX'; go.id = 'hpGo'; cp.id = 'hpCp'; x.onclick = close; if (!cfg.url && !cfg.mail) { cp.className = 'tb go'; ac.append(x, cp); } else ac.append(x, cp, go);
    const foot = cfg.mail ? el('p', 'ft', cfg.url ? $t('หรือเขียนถึง ') + cfg.mail : $t('ส่งถึง ') + cfg.mail) : null; f.append(h, g, la, ta, er, ...more, at, de, ...(foot ? [foot] : []), ac);
    const full = async () => { await ready; return `[${KINDS.find(q => q[0] === draft.k)[1]}] ${draft.t.trim()}` + (draft.d ? '\n\n---\n' + pre.textContent : ''); }, need = () => { if (draft.t.trim().length > 2) return false; er.textContent = $t('เล่าสั้นๆ ก่อนส่ง'); ta.focus(); return true; };
    const done = m => { f.replaceChildren(el('h2', '', $t('ขอบคุณ')), el('p', '', m)); const a = el('div', 'acts'), b = el('button', 'tb go', $t('เสร็จ')); b.type = 'button'; b.id = 'hpX'; b.onclick = close; a.append(b); f.append(a); b.focus(); };
    cp.onclick = async () => { const ok = await copy(await full()); er.textContent = ok ? '' : $t('คัดลอกไม่สำเร็จ เปิด "ดูข้อมูลที่จะแนบ" แล้วเลือกข้อความเอง'); if (ok) { cp.textContent = $t('คัดลอกแล้ว'); setTimeout(() => { cp.textContent = $t('คัดลอก'); }, 1800); } };
    f.onsubmit = async e => {
      e.preventDefault(); if (need() || go.disabled || !go.isConnected) return;
      if (!cfg.url) return mail(await full(), f, er);
      go.disabled = true; go.textContent = $t('กำลังส่ง'); await ready; const m = { k: draft.k, t: draft.t.trim(), c: draft.c.trim(), v: cfg.v || '', d: draft.d ? pre.textContent : '' }; const stay = () => { set(OUT, [...get(OUT, []), m].slice(-5)); forget(); if (box) done($t('ตอนนี้ต่อเน็ตไม่ได้ แอพจะส่งให้เองเมื่อมีเน็ต')); };
      if (navigator.onLine === false) return stay(); try { await post(m); forget(); if (box) done($t('ได้รับเรื่องแล้ว') + (m.c ? $t(' ถ้ามีอะไรต้องถามเพิ่ม จะติดต่อกลับไป') : '')); } catch (x) { if (!x.status) return stay(); if (!box) return; go.disabled = false; go.textContent = $t('ส่ง'); er.textContent = x.status === 429 ? $t('ส่งหลายครั้งติดกันแล้ว รอสักพักแล้วลองใหม่') : $t('ส่งไม่สำเร็จ ลองใหม่') + (cfg.mail ? $t(' หรือกดคัดลอกแล้วส่งไปที่ ') + cfg.mail : ''); }
    };
    // ระหว่างเปิดอยู่ แป้นพิมพ์ต้องไม่ไปถึงทางลัดของแอพ และส่วนอื่นกดไม่ได้
    for (const t of ['keydown', 'keyup', 'paste', 'copy', 'cut']) { const k = e => { if (e.type === 'keydown' && e.key === 'Escape') { e.preventDefault(); close(); } e.stopImmediatePropagation(); }; addEventListener(t, k, true); off.push(() => removeEventListener(t, k, true)); }
    for (const c of [...document.body.children]) if (!c.inert && c.id !== 'toast') { c.inert = true; off.push(() => { c.inert = false; }); } off.push(() => { if (from && from.isConnected && from.focus) from.focus({ preventScroll: true }); });
    let dn = null; box.onpointerdown = e => { dn = e.target; }; box.onclick = e => { if (e.target === box && dn === box && !draft.t.trim()) close(); }; document.body.append(box); if (matchMedia('(pointer:fine)').matches && !navigator.maxTouchPoints) ta.focus(); else f.focus({ preventScroll: true });
  }
  // ลิงก์อีเมลยาวได้จำกัดบน Windows ถ้ายาวเกินจึงคัดลอกไว้ให้วางเอง
  async function mail(t, f, er) {
    const sub = $t('สมุดหมึกจริง: ') + KINDS.find(q => q[0] === draft.k)[1], u = b => `mailto:${cfg.mail}?subject=${encodeURIComponent(sub)}&body=${encodeURIComponent(b)}`; let to = u(t);
    if (to.length > (/Android/.test(navigator.userAgent) ? 12000 : 1900)) { const ok = await copy(t); to = u(ok ? $t('วางข้อความที่คัดลอกไว้ตรงนี้') : draft.t.trim().slice(0, 120)); er.textContent = ok ? $t('คัดลอกรายละเอียดไว้แล้ว วางลงในอีเมลได้เลย') : $t('กดคัดลอก แล้ววางลงในอีเมล'); } else er.textContent = $t('ถ้าแอพอีเมลไม่เปิด ให้กดคัดลอกแล้วส่งไปที่ ') + cfg.mail;
    er.classList.add('ok'); const a = el('a'); a.href = to; a.target = '_top'; f.append(a); a.click(); a.remove();
  }

  /* ---------- แอพเปิดไม่ขึ้น: มีปุ่มแจ้งที่หน้าเปิดด้วย ---------- */
  function stuck() { const s = document.getElementById('splash'); if (!s || document.getElementById('spH')) return; const b = el('button', 'tb', $t('แจ้งปัญหา')); b.id = 'spH'; b.type = 'button'; b.onclick = open; s.append(b); }
  setTimeout(stuck, 30000);
  return { open, close, stuck, note, facts, bad, scrub, list, get died() { return died; }, set info(f) { info = f; } };
})();
