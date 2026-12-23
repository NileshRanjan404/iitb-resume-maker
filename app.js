// The form, live preview, saving and downloads.
{
const $ = s => document.querySelector(s), esc = Resume.esc, KEY = 'iitb-resume-v1';
const I = {up: '<path d="M12 19V5M6 11l6-6 6 6"/>', down: '<path d="M12 5v14M6 13l6 6 6-6"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', b: '<path d="M7 5h6a3.5 3.5 0 010 7H7zM7 12h7a3.5 3.5 0 010 7H7z"/>', eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', off: '<path d="M3 3l18 18M10 5.2A10 10 0 0112 5c6 0 10 7 10 7a17 17 0 01-3 3.7M6 7a17 17 0 00-4 5s4 7 10 7a10 10 0 004-.9"/>'};
const ic = (n, act, label) => `<button class="ic" data-act="${act}" title="${label}" aria-label="${label}"><svg viewBox="0 0 24 24">${I[n]}</svg></button>`;
let D, L, tab = 'fill', open = new Set(), ready = false, logos = {}, form = null, last = null, sg = null;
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
  b.sample = !!d.sample; b.minor = s(d.minor); b.edu = d.edu.map(r => ({exam: s(r?.exam), spec: s(r?.spec), uni: s(r?.uni), inst: s(r?.inst), year: s(r?.year), score: s(r?.score)}));
  b.style = {pages: pick(+d.style.pages, [1, 2], 2), color: pick(d.style.color, ['blue', 'navy', 'black'], 'blue'), titles: pick(d.style.titles, ['blue', 'black'], 'blue'), bracket: pick(d.style.bracket, ['(', '['], '('), logo: pick(d.style.logo, ['blue', 'black'], 'blue')};
  b.sections = d.sections.filter(z => z && ['bullets', 'entries', 'skills', 'table'].includes(z.type)).map(z => ({id: RData.uid(), kind: RData.KINDS[z.kind] ? z.kind : 'custom', title: s(z.title), type: z.type, hide: !!z.hide, items: arr(z.items).filter(Boolean).map(e =>
    z.type === 'bullets' ? {t: s(e.t), d: s(e.d)} : z.type === 'skills' ? {label: s(e.label), text: s(e.text)} : z.type === 'table' ? {label: s(e.label), bullets: list(e.bullets)} :
    {title: s(e.title), org: s(e.org), tag: s(e.tag), link: s(e.link), from: ym(e.from), to: ym(e.to), now: !!e.now, bullets: list(e.bullets)})}));
  if (RData.isPG(b.head.prog) && b.edu[0].exam === 'Graduation') RData.setProg(b, b.head.prog, false); // saved before postgraduate rows existed
  return b;
}
let st;
function persist() { clearTimeout(st); st = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(D)); $('#save').textContent = D.sample ? 'Showing a made-up example' : 'Saved in this browser'; } catch { $('#save').textContent = 'Not saved here. Use Save or open.'; } }, 250); }
function toast(t, undo) {
  const e = $('#toast'); e.hidden = false; e.textContent = t; clearTimeout(e._t); e._t = setTimeout(() => e.hidden = true, undo ? 9000 : 4500);
  if (undo) { const b = document.createElement('button'); b.textContent = 'Undo'; b.onclick = () => { D = undo; e.hidden = true; form = null; render(); change(); }; e.append(b); }
}
const snap = () => structuredClone(D);

