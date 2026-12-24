// Layout engine: turns the resume data into positioned text, used for both the preview and the PDF.
(() => {
const PW = 595.276, PH = 841.89, ML = 40, MR = 40, MT = 28.4, MB = 22, W = PW - ML - MR, IND = 15;
const SZ = 9.963;
const fonts = {}, cache = {};
const SUB = {'₹': 'INR ', '≈': '~', '≥': '>=', '≤': '<=', '≠': '!=', 'μ': 'µ', '\u2012': '–', '\u00ad': '', '\u200b': '', '\u00a0': ' ', '\t': ' ', '\n': ' ', '●': '•', '−': '-'};

function bytes(b64) { const s = atob(b64), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; }
async function load() {
  await Promise.all(Object.entries(window.RESUME_FONTS).map(async ([k, b]) => {
    const data = bytes(b); fonts[k] = {data, kit: window.fontkit.create(data)};
    const ff = new FontFace('RR' + k, data.buffer.slice(0)); await ff.load(); document.fonts.add(ff);
  }));
}
function clean(s) {
  s = String(s ?? '').replace(/[₹≈≥≤≠μ\u2012\u00ad\u200b\u00a0\t\n●−]/g, c => SUB[c]);
  s = s.replace(/(\s)--(\s)/g, '$1–$2').replace(/(\d)--(\d)/g, '$1–$2');
  s = s.replace(/(^|[\s(\[*])"/g, '$1“').replace(/"/g, '”').replace(/(^|[\s(\[*])'(?=\D)/g, '$1‘').replace(/'/g, '’');
  return s.replace(/ {2,}/g, ' ').trim();
}
function missing(s) { const out = new Set(); for (const c of clean(s)) if (c !== ' ' && fonts.R && !fonts.R.kit.hasGlyphForCodePoint(c.codePointAt(0))) out.add(c); return [...out]; }
function shape(f, t) {
  const key = f + '\u0001' + t; if (cache[key]) return cache[key];
  const run = fonts[f].kit.layout(t), u = fonts[f].kit.unitsPerEm; let w = 0;
  const g = run.glyphs.map((gl, i) => { const a = run.positions[i].xAdvance / u; w += a; return {id: gl.id, adv: a, nat: gl.advanceWidth / u}; });
  return cache[key] = {w, g};
}
const width = (f, s, t) => shape(f, t).w * s;

// **bold**, *italic*
function parse(text, base = 'R', bold = 'B', ital = 'I') {
  const t = clean(text), runs = []; let b = false, i = false, buf = '';
  const push = () => { if (buf) runs.push({t: buf, f: b ? (i ? 'BI' : bold) : (i ? ital : base)}); buf = ''; };
  for (let k = 0; k < t.length; k++) {
    if (t[k] === '*' && t[k + 1] === '*') { push(); b = !b; k++; }
    else if (t[k] === '*' && (i || t.indexOf('*', k + 1) > 0)) { push(); i = !i; }
    else buf += t[k];
  }
  push(); return runs;
}
const plain = s => parse(s).map(r => r.t).join('');
function wordsOf(runs, size) {
  const ws = [[]];
  for (const r of runs) r.t.split(/( )/).forEach(p => { if (p === ' ') { if (ws[ws.length - 1].length) ws.push([]); } else if (p) ws[ws.length - 1].push({f: r.f, t: p, s: size, w: width(r.f, size, p)}); });
  if (!ws[ws.length - 1].length) ws.pop();
  return ws.map(p => ({p, w: p.reduce((a, x) => a + x.w, 0)}));
}
const SHRINK = 0.22, FLUSH = 0.92;
// Breaks a paragraph. A nearly full last line is set flush to the right margin.
function para(text, o) {
  const size = o.size || SZ, W0 = o.w, sp = width('R', size, ' ');
  const ws = wordsOf(parse(text, o.base, o.bold, o.ital), size), lines = [];
  let cur = [], cw = 0;
  for (const w of ws) {
    const n = cur.length, nw = cw + (n ? sp : 0) + w.w;
    if (n && nw - n * sp * SHRINK > W0) { lines.push({ws: cur, w: cw}); cur = [w]; cw = w.w; }
    else { cur.push(w); cw = nw; }
  }
  if (cur.length) lines.push({ws: cur, w: cw});
  let tail = 0, dateLine = false;
  if (o.date) { tail = width('I', 8.97, o.date) + 7; const l = lines[lines.length - 1]; if (l && l.w + tail > W0 + (l.ws.length - 1) * sp * SHRINK) { dateLine = true; } }
  lines.forEach((l, i) => {
    const last = i === lines.length - 1, avail = W0 - (last && !dateLine ? tail : 0), gaps = l.ws.length - 1;
    l.fill = l.w / avail; l.gap = sp;
    if (gaps > 0 && (l.w > avail || (o.just !== false && (!last || (l.fill >= FLUSH && !dateLine))))) l.gap = Math.max(sp * (1 - SHRINK), Math.min(sp * 2.6, sp + (avail - l.w) / gaps));
    if (gaps === 0) l.gap = sp;
  });
  return {lines, sp, dateLine, last: lines.length ? lines[lines.length - 1].fill : 0, slack: lines.length ? W0 - tail - lines[lines.length - 1].w : W0};
}
function draw(ops, l, x, y, k, color) {
  for (const w of l.ws) {
    for (const p of w.p) { ops.push({x, y, t: p.t, f: p.f, s: p.s, k, c: color, w: p.w}); x += p.w; }
    x += l.gap;
  }
  return x - l.gap;
}
function text(ops, t, f, s, x, y, k, c) { t = clean(t); if (t) ops.push({x, y, t, f, s, k, c, w: width(f, s, t)}); return x + width(f, s, t); }
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function fmtDate(e, st) {
  const f = v => { const m = /^(\d{4})-(\d\d)$/.exec(v || ''); return m ? MON[m[2] - 1] + "'" + m[1].slice(2) : ''; };
  const a = f(e.from), b = e.now ? 'Present' : f(e.to), t = a && b && a !== b ? a + ' - ' + b : a || b;
  return t ? brack(t, st) : '';
}
const brack = (t, st) => t ? clean(st.bracket === '[' ? '[' + t + ']' : '(' + t + ')') : '';
const HEADC = {blue: '#0000ff', navy: '#1b2a78', black: '#000000'};

function build(d) {
  const st = d.style, C = HEADC[st.color] || HEADC.blue, TC = st.titles === 'black' ? '#000000' : C;
  const items = [], info = {};
  const put = (h, gap, ops, o = {}) => items.push({h, gap, ops, ...o});
  // header
  { const h = d.head, ops = [], top = 0;
    ops.push({img: 1, x: ML + 2, y: top, h: 58});
    const L = [[h.name || 'Your name', 'name'], [h.dept, 'dept'], [h.inst, 'inst'], [(h.spec || '').trim() && 'Specialization: ' + h.spec, 'spec']].filter(z => z[0]), R = [h.roll, h.prog, h.gender && 'Gender: ' + h.gender, h.dob && 'DOB: ' + h.dob.split('-').reverse().join('/')].filter(Boolean);
    const maxL = W * 0.445;
    L.forEach(([t, kk], i) => { let s = 11; const w = width('HB', s, clean(t)); if (w > maxL) s = Math.max(8.5, s * maxL / w); text(ops, t, 'HB', s, ML + W * 0.215, top + 11 + i * 14.5, 'head.' + kk); });
    R.forEach((t, i) => text(ops, t, 'HB', 11, ML + W * 0.68, top + 11 + i * 14.5, 'head'));
    put(60, 0, ops, {keep: 1});
    const t = [], cx = [ML + 5, ML + W * .165, ML + W * .415, ML + W * .74, ML + W - 5]; let y = 4;
    const rule = (yy, w) => t.push({rule: 1, x: ML, y: yy, w: W, h: w, c: '#000000'});
    const score = d.edu.some(r => r.score);
    rule(y, .9); y += 14;
    ['Examination', 'University', 'Institute'].forEach((s, i) => text(t, s, 'HB', 11, cx[i], y));
    text(t, 'Year', 'HB', 11, cx[3] - width('HB', 11, 'Year') / 2, y);
    text(t, 'CPI / %', 'HB', 11, cx[4] - width('HB', 11, 'CPI / %'), y);
    y += 5; rule(y, .4); y += 1;
    d.edu.filter(r => r.exam).forEach((r, i) => { const k = 'edu.' + d.edu.indexOf(r);
      if (i && (r.spec || '').trim()) { y += 13.5; const l = RData.specLabel(r); text(t, l, 'HB', 11, cx[0], y, k); text(t, r.spec, 'H', 11, cx[0] + width('HB', 11, l) + 4, y, k); }
      y += 13.5;
      [r.exam, r.uni].forEach((s, j) => text(t, s, 'H', 11, cx[j], y, k));
      let s = 11; const iw = width('H', s, clean(r.inst || '')), mx = W * .29; if (iw > mx) s = Math.max(8, s * mx / iw); text(t, r.inst, 'H', s, cx[2], y, k);
      const yr = clean(r.year || ''); text(t, yr, 'H', 11, cx[3] - width('H', 11, yr) / 2, y, k);
      const sc = clean(r.score || ''); text(t, sc, 'H', 11, cx[4] - width('H', 11, sc), y, k); });
    y += 5.5; rule(y, .9); put(y + 1, 2, t);
  }
  if ((d.minor || '').trim()) { const p = para(d.minor, {w: W, just: false}), ops = []; p.lines.forEach((l, i) => draw(ops, l, ML, 9 + i * 12.4, 'minor')); put(p.lines.length * 12.4, 6, ops); }

  const bullets = (list, key, x, w, first, o = {}) => {
    const live = list.map((b, i) => ({b, i})).filter(z => (typeof z.b === 'string' ? z.b : z.b.t || '').trim());
    live.forEach((z, n) => {
      const t = typeof z.b === 'string' ? z.b : z.b.t, date = typeof z.b === 'string' ? '' : brack((z.b.d || '').trim(), st), k = key + '.' + z.i;
      const p = para(t, {w: w - IND, date}), ops = [];
      ops.push({x: x + 5.5, y: 9.2, t: '•', f: 'R', s: SZ, w: 5, k});
      p.lines.forEach((l, i) => draw(ops, l, x + IND, 9 + i * 12, k));
      if (date) text(ops, date, 'I', 8.97, x + w - width('I', 8.97, date), 9 + (p.lines.length - 1 + (p.dateLine ? 1 : 0)) * 12, k);
      const n2 = p.lines.length + (p.dateLine ? 1 : 0);
      info[k] = {lines: n2, last: p.last, slack: p.slack, dated: !!date, w: w - IND};
      put(n2 * 12, n ? 2 : first, ops, {keep: n < live.length - 1 && (n === 0 || n === live.length - 2 || !o.split), group: key, right: o.right});
    });
    return live.length;
  };
  d.sections.forEach((s, si) => {
    if (s.hide) return;
    const K = 'sections.' + si, start = items.length;
    const has = s.type === 'entries' ? s.items.some(e => e.title || e.org) : s.type === 'bullets' ? s.items.some(b => (b.t || '').trim()) : s.items.some(r => (r.text || '').trim() || (r.bullets || []).some(x => x.trim()));
    if (!has) return;
    { const ops = [], x = text(ops, s.title, 'C', 14.35, ML, 12.5, K, C); ops.push({rule: 1, x: x + 6, y: 12, w: ML + W - x - 6, h: .5, c: C}); put(15.5, 9, ops, {keep: 1, brk: 's' + si}); }
    if (s.type === 'bullets') bullets(s.items, K + '.items', ML, W, 3, {split: s.items.length > 7});
    if (s.type === 'entries') s.items.forEach((e, ei) => {
      if (!(e.title || e.org)) return;
      const k = K + '.items.' + ei, ops = [], date = fmtDate(e, st), dw = date ? width('I', 8.97, date) + 8 : 0;
      let ts = 11.955, os = SZ; const org = clean(e.org || '');
      const need = () => width('T', ts, clean(e.title || '')) + (org ? width('R', 11, ' | ') + width('S', os, org) : 0) + dw;
      while (need() > W && ts > 9.6) { ts -= .2; os = Math.max(8.6, os - .12); }
      const over = need() > W + 1;
      let x = ML; const tx = x;
      x = text(ops, e.title, 'T', ts, x, 11, k + '.title', TC);
      if (/^https?:\/\//.test(e.link || '') && URL.canParse(e.link)) ops.push({link: e.link, x: tx, y: 0, w: x - tx, h: 14});
      if (org) { if (e.title) x = text(ops, '|', 'R', 11.5, x + 3.5, 11, k) + 3.5; x = text(ops, org, 'S', os, x, 11, k + '.org'); }
      if (date) text(ops, date, 'I', 8.97, ML + W - dw + 8, 11, k + '.from');
      ops.push({rule: 1, x: ML, y: 14.3, w: W, h: .35, c: '#000000'});
      info[k] = {over};
      const n = e.bullets.filter(b => b.trim()).length;
      put(16, ei ? 5 : 3, ops, {brk: 's' + si + '.' + ei, keep: !!((e.tag || '').trim() || n)});
      if ((e.tag || '').trim()) { const p = para(e.tag, {w: W, base: 'S', bold: 'BI', ital: 'S', just: false}), o2 = []; p.lines.forEach((l, i) => draw(o2, l, ML, 9 + i * 12, k + '.tag')); put(p.lines.length * 12, 0, o2, {keep: n > 0}); }
      bullets(e.bullets, k + '.bullets', ML, W, 2, {split: n > 6});
    });
    if (s.type === 'table') { const rows = s.items.map((r, i) => ({r, i})).filter(z => z.r.bullets.some(b => b.trim())); const LW = Math.min(110, Math.max(58, ...rows.map(z => width('B', SZ, clean(z.r.label || '')) + 12)));
      rows.forEach(({r, i}, n) => {
        const from = items.length; bullets(r.bullets, K + '.items.' + i + '.bullets', ML + LW, W - LW, n ? 4 : 5);
        const part = items.splice(from), ops = []; let y = 0; part.forEach((it, j) => { if (j) y += it.gap; it.ops.forEach(o => ops.push({...o, y: o.y + y})); y += it.h; });
        text(ops, r.label, 'B', SZ, ML + 2, y / 2 + 3.2, K + '.items.' + i + '.label');
        ops.push({rule: 1, x: ML + LW, y: -1, w: .4, h: y + 3, c: '#000000'}); if (n < rows.length - 1) ops.push({rule: 1, x: ML, y: y + 3, w: W, h: .3, c: '#777777'});
        put(y + 2, n ? 4 : 5, ops);
      }); }
    if (s.type === 'skills') { const rows = s.items.map((r, i) => ({r, i})).filter(z => (z.r.text || '').trim()); const LW = Math.min(150, Math.max(90, ...rows.map(z => width('B', SZ, clean(z.r.label || '')) + 16)));
      rows.forEach(({r, i}, n) => { const k = K + '.items.' + i, ops = [], p = para(r.text || '', {w: W - LW - 4, just: false}); text(ops, r.label, 'B', SZ, ML + 4, 9, k + '.label'); p.lines.forEach((l, j) => draw(ops, l, ML + LW, 9 + j * 12, k + '.text')); info[k + '.text'] = {lines: p.lines.length, last: p.last}; put(Math.max(1, p.lines.length) * 12, n ? 1.6 : 4, ops, {keep: n < rows.length - 1 && rows.length < 9}); }); }
    if (items.length > start) items[start].section = si;
  });
  return {items, info};
}
function paginate(items, g) {
  const chunks = []; let c = [];
  for (const it of items) { c.push(it); if (!it.keep) { chunks.push(c); c = []; } }
  if (c.length) chunks.push(c);
  const pages = [[]], used = [0]; let y = 0;
  const hOf = ch => ch.reduce((a, it, i) => a + it.h + (i ? it.gap * g : 0), 0), H = PH - MT - MB;
  for (const ch of chunks) {
    const h = hOf(ch), lead = pages[pages.length - 1].length ? ch[0].gap * g : 0;
    if (y + lead + h > H + .01 && pages[pages.length - 1].length) { pages.push([]); y = 0; }
    ch.forEach(it => { if (y + it.h > H + .01 && pages[pages.length - 1].length) { pages.push([]); y = 0; } const gap = pages[pages.length - 1].length ? it.gap * g : 0; y += gap; pages[pages.length - 1].push({it, y}); y += it.h; used[pages.length - 1] = y; });
  }
  return {pages, used, H};
}
function layout(d) {
  const {items, info} = build(d), target = +d.style.pages || 1;
  let g = 1, r;
  const LO = .3, HI = 1; // at 1, bullets sit 14pt apart, as in the usual LaTeX template. Tighter only when the page is full
  if (paginate(items, LO).pages.length > target) { g = LO; r = paginate(items, g); }
  else { let lo = LO, hi = HI; if (paginate(items, HI).pages.length <= target) lo = HI; else for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; if (paginate(items, m).pages.length <= target) lo = m; else hi = m; } g = lo; r = paginate(items, g); }
  // on every page except the last, open up the space above sections and entries, never between bullets
  r.pages.forEach((pg, i) => { if (i === r.pages.length - 1) return; const wide = z => z.it.gap >= 5, gaps = pg.slice(1).reduce((a, z) => a + (wide(z) ? z.it.gap * g : 0), 0), free = r.H - r.used[i]; if (gaps && free > 0) { const f = 1 + Math.min(.4, free / gaps); let y = 0; pg.forEach((z, j) => { if (j) y += z.it.gap * g * (wide(z) ? f : 1); z.y = y; y += z.it.h; }); r.used[i] = y; } });
  let extra = 0; for (let i = target; i < r.pages.length; i++) extra += r.used[i];
  return {breaks: new Set(r.pages.slice(1).map(p => p[0].it.brk).filter(Boolean)), pages: r.pages, used: r.used, H: r.H, info, g, target, over: extra ? Math.ceil(extra / 13.2) : 0, free: r.pages.length <= target ? (target - r.pages.length) * r.H + r.H - r.used[r.used.length - 1] : 0};
}
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
function svg(L, logo) {
  return L.pages.map((pg, n) => {
    let o = `<svg viewBox="0 0 ${PW} ${PH}" role="img" aria-label="Resume page ${n + 1}"><rect width="100%" height="100%" fill="#fff"/>`;
    for (const {it, y} of pg) for (const p of it.ops) { const Y = MT + y + p.y;
      if (p.img) o += `<image href="${logo.url}" x="${p.x}" y="${Y}" height="${p.h}" width="${p.h * logo.ar}"/>`;
      else if (p.rule) o += `<rect x="${p.x}" y="${Y}" width="${p.w}" height="${p.h}" fill="${p.c}"/>`;
      else if (p.t) o += `<text x="${p.x.toFixed(2)}" y="${Y.toFixed(2)}" font-family="RR${p.f}" font-size="${p.s}"${p.c ? ` fill="${p.c}"` : ''}${p.k ? ` data-k="${p.k}"` : ''}>${esc(p.t)}</text>`; }
    return o + '</svg>';
  }).join('');
}
async function pdf(L, d, logoPng) {
  const {PDFDocument, PDFOperator, PDFHexString, PDFNumber, PDFName, PDFString, rgb} = PDFLib;
  const doc = await PDFDocument.create(); doc.registerFontkit(window.fontkit);
  const nm = clean(d.head.name || 'Resume'); doc.setTitle(nm + ' - Resume'); doc.setAuthor(nm); doc.setCreator('IITB resume maker'); doc.setProducer('pdf-lib');
  const F = {}, img = await doc.embedPng(logoPng);
  const col = c => rgb(...[1, 3, 5].map(i => parseInt((c || '#000000').slice(i, i + 2), 16) / 255));
  for (const pg of L.pages) {
    const page = doc.addPage([PW, PH]), annots = [], keys = {};
    for (const {it, y} of pg) {
      for (const p of it.ops) { const Y = PH - (MT + y + p.y);
        if (p.img) page.drawImage(img, {x: p.x, y: Y - p.h, height: p.h, width: p.h * img.width / img.height});
        else if (p.rule) page.drawRectangle({x: p.x, y: Y - p.h, width: p.w, height: p.h, color: col(p.c)});
        else if (p.link) annots.push(doc.context.register(doc.context.obj({Type: 'Annot', Subtype: 'Link', Rect: [p.x, Y - p.h, p.x + p.w, Y], Border: [0, 0, 0], A: {Type: 'Action', S: 'URI', URI: PDFString.of(new URL(p.link).href)}})));
      }
      // words that share a baseline and font become one text run, with real spaces, so the PDF copies and scans cleanly
      const T = it.ops.filter(p => p.t);
      for (let i = 0; i < T.length;) {
        const a = T[i], arr = []; let hex = '', x = a.x, j = i;
        if (!F[a.f]) F[a.f] = await doc.embedFont(fonts[a.f].data, {subset: false});
        if (!keys[a.f]) keys[a.f] = page.node.newFontDictionary(a.f, F[a.f].ref);
        const adj = v => { if (Math.abs(v) < .02) return; if (hex) arr.push(PDFHexString.of(hex)); hex = ''; arr.push(PDFNumber.of(+(-v * 1000 / a.s).toFixed(2))); };
        const add = t => shape(a.f, t).g.forEach(g => { hex += g.id.toString(16).padStart(4, '0'); adj((g.adv - g.nat) * a.s); });
        for (; j < T.length; j++) { const b = T[j]; if (b.f !== a.f || b.s !== a.s || b.y !== a.y || b.c !== a.c || b.x < x - 3) break;
          if (j > i) { const gap = b.x - x; if (gap > 14) break; if (gap > .6) { add(' '); adj(gap - width(a.f, a.s, ' ')); } }
          add(b.t); x = b.x + b.w; }
        const nx = T[j], trail = nx && nx.y === a.y && nx.x - x > .6; if (trail) add(' ');
        if (hex) arr.push(PDFHexString.of(hex));
        const c = col(a.c), op = (n, ...v) => PDFOperator.of(n, v.map(z => typeof z === 'number' ? PDFNumber.of(+z.toFixed(3)) : z));
        page.pushOperators(op('BT'), op('rg', c.red, c.green, c.blue), op('Tf', keys[a.f], a.s), op('Td', a.x, PH - (MT + y + a.y)), op('TJ', doc.context.obj(arr)), op('ET'));
        i = j;
      }
    }
    if (annots.length) page.node.set(PDFName.of('Annots'), doc.context.obj(annots));
  }
  return doc.save();
}
window.Resume = {load, layout, svg, pdf, para, width, clean, plain, parse, missing, fmtDate, esc, W, IND, FLUSH, bytes};
})();
