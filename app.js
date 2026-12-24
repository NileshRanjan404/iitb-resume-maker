// The form, live preview, saving and downloads.
{
const $ = s => document.querySelector(s), esc = Resume.esc, KEY = 'iitb-resume-v1';
const I = {x: '<path d="M6 6l12 12M18 6L6 18"/>', bin: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>'};
const ic = (n, act, label) => `<button class="ic" data-act="${act}" data-tip="${label}" aria-label="${label}"><svg viewBox="0 0 24 24">${I[n]}</svg></button>`;
const grip = what => `<button class="grip" data-tip="Drag to move" aria-label="Move ${esc(what)}. Drag, or use the up and down arrow keys"><svg viewBox="0 0 24 24"><circle cx="8" cy="5" r="2"/><circle cx="16" cy="5" r="2"/><circle cx="8" cy="12" r="2"/><circle cx="16" cy="12" r="2"/><circle cx="8" cy="19" r="2"/><circle cx="16" cy="19" r="2"/></svg></button>`;
let D, L, issues = [], view = 'head', openE = 0, ready = false, logos = {}, form = null, last = null, sg = null, zoom = 1;
const get = p => p.split('.').reduce((o, k) => o?.[k], D);
const set = (p, v) => { const k = p.split('.'), e = k.pop(); k.reduce((o, q) => o[q], D)[e] = v; };
const idOf = p => 'f-' + p.replace(/\./g, '-');

// ---------- saving ----------
const valid = d => d && d.v === 1 && Array.isArray(d.sections) && d.head && Array.isArray(d.edu) && d.edu.length && d.style;
function norm(d) { // accept only the fields this page knows, so an edited or older file cannot break it
  const b = RData.blank(RData.TRACKS[d.track] ? d.track : 'tech'), s = v => typeof v === 'string' ? v : v == null ? '' : typeof v === 'number' ? String(v) : '';
  const pick = (v, list, def) => list.includes(v) ? v : def, arr = v => Array.isArray(v) ? v : [];
  const list = v => { const r = arr(v).map(s); return r.length ? r : ['']; }, ym = v => /^\d{4}-\d\d$/.test(v) ? v : '';
  Object.keys(b.head).forEach(k => b.head[k] = s(d.head[k])); if (!/^\d{4}-\d\d-\d\d$/.test(b.head.dob)) b.head.dob = '';
  b.sample = !!d.sample; if (d.usual) b.usual = true; b.minor = s(d.minor); b.edu = d.edu.map(r => ({exam: s(r?.exam), spec: s(r?.spec), uni: s(r?.uni), inst: s(r?.inst), year: s(r?.year), score: s(r?.score)}));
  b.style = {pages: pick(+d.style.pages, [1, 2], 2), color: pick(d.style.color, ['blue', 'navy', 'black'], 'blue'), titles: pick(d.style.titles, ['blue', 'black'], 'blue'), bracket: pick(d.style.bracket, ['(', '['], '('), logo: pick(d.style.logo, ['blue', 'black'], 'blue')};
  b.sections = d.sections.filter(z => z && ['bullets', 'entries', 'skills', 'table'].includes(z.type)).map(z => ({id: RData.uid(), kind: RData.KINDS[z.kind] ? z.kind : 'custom', title: s(z.title), type: z.type, hide: !!z.hide, items: arr(z.items).filter(Boolean).map(e =>
    z.type === 'bullets' ? {t: s(e.t), d: s(e.d)} : z.type === 'skills' ? {label: s(e.label), text: s(e.text)} : z.type === 'table' ? {label: s(e.label), bullets: list(e.bullets)} :
    {title: s(e.title), org: s(e.org), tag: s(e.tag), link: s(e.link), from: ym(e.from), to: ym(e.to), now: !!e.now, bullets: list(e.bullets)})}));
  if (RData.isPG(b.head.prog) && b.edu[0].exam === 'Graduation') RData.setProg(b, b.head.prog, false); // saved before postgraduate rows existed
  if (!b.usual && ['Graduation', 'Post Graduation'].includes(b.edu[0].exam)) b.edu[0].exam = RData.degreeName(b.head.prog) || b.edu[0].exam;
  return b;
}
let st;
const saved = (t, c) => { const e = $('#save'); e.textContent = t; e.className = c; };
function persist() { clearTimeout(st); if (!D.sample) saved('Saving…', 'wait'); st = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(D)); D.sample ? saved('Showing a made-up example', '') : saved('Saved in this browser', 'ok'); } catch { saved('Not saved. Use Save or open', 'bad'); } }, 250); }
function toast(t, undo) {
  const e = $('#toast'); e.hidden = false; e.textContent = t; clearTimeout(e._t); e._t = setTimeout(() => e.hidden = true, undo ? 9000 : 4500);
  if (undo) { const b = document.createElement('button'); b.textContent = 'Undo'; b.onclick = () => { D = undo; e.hidden = true; form = null; fixView(); render(); change(); }; e.append(b); }
}
const snap = () => structuredClone(D);

// ---------- history ----------
let past = [], future = [], cur = '', ht;
function commit() { clearTimeout(ht); const s = JSON.stringify(D); if (s === cur) return; if (cur) past.push(cur); if (past.length > 80) past.shift(); cur = s; future = []; drawHist(); }
const drawHist = () => { $('#bUndo').disabled = !past.length; $('#bRedo').disabled = !future.length; };
function step(from, to) { commit(); if (!from.length) return; to.push(cur); cur = from.pop(); D = JSON.parse(cur); form = sg = null; fixView(); render(); relayout(); persist(); drawHist(); }
const fixView = () => { if (!['', 'head', 'review', 'format'].includes(view) && !D.sections.some(s => s.id === view)) view = 'head'; };
$('#bUndo').onclick = () => step(past, future); $('#bRedo').onclick = () => step(future, past);
document.addEventListener('keydown', e => { if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'z' || e.target.closest('input,textarea,select,.rt,dialog')) return; e.preventDefault(); e.shiftKey ? step(future, past) : step(past, future); });