// ---------- preview ----------
let raf;
function change() { cancelAnimationFrame(raf); raf = requestAnimationFrame(relayout); persist(); }
function relayout() {
  if (!ready) return;
  L = Resume.layout(D); $('#pages').innerHTML = Resume.svg(L, logos[D.style.logo]);
  const n = L.pages.length, issues = RData.checks(D, L), top = issues.filter(i => i.sev === 2).length;
  $('#stat').innerHTML = (L.over ? `<span class="bad"><b>${L.over} line${L.over > 1 ? 's' : ''} over</b> ${L.target} page${L.target > 1 ? 's' : ''}</span>` : `<span><b>${n} page${n > 1 ? 's' : ''}</b></span>`) + `<span>Click any line to edit it</span>`;
  $('#tCheck').textContent = issues.length ? `Check (${issues.length})` : 'Check';
  document.querySelectorAll('[data-m]').forEach(meter); if (last) mark(last);
  if (tab === 'check') drawCheck(issues);
}
function meter(e) {
  const k = e.dataset.m, i = L.info[k], t = get(k), s = typeof t === 'string' ? t : t?.t, body = e.querySelector('span');
  const sb = e.querySelector('[data-act=sug]'); e.classList.remove('bad'); sb.hidden = !s?.trim() || !i; if (i) sb.textContent = i.lines === 1 && i.last >= Resume.FLUSH ? 'Suggest other wordings' : 'Suggest full lines';
  if (!s?.trim() || !i) { e.style.setProperty('--f', '0%'); body.textContent = ''; return; }
  const cw = 4.75, room = Math.floor(i.slack / cw); let m, bad = false;
  if (i.lines > 2) { m = `${i.lines} lines. Cut it to one, two at most.`; bad = true; }
  else if (i.lines === 2) { const f = Math.round(i.last * 100); if (i.dated) { m = 'Two lines. Shorten it to keep the date beside it.'; } else if (i.last < .55) { m = `Second line is only ${f}% full. Trim about ${Math.max(1, Math.round(i.last * i.w / cw))} characters.`; bad = true; } else if (i.last < Resume.FLUSH) { m = `Two lines, room for ${room} more characters`; } else m = 'Two full lines'; }
  else if (i.last >= Resume.FLUSH) m = i.dated ? 'One full line, up to the year' : 'One full line';
  else { m = `One line, room for ${room} more characters`; }
  e.style.setProperty('--f', Math.min(100, i.last * 100) + '%'); e.classList.toggle('bad', bad); body.textContent = m;
}
function mark(k) { document.querySelectorAll('#prev .on').forEach(e => e.classList.remove('on')); document.querySelectorAll(`#prev [data-k="${k}"]`).forEach(e => e.classList.add('on')); }

