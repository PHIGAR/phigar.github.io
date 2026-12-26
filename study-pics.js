'use strict';
/* รูปประกอบการเรียน: ค้นภาพจากคลังภาพเสรีของ Wikipedia (Wikimedia Commons) ด้วยคำไทย แล้ววางลงหน้า
   - เอาเฉพาะภาพที่ใช้ฟรีได้จริง: สาธารณสมบัติ CC0 CC BY และ CC BY-SA  แบบที่ต้องให้เครดิตจะมีข้อความเครดิตวางใต้รูปให้
   - ส่งออกไปเฉพาะคำค้น ไม่ส่งสิ่งที่เขียนในสมุด  ชื่อภาพกับชื่อผู้สร้างมาจากคนนอก จึงแสดงเป็นข้อความธรรมดาเท่านั้น */
const Topics = (() => {
  // [ชื่อไทย (คั่นด้วย / ถ้ามีหลายชื่อ), ชื่อบทความอังกฤษ, คำค้นภาพ]
  const RAW = {
    body: [$t('ร่างกาย'), `สมอง|Human brain|human brain anatomy diagram
หัวใจ|Heart|human heart diagram
ปอด/ระบบหายใจ|Respiratory system|respiratory system diagram
กล้ามเนื้อทั้งตัว/กล้ามเนื้อ/ระบบกล้ามเนื้อ|Muscular system|muscular system diagram
กล้ามเนื้อขา/กล้ามเนื้อต้นขา|Thigh|leg muscles anatomy
กล้ามเนื้อน่อง|Calf (leg)|calf muscles anatomy
กล้ามเนื้อแขน/กล้ามเนื้อต้นแขน|Arm|arm muscles anatomy
กล้ามเนื้อไหล่/ไหล่|Shoulder|shoulder muscles anatomy
กล้ามเนื้อหลัง|Human back|back muscles anatomy
กล้ามเนื้ออก|Pectoralis major|pectoral muscles anatomy
กล้ามเนื้อท้อง/กล้ามเนื้อหน้าท้อง|Abdominal wall|abdominal muscles anatomy
กล้ามเนื้อหน้า/กล้ามเนื้อใบหน้า|Facial muscles|facial muscles anatomy
กล้ามเนื้อคอ|Neck|neck muscles anatomy
กระดูกทั้งตัว/โครงกระดูก/กระดูก|Human skeleton|human skeleton diagram
กะโหลก/กะโหลกศีรษะ|Human skull|human skull diagram
กระดูกสันหลัง|Vertebral column|vertebral column diagram
ซี่โครง|Rib cage|rib cage diagram
กระดูกมือ/มือ|Hand|hand bones diagram
กระดูกเท้า/เท้า|Foot|foot bones diagram
ข้อเข่า/เข่า|Knee|knee anatomy diagram
ข้อต่อ|Joint|synovial joint diagram
ตา/ดวงตา/ลูกตา|Human eye|human eye diagram
หู|Ear|ear anatomy diagram
จมูก|Human nose|nose cavity anatomy
ลิ้น|Tongue|tongue taste anatomy
ฟัน|Tooth|tooth section diagram
ผิวหนัง|Human skin|skin layers diagram
ผม/เส้นผม|Hair follicle|hair follicle diagram
ระบบย่อยอาหาร/ทางเดินอาหาร|Human digestive system|digestive system diagram
กระเพาะอาหาร|Stomach|stomach diagram
ลำไส้เล็ก/ลำไส้|Small intestine|small intestine villi diagram
ตับ|Liver|liver anatomy diagram
ตับอ่อน|Pancreas|pancreas diagram
ไต|Kidney|kidney diagram
หน่วยไต/เนฟรอน|Nephron|nephron diagram
ระบบขับถ่าย/ระบบปัสสาวะ|Urinary system|urinary system diagram
ระบบไหลเวียนเลือด/ระบบไหลเวียนโลหิต/หลอดเลือด|Circulatory system|circulatory system diagram
เม็ดเลือด/เลือด|Blood cell|blood cells diagram
ระบบประสาท|Nervous system|nervous system diagram
เซลล์ประสาท|Neuron|neuron diagram
ไซแนปส์|Synapse|synapse diagram
ไขสันหลัง|Spinal cord|spinal cord section diagram
ระบบต่อมไร้ท่อ/ต่อมไร้ท่อ/ฮอร์โมน|Endocrine system|endocrine system diagram
ระบบน้ำเหลือง|Lymphatic system|lymphatic system diagram
ระบบภูมิคุ้มกัน|Immune system|immune system diagram
ระบบสืบพันธุ์เพศหญิง/มดลูก|Female reproductive system|female reproductive system diagram
ระบบสืบพันธุ์เพศชาย|Male reproductive system|male reproductive system diagram
ทารกในครรภ์/ตัวอ่อน|Human embryonic development|embryo development diagram`],
    bio: [$t('ชีววิทยา'), `เซลล์สัตว์/เซลล์|Cell (biology)|animal cell diagram
เซลล์พืช|Plant cell|plant cell diagram
แบคทีเรีย|Bacteria|bacteria cell diagram
ไวรัส|Virus|virus structure diagram
ไมโทคอนเดรีย|Mitochondrion|mitochondrion diagram
คลอโรพลาสต์|Chloroplast|chloroplast diagram
เยื่อหุ้มเซลล์|Cell membrane|cell membrane diagram
ดีเอ็นเอ/dna|DNA|dna structure diagram
โครโมโซม|Chromosome|chromosome diagram
ไมโทซิส/การแบ่งเซลล์|Mitosis|mitosis stages diagram
ไมโอซิส|Meiosis|meiosis stages diagram
การสังเคราะห์โปรตีน|Protein biosynthesis|transcription translation diagram
การสังเคราะห์ด้วยแสง|Photosynthesis|photosynthesis diagram
การหายใจระดับเซลล์|Cellular respiration|cellular respiration diagram
วัฏจักรเครบส์|Citric acid cycle|citric acid cycle diagram
ดอกไม้/ส่วนประกอบของดอก|Flower|flower parts diagram
ใบไม้/โครงสร้างใบ|Leaf|leaf anatomy diagram
ราก|Root|root anatomy diagram
ลำต้น|Plant stem|plant stem section diagram
เมล็ด|Seed|seed structure diagram
วงจรชีวิตผีเสื้อ/ผีเสื้อ|Butterfly|butterfly life cycle
วงจรชีวิตกบ/กบ|Frog|frog life cycle diagram
แมลง|Insect|insect anatomy diagram
ปลา|Fish anatomy|fish anatomy diagram
นก|Bird anatomy|bird anatomy diagram
ห่วงโซ่อาหาร/สายใยอาหาร|Food web|food web diagram
วัฏจักรคาร์บอน|Carbon cycle|carbon cycle diagram
วัฏจักรไนโตรเจน|Nitrogen cycle|nitrogen cycle diagram
วิวัฒนาการ|Human evolution|human evolution diagram
พันธุศาสตร์/ตารางพันเนตต์|Punnett square|punnett square`],
    chem: [$t('เคมี'), `ตารางธาตุ|Periodic table|periodic table
อะตอม/โครงสร้างอะตอม|Atom|atom model diagram
ออร์บิทัล|Atomic orbital|atomic orbitals
พันธะเคมี|Chemical bond|covalent ionic bond diagram
รูปร่างโมเลกุล|VSEPR theory|vsepr molecular geometry
โมเลกุลน้ำ/น้ำ|Properties of water|water molecule diagram
สถานะของสาร|State of matter|states of matter diagram
ค่าพีเอช/กรดเบส|PH|ph scale
เครื่องแก้ว/อุปกรณ์ห้องแล็บ|Laboratory glassware|laboratory glassware
การกลั่น|Distillation|distillation apparatus diagram
การไทเทรต|Titration|titration apparatus
เซลล์ไฟฟ้าเคมี|Galvanic cell|galvanic cell diagram
อิเล็กโทรลิซิส|Electrolysis|electrolysis diagram
หมู่ฟังก์ชัน|Functional group|functional groups organic chemistry
เบนซีน|Benzene|benzene structure
กลูโคส|Glucose|glucose structure
กรดอะมิโน|Amino acid|amino acids structure`],
    phys: [$t('ฟิสิกส์'), `แรง/กฎของนิวตัน|Free body diagram|free body diagram
การเคลื่อนที่วิถีโค้ง/โพรเจกไทล์|Projectile motion|projectile motion diagram
คาน/เครื่องกลอย่างง่าย|Simple machine|simple machines lever pulley
คลื่น|Wave|wave amplitude wavelength diagram
สเปกตรัมแม่เหล็กไฟฟ้า|Electromagnetic spectrum|electromagnetic spectrum
เลนส์/การหักเหของแสง|Lens|convex lens ray diagram
กระจกเงา/กระจกโค้ง|Curved mirror|concave mirror ray diagram
ปริซึม/รุ้ง|Dispersion (optics)|prism dispersion
วงจรไฟฟ้า|Electrical network|series parallel circuit diagram
สัญลักษณ์วงจรไฟฟ้า|Electronic symbol|electronic symbols
สนามแม่เหล็ก/แม่เหล็ก|Magnetic field|magnetic field lines bar magnet
มอเตอร์ไฟฟ้า|Electric motor|dc motor diagram
เครื่องกำเนิดไฟฟ้า|Electric generator|electric generator diagram
หม้อแปลงไฟฟ้า|Transformer|transformer diagram
เครื่องยนต์|Four-stroke engine|four stroke engine diagram
นิวเคลียร์ฟิชชัน|Nuclear fission|nuclear fission diagram`],
    earth: [$t('โลกและอวกาศ'), `ระบบสุริยะ/ดาวเคราะห์|Solar System|solar system planets diagram
ข้างขึ้นข้างแรม/ดวงจันทร์|Lunar phase|moon phases diagram
สุริยุปราคา|Solar eclipse|solar eclipse diagram
จันทรุปราคา|Lunar eclipse|lunar eclipse diagram
ฤดูกาล|Season|earth seasons diagram
โครงสร้างโลก/ชั้นของโลก|Internal structure of Earth|earth layers diagram
แผ่นเปลือกโลก|Plate tectonics|tectonic plates map
ภูเขาไฟ|Volcano|volcano diagram
แผ่นดินไหว|Earthquake|earthquake epicenter diagram
วัฏจักรน้ำ|Water cycle|water cycle diagram
วัฏจักรหิน|Rock cycle|rock cycle diagram
ชั้นบรรยากาศ|Atmosphere of Earth|atmosphere layers diagram
เมฆ|List of cloud types|cloud types diagram
ลม/ลมมรสุม|Atmospheric circulation|atmospheric circulation diagram
ภาวะเรือนกระจก|Greenhouse effect|greenhouse effect diagram
ชั้นดิน|Soil horizon|soil horizons
ดาวฤกษ์|Stellar evolution|stellar evolution diagram`],
    map: [$t('แผนที่และสังคม'), `แผนที่โลก|World map|blank world map
แผนที่ไทย/แผนที่ประเทศไทย|Geography of Thailand|thailand map provinces
แผนที่ภาคไทย/ภาคของไทย|Regions of Thailand|thailand regions map
แผนที่อาเซียน/อาเซียน|ASEAN|asean map
แผนที่เอเชีย|Asia|blank map asia
แผนที่ยุโรป|Europe|blank map europe
แผนที่แอฟริกา|Africa|blank map africa
แผนที่อเมริกาเหนือ|North America|blank map north america
แผนที่อเมริกาใต้|South America|blank map south america
เขตเวลา|Time zone|time zones world map
อียิปต์โบราณ|Ancient Egypt|ancient egypt map
จักรวรรดิโรมัน/โรมัน|Roman Empire|roman empire map
สงครามโลกครั้งที่หนึ่ง|World War I|world war 1 map
สงครามโลกครั้งที่สอง|World War II|world war 2 map
อยุธยา|Ayutthaya Kingdom|ayutthaya kingdom map
สุโขทัย|Sukhothai Kingdom|sukhothai kingdom map`],
    math: [$t('คณิตศาสตร์'), `วงกลมหนึ่งหน่วย/ตรีโกณมิติ|Unit circle|unit circle trigonometry
สามเหลี่ยมมุมฉาก/พีทาโกรัส|Pythagorean theorem|pythagorean theorem diagram
รูปทรงเรขาคณิต|Polyhedron|geometric solids
รูปคลี่|Net (polyhedron)|polyhedron net
วงกลม|Circle|circle parts diagram
กราฟพาราโบลา/พาราโบลา|Parabola|parabola diagram
ภาคตัดกรวย|Conic section|conic sections diagram
แผนภาพเวนน์/เซต|Venn diagram|venn diagram
การแจกแจงปกติ|Normal distribution|normal distribution curve
อนุพันธ์|Derivative|derivative tangent line
ปริพันธ์/อินทิกรัล|Integral|integral area under curve
เวกเตอร์|Euclidean vector|vector addition diagram`]
  };
  const all = [], cats = []; for (const k in RAW) { cats.push([k, RAW[k][0]]); for (const l of RAW[k][1].split('\n')) { const [a, en, q] = l.split('|'); all.push({ cat: k, th: a.split('/'), en, q }); } }
  const flat = s => s.toLowerCase().replace(/^(รูป|ภาพ|โครงสร้างของ|ส่วนประกอบของ|picture of|image of)\s*/, '').replace(/[\s\-_.]+/g, '');
  // คำที่ตรงกันก่อน แล้วคำที่ยาวที่สุดที่อยู่ในคำค้น แล้วหัวข้อที่ขึ้นต้นด้วยคำค้น
  function find(t) { const q = flat(t); if (!q) return []; const s = []; for (const o of all) { let m = 0; for (const n of [...o.th, o.en]) { const f = flat(n); m = Math.max(m, f === q ? 100 : f.startsWith(q) && q.length > 1 ? 60 + q.length / f.length * 20 : f.length > 2 && q.includes(f) ? 40 + f.length : f.includes(q) && q.length > 2 ? 30 : 0); } if (m) s.push([m, o]); } return s.sort((a, b) => b[0] - a[0]).map(v => v[1]); }
  return { all, cats, find, exact: t => { const f = find(t); return f.length && [...f[0].th, f[0].en].some(n => flat(n) === flat(t)) ? f[0] : null; }, name: o => LANG === 'en' ? o.en.replace(/\s*\(.*\)$/, '') : o.th[0] };
})();

