'use strict';
/* เสียงคู่กับโน้ต
   - อัดเป็นท่อนละ 1 นาที เหลื่อมกันเล็กน้อยเพื่อไม่ให้เสียงขาด เขียนลงเครื่องทุก 5 วินาที ปิดแอพกลางคันจึงเสียไม่เกินนั้น
   - marks = [หน้า, เส้นหรือข้อความ, เวลา ms] ใช้เลขประจำเส้น (seed) ที่ติดไปกับเส้นแม้ถูกย้ายหรือลบบางส่วน
   - เสียงอยู่ในฐานข้อมูลแยก muek-audio ไม่ปนกับสมุด */
function makeVoice(app) {
  const PIECE = 60000, wait = ms => new Promise(r => setTimeout(r, ms)), recs = new Map(), uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  let db = null; const mem = new Map(), run = (st, mode, f) => new Promise((r, j) => { const t = db.transaction(st, mode), q = f(t.objectStore(st)); t.oncomplete = () => r(q && q.result); t.onerror = t.onabort = () => j(t.error); });
  const open = () => new Promise(r => { try { const q = indexedDB.open('muek-audio', 1); q.onupgradeneeded = () => { q.result.createObjectStore('recs', { keyPath: 'id' }); q.result.createObjectStore('segs', { keyPath: 'id' }); }; q.onsuccess = () => { db = q.result; r(); }; q.onerror = () => r(); } catch (e) { r(); } });
  const save = async r => { if (db) try { await run('recs', 'readwrite', s => s.put(JSON.parse(JSON.stringify(r)))); } catch (e) { app.fail(e); } };
  const putSeg = async (id, i, blob) => { const k = id + '~' + i; if (db) try { await run('segs', 'readwrite', s => s.put({ id: k, blob })); return; } catch (e) { app.fail(e); } mem.set(k, blob); };
  const getSeg = async (id, i) => { const k = id + '~' + i; if (mem.has(k)) return mem.get(k); if (db) try { const q = await run('segs', 'readonly', s => s.get(k)); return q ? q.blob : null; } catch (e) {} return null; };

  /* อัด */
  let R = null;
  const now = () => !R ? 0 : R.paused ? R.acc : R.acc + performance.now() - R.t0;
  const MIME = ['audio/webm;codecs=opus', 'audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/webm', 'audio/ogg;codecs=opus'];
  function piece() {
    const r = R.rec, sg = { o: Math.round(now()), d: 0, a: null, m: R.mime.split(';')[0], live: 1 }, i = r.segs.length, parts = [], mr = new MediaRecorder(R.stream, { mimeType: R.mime, audioBitsPerSecond: 24000 }); let last = Promise.resolve();
    mr.ondataavailable = e => { if (!e.data.size) return; parts.push(e.data); if (sg.live) sg.d = Math.round(now()) - sg.o; const b = new Blob(parts, { type: sg.m }); last = last.then(() => putSeg(r.id, i, b)).then(() => { r.len = Math.max(r.len, sg.o + sg.d); r.beat = Date.now(); return save(r); }); };
    const p = { sg, stop: () => new Promise(done => { if (mr.state === 'inactive') return done(); sg.d = Math.round(now()) - sg.o; delete sg.live; mr.onstop = () => last.then(() => { app.pieceDone(); done(); }); mr.stop(); }) };
    mr.start(5000); r.segs.push(sg); R.cur = p;
  }
  async function start(book, page) {
    if (R) return; if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) throw { name: 'NotSupported' };
    const mime = MIME.find(m => MediaRecorder.isTypeSupported(m)); if (!mime) throw { name: 'NotSupported' };
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: true } });
    const rec = { id: uid(), book, at: Date.now(), title: '', tt: 0, len: 0, segs: [], marks: [], nav: [[0, page]], live: 1, beat: Date.now(), up: 1 };
    R = { rec, stream, mime, acc: 0, t0: performance.now(), paused: false, quiet: 0 }; recs.set(rec.id, rec); try { piece(); } catch (e) { stream.getTracks().forEach(t => t.stop()); recs.delete(rec.id); R = null; throw e; }
    stream.getTracks()[0].onended = () => { if (R && R.stream === stream) { stop(); app.lost(); } };
    try { const c = R.ctx = new AudioContext(), a = R.an = c.createAnalyser(); a.fftSize = 512; c.createMediaStreamSource(stream).connect(a); R.buf = new Float32Array(512); } catch (e) {}
    lock(); R.tick = setInterval(tick, 150); save(rec); app.recState();
  }
  const lock = async () => { try { if (R && !document.hidden && navigator.wakeLock) R.wake = await navigator.wakeLock.request('screen'); } catch (e) {} };
  document.addEventListener('visibilitychange', lock);
  function tick() {
    let lv = 0; if (R.an && !R.paused) { R.an.getFloatTimeDomainData(R.buf); let s = 0; for (const v of R.buf) s += v * v; lv = Math.sqrt(s / R.buf.length); R.quiet = lv < .0004 ? R.quiet + 1 : 0; if (R.quiet === 50) app.silent(); }
    if (Date.now() - (R.rec.beat || 0) > 8000) { R.rec.beat = Date.now(); save(R.rec); }
    app.recTick(now(), Math.min(1, Math.sqrt(lv) * 2.4), R.paused);
    if (!R.paused && now() - R.cur.sg.o > PIECE && !R.turn) { R.turn = true; const old = R.cur, me = R; (async () => { try { piece(); await wait(300); await old.stop(); } catch (e) { await old.stop(); if (R === me && !R.paused) piece(); } })().catch(app.fail).finally(() => { me.turn = false; }); }
  }
  async function pause() { if (!R || R.busy || R.turn) return; const me = R; R.busy = true; try { if (R.paused) { R.t0 = performance.now(); R.paused = false; piece(); } else { const c = R.cur, s = c.stop(); R.acc = now(); R.paused = true; await s; } } finally { me.busy = false; app.recState(); } }
  async function stop() {
    if (!R) return null; const me = R, r = me.rec; clearInterval(me.tick); const t = Math.round(now()), s = me.paused ? null : me.cur.stop(); R = null; app.recState(); await s; for (let i = 0; me.turn && i < 40; i++) await wait(50);
    me.stream.getTracks().forEach(t => t.stop()); if (me.ctx) me.ctx.close(); if (me.wake) me.wake.release().catch(() => {}); r.len = t; delete r.live; delete r.beat; if (t < 700) { await remove(r.id); return null; } r.up = 1; await save(r); app.changed(); app.kick(); return r;
  }
  const same = b => !!R && R.rec.book === b;
  const mark = (pid, key, t) => R.rec.marks.push([pid, key, Math.round(t)]);
  function onPage(pid) { const n = R.rec.nav; if (n[n.length - 1][1] !== pid) n.push([Math.round(now()), pid]); }

  /* ฟัง: แปลงแต่ละท่อนเป็น WAV ก่อน ทุกเบราว์เซอร์จึงกระโดดไปเวลาไหนก็ได้แม่นเท่ากัน */
  const A = new Audio(); A.preload = 'auto'; A.preservesPitch = true; const urls = new Map(); let L = null;
  function wav(d, rate) { const n = d.length, b = new ArrayBuffer(44 + n * 2), v = new DataView(b), w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); }; w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true); const o = new Int16Array(b, 44); for (let i = 0; i < n; i++) o[i] = Math.max(-1, Math.min(1, d[i])) * 32767; return new Blob([b], { type: 'audio/wav' }); }
  function url(r, i) {
    const k = r.id + '~' + i; if (urls.has(k)) { const p = urls.get(k); urls.delete(k); urls.set(k, p); return p; }
    const p = (async () => { const sg = r.segs[i]; let b = await getSeg(r.id, i); if (!b && sg.a) { b = await app.fetchAudio(r, i); if (b) await putSeg(r.id, i, b); } if (!b) throw { name: 'missing' }; try { const c = new OfflineAudioContext(1, 1, 24000), q = await c.decodeAudioData(await b.arrayBuffer()); b = wav(q.getChannelData(0), 24000); } catch (e) { b = new Blob([b], { type: sg.m }); } return URL.createObjectURL(b); })();
    urls.set(k, p); p.catch(() => urls.delete(k)); while (urls.size > 4) { const [ok, op] = urls.entries().next().value; urls.delete(ok); op.then(u => URL.revokeObjectURL(u), () => {}); } return p;
  }
  function load(r) { unload(); L = { r, i: -1, t: 0, on: false, busy: 0, rate: 1 }; A.src = URL.createObjectURL(wav(new Float32Array(240), 24000)); A.play().catch(() => {}); }
  function unload() { L = null; A.pause(); A.removeAttribute('src'); }
  const time = () => !L ? 0 : L.busy || L.i < 0 ? L.t : Math.min(L.r.len, L.r.segs[L.i].o + A.currentTime * 1000);
  async function seek(t, on = L.on) {
    const me = L, r = me.r, job = me.job = {}; me.t = t = Math.max(0, Math.min(r.len, t)); me.on = on && t < r.len - 30; me.busy = 1; app.playState(); let i = 0; r.segs.forEach((s, j) => { if (s.o <= t) i = j; });
    try {
      const u = await url(r, i); if (L !== me || me.job !== job) return;
      if (me.i !== i || A.src !== u) { me.i = i; A.defaultPlaybackRate = me.rate; A.src = u; await new Promise((ok, no) => { A.onloadedmetadata = ok; A.onerror = () => no({ name: 'decode' }); }); if (L !== me || me.job !== job) return; }
      A.playbackRate = me.rate; const at = Math.max(0, (t - r.segs[i].o) / 1000); A.currentTime = Math.min(at, Math.max(0, (A.duration || at) - .02)); me.busy = 0; if (me.on) await A.play(); else A.pause(); if (r.segs[i + 1]) url(r, i + 1).catch(() => {});
    } catch (e) { if (L !== me || me.job !== job || e.name === 'AbortError') return; me.busy = 0; me.on = false; me.i = -1; app.playFail(e.name); }
    if (L === me) app.playState();
  }
  A.onended = () => { if (!L || L.busy || !L.on) return; const n = L.r.segs[L.i + 1]; if (n) seek(n.o, true); else { L.on = false; L.t = L.r.len; L.i = -1; app.playState(); } };
  function step() { if (L && L.on && !L.busy && L.i >= 0) { const n = L.r.segs[L.i + 1]; if (n && time() >= n.o) seek(n.o, true); } return time(); }

  /* จัดการ */
  // เสียงที่ค้างจากการปิดแอพกลางคัน: เก็บส่วนที่เขียนลงเครื่องแล้ว ถ้าเพิ่งมีการเขียนอยู่อาจเป็นอีกแท็บกำลังอัด จึงรอดูก่อน
  async function adopt(r) {
    if (R && R.rec.id === r.id) return; if (r.live && Date.now() - (r.beat || 0) < 20000) { setTimeout(async () => { try { const q = await run('recs', 'readonly', s => s.get(r.id)); if (q) { await adopt(q); app.changed(); app.kick(); } } catch (e) {} }, 21000); return; }
    if (r.live) { r.segs.forEach(s => delete s.live); r.segs = r.segs.filter(s => s.d > 0); r.len = Math.max(0, ...r.segs.map(s => s.o + s.d)); delete r.live; delete r.beat; r.up = 1; if (!r.len) return wipe(r); await save(r); } recs.set(r.id, r);
  }
  async function boot() { await open(); if (db) try { for (const r of await run('recs', 'readonly', s => s.getAll())) await adopt(r); } catch (e) { app.fail(e); } }
  async function wipe(r) { recs.delete(r.id); if (L && L.r.id === r.id) app.stopPlay(); for (let i = 0; i < r.segs.length; i++) { mem.delete(r.id + '~' + i); if (db) await run('segs', 'readwrite', s => s.delete(r.id + '~' + i)).catch(() => {}); } if (db) await run('recs', 'readwrite', s => s.delete(r.id)).catch(() => {}); }
  async function remove(id) { const r = recs.get(id); if (!r) return; app.dropRec(r); await wipe(r); app.changed(); app.kick(); }
  // เสียงจากไฟล์สำรอง
  async function take(r, blobs) { for (const [i, b] of blobs.entries()) if (b) await putSeg(r.id, i, b); recs.set(r.id, r); await save(r); app.changed(); app.kick(); }
  return {
    recs, adopt: take, boot, start, stop, pause, same, mark, onPage, now, load, unload, seek, step, time, remove, wipe, save, getSeg,
    get on() { return !!R; }, get paused() { return !!R && R.paused; }, get playing() { return !!L && L.on; }, get busy() { return !!L && !!L.busy; }, get rate() { return L ? L.rate : 1; }, set rate(v) { if (L) { L.rate = v; A.playbackRate = v; } },
    of: b => [...recs.values()].filter(r => r.book === b && !r.live).sort((a, z) => z.at - a.at),
    async rename(r, t) { r.title = t; r.tt = Date.now(); r.up = 1; await save(r); app.changed(); app.kick(); }
  };
}