// ---------- preview ----------
let raf;
function change() { cancelAnimationFrame(raf); raf = requestAnimationFrame(relayout); persist(); clearTimeout(ht); ht = setTimeout(commit, 500); }
function relayout() {
  if (!ready) return;
  L = Resume.layout(D); $('#pages').innerHTML = Resume.svg(L, logos[D.style.logo]);
  issues = RData.checks(D, L);
  const n = L.pages.length, [f, t] = tally();
  $('#stat').innerHTML = (L.over ? `<span class="bad">${L.over} line${L.over > 1 ? 's' : ''} over ${L.target} page${L.target > 1 ? 's' : ''}</span>` : `<span><b>${n}</b> page${n > 1 ? 's' : ''}</span>`) + (t ? `<span><b>${f}</b> of ${t} lines full</span>` : '');
  document.querySelectorAll('[data-m]').forEach(meter); drawMarks(); band(last, 'on');
  if (view === 'review') drawReview();
}
const tally = () => { const a = Object.entries(L.info).filter(([k, i]) => i.lines && D.sections[k.split('.')[1]]?.type !== 'skills').map(z => z[1]); return [a.filter(i => i.last >= Resume.FLUSH || i.lines > 1 && i.last >= .55).length, a.length]; };
function meter(e) {
  const k = e.dataset.m, i = L.info[k], t = get(k), s = typeof t === 'string' ? t : t?.t, body = e.querySelector('span'), sb = e.querySelector('[data-act=sug]');
  e.classList.remove('bad', 'ok'); sb.hidden = !s?.trim();
  if (sb.hidden || !i) { e.style.setProperty('--f', '0%'); body.textContent = sb.hidden ? '' : D.sections[k.split('.')[1]].hide ? 'This section is hidden' : 'Add a title above to show this on the resume'; sb.textContent = 'Suggest full lines'; return; }
  const cw = 4.75, room = Math.max(1, Math.floor(i.slack / cw)), full = i.last >= Resume.FLUSH; let m, c = '';
  if (i.lines > 2) { m = `${i.lines} lines. Cut it to one, two at most`; c = 'bad'; }
  else if (i.lines === 2) { if (i.dated) m = 'Two lines. Shorten it to sit beside the year'; else if (i.last < .55) { m = `Spills over. Cut about ${Math.max(1, Math.round(i.last * i.w / cw))} characters`; c = 'bad'; } else { m = full ? 'Two full lines' : `Two lines, ${room} characters free`; c = full ? 'ok' : ''; } }
  else if (full) { m = i.dated ? 'Full line, up to the year' : 'Full line'; c = 'ok'; }
  else m = `${Math.round(i.last * 100)}% of the line, ${room} characters free`;
  sb.textContent = i.lines === 1 && full ? 'Other wordings' : 'Suggest full lines';
  e.style.setProperty('--f', Math.min(100, i.last * 100) + '%'); if (c) e.classList.add(c); body.textContent = m;
}
// Shades the printed line that belongs to a field.
function band(p, cls) {
  document.querySelectorAll('#pages .' + cls).forEach(e => e.remove()); if (!p) return null;
  let els = []; for (let k = p; k && !els.length; k = k.includes('.') ? k.replace(/\.[^.]+$/, '') : '') els = [...document.querySelectorAll(`#pages [data-k="${k}"]`)];
  const rows = []; els.forEach(e => { const b = e.getBBox(), t = +e.getAttribute('y'); let r = rows.find(q => q.s === e.ownerSVGElement && Math.abs(q.t - t) < 5); if (!r) rows.push(r = {s: e.ownerSVGElement, t, a: b.x, z: 0, y: b.y, h: b.height}); r.a = Math.min(r.a, b.x); r.z = Math.max(r.z, b.x + b.width); });
  rows.forEach(r => { const q = document.createElementNS('http://www.w3.org/2000/svg', 'rect'); q.setAttribute('class', cls); q.setAttribute('x', r.a - 3); q.setAttribute('y', r.y); q.setAttribute('width', r.z - r.a + 6); q.setAttribute('height', r.h); r.s.firstChild.after(q); });
  return els[0];
}
const setZoom = z => { zoom = Math.min(2.5, Math.max(.5, z)); $('#pages').style.setProperty('--z', zoom); $('#zFit').textContent = zoom === 1 ? 'Fit' : Math.round(zoom * 100) + '%'; $('#zOut').disabled = zoom <= .5; $('#zIn').disabled = zoom >= 2.5; };
$('#zIn').onclick = () => setZoom(+(zoom + .25).toFixed(2)); $('#zOut').onclick = () => setZoom(+(zoom - .25).toFixed(2)); $('#zFit').onclick = () => setZoom(1);
$('#pages').addEventListener('mouseover', e => band(e.target.dataset?.k, 'hv')); $('#pages').addEventListener('mouseleave', () => band(null, 'hv'));

// ---------- text with bold ----------
const rich = t => Resume.parse(t).map(r => { const s = esc(r.t); return r.f === 'B' ? `<b>${s}</b>` : r.f === 'I' ? `<i>${s}</i>` : r.f === 'BI' ? `<b><i>${s}</i></b>` : s; }).join('');
function readRich(el) {
  const runs = [], walk = (n, b, i) => n.childNodes.forEach(c => {
    if (c.nodeType === 3) { const t = c.data.replace(/[\u00a0\n]/g, ' '); if (!t) return; const l = runs[runs.length - 1]; l && l.b === b && l.i === i ? l.t += t : runs.push({t, b, i}); }
    else if (c.nodeType === 1) { const w = c.style.fontWeight, y = c.style.fontStyle; walk(c, w ? w === 'bold' || +w >= 600 : b || /^(B|STRONG)$/.test(c.tagName), y ? y === 'italic' : i || /^(I|EM)$/.test(c.tagName)); }
  });
  walk(el, false, false);
  return runs.map(r => { const m = (r.b ? '**' : '') + (r.i ? '*' : ''); return r.t.trim() ? m + r.t + [...m].reverse().join('') : r.t; }).join('');
}
const box = (p, v, ph, label, b) => `<div class="rt" id="${idOf(p)}" data-p="${p}" ${b ? `data-b="${b}"` : ''} contenteditable="true" role="textbox" aria-multiline="true" aria-label="${esc(label)}" data-ph="${esc(ph)}" spellcheck="true">${rich(v || '')}</div>`;