// ---------- form ----------
const inp = (p, lab, o = {}) => `<label class="${o.w ? 'w' : ''}">${lab}<input id="${idOf(p)}" data-p="${p}" value="${esc(get(p) || '')}" placeholder="${esc(o.ph || '')}" ${o.type ? `type="${o.type}"` : ''} ${o.list ? `list="${o.list}"` : ''} autocomplete="off"></label>`;
const sel = (p, lab, opts, num) => `<label>${lab}<select id="${idOf(p)}" data-p="${p}" ${num ? 'data-num' : ''}>${opts.map(o => `<option value="${esc(o[0])}" ${String(get(p)) === String(o[0]) ? 'selected' : ''}>${esc(o[1])}</option>`).join('')}</select></label>`;
const MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], Y1 = new Date().getFullYear() + 1;
function month(p, lab) {
  const [y, m] = (get(p) || '-').split('-'), ys = []; for (let i = Y1; i > Y1 - 9; i--) ys.push(i); if (y && !ys.includes(+y)) ys.push(+y);
  return `<div><span class="lab">${lab}</span><select id="${idOf(p)}" data-ym="${p}" data-part="m" aria-label="${lab} month"><option value="">Month</option>${MO.map((n, i) => { const v = String(i + 1).padStart(2, '0'); return `<option value="${v}" ${v === m ? 'selected' : ''}>${n}</option>`; }).join('')}</select><select id="${idOf(p)}-y" data-ym="${p}" data-part="y" aria-label="${lab} year"><option value="">Year</option>${ys.map(v => `<option ${String(v) === y ? 'selected' : ''}>${v}</option>`).join('')}</select></div>`;
}
function bullet(list, i, v, dated) {
  const p = `${list}.${i}`, f = dated ? p + '.t' : p;
  return `<div class="bul" data-list="${list}" data-i="${i}"><div class="line ${dated ? 'd' : ''}"><textarea id="${idOf(f)}" data-p="${f}" data-b="${p}" rows="2" aria-label="Bullet ${i + 1}" placeholder="${dated ? 'Achievement' : 'What you did, with what, and the result. Rough notes are fine.'}">${esc(dated ? v.t : v)}</textarea>${dated ? `<input id="${idOf(p + '.d')}" data-p="${p}.d" value="${esc(v.d)}" placeholder="Year" aria-label="Year">` : ''}<div class="tools">${ic('b', 'bold', 'Bold the selected words')}${ic('up', 'bup', 'Move up')}${ic('x', 'bdel', 'Remove bullet')}</div></div><div class="m" data-m="${p}"><i></i><span></span><button class="plain" data-act="sug" hidden></button></div>${sg && sg.p === p && sg.src === (dated ? v.t : v) ? Suggest.html(sg) : ''}</div>`;
}
function entryCard(s, si, e, i) {
  const p = `sections.${si}.items.${i}`, ph = RData.KINDS[s.kind]?.ph || RData.KINDS.custom.ph;
  return `<div class="card" data-item="${p}"><div class="sh"><strong style="flex:1">${esc(Resume.plain(e.title) || ph[0])}</strong>${ic('up', 'iup', 'Move up')}${ic('down', 'idown', 'Move down')}${ic('x', 'idel', 'Remove')}</div>
<div class="grid">${inp(p + '.title', 'Title', {ph: ph[0]})}${inp(p + '.org', 'Organisation or type', {ph: ph[1]})}<div class="dates w">${month(p + '.from', 'From')}${e.now ? '<div></div>' : month(p + '.to', 'To')}</div><label class="w"><input type="checkbox" id="${idOf(p + '.now')}" data-p="${p}.now" ${e.now ? 'checked' : ''}>Still going on</label>${inp(p + '.tag', 'Line in italics (optional)', {ph: ph[2], w: 1})}${inp(p + '.link', 'Link on the title (optional)', {ph: 'https://github.com/…', w: 1})}</div>
<div style="margin-top:14px" class="lab">Bullets. Press Enter for the next one, or paste several lines at once.</div>${e.bullets.map((b, j) => bullet(p + '.bullets', j, b)).join('')}<div class="row" style="margin-top:8px"><button data-act="badd" data-list="${p}.bullets">Add bullet</button></div></div>`;
}
function sectionHtml(s, si) {
  const isO = open.has(s.id), p = `sections.${si}`, k = RData.KINDS[s.kind] || RData.KINDS.custom;
  const n = s.type === 'bullets' ? s.items.filter(b => b.t.trim()).length : s.type === 'entries' ? s.items.filter(e => e.title || e.org).length : s.items.filter(r => (r.text || (r.bullets || []).join('')).trim()).length;
  let h = `<section data-s="${si}"><div class="sh"><button class="tog" data-act="tog" aria-expanded="${isO}">${esc(s.title || 'Untitled')}<span>${s.hide ? 'hidden' : n ? n + ' filled in' : 'empty, left out'}</span></button>${ic('up', 'sup', 'Move section up')}${ic('down', 'sdown', 'Move section down')}${ic(s.hide ? 'off' : 'eye', 'shide', s.hide ? 'Show section' : 'Hide section')}</div>`;
  if (!isO) return h + '</section>';
  h += `<p class="hint">${esc(k.hint)}</p>`;
  if (s.type === 'bullets') { h += s.items.map((b, i) => bullet(p + '.items', i, b, true)).join('') + `<div class="row" style="margin-top:10px"><button data-act="badd" data-list="${p}.items">Add a line</button></div>`;
    if (s.kind === 'sch') h += `<p class="lab" style="margin:14px 0 6px">Or fill in the blanks for</p><div class="row">${RData.FORMS.map((f, i) => [f, i]).filter(([f]) => !f.pg || RData.isPG(D.head.prog)).sort(([a], [b]) => (b.pg || 0) - (a.pg || 0)).map(([f, i]) => `<button data-act="form" data-i="${i}" aria-pressed="${form === i}">${f.n}</button>`).join('')}</div>` + (form != null ? `<div class="form"><div class="grid">${RData.FORMS[form].f.map(f => `<label>${f[1]}<input id="af-${f[0]}" data-af="${f[0]}" placeholder="${esc(f[2])}" autocomplete="off"></label>`).join('')}</div><button class="main" style="margin-top:10px" data-act="fadd">Add to resume</button></div>` : ''); }
  if (s.type === 'entries') h += s.items.map((e, i) => entryCard(s, si, e, i)).join('') + `<button data-act="iadd">Add another</button>`;
  if (s.type === 'skills') h += s.items.map((r, i) => `<div class="card" data-item="${p}.items.${i}"><div class="grid" style="grid-template-columns:minmax(0,1fr) minmax(0,2fr) 40px;align-items:end">${inp(`${p}.items.${i}.label`, 'Group')}${inp(`${p}.items.${i}.text`, 'Separate with commas', {ph: s.kind === 'course' ? 'Data Structures, Linear Algebra' : 'Python, C++'})}${ic('x', 'idel', 'Remove')}</div></div>`).join('') + `<button data-act="iadd">Add a group</button>`;
  if (s.type === 'table') h += s.items.map((r, i) => `<div class="card" data-item="${p}.items.${i}"><div class="grid" style="grid-template-columns:minmax(0,1fr) 40px;align-items:end">${inp(`${p}.items.${i}.label`, 'Label')}${ic('x', 'idel', 'Remove')}</div>${r.bullets.map((b, j) => bullet(`${p}.items.${i}.bullets`, j, b)).join('')}<button style="margin-top:8px" data-act="badd" data-list="${p}.items.${i}.bullets">Add bullet</button></div>`).join('') + `<button data-act="iadd">Add a group</button>`;
  return h + `<div class="grid" style="margin-top:14px;align-items:end">${inp(p + '.title', 'Section heading')}<button data-act="sdel">Delete section</button></div></section>`;
}
function drawFill() {
  const pg = RData.isPG(D.head.prog), progs = [...new Set([...RData.PROGS, D.head.prog])].filter(Boolean).map(x => [x, x]);
  return (D.sample ? `<div class="band"><p><strong>This resume is made up.</strong> Look around, then start your own. You will only fill in boxes, and the layout looks after itself.</p><div class="row"><button class="main" data-act="start" data-prog="B.Tech.">Start as a B.Tech. student</button><button class="main" data-act="start" data-prog="M.Tech.">Start as an M.Tech. student</button><button data-act="other">See ${pg ? 'a B.Tech.' : 'an M.Tech.'} example</button><button data-act="openfile">Open a saved copy</button></div></div>` : '') +
  `<div data-s="head"><h2 style="margin:0 0 10px;font-size:19px">Your details</h2><div class="grid">${inp('head.name', 'Full name')}${inp('head.roll', 'Roll number', {ph: pg ? '25M0000' : '25B0000'})}${inp('head.dept', 'Department', {list: 'depts', w: 1})}${pg || D.head.spec ? inp('head.spec', 'Specialization (optional)', {ph: 'Thermal and Fluids Engineering', w: 1}) : ''}<datalist id="depts">${RData.DEPTS.map(x => `<option value="${x}">`).join('')}</datalist>${sel('head.prog', 'Programme', progs)}${sel('head.gender', 'Gender', [['', 'Leave out'], ['Male', 'Male'], ['Female', 'Female'], ['Other', 'Other']])}${inp('head.dob', 'Date of birth', {type: 'date'})}${inp('edu.0.year', 'Graduation year', {ph: '2029'})}${inp('edu.0.score', 'CPI (blank leaves it empty)', {ph: 'Leave empty if unsure'})}${pg && !D.minor ? '' : inp('minor', 'Minor or honours (optional)', {ph: 'Pursuing a **Minor** in **Economics** at IIT Bombay', w: 1})}</div>
${D.edu.slice(1).map((r, i) => { const p = 'edu.' + (i + 1), bd = RData.BOARD.includes(r.exam); return `<div class="card" style="margin-top:12px" data-item="${p}"><div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(120px,1fr));align-items:end">${inp(p + '.exam', 'Examination')}${inp(p + '.uni', bd ? 'Board' : 'University', {ph: bd ? 'CBSE' : 'Mumbai University'})}${inp(p + '.inst', bd ? 'School' : 'Institute or college')}${bd ? '' : inp(p + '.spec', 'Specialization', {ph: 'Mechanical Engineering'})}${inp(p + '.year', 'Year')}${inp(p + '.score', 'Score', {ph: bd ? '95.4%' : '8.6'})}${ic('x', 'edel', 'Remove row')}</div></div>`; }).join('')}
<div class="row" style="margin-top:12px">${D.edu.length < 6 ? RData.eduMissing(D).map(x => `<button data-act="eadd" data-exam="${x}">Add ${({Intermediate: 'Class 12', Matriculation: 'Class 10'})[x] || x} row</button>`).join('') : ''}</div></div>
<div style="height:18px"></div>` + D.sections.map(sectionHtml).join('') +
  `<section><p class="lab" style="margin:0 0 6px">Add a section</p><div class="row">${Object.entries(RData.KINDS).filter(([k]) => k === 'custom' || !D.sections.some(s => s.kind === k)).map(([k, v]) => `<button data-act="sadd" data-kind="${k}">${k === 'custom' ? 'Your own' : v.title}</button>`).join('')}</div></section>