function makeStudyPics(app) {
  const { el, svgI, prefs, savePrefs, toast } = app, S = prefs.sp || (prefs.sp = { t: 'body', cr: 1 }), memo = new Map(); let dlg = null;
  const OKL = /^(public domain|pd\b|cc0|cc[ -]by(-sa)?[ -]\d|cc[ -]by(-sa)?$|no restrictions)/i, FREE = /^(public domain|pd\b|cc0|no restrictions)/i, BAD = /\b(icon|logo|flag of|wiki|padlock|symbol|button|edit-|question.?book|ambox|crystal|nuvola|stub|disambig|portal|sound|speaker|emoji|coat of arms)\b/i, GOOD = /diagram|anatomy|label|structure|scheme|schema|cycle|map|section|layers|gray\s?\d|muscle|system|illustration|chart|model/i;
  const OTHER = /[ _\-(.](fr|de|es|ru|pl|pt|it|ar|zh|ja|ko|nl|cs|uk|tr|hu|sv|fi|da|no|he|fa|ro|el|bg|hr|sr|sk|sl|ca|eu|gl|vi|id|ms|hi|bn|ta|te|ml|kn|mk|lt|lv|et|az|kk|uz|hy|ka|cat|ger|esp|rus|ku|zh-\w+|pt-br|tamil|hindi|urdu|arabic|chinese|japanese|korean|french|german|spanish|russian|polish|italian|numbered)\)?\.(svg|png|jpe?g|webp)$/i, FOREIGN = /\b(tamil|hindi|urdu|arabic|chinese|japanese|korean|french|german|spanish|russian|polish|italian|bengali|telugu|malayalam|turkish|czech|hebrew|persian|zh-\w+)\b/i, plain = h => new DOMParser().parseFromString(String(h || ''), 'text/html').body.textContent.replace(/\s+/g, ' ').trim();
  async function api(host, q, sig) { const u = `https://${host}/w/api.php?` + new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', origin: '*', maxlag: '10', ...q }); for (let k = 0; ; k++) { const r = await fetch(u, { signal: sig, credentials: 'omit', referrerPolicy: 'no-referrer' }); if (r.ok) { const j = await r.json(); if (!j.error) return j; if (k > 1) throw Error(j.error.code); } else if (k > 1 || r.status !== 429 && r.status < 500) throw Error('http ' + r.status); await new Promise(f => setTimeout(f, 700 * (k + 1))); if (sig && sig.aborted) throw new DOMException('', 'AbortError'); } }
  const INFO = { prop: 'imageinfo', iiprop: 'url|extmetadata|size|mime', iiurlwidth: '330', iiextmetadatafilter: 'LicenseShortName|Artist|LicenseUrl', iiextmetadatalanguage: 'en' };
  function read(j, words, base) {
    const out = []; for (const p of (j.query && j.query.pages) || []) { const i = p.imageinfo && p.imageinfo[0]; if (!i || !/^image\/(svg\+xml|png|jpeg|webp)$/.test(i.mime) || !i.thumburl || Math.min(i.width, i.height) < 160 && i.mime !== 'image/svg+xml') continue; const m = i.extmetadata || {}, lic = plain(m.LicenseShortName && m.LicenseShortName.value), name = String(p.title).replace(/^[^:]+:/, ''); if (!OKL.test(lic) || BAD.test(name)) continue; if (![i.thumburl, i.url].every(u => /^https:\/\/(upload|thumb)\.wikimedia\.org\//.test(u)) || !/^https:\/\/[a-z]+\.(wikimedia|wikipedia)\.org\//.test(i.descriptionurl)) continue;
      const svg = i.mime === 'image/svg+xml', n = name.toLowerCase(), t = name.replace(/\.\w+$/, '').replace(/_/g, ' '); let s = base - (p.index || 20) * .12 + (GOOD.test(name) ? 3 : 0) + (svg ? 2 : 0) + (words.some(w => n.includes(w)) ? 2 : 0) + (words.length > 1 && words.every(w => n.includes(w)) ? 2 : 0) + (/[ _\-(]en\)?\.\w+$/.test(name) ? 1 : 0) + (/[ _\-(]th\)?\.\w+$/i.test(name) ? 5 : 0) - (OTHER.test(name) || FOREIGN.test(t) || /[ _\-](?!en|th)[a-z]{2}\.\w+$/.test(name) ? 5 : 0);
      out.push({ t, lic, free: FREE.test(lic), by: plain(m.Artist && m.Artist.value).slice(0, 80), page: i.descriptionurl, th: i.thumburl, url: i.url, svg, w: i.width, h: i.height, s }); } return out;
  }
  // คืนรายการภาพ เรียงจากน่าจะตรงที่สุด  more = เรียกเมื่อได้ชุดแรก
  async function search(t, sig, more) {
    const key = t.toLowerCase(); if (memo.has(key)) return memo.get(key); let jobs = []; const o = Topics.exact(t) || (/[\u0e00-\u0e7f]/.test(t) ? Topics.find(t).find(v => v.th.some(n => n.length > 3 && t.includes(n))) : null);
    if (o) jobs = [[o.en, o.q]]; else if (/[\u0e00-\u0e7f]/.test(t)) { const j = await api('th.wikipedia.org', { generator: 'search', gsrsearch: t, gsrlimit: '4', prop: 'langlinks', lllang: 'en', lllimit: '20' }, sig); jobs = ((j.query && j.query.pages) || []).sort((a, b) => a.index - b.index).map(p => p.langlinks && p.langlinks[0] && p.langlinks[0].title).filter(Boolean).slice(0, 2).map(n => [n, n.replace(/\s*\(.*\)$/, '')]); if (!jobs.length) return []; } else jobs = [[t, t]];
    const got = new Map(), add = l => { for (const v of l) { const k = v.t.toLowerCase(), h = got.get(k); if (!h || h.s < v.s) got.set(k, v); } if (more && got.size) more(rank()); }, rank = () => [...got.values()].sort((a, b) => b.s - a.s).slice(0, 48); let bad = 0, n = 0;
    await Promise.all(jobs.flatMap(([en, q], i) => { const w = en.toLowerCase().replace(/[()]/g, '').split(/\s+/).filter(x => x.length > 2 && x !== 'human'); return [api('en.wikipedia.org', { generator: 'images', titles: en, redirects: '1', gimlimit: '50', ...INFO }, sig).then(j => add(read(j, w, 5 - i * 2))), api('commons.wikimedia.org', { generator: 'search', gsrsearch: q, gsrnamespace: '6', gsrlimit: '40', ...INFO }, sig).then(j => add(read(j, w, 6 - i * 2)))]; }).map(p => { n++; return p.catch(e => { if (e.name === 'AbortError') throw e; console.warn('pictures', e.message); bad++; }); }));
    if (bad === n) throw Error('no source'); const r = rank(); if (!bad) memo.set(key, r); return r;
  }
  // ภาพขนาดใช้งาน เล็กลงถ้าต้นฉบับใหญ่ ใช้ขนาดมาตรฐานของคลังภาพ
  async function file(v) { const big = v.th.replace(/\/330px-/, '/1280px-'), L = v.th.includes('/330px-') && (v.svg || v.w > 1280) ? [big, v.th] : v.svg ? [v.th] : [v.url, v.th]; let err; for (const u of L) try { const r = await fetch(u, { credentials: 'omit', referrerPolicy: 'no-referrer' }); if (!r.ok) throw Error('http ' + r.status); const b = await r.blob(); if (!/^image\//.test(b.type)) throw Error('type'); return new File([b], 'p', { type: b.type }); } catch (e) { err = e; } throw err; }
  const credit = v => v.free ? '' : $t`ภาพ: ${v.by || 'Wikimedia Commons'}, ${v.lic}, Wikimedia Commons`;

  function shut() { if (!dlg) return; dlg.ab.abort(); removeEventListener('keydown', dlg.key, true); dlg.w.remove(); dlg = null; }
  function open(first) {
    if (navigator.onLine === false) return toast($t('ต้องต่อเน็ตก่อนจึงจะค้นรูปได้')); shut(); app.closePop();
    const w = el('div', 'dim'), box = el('div', 'box dc sp'), top = el('div', 'dct'), q = el('input', 'in'), tabs = el('div', 'dcs'), grid = el('div', 'dcg spg'), x = el('button', 'ib'), foot = el('p', 'dcn', $t('รูปจากคลังภาพเสรีของ Wikipedia ใช้ฟรี ส่งไปเฉพาะคำค้น ไม่ส่งสิ่งที่คุณเขียน')); w.id = 'sp'; box.setAttribute('role', 'dialog'); box.ariaModal = 'true'; box.ariaLabel = $t('รูปประกอบการเรียน'); box.tabIndex = -1;
    x.append(svgI('close')); x.ariaLabel = $t('ปิด'); x.id = 'spX'; x.onclick = shut; q.type = 'search'; q.id = 'spQ'; q.placeholder = $t('ค้นหา เช่น สมอง กล้ามเนื้อขา วัฏจักรน้ำ'); q.ariaLabel = $t('ค้นหารูปประกอบการเรียน'); q.maxLength = 80; q.enterKeyHint = 'search'; q.autocomplete = 'off'; top.append(el('h2', '', $t('รูปประกอบการเรียน')), x); box.append(top, q, tabs, grid, foot); w.append(box); document.body.append(w); w.onclick = e => { if (e.target === w) shut(); };
    const key = e => { e.stopPropagation(); if (e.key === 'Escape') { if (box.querySelector('.spv')) home2(); else shut(); } }, me = dlg = { w, key, ab: new AbortController() }; addEventListener('keydown', key, true); let now = '', list = [], at = 0;
    const paintTabs = () => tabs.replaceChildren(...Topics.cats.map(([k, n]) => { const b = el('button', 'tb' + (!now && S.t === k ? ' on' : ''), n); b.type = 'button'; b.dataset.k = k; b.ariaPressed = !now && S.t === k; b.onclick = () => { S.t = k; savePrefs(); q.value = ''; go(''); }; return b; }));
    const topics = l => { const g = el('div', 'spt'); for (const o of l) { const b = el('button', 'tb', Topics.name(o)); b.type = 'button'; b.onclick = () => { q.value = Topics.name(o); go(q.value); }; g.append(b); } return g; };
    const cards = l => l.map(v => { const b = el('button', 'dci spi'), i = el('img'); b.type = 'button'; i.loading = 'lazy'; i.decoding = 'async'; i.referrerPolicy = 'no-referrer'; i.alt = ''; i.src = v.th; i.onerror = () => b.remove(); b.title = b.ariaLabel = v.t; b.append(i, el('span', '', v.t)); b.onclick = () => { at = grid.scrollTop; view(v); }; return b; });
    const show = (l, busy) => { list = l; if (box.querySelector('.spv')) return; grid.replaceChildren(...cards(l)); if (busy) grid.append(el('p', 'dcn', $t('กำลังค้นเพิ่ม'))); };
    async function go(t) {
      t = t.trim(); now = t; me.ab.abort(); me.ab = new AbortController(); const ab = me.ab; const v = box.querySelector('.spv'); if (v) v.remove(); grid.hidden = false; paintTabs(); grid.scrollTop = 0; if (!t) { list = []; grid.replaceChildren(topics(Topics.all.filter(o => o.cat === S.t))); return; }
      grid.replaceChildren(el('p', 'dcn', $t('กำลังค้นหารูป'))); try { const l = await search(t, ab.signal, l => { if (ab === me.ab && dlg === me) show(l, true); }); if (ab !== me.ab || dlg !== me) return; if (l.length) return show(l); const s = Topics.find(t).slice(0, 12); grid.replaceChildren(el('p', 'dcn', $t('ไม่พบรูปที่ใช้ฟรีได้สำหรับคำนี้ ลองคำอื่นหรือชื่อภาษาอังกฤษ')), topics(s)); } catch (e) { if (e.name === 'AbortError' || dlg !== me) return; const b = el('button', 'tb', $t('ลองใหม่')); b.type = 'button'; b.onclick = () => go(t); grid.replaceChildren(el('p', 'dcn', navigator.onLine === false ? $t('ต้องต่อเน็ตก่อนจึงจะค้นรูปได้') : $t('คลังภาพยังไม่ตอบ รอสักครู่แล้วลองใหม่')), b); }
    }
    function home2() { const v = box.querySelector('.spv'); if (v) v.remove(); grid.hidden = false; if (list.length) { grid.replaceChildren(...cards(list)); grid.scrollTop = at; } }
    function view(v) {
      const p = el('div', 'spv'), im = el('img'), bk = el('button', 'tb', $t('ย้อนกลับ')), ok = el('button', 'tb go', $t('วางบนหน้านี้')), acts = el('div', 'acts'), a = el('a', '', $t('ดูที่มาของรูป')); im.src = v.th; im.alt = v.t; im.referrerPolicy = 'no-referrer'; a.href = v.page; a.target = '_blank'; a.rel = 'noopener noreferrer'; bk.type = ok.type = 'button'; ok.id = 'spGo'; bk.id = 'spB'; bk.onclick = home2; const inf = el('div', 'spn'); inf.append(el('strong', '', v.t), el('span', '', (v.by ? $t`โดย ${v.by}` + ' · ' : '') + (v.free ? $t('ใช้ได้อิสระ ไม่ต้องให้เครดิต') : v.lic)), a);
      if (!v.free) { const l = el('label', 'sr'), i = el('input'); i.type = 'checkbox'; i.id = 'spC'; i.checked = S.cr !== 0; i.onchange = () => { S.cr = i.checked ? 1 : 0; savePrefs(); }; l.append(i, el('span', '', $t('ใส่เครดิตตัวเล็กใต้รูป (จำเป็นถ้าจะแชร์หรือส่งงาน)'))); inf.append(l); }
      ok.onclick = async () => { ok.disabled = true; ok.textContent = $t('กำลังวางรูป'); try { const f = await file(v); if (dlg !== me) return; shut(); await app.put(f, S.cr !== 0 ? credit(v) : ''); } catch (e) { console.warn('picture', e); ok.disabled = false; ok.textContent = $t('วางบนหน้านี้'); toast($t('โหลดรูปนี้ไม่ได้ ลองรูปอื่น')); } }; acts.append(bk, ok); p.append(im, inf, acts); grid.hidden = true; box.insertBefore(p, foot); ok.focus({ preventScroll: true });
    }
    let wait = 0; q.oninput = () => { clearTimeout(wait); if (!q.value.trim()) go(''); else wait = setTimeout(() => go(q.value), 700); }; q.onkeyup = e => { if (e.key === 'Enter') { clearTimeout(wait); if (q.value.trim() !== now || !list.length) go(q.value); q.blur(); } }; q.value = first || ''; go(first || ''); (matchMedia('(pointer:fine)').matches ? q : box).focus({ preventScroll: true });
  }
  return { open, shut, search, credit, can: !window.claude };
}