// ---------- form ----------
const inp = (p, lab, o = {}) => `<label class="${o.w ? 'w' : ''}">${lab}<input id="${idOf(p)}" data-p="${p}" value="${esc(get(p) || '')}" placeholder="${esc(o.ph || '')}" ${o.type ? `type="${o.type}"` : ''} ${o.list ? `list="${o.list}"` : ''} autocomplete="off"></label>`;
const sel = (p, lab, opts) => `<label>${lab}<select id="${idOf(p)}" data-p="${p}">${opts.map(o => `<option value="${esc(o[0])}" ${String(get(p)) === String(o[0]) ? 'selected' : ''}>${esc(o[1])}</option>`).join('')}</select></label>`;
const MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], Y1 = new Date().getFullYear() + 1;
function month(p, lab) {
  const [y, m] = (get(p) || '-').split('-'), ys = [...new Set([...Array(12).keys()].map(i => Y1 - i).concat(+y || Y1))].sort((a, b) => b - a);
  return `<div><span class="lab">${lab}</span><select id="${idOf(p)}" data-ym="${p}" aria-label="${lab} month"><option value="">Month</option>${MO.map((n, i) => { const v = String(i + 1).padStart(2, '0'); return `<option value="${v}" ${v === m ? 'selected' : ''}>${n}</option>`; }).join('')}</select><select id="${idOf(p)}-y" data-ym="${p}" aria-label="${lab} year"><option value="">Year</option>${ys.map(v => `<option ${String(v) === y ? 'selected' : ''}>${v}</option>`).join('')}</select></div>`;
}
function bullet(list, i, v, dated) {
  const p = `${list}.${i}`, f = dated ? p + '.t' : p, t = dated ? v.t : v;
  return `<div class="bul" data-list="${list}" data-i="${i}">${grip('bullet ' + (i + 1))}<div class="line ${dated ? 'd' : ''}">${box(f, t, dated ? 'Rank, award or grade' : 'What you did, with what, and the result. Rough notes are fine.', 'Bullet ' + (i + 1), p)}${dated ? `<input id="${idOf(p + '.d')}" data-p="${p}.d" value="${esc(v.d)}" placeholder="Year" aria-label="Year">` : ''}</div>${ic('bin', 'bdel', 'Remove bullet')}<div class="m" data-m="${p}"><i aria-hidden="true"></i><span></span><div><button class="link b" data-act="bold" data-tip="Bold the selected words (Ctrl or Cmd + B)">Bold</button><button class="link" data-act="sug" hidden></button></div></div>${sg && sg.p === p && sg.src === t ? Suggest.html(sg) : ''}</div>`;
}
const bullets = (list, a, dated) => `<div data-sort="${list}">${a.map((b, j) => bullet(list, j, b, dated)).join('')}</div>`;
const addB = list => `<button class="add plus" data-act="badd" data-list="${list}">Add bullet</button>`;
function entryCard(s, si, e, i) {
  const p = `sections.${si}.items.${i}`, ph = RData.KINDS[s.kind]?.ph || RData.KINDS.custom.ph, on = openE === i, nb = e.bullets.filter(b => b.trim()).length;
  const sum = [Resume.plain(e.org), Resume.fmtDate(e, D.style).replace(/^[(\[]|[)\]]$/g, ''), nb && nb + ' bullet' + (nb > 1 ? 's' : '')].filter(Boolean).join(', ');
  return `<div class="card ${on ? 'open' : ''}" data-item="${p}" data-i="${i}"><div class="hd">${grip(Resume.plain(e.title) || 'entry')}<button class="go" data-act="eopen" aria-expanded="${on}">${esc(Resume.plain(e.title) || 'Untitled')}<small>${esc(sum) || 'Nothing filled in yet'}</small></button>${ic('bin', 'idel', 'Remove')}</div>` + (on ? `<div class="bd">
<div class="grid">${inp(p + '.title', 'Title', {ph: ph[0]})}${inp(p + '.org', 'Organisation or type', {ph: ph[1]})}<div class="dates w">${month(p + '.from', 'From')}${e.now ? '<div></div>' : month(p + '.to', 'To')}</div><label class="w"><input type="checkbox" id="${idOf(p + '.now')}" data-p="${p}.now" ${e.now ? 'checked' : ''}>Still going on</label>${inp(p + '.tag', 'Line in italics (optional)', {ph: ph[2]})}${inp(p + '.link', 'Link on the title (optional)', {ph: 'https://github.com/…'})}</div>
<div class="block" style="margin-top:20px"><span class="lab">Bullets</span>${bullets(p + '.bullets', e.bullets)}${addB(p + '.bullets')}</div></div>` : '') + '</div>';
}
const filled = s => s.type === 'bullets' ? s.items.filter(b => b.t.trim()).length : s.type === 'entries' ? s.items.filter(e => e.title || e.org).length : s.items.filter(r => (r.text || (r.bullets || []).join('')).trim()).length;
function drawSection(si) {
  const s = D.sections[si], p = `sections.${si}`, k = RData.KINDS[s.kind] || RData.KINDS.custom;
  let h = `<div class="top"><p class="hint">${esc(k.hint)}</p><button class="link" data-act="shide">${s.hide ? 'Show on resume' : 'Hide from resume'}</button><button class="link" data-act="sdel">Delete</button></div>`;
  if (!s.items.length) h += '<p class="hint none">Nothing here yet. This section stays off the resume until you add something.</p>';
  if (s.type === 'bullets') { h += bullets(p + '.items', s.items, true) + addB(p + '.items');
    if (s.kind === 'sch') h += `<div class="block"><h3>Fill in the blanks</h3><div class="row">${RData.FORMS.map((f, i) => [f, i]).filter(([f]) => !f.pg || RData.isPG(D.head.prog)).sort(([a], [b]) => (b.pg || 0) - (a.pg || 0)).map(([f, i]) => `<button data-act="form" data-i="${i}" aria-pressed="${form === i}" ${form === i ? 'class="main"' : ''}>${f.n}</button>`).join('')}</div>` + (form != null ? `<div class="card" style="margin-top:12px"><div class="bd"><div class="grid">${RData.FORMS[form].f.map(f => `<label>${f[1]}<input id="af-${f[0]}" data-af="${f[0]}" placeholder="${esc(f[2])}" autocomplete="off"></label>`).join('')}</div><button class="main" style="margin-top:14px" data-act="fadd">Add to resume</button></div></div>` : '') + '</div>'; }
  if (s.type === 'entries') h += `<div data-sort="${p}.items">${s.items.map((e, i) => entryCard(s, si, e, i)).join('')}</div><button class="plus" data-act="iadd">Add another</button>`;
  if (s.type === 'skills') h += `<div data-sort="${p}.items">${s.items.map((r, i) => `<div class="card" data-item="${p}.items.${i}" data-i="${i}"><div class="hd" style="padding:10px 6px 12px 4px;align-items:end">${grip(r.label || 'group')}<div class="grid" style="flex:1;grid-template-columns:minmax(0,1fr) minmax(0,2fr);margin-inline:4px">${inp(`${p}.items.${i}.label`, 'Group')}${inp(`${p}.items.${i}.text`, 'Separate with commas', {ph: s.kind === 'course' ? 'Data Structures, Linear Algebra' : 'Python, C++'})}</div>${ic('bin', 'idel', 'Remove')}</div></div>`).join('')}</div><button class="plus" data-act="iadd">Add a group</button>`;
  if (s.type === 'table') h += `<div data-sort="${p}.items">${s.items.map((r, i) => `<div class="card" data-item="${p}.items.${i}" data-i="${i}"><div class="hd" style="padding:10px 6px 0 4px;align-items:end">${grip(r.label || 'group')}<div style="flex:1;margin-inline:4px">${inp(`${p}.items.${i}.label`, 'Label')}</div>${ic('bin', 'idel', 'Remove')}</div><div class="bd" style="padding-top:4px">${bullets(`${p}.items.${i}.bullets`, r.bullets)}${addB(`${p}.items.${i}.bullets`)}</div></div>`).join('')}</div><button class="plus" data-act="iadd">Add a group</button>`;
  return h + `<div class="block grid name">${inp(p + '.title', 'Section heading on the resume')}</div>`;
}
const intro = () => { const pg = RData.isPG(D.head.prog); return D.sample ? `<div class="start"><div><h3>You are looking at a made-up resume</h3><p class="hint" style="margin:2px 0 0">Click around to see how it works, then start your own. It is free with no login, and you can download a PDF and the LaTeX file.</p></div><div class="row"><button class="main" data-act="start" data-prog="B.Tech.">Start as a B.Tech. student</button><button class="main" data-act="start" data-prog="M.Tech.">Start as an M.Tech. student</button></div><div class="row" style="gap:18px"><button class="link" data-act="other">See ${pg ? 'a B.Tech.' : 'an M.Tech.'} example</button><button class="link" data-act="openfile">Open a saved copy</button></div></div>` : ''; };
let typing = 0; // the earlier row whose Examination is being typed by hand
function examBox(p, r, i) {
  const lv = RData.level(r.exam), names = RData.DEGREES[lv]; if (!names || typing === i) return inp(p + '.exam', 'Examination');
  return sel(p + '.exam', 'Examination', [...[...new Set([lv, ...names, r.exam])].map(x => [x, x]), ['other', 'Type another…']]);
}
function drawHead() {
  const pg = RData.isPG(D.head.prog), progs = [...new Set([...RData.PROGS, D.head.prog])].filter(Boolean).map(x => [x, x]), short = RData.degreeName(D.head.prog), word = /^Ph\.D/.test(D.head.prog) ? short : pg ? 'Post Graduation' : 'Graduation';
  return `<p class="hint">The header and education table at the top of the resume.</p>
<div class="block"><h3>About you</h3><div class="grid">${inp('head.name', 'Full name')}${inp('head.roll', 'Roll number', {ph: pg ? '25M0000' : '25B0000'})}${sel('head.gender', 'Gender', [['', 'Leave out'], ['Male', 'Male'], ['Female', 'Female'], ['Other', 'Other']])}${inp('head.dob', 'Date of birth', {type: 'date'})}</div></div>
<div class="block"><h3>Degree at IIT Bombay</h3><div class="grid">${sel('head.prog', 'Programme', progs)}${word === short ? '' : sel('edu.0.exam', 'Shown in the Examination column as', [...new Set([short, word, D.edu[0].exam])].map(x => [x, x]))}${inp('head.dept', 'Department', {list: 'depts', w: word !== short})}<datalist id="depts">${RData.DEPTS.map(x => `<option value="${x}">`).join('')}</datalist>${pg || D.head.spec ? inp('head.spec', 'Specialization (optional)', {ph: 'Thermal and Fluids Engineering', w: 1}) : ''}${inp('edu.0.year', 'Graduation year', {ph: '2029'})}${inp('edu.0.score', 'CPI (optional)', {ph: 'Leave empty if unsure'})}${pg && !D.minor ? '' : `<div class="w"><span class="lab">Minor or honours (optional)</span>${box('minor', D.minor, 'Pursuing a Minor in Economics at IIT Bombay', 'Minor or honours')}</div>`}</div></div>
<div class="block"><h3>Earlier education</h3>${D.edu.slice(1).map((r, i) => { const p = 'edu.' + (i + 1), bd = RData.BOARD.includes(r.exam); return `<div class="card" data-item="${p}"><div class="edu">${examBox(p, r, i + 1)}${inp(p + '.uni', bd ? 'Board' : 'University', {ph: bd ? 'CBSE' : 'Mumbai University'})}${inp(p + '.inst', bd ? 'School' : 'Institute or college')}${bd ? '' : inp(p + '.spec', 'Specialization', {ph: 'Mechanical Engineering'})}${inp(p + '.year', 'Year')}${inp(p + '.score', 'Score', {ph: bd ? '95.4%' : '8.6'})}${ic('bin', 'edel', 'Remove row')}</div></div>`; }).join('')}
<div class="row">${D.edu.length < 6 ? RData.eduMissing(D).map(x => `<button class="plus" data-act="eadd" data-exam="${x}">Add ${({Intermediate: 'Class 12', Matriculation: 'Class 10'})[x] || x} row</button>`).join('') : ''}</div></div>`;
}
const seg = (p, lab, opts) => `<div class="set"><span>${lab}</span><div class="seg" role="group" aria-label="${lab}">${opts.map(o => `<button data-act="set" data-k="${p}" data-v="${o[0]}" aria-pressed="${String(get(p)) === String(o[0])}">${esc(o[1])}</button>`).join('')}</div></div>`;
function drawFormat() {
  return `<div class="top"><h2>Layout</h2></div><p class="hint">Changes how the resume looks. Nothing you typed is removed.</p>
<div class="block"><h3>Kind of role</h3><p class="hint">Sets the section order and length seniors use for it.</p><div class="pick">${Object.entries(RData.TRACKS).map(([k, t]) => `<button data-act="track" data-k="${k}" aria-pressed="${D.track === k}">${t.name}<small>${t.pages} page${t.pages > 1 ? 's' : ''}: ${RData.kindsFor(k, D.head.prog).map(z => RData.KINDS[z].short).join(', ')}</small></button>`).join('')}</div></div>
<div class="block"><h3>Page and dates</h3>${seg('style.pages', 'Length', [[1, '1 page'], [2, '2 pages']])}${seg('style.bracket', 'Dates', [['(', "(Jun'26)"], ['[', "[Jun'26]"]])}</div>
<div class="block"><h3>Colour</h3>${seg('style.color', 'Section headings', [['blue', 'Blue'], ['navy', 'Navy'], ['black', 'Black']])}${seg('style.titles', 'Project titles', [['blue', 'Same as headings'], ['black', 'Black']])}${seg('style.logo', 'Emblem', [['blue', 'Blue'], ['black', 'Black']])}</div>
<div class="note"><p>Counted across 101 resumes in the 2026-27 internship repository:</p><ul style="margin:6px 0 0;padding-inline-start:18px"><li>Three out of four bullets are one line, and fewer than one in twenty run past two.</li><li>Three bullets per project is most common, then two, then four.</li><li>Consulting, finance and FMCG use one page. Software, quant and core usually use two.</li></ul></div>`;
}
function drawReview() {
  const [f, t] = tally(), must = issues.filter(i => i.sev === 2), rest = issues.filter(i => i.sev !== 2);
  const group = (name, note, a) => a.length ? `<div class="block"><h3>${name} <span class="ct">${a.length}</span></h3><p class="hint">${note}</p><ul class="ch">${a.map(i => `<li><button data-go="${i.k}"><span>${esc(i.t)}</span><em>${i.k === 'style' ? 'Open layout' : 'Go to line'}</em></button></li>`).join('')}</ul></div>` : '';
  $('#pane').innerHTML = `<div class="top"><h2>Check</h2></div><p class="hint">Runs as you type. ${t ? `${f} of ${t} lines reach the right margin.` : 'No bullets yet.'}</p>` + (issues.length ? group('Must fix', 'Missing details, or text that does not fit.', must) + group('Could improve', 'Suggestions. Skip any that do not apply to you.', rest) : '<p style="margin-top:20px">Nothing to fix. Read it once more yourself, and keep only what you can explain in an interview.</p>');
}
// The editor is an outline of the resume: every section in printed order, the open one unfolded in place.
const NOTE = `<p class="note"><a href="guide.html">IITB resume format guide</a>: sections, M.Tech. and Ph.D. changes, one page or two, and full lines.</p><p class="note">Made by a student for students. This is not an official IIT Bombay or placement office tool, so follow their current rules on ranks, CPI and length. Your resume is saved in this browser. When you use Suggest full lines, that bullet, its heading and the details you add go to an AI service hosted by Cloudflare.</p>`;
function mark(id) { // the note at the right of a heading: what is inside, and what needs a look
  const i = D.sections.findIndex(s => s.id === id), s = D.sections[i], n = issues.filter(z => z.sev > 0 && (s ? z.k.startsWith(`sections.${i}.`) : /^(head|edu|minor)/.test(z.k))).length;
  if (s?.hide) return 'Hidden'; const c = s ? filled(s) : 0, w = s && {bullets: ['line', 'lines'], entries: ['entry', 'entries']}[s.type] || ['group', 'groups'];
  return (s ? c ? `${c} ${w[c > 1 ? 1 : 0]}` : 'Empty' : '') + (n ? `${s ? ', ' : ''}<b>${n} to check</b>` : '');
}
function drawMarks() {
  document.querySelectorAll('#pane .sec').forEach(e => { const s = D.sections.find(z => z.id === e.dataset.id), t = s ? s.title || 'Untitled' : 'Your details', q = e.querySelector('.go span'), m = e.querySelector('.n'), v = mark(e.dataset.id); if (q.textContent !== t) q.textContent = t; if (m._v !== v) m.innerHTML = m._v = v; e.classList.toggle('blank', v === 'Empty'); e.classList.toggle('done', !/^Empty|^Hidden|<b>/.test(v)); });
  drawModes();
}
function drawOutline() {
  const row = (id, t, body, i) => { const on = view === id; return `<section class="sec ${on ? 'cur' : ''}" data-id="${id}" ${i != null ? `data-i="${i}" data-s="${i}"` : ''}><div class="sh">${i != null ? grip(t) : ''}<h2><button class="go" data-view="${id}" aria-expanded="${on}"><span>${esc(t)}</span><i aria-hidden="true"></i><small class="n"></small><b class="chev" aria-hidden="true"></b></button></h2></div>${on ? `<div class="in">${body()}</div>` : ''}</section>`; };
  return intro() + row('head', 'Your details', drawHead) + `<div id="rail" data-sort="sections">${D.sections.map((s, i) => row(s.id, s.title || 'Untitled', () => drawSection(i), i)).join('')}</div><button class="addsec plus" data-act="addsec">Add section</button>` + NOTE;
}
let shown;
function render() {
  const P = $('#pane'), same = shown === view, y = P.scrollTop, at = () => P.querySelector('.sec.cur')?.offsetTop, was = P.querySelector(`.sec[data-id="${view}"]`)?.offsetTop - y; shown = view;
  if (view === 'review' && L) drawReview(); else P.innerHTML = view === 'format' ? drawFormat() : drawOutline();
  drawMarks(); P.scrollTop = same ? y : at() == null || view === 'head' && !(was > 60) ? (view ? 0 : y) : at() - Math.max(0, Math.min(was || 0, 60)); // keep the heading that was clicked in sight
  if (L) document.querySelectorAll('[data-m]').forEach(meter);
}
function show(v) { typing = 0; if (!['review', 'format'].includes(v)) lastFill = v; if (v !== view) { form = null; sg = null; openE = 0; } view = v; last = null; band(null, 'on'); render(); }
function drawModes() { // which step is open, and how many checks are left
  const pv = document.body.classList.contains('pv'), n = issues.length, at = pv ? 'pv' : ['review', 'format'].includes(view) ? view : 'fill';
  document.querySelectorAll('#modes button').forEach(b => (b.dataset.view || 'pv') === at ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current'));
  $('#todo').textContent = n || ''; $('#todo').title = n ? `${n} to look at` : '';
}
function flip(on) { document.body.classList.toggle('pv', on); drawModes(); }
let lastFill = 'head';
$('#modes').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; if (b.dataset.pv) return flip(true);
  flip(false); let v = b.dataset.view; if (v === 'fill') v = ['', 'head'].includes(lastFill) || D.sections.some(s => s.id === lastFill) ? lastFill : 'head';
  if (v !== view) show(v);
});
function go(k) {
  flip(false); if (k === 'style') return show('format');
  const m = k.match(/^sections\.(\d+)(?:\.items\.(\d+))?/), s = m && D.sections[m[1]];
  show(s ? s.id : 'head'); if (s?.type === 'entries') { openE = +(m[2] || 0); render(); }
  if (k === 'head') k = 'head.name';
  const e = ['', '.t', '.title', '.label', '.exam', '.uni'].map(x => document.getElementById(idOf(k + x))).find(Boolean);
  if (e) { e.focus({preventScroll: true}); if (e.isContentEditable) getSelection().selectAllChildren(e), getSelection().collapseToEnd(); e.scrollIntoView({block: 'center'}); }
}
function focusB(list, i) { const p = `${list}.${i}`, e = document.getElementById(idOf(p)) || document.getElementById(idOf(p + '.t')); if (e) { e.focus(); getSelection().selectAllChildren(e); getSelection().collapseToEnd(); } }