<p class="foot">Made by a student for students. This is not an official IIT Bombay or placement office tool, so follow their current rules on ranks, CPI and length. Your details stay in this browser.</p>`;
}
function drawStyle() {
  return `<h2 style="margin:0 0 4px;font-size:19px">Who is it for?</h2><p class="hint">Sets the section order and length seniors use for that kind of role. Nothing you typed is removed.</p><div class="row">${Object.entries(RData.TRACKS).map(([k, t]) => `<button data-act="track" data-k="${k}" class="${D.track === k ? 'main' : ''}" aria-pressed="${D.track === k}">${t.name}</button>`).join('')}</div>
<h2 style="margin:24px 0 10px;font-size:19px">Look</h2><div class="grid">${sel('style.pages', 'Length', [[1, '1 page'], [2, '2 pages']], 1)}${sel('style.color', 'Section headings', [['blue', 'Blue'], ['navy', 'Navy'], ['black', 'Black']])}${sel('style.titles', 'Project titles', [['blue', 'Same as headings'], ['black', 'Black']])}${sel('style.bracket', 'Dates', [['(', "(Jun'26 - Jul'26)"], ['[', "[Jun'26 - Jul'26]"]])}${sel('style.logo', 'Emblem', [['blue', 'Blue'], ['black', 'Black']])}</div>
<h2 style="margin:24px 0 10px;font-size:19px">How seniors’ resumes look</h2><p class="hint">Counted across the 101 resumes in the 2026-27 internship repository.</p><ul class="foot" style="padding-inline-start:20px"><li>Three out of four bullets are a single line. Fewer than one in twenty run past two.</li><li>Three bullets per project is the most common count, then two, then four.</li><li>Consulting, finance and FMCG resumes are one page. Software, quant and core are usually two.</li><li>Almost no bullet ends with a full stop.</li><li>The most common first words are Developed, Designed, Implemented, Secured, Achieved and Built.</li></ul>`;
}
function drawCheck(list) {
  const N = ['Could be better', 'Worth fixing', 'Fix this'];
  $('#pane').innerHTML = list.length ? `<p class="hint">Click one to jump to it.</p><ul class="ch">${list.map(i => `<li class="s${i.sev}"><button data-go="${i.k}"><b>${N[i.sev]}</b><span>${esc(i.t)}</span></button></li>`).join('')}</ul>` : '<p>Nothing to fix. Read it once more yourself, and keep only what you can explain in an interview.</p>';
}
function render() {
  ['fill', 'check', 'style', 'prev'].forEach(t => { const b = $('#t' + t[0].toUpperCase() + t.slice(1)); b.setAttribute('aria-selected', tab === t); });
  document.body.classList.toggle('pv', tab === 'prev');
  const y = $('#pane').scrollTop;
  if (tab === 'fill') $('#pane').innerHTML = drawFill(); if (tab === 'style') $('#pane').innerHTML = drawStyle();
  if (tab === 'check' && L) drawCheck(RData.checks(D, L));
  $('#pane').scrollTop = y; if (L) document.querySelectorAll('[data-m]').forEach(meter);
}
function go(k) {
  if (k === 'style') { tab = 'style'; return render(); }
  tab = 'fill'; const m = k.match(/^sections\.(\d+)/); if (m) open.add(D.sections[m[1]].id); render();
  if (k === 'head') k = 'head.name';
  const e = document.getElementById(idOf(k)) || document.getElementById(idOf(k + '.t')) || document.getElementById(idOf(k + '.title')) || document.getElementById(idOf(k + '.label')) || document.getElementById(idOf(k + '.exam'));
  if (e) { e.focus({preventScroll: true}); e.scrollIntoView({block: 'center'}); }
}
const swap = (a, i, j) => { if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; };
function focusB(list, i) { const p = `${list}.${i}`, e = document.getElementById(idOf(p)) || document.getElementById(idOf(p + '.t')); e?.focus(); }

$('#pane').addEventListener('input', ev => {
  const e = ev.target, p = e.dataset.p;
  if (e.dataset.ym) { const q = e.dataset.ym, m = document.getElementById(idOf(q)).value, y = document.getElementById(idOf(q) + '-y').value; set(q, m && y ? `${y}-${m}` : ''); D.sample = false; return change(); }
  if (!p) return;
  if (e.type === 'checkbox') { set(p, e.checked); render(); return change(); }
  if (e.dataset.b && e.value.includes('\n')) { // pasted several lines
    const i = +p.match(/\.(\d+)(\.t)?$/)[1], list = e.dataset.b.replace(/\.\d+$/, ''), dated = /\.t$/.test(p), parts = e.value.split(/\n+/).map(s => s.replace(/^\s*(?:[•●▪*–-]|\\item)\s+/, '').trim()).filter(Boolean), a = get(list);
    if (parts.length) { a.splice(i, 1, ...parts.map((t, j) => dated ? {t, d: j ? '' : a[i].d} : t)); render(); focusB(list, i + parts.length - 1); return change(); }
  }
  if (p === 'head.prog') { // the education rows follow the programme
    const before = snap(), pg = RData.isPG(before.head.prog); RData.setProg(D, e.value); D.sample = false; form = null; render(); document.getElementById('f-head-prog').focus();
    if (pg !== RData.isPG(e.value)) toast(pg ? 'Set up for an undergraduate degree.' : 'Added a row for your earlier degree.', before); return change();
  }
  set(p, e.dataset.num !== undefined ? +e.value : e.value); if (D.sample && !p.startsWith('style')) D.sample = false; change();
});
$('#pane').addEventListener('focusin', e => { last = e.target.dataset.b || null; if (last) { mark(last); const t = document.querySelector(`#prev [data-k="${last}"]`); if (t && innerWidth > 899) t.scrollIntoView({block: 'nearest'}); } });
function bold(t) {
  let a = t.selectionStart, b = t.selectionEnd; const v = t.value;
  if (a === b) { while (a > 0 && /\S/.test(v[a - 1])) a--; while (b < v.length && /\S/.test(v[b])) b++; } while (b > a && v[b - 1] === ' ') b--; while (a < b && v[a] === ' ') a++;
  if (a === b) return; const s = v.slice(a, b);
  let r, n; if (s.startsWith('**') && s.endsWith('**') && s.length > 4) { r = v.slice(0, a) + s.slice(2, -2) + v.slice(b); n = [a, b - 4]; } else if (v.slice(a - 2, a) === '**' && v.slice(b, b + 2) === '**') { r = v.slice(0, a - 2) + s + v.slice(b + 2); n = [a - 2, b - 2]; } else { r = v.slice(0, a) + '**' + s.replace(/\*\*/g, '') + '**' + v.slice(b); n = [a, a + s.replace(/\*\*/g, '').length + 4]; }
  t.value = r; t.focus(); t.setSelectionRange(...n); set(t.dataset.p, r); change();
}
$('#pane').addEventListener('keydown', e => {
  const t = e.target; if (!t.dataset.b) return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') { e.preventDefault(); bold(t); }
  if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); const i = +t.dataset.b.match(/(\d+)$/)[1], list = t.dataset.b.replace(/\.\d+$/, ''), a = get(list); if (!t.value.trim()) return; a.splice(i + 1, 0, typeof a[0] === 'string' ? '' : {t: '', d: ''}); render(); focusB(list, i + 1); change(); }
  if (e.key === 'Backspace' && !t.value) { const i = +t.dataset.b.match(/(\d+)$/)[1], list = t.dataset.b.replace(/\.\d+$/, ''), a = get(list); if (a.length > 1) { e.preventDefault(); a.splice(i, 1); render(); focusB(list, Math.max(0, i - 1)); change(); } }
});
// ---------- suggestions ----------
const drawSg = () => { const e = $('#sg'); if (e && sg) e.outerHTML = Suggest.html(sg); };
function openSg(p, dated) {
  const v = get(p), m = p.match(/^(sections\.\d+\.items\.\d+)\.bullets/), e = m ? get(m[1]) : {}, i = L.info[p], S = D.sections[p.split('.')[1]];
  sg = Suggest.fresh({p, dated, ach: S.kind === 'sch', src: dated ? v.t : v, date: dated && v.d.trim() ? (D.style.bracket === '[' ? `[${v.d.trim()}]` : `(${v.d.trim()})`) : '', w: i?.w || Resume.W - Resume.IND, title: e.title || e.label || S.title, org: e.org || '', tag: e.tag || ''});
  render(); $('#sg')?.scrollIntoView({block: 'nearest'}); if (Suggest.key()) Suggest.run(sg, redraw(sg));
}
const redraw = n => () => { if (sg === n) drawSg(); };
async function onSg(b) {
  const n = sg, a = b.dataset.sg; if (!n) return;
  if (a === 'close') { sg = null; $('#sg').remove(); }
  if (a === 'use') { const before = snap(), v = get(n.p); if (v === undefined) return; n.dated ? v.t = b.dataset.t : set(n.p, b.dataset.t); sg = null; D.sample = false; render(); change(); toast('Bullet replaced.', before); }
  if (a === 'run') { n.out = []; n.bad = []; Suggest.run(n, redraw(n)); }
  if (a === 'key') { const k = $('#sg-key').value.trim(); if (!k) return $('#sg-key').focus(); Suggest.key(k); n.setup = false; n.paste = null; Suggest.run(n, redraw(n)); }
  if (a === 'forget') { Suggest.key(''); drawSg(); }
  if (a === 'copy') { const t = Suggest.prompt(n); n.paste = ''; try { await navigator.clipboard.writeText(t); b.textContent = 'Copied'; } catch { $('#sg-paste').value = t; $('#sg-paste').select(); toast('Press Ctrl+C or Cmd+C to copy the selected text.'); } }
  if (a === 'paste') { const t = $('#sg-paste').value; if (!t.trim()) return $('#sg-paste').focus(); n.paste = t; n.err = ''; Suggest.take(n, Suggest.parse(t)); n.done = true; drawSg(); $('#sg').scrollIntoView({block: 'nearest'}); }
}
$('#pane').addEventListener('mousedown', e => { if (e.target.closest('[data-act=bold]')) e.preventDefault(); });
$('#pane').addEventListener('click', async ev => {
  const go1 = ev.target.closest('[data-go]'); if (go1) return go(go1.dataset.go);
  const q = ev.target.closest('[data-sg]'); if (q) return onSg(q);
  const b = ev.target.closest('[data-act]'); if (!b) return; const act = b.dataset.act;
  const si = b.closest('[data-s]')?.dataset.s, S = D.sections[si], card = b.closest('[data-item]')?.dataset.item, ii = card ? +card.match(/(\d+)$/)[1] : -1, bl = b.closest('.bul'), before = snap();
  const list = bl?.dataset.list, bi = +bl?.dataset.i;
  const done = (undo) => { D.sample = false; render(); change(); if (undo) toast(undo, before); };
  switch (act) {
    case 'start': D = RData.blank(D.track, b.dataset.prog); open = new Set([D.sections[0].id]); render(); change(); $('#pane').scrollTop = 0; document.getElementById('f-head-name').focus(); toast('Fill in your details. The example is gone.', before); break;
    case 'other': D = RData.isPG(D.head.prog) ? RData.sample() : RData.sampleM(); open = new Set([D.sections[1].id]); render(); change(); break;
    case 'openfile': openFile(); break;
    case 'tog': open.has(S.id) ? open.delete(S.id) : open.add(S.id); render(); break;
    case 'sup': swap(D.sections, +si, +si - 1); done(); break;
    case 'sdown': swap(D.sections, +si, +si + 1); done(); break;
    case 'shide': S.hide = !S.hide; done(); break;
    case 'sdel': D.sections.splice(si, 1); done(`${S.title} deleted.`); break;
    case 'sadd': { const s = RData.section(b.dataset.kind); D.sections.push(s); open.add(s.id); done(); break; }
    case 'iadd': S.items.push(S.type === 'entries' ? RData.entry() : S.type === 'skills' ? {label: '', text: ''} : {label: '', bullets: ['']}); done(); go(`sections.${si}.items.${S.items.length - 1}`); break;
    case 'idel': S.items.splice(ii, 1); done('Removed.'); break;
    case 'iup': swap(S.items, ii, ii - 1); done(); break;
    case 'idown': swap(S.items, ii, ii + 1); done(); break;
    case 'eadd': RData.eduAdd(D, b.dataset.exam); done(); break;
    case 'edel': D.edu.splice(ii, 1); done('Row removed.'); break;
    case 'badd': { const a = get(b.dataset.list); a.push(/bullets$/.test(b.dataset.list) ? '' : {t: '', d: ''}); done(); focusB(b.dataset.list, a.length - 1); break; }
    case 'bdel': { const a = get(list), dated = typeof a[0] !== 'string'; a.splice(bi, 1); if (!a.length) a.push(dated ? {t: '', d: ''} : ''); done('Bullet removed.'); break; }
    case 'bup': swap(get(list), bi, bi - 1); done(); break;
    case 'sug': openSg(`${list}.${bi}`, typeof get(list)[bi] !== 'string'); break;
    case 'bold': bold(bl.querySelector('textarea')); break;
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
$('#bTex').onclick = () => { const t = RData.tex(D, Resume.layout(D)); dlg.innerHTML = '<h2>LaTeX source</h2><p class="hint">For Overleaf. Upload the emblem as iitb_logo.png beside it. Line breaks can differ slightly from the PDF.</p><textarea id="texsrc" readonly aria-label="LaTeX source"></textarea><div class="row" style="margin-top:12px"><button class="main" id="cp">Copy</button><button id="ds">Download source</button><button id="de">Download emblem</button><button id="cl">Close</button></div>'; $('#texsrc').value = t; dlg.showModal();
  $('#cp').onclick = async () => { try { await navigator.clipboard.writeText(t); $('#cp').textContent = 'Copied'; } catch { $('#texsrc').select(); $('#cp').textContent = 'Press Ctrl+C'; } }; $('#ds').onclick = () => saveFile(fname() + '.tex', t, 'text/plain'); $('#de').onclick = () => saveFile('iitb_logo.png', logos[D.style.logo].bytes.slice(), 'image/png'); $('#cl').onclick = () => dlg.close(); };
$('#bMore').onclick = () => { dlg.innerHTML = '<h2>Save or open</h2><p class="hint">Your resume is kept in this browser only. Save a copy to move it to another device or to keep one version per role.</p><div class="row"><button class="main" id="sv">Save a copy</button><button id="op">Open a saved copy</button><button id="nw">Start blank</button><button id="ex">B.Tech. example</button><button id="exm">M.Tech. example</button><button id="cl">Close</button></div>'; dlg.showModal();
  $('#sv').onclick = () => { dlg.close(); saveFile(fname() + '.json', JSON.stringify(D, null, 1), 'application/json'); }; $('#op').onclick = () => { dlg.close(); openFile(); }; const rep = (n, t) => { const b = snap(); D = n; open = new Set([D.sections[0].id]); tab = 'fill'; dlg.close(); render(); change(); toast(t, b); };
  $('#nw').onclick = () => rep(RData.blank(D.track, D.head.prog || undefined), 'Started a blank resume.'); $('#ex').onclick = () => rep(RData.sample(), 'Showing the B.Tech. example.'); $('#exm').onclick = () => rep(RData.sampleM(), 'Showing the M.Tech. example.'); $('#cl').onclick = () => dlg.close(); };
function openFile() { const f = document.createElement('input'); f.type = 'file'; f.accept = '.json,application/json'; f.onchange = async () => { try { const d = JSON.parse(await f.files[0].text()); if (!valid(d)) throw 0; const b = snap(); D = norm(d); open = new Set(); tab = 'fill'; render(); change(); toast('Opened your saved copy.', b); } catch { toast('That is not a copy saved from this page.'); } }; f.click(); }
[['tFill', 'fill'], ['tCheck', 'check'], ['tStyle', 'style'], ['tPrev', 'prev']].forEach(([i, t]) => $('#' + i).onclick = () => { tab = t; render(); $('#pane').scrollTop = 0; });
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
  D = !valid(d) ? RData.sample() : d.sample ? (RData.isPG(d.head.prog) ? RData.sampleM() : RData.sample()) : norm(d); open = new Set([D.sections[D.sample ? 1 : 0]?.id]);
  try { [logos.blue, logos.black] = await Promise.all([logo(0), logo(1)]); await Resume.load(); ready = true; } catch (e) { console.error(e); $('#pane').textContent = 'The resume fonts did not load. Reload the page.'; return; }
  render(); $('#bPdf').disabled = false; relayout(); persist();
}
start();
}