// ---------- drag to reorder ----------
function move(list, a, b) {
  const arr = get(list); if (a === b || b < 0 || b >= arr.length) return false;
  arr.splice(b, 0, arr.splice(a, 1)[0]); if (/^sections\.\d+\.items$/.test(list) && openE != null) openE = openE === a ? b : openE > a && openE <= b ? openE - 1 : openE < a && openE >= b ? openE + 1 : openE;
  sg = null; D.sample = false; render(); change(); return true;
}
document.addEventListener('pointerdown', ev => {
  const g = ev.target.closest('.grip'); if (!g || ev.button) return; const wrap = g.closest('[data-sort]'), it = g.closest('[data-i]'), all = [...wrap.children], a = +it.dataset.i, y0 = ev.clientY;
  let R, h, s0, to = a, on = false; const sc = $('#pane');
  const lift = () => { // sections fold up while they are being moved
    const t = it.getBoundingClientRect().top; on = true; document.body.classList.add('sorting'); wrap.classList.toggle('fold', wrap.dataset.sort === 'sections'); sc.scrollTop += it.getBoundingClientRect().top - t;
    R = all.map(e => e.getBoundingClientRect()); h = R[a].height + (all.length > 1 ? Math.abs(R[1].top - R[0].bottom) : 0); s0 = sc.scrollTop; it.classList.add('drag');
  }; ev.preventDefault(); g.focus();
  const mv = e => {
    const dy = e.clientY - y0; if (!on && Math.abs(dy) < 4) return; if (!on) lift();
    const box = sc.getBoundingClientRect(); if (e.clientY < box.top + 40) sc.scrollTop -= 12; if (e.clientY > box.bottom - 40) sc.scrollTop += 12;
    const d = dy + sc.scrollTop - s0; it.style.transform = `translateY(${d}px)`; const top = R[a].top + d, bot = R[a].bottom + d; to = a;
    R.forEach((r, i) => { const c = (r.top + r.bottom) / 2; if (i > a && bot > c) to = i; if (i < a && top < c) to = Math.min(to, i); });
    all.forEach((e2, i) => { if (i !== a) e2.style.transform = i > a && i <= to ? `translateY(${-h}px)` : i < a && i >= to ? `translateY(${h}px)` : ''; });
  };
  const end = e => { removeEventListener('pointermove', mv); removeEventListener('pointerup', end); removeEventListener('pointercancel', end); document.body.classList.remove('sorting'); wrap.classList.remove('fold'); it.classList.remove('drag'); all.forEach(z => z.style.transform = ''); if (on && e.type === 'pointerup') move(wrap.dataset.sort, a, to); };
  addEventListener('pointermove', mv); addEventListener('pointerup', end); addEventListener('pointercancel', end);
});
document.addEventListener('keydown', e => {
  const g = e.target.closest?.('.grip'); if (!g || !/^Arrow(Up|Down)$/.test(e.key)) return; e.preventDefault();
  const list = g.closest('[data-sort]').dataset.sort, a = +g.closest('[data-i]').dataset.i, b = a + (e.key === 'ArrowUp' ? -1 : 1);
  if (move(list, a, b)) document.querySelector(`[data-sort="${list}"]`)?.children[b]?.querySelector('.grip').focus();
});

// ---------- editing ----------
$('#pane').addEventListener('input', ev => {
  const e = ev.target, p = e.dataset.p;
  if (e.dataset.fact) { if (sg) sg.facts[e.dataset.fact] = e.value; return; }
  if (e.dataset.ym) { const q = e.dataset.ym, m = document.getElementById(idOf(q)).value, y = document.getElementById(idOf(q) + '-y').value; set(q, m && y ? `${y}-${m}` : ''); D.sample = false; return change(); }
  if (!p) return; D.sample = false;
  if (e.isContentEditable) { if (!e.textContent.trim()) e.innerHTML = ''; set(p, readRich(e)); return change(); }
  if (e.type === 'checkbox') { set(p, e.checked); render(); return change(); }
  if (p === 'head.prog') { // the education rows follow the programme
    const before = snap(), pg = RData.isPG(before.head.prog); RData.setProg(D, e.value); form = null; render(); document.getElementById('f-head-prog').focus();
    if (pg !== RData.isPG(e.value)) toast(pg ? 'Set up for an undergraduate degree.' : 'Added a row for your earlier degree.', before); return change();
  }
  if (/^edu\.\d\.exam$/.test(p) && e.value === 'other') { typing = +p[4]; render(); const x = document.getElementById(idOf(p)); x.focus(); x.select(); return; }
  if (p === 'edu.0.exam') D.usual = ['Graduation', 'Post Graduation'].includes(e.value);
  set(p, e.value); change();
});
$('#pane').addEventListener('paste', ev => {
  const e = ev.target.closest?.('.rt'); if (!e) return; ev.preventDefault(); const raw = ev.clipboardData.getData('text/plain');
  const parts = raw.split(/\n+/).map(s => s.replace(/^\s*(?:[•●▪*–-]|\\item)\s+/, '').trim()).filter(Boolean);
  if (e.dataset.b && parts.length > 1) { // several lines become several bullets
    const i = +e.dataset.b.match(/(\d+)$/)[1], list = e.dataset.b.replace(/\.\d+$/, ''), a = get(list), dated = typeof a[0] !== 'string', had = (dated ? a[i].t : a[i]).trim();
    a.splice(had ? i + 1 : i, had ? 0 : 1, ...parts.map((t, j) => dated ? {t, d: j || had ? '' : a[i].d} : t)); D.sample = false; render(); focusB(list, i + parts.length - (had ? 0 : 1)); return change();
  }
  document.execCommand('insertText', false, parts.join(' '));
});
$('#pane').addEventListener('focusin', e => { last = e.target.dataset.p || e.target.dataset.ym || null; if (!last) return band(null, 'on'); const t = band(last, 'on'); if (t && innerWidth > 960) { const r = t.getBoundingClientRect(), b = $('#desk').getBoundingClientRect(); if (r.top < b.top + 10 || r.bottom > b.bottom - 10) $('#desk').scrollBy({top: r.top - b.top - b.height / 3, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth'}); } });
$('#pane').addEventListener('focusout', e => { if (e.target.isContentEditable && /\*/.test(e.target.textContent)) e.target.innerHTML = rich(get(e.target.dataset.p) || ''); });
$('#pane').addEventListener('mouseover', e => { const b = e.target.closest('.bul'); band(b && `${b.dataset.list}.${b.dataset.i}`, 'hv'); });
function bold(t) {
  const s = getSelection(); if (!t.contains(s.anchorNode)) { t.focus(); s.selectAllChildren(t); s.collapseToEnd(); }
  if (s.isCollapsed) { s.modify('move', 'backward', 'word'); s.modify('extend', 'forward', 'word'); while (/\s$/.test(s.toString())) s.modify('extend', 'backward', 'character'); }
  document.execCommand('styleWithCSS', false, false); document.execCommand('bold');
}
$('#pane').addEventListener('keydown', e => {
  const t = e.target; if (!t.isContentEditable) return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') { e.preventDefault(); return bold(t); }
  if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); if (!t.dataset.b || !t.textContent.trim()) return; const i = +t.dataset.b.match(/(\d+)$/)[1], list = t.dataset.b.replace(/\.\d+$/, ''), a = get(list); a.splice(i + 1, 0, typeof a[0] === 'string' ? '' : {t: '', d: ''}); sg = null; render(); focusB(list, i + 1); change(); }
  if (e.key === 'Backspace' && t.dataset.b && !t.textContent) { const i = +t.dataset.b.match(/(\d+)$/)[1], list = t.dataset.b.replace(/\.\d+$/, ''), a = get(list); if (a.length > 1) { e.preventDefault(); a.splice(i, 1); sg = null; render(); focusB(list, Math.max(0, i - 1)); change(); } }
});

// ---------- suggestions ----------
const drawSg = () => { const e = $('#sg'); if (e && sg) e.outerHTML = Suggest.html(sg); };
function openSg(p, dated) {
  const v = get(p), m = p.match(/^(sections\.\d+\.items\.\d+)\.bullets/), e = m ? get(m[1]) : {}, i = L.info[p], S = D.sections[p.split('.')[1]];
  sg = Suggest.fresh({p, dated, kind: S.kind === 'sch' ? 'sch' : S.kind === 'por' ? 'por' : 'work', src: dated ? v.t : v, date: dated && v.d.trim() ? (D.style.bracket === '[' ? `[${v.d.trim()}]` : `(${v.d.trim()})`) : '', w: i?.w || Resume.W - Resume.IND, title: e.title || e.label || S.title, org: e.org || '', tag: e.tag || ''});
  render(); $('#sg')?.scrollIntoView({block: 'nearest'}); if (Suggest.enough(sg)) Suggest.run(sg, redraw(sg)); else $('#sg input')?.focus({preventScroll: true});
}
const redraw = n => () => { if (sg === n) drawSg(); };
async function onSg(b) {
  const n = sg, a = b.dataset.sg; if (!n) return;
  if (a === 'close') { sg = null; $('#sg').remove(); }
  if (a === 'use') { const before = snap(), v = get(n.p); if (v === undefined) return; n.dated ? v.t = b.dataset.t : set(n.p, b.dataset.t); sg = null; D.sample = false; render(); change(); toast('Bullet replaced.', before); }
  if (a === 'run') { n.out = []; n.bad = []; n.same = []; Suggest.run(n, redraw(n)); }
}

// ---------- clicks ----------
document.addEventListener('mousedown', e => { if (e.target.closest('[data-act=bold]')) e.preventDefault(); });
function addSection() {
  const free = Object.entries(RData.KINDS).filter(([k]) => k === 'custom' || !D.sections.some(s => s.kind === k));
  dlg.className = ''; dlg.innerHTML = `<div class="top"><h2>Add a section</h2>${ic('x', '', 'Close')}</div><div class="pick">${free.map(([k, v]) => `<button data-kind="${k}">${k === 'custom' ? 'Your own section' : v.title}<small>${esc(v.hint)}</small></button>`).join('')}</div>`; dlg.showModal();
  dlg.querySelector('.ic').onclick = () => dlg.close(); dlg.querySelectorAll('[data-kind]').forEach(b => b.onclick = () => { const s = RData.section(b.dataset.kind); D.sections.push(s); D.sample = false; dlg.close(); show(s.id); change(); });
}
$('#pane').addEventListener('click', async ev => {
  const v = ev.target.closest('[data-view]'); if (v) { const id = v.dataset.view; show(view === id ? '' : id); return $(`#pane [data-view="${id}"]`)?.focus({preventScroll: true}); }
  if (ev.target.closest('[data-act=addsec]')) return addSection();
  const go1 = ev.target.closest('[data-go]'); if (go1) return go(go1.dataset.go);
  const q = ev.target.closest('[data-sg]'); if (q) return onSg(q);
  const b = ev.target.closest('[data-act]'); if (!b) return; const act = b.dataset.act;
  const si = b.closest('[data-s]')?.dataset.s, S = D.sections[si], card = b.closest('[data-item]')?.dataset.item, ii = card ? +card.match(/(\d+)$/)[1] : -1, bl = b.closest('.bul'), before = snap();
  const list = bl?.dataset.list, bi = +bl?.dataset.i;
  const done = (undo) => { D.sample = false; render(); change(); if (undo) toast(undo, before); };
  switch (act) {
    case 'start': D = RData.blank(D.track, b.dataset.prog); view = 'head'; render(); change(); $('#pane').scrollTop = 0; document.getElementById('f-head-name').focus(); toast('Fill in your details. The example is gone.', before); break;
    case 'other': D = RData.isPG(D.head.prog) ? RData.sample() : RData.sampleM(); render(); change(); break;
    case 'openfile': openFile(); break;
    case 'eopen': openE = openE === ii ? null : ii; sg = null; render(); break;
    case 'shide': S.hide = !S.hide; done(); break;
    case 'sdel': D.sections.splice(si, 1); view = 'head'; done(`${S.title} deleted.`); break;
    case 'iadd': S.items.push(S.type === 'entries' ? RData.entry() : S.type === 'skills' ? {label: '', text: ''} : {label: '', bullets: ['']}); done(); go(`sections.${si}.items.${S.items.length - 1}`); break;
    case 'idel': S.items.splice(ii, 1); if (openE >= ii && openE) openE--; done('Removed.'); break;
    case 'eadd': RData.eduAdd(D, b.dataset.exam); done(); break;
    case 'edel': D.edu.splice(ii, 1); done('Row removed.'); break;
    case 'badd': { const a = get(b.dataset.list); a.push(/bullets$/.test(b.dataset.list) ? '' : {t: '', d: ''}); done(); focusB(b.dataset.list, a.length - 1); break; }
    case 'bdel': { const a = get(list), dated = typeof a[0] !== 'string'; a.splice(bi, 1); if (!a.length) a.push(dated ? {t: '', d: ''} : ''); done('Bullet removed.'); break; }
    case 'sug': openSg(`${list}.${bi}`, typeof get(list)[bi] !== 'string'); break;
    case 'bold': bold(bl.querySelector('.rt')); break;
    case 'set': { const v = b.dataset.v; set(b.dataset.k, b.dataset.k === 'style.pages' ? +v : v); render(); change(); $(`#pane [data-k="${b.dataset.k}"][data-v="${v}"]`)?.focus(); break; }
    case 'form': form = form === +b.dataset.i ? null : +b.dataset.i; render(); document.querySelector('[data-af]')?.focus(); break;
    case 'fadd': { const v = {}; let ok = true; document.querySelectorAll('[data-af]').forEach(e => { v[e.dataset.af] = e.value.trim(); if (!e.value.trim() && ok) { ok = false; e.focus(); } }); if (!ok) return toast('Fill in every box first.'); const [ts, d] = RData.FORMS[form].out(v), t = RData.best(ts, d, D.style); const e = S.items.findIndex(x => !x.t.trim()); e >= 0 ? S.items[e] = {t, d} : S.items.push({t, d}); form = null; done(); break; }
    case 'track': { const T = RData.TRACKS[b.dataset.k], kinds = RData.kindsFor(b.dataset.k, D.head.prog); D.track = b.dataset.k; D.style.pages = T.pages; const rest = D.sections.filter(s => !kinds.includes(s.kind) && RData.hasText(s)), keep = kinds.flatMap(k => { const m = D.sections.filter(s => s.kind === k); return m.length ? m : [RData.section(k)]; }); const at = keep.findIndex(s => s.type === 'skills' || s.type === 'table'); keep.splice(at < 0 ? keep.length : at, 0, ...rest); D.sections = keep; render(); change(); toast(`Set up for ${T.name.toLowerCase()}.`, before); break; }
  }
});

// ---------- files ----------
const fname = () => (Resume.clean(D.head.name).replace(/[^\p{L}\p{N}]+/gu, '_').replace(/^_|_$/g, '') || 'IITB') + '_Resume';
async function saveFile(name, data, type) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], {type})); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 20000); return true;
}
$('#bPdf').onclick = async () => { const b = $('#bPdf'); b.disabled = true; b.textContent = 'Preparing…'; try { const l = Resume.layout(D), out = await Resume.pdf(l, D, logos[D.style.logo].bytes); const ok = await saveFile(fname() + '.pdf', out, 'application/pdf'); if (ok && l.over) toast(`Saved, but it runs ${l.over} lines over ${l.target} page${l.target > 1 ? 's' : ''}.`); else if (ok) toast('PDF ready. Read it once before you send it.'); } catch (e) { console.error(e); toast('The PDF could not be made. Save a copy and reload the page.'); } b.disabled = false; b.textContent = 'Download PDF'; };
const dlg = $('#dlg');
const shut = () => dlg.close(), bar = t => `<div class="top"><h2>${t}</h2>${ic('x', '', 'Close')}</div>`;
$('#bTex').onclick = () => { const t = RData.tex(D, Resume.layout(D)); dlg.className = 'wide'; dlg.innerHTML = bar('LaTeX source') + '<p class="hint" style="margin-bottom:8px">For Overleaf. Upload the emblem as iitb_logo.png beside it. Line breaks can differ slightly from the PDF.</p><textarea id="texsrc" readonly aria-label="LaTeX source"></textarea><div class="row"><button class="main" id="cp">Copy</button><button id="ds">Download source</button><button id="de">Download emblem</button></div>'; $('#texsrc').value = t; dlg.showModal(); dlg.querySelector('.ic').onclick = shut;
  $('#cp').onclick = async () => { try { await navigator.clipboard.writeText(t); $('#cp').textContent = 'Copied'; } catch { $('#texsrc').select(); $('#cp').textContent = 'Press Ctrl+C'; } }; $('#ds').onclick = () => saveFile(fname() + '.tex', t, 'text/plain'); $('#de').onclick = () => saveFile('iitb_logo.png', logos[D.style.logo].bytes.slice(), 'image/png'); };
$('#bMore').onclick = () => { const b = (id, t, s) => `<button id="${id}">${t}<small>${s}</small></button>`; dlg.className = '';
  dlg.innerHTML = bar('Save or open') + `<p class="hint" style="margin-bottom:14px">There is no account. Your resume is saved in this browser only.</p><div class="pick">${b('sv', 'Save a copy', 'To move it to another device, or keep one version per role')}${b('op', 'Open a saved copy', 'Replaces what is on screen')}${b('lt', 'LaTeX source', 'To edit it in Overleaf')}${b('nw', 'Start blank', 'Clears every box')}${b('ex', 'B.Tech. example', 'A made-up first-year resume')}${b('exm', 'M.Tech. example', 'A made-up postgraduate resume')}</div>`; dlg.showModal(); dlg.querySelector('.ic').onclick = shut;
  const rep = (n, t) => { const b = snap(); D = n; view = 'head'; form = sg = null; shut(); render(); change(); toast(t, b); };
  $('#sv').onclick = () => { shut(); saveFile(fname() + '.json', JSON.stringify(D, null, 1), 'application/json'); }; $('#op').onclick = () => { shut(); openFile(); }; $('#lt').onclick = () => { shut(); $('#bTex').click(); };
  $('#nw').onclick = () => rep(RData.blank(D.track, D.head.prog || undefined), 'Started a blank resume.'); $('#ex').onclick = () => rep(RData.sample(), 'Showing the B.Tech. example.'); $('#exm').onclick = () => rep(RData.sampleM(), 'Showing the M.Tech. example.'); };
function openFile() { const f = document.createElement('input'); f.type = 'file'; f.accept = '.json,application/json'; f.onchange = async () => { try { const d = JSON.parse(await f.files[0].text()); if (!valid(d)) throw 0; const b = snap(); D = norm(d); view = 'head'; form = sg = null; render(); change(); toast('Opened your saved copy.', b); } catch { toast('That is not a copy saved from this page.'); } }; f.click(); }
$('#pages').addEventListener('click', e => { const k = e.target.dataset?.k; if (k) go(k); });

// ---------- start ----------
async function logo(black) {
  const raw = Resume.bytes(window.RESUME_LOGO), i = new Image(); i.src = 'data:image/png;base64,' + window.RESUME_LOGO; await i.decode();
  if (!black) return {bytes: raw, url: i.src, ar: i.width / i.height};
  const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0); const m = x.getImageData(0, 0, c.width, c.height), p = m.data; let lo = 255; for (let q = 0; q < p.length; q += 4) lo = Math.min(lo, p[q]); for (let q = 0; q < p.length; q += 4) p[q] = p[q + 1] = p[q + 2] = Math.max(0, Math.round((p[q] - lo) * 255 / (255 - lo))); x.putImageData(m, 0, 0);
  const u = c.toDataURL('image/png'); return {bytes: Resume.bytes(u.split(',')[1]), url: u, ar: i.width / i.height};
}
async function start() {
  let d; try { d = JSON.parse(localStorage.getItem(KEY)); } catch {}
  D = !valid(d) ? RData.sample() : d.sample ? (RData.isPG(d.head.prog) ? RData.sampleM() : RData.sample()) : norm(d);
  try { [logos.blue, logos.black] = await Promise.all([logo(0), logo(1)]); await Resume.load(); ready = true; } catch (e) { console.error(e); $('#pane').textContent = 'The resume fonts did not load. Reload the page.'; return; }
  render(); $('#bPdf').disabled = false; relayout(); persist(); commit();
}
start();

// A tab left open for days keeps running the old page, so look for a newer one when someone comes back to it.
const build = t => (String(t).match(/app\.js\?v=(\d+)/) || [])[1], mine = build(document.currentScript.src);
async function newer() {
  try { const v = build(await (await fetch(location.pathname, {cache: 'no-store'})).text()); if (!v || !mine || +v <= +mine) return; } catch { return; }
  const e = $('#update'); if (!e.hidden) return; e.hidden = false; e.innerHTML = 'A newer version of this page is ready. Your resume is kept. <button>Reload</button>';
  e.querySelector('button').onclick = () => location.reload();
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) newer(); });
addEventListener('pageshow', newer);
}
