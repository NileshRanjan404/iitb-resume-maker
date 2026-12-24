// Turns a short bullet or rough notes into full one-line options the student can pick from.
// The writing is done by the server in server/, whose address is in config.js. Measuring and checking happen here.
window.Suggest = (() => {
const WANT = 4;
const esc = Resume.esc;
// The details that turn a thin note into a specific line.
const ASK = {
  sch: [['by', 'Who runs or awards it', 'Indian Association of Physics Teachers'], ['pool', 'Out of how many', '40,000+ candidates'], ['level', 'Level', 'National, state or institute']],
  por: [['how', 'What you actually did', 'called sponsors, planned the schedule'], ['size', 'How big', '8 volunteers, 450 participants, INR 1.2 lakh'], ['result', 'What came of it', 'all 6 workshops ran on time']],
  work: [['how', 'How, or with what tool', 'Python, tuned by trial runs'], ['size', 'How big', '14 months of data, 5 sensors'], ['result', 'What came of it', 'lap time fell from 41 s to 26 s']],
};
const server = () => window.SUGGEST_SERVER;
const enough = n => told(n).split(/\s+/).length > 6 && n.src.trim().split(/\s+/).length > 3;
let me = ''; const who = () => { try { me = localStorage.getItem('iitb-sg-id') || me || crypto.randomUUID(); localStorage.setItem('iitb-sg-id', me); } catch { me = me || crypto.randomUUID(); } return me; };
// ---------- measuring ----------
const fit = (t, o) => { const p = Resume.para(t, {w: o.w, date: o.date}); return {lines: p.lines.length + (p.dateLine ? 1 : 0), fill: p.last, slack: p.slack}; };
const floor = () => Resume.FLUSH;
const full = (f, o) => f.lines === 1 && f.fill >= floor(o);
const nums = t => (Resume.plain(t).replace(/(\d),(?=\d)/g, '$1').match(/\d+(?:\.\d+)?/g) || []);
// Everything the student has told us, including the details asked for in the panel.
const told = o => [o.src, o.title, o.org, o.tag, ...Object.values(o.facts)].join(' ');
// Phrases that take up room and say nothing. Allowed only if the student wrote them.
const FILLER = /\b(successfully|effectively|efficiently|seamless(?:ly)?|significantly|various|different|numerous|multiple|several|robust|innovative|cutting[- ]edge|state[- ]of[- ]the[- ]art|comprehensive(?:ly)?|holistic|dynamic|leverag\w+|utili[sz]\w+|spearhead\w*|showcas\w+|demonstrat\w+|foster\w*|synerg\w+|meticulous(?:ly)?|diligent(?:ly)?|passionate(?:ly)?|hands[- ]on|real[- ]world|wide range|in order to|as well as|with a focus on|attention to detail|valuable (?:insight|experience)s?|deeper understanding|strong foundation|best practices|optimal|overall (?:performance|efficiency|quality)|enhanc\w+|high[- ]quality|user[- ]friendly|impactful|crucial|pivotal|key role|exceptional|outstanding|remarkable|commendable|an? (?:total|pool|group) of|in the execution of|top \d[\d.]* percentile|(?:over|more than|nearly) \d[\d,.]*(?=\+))\b/gi;
const filler = (t, o) => { const had = told(o).toLowerCase(); return [...new Set((Resume.plain(t).match(FILLER) || []).map(x => x.toLowerCase()))].filter(x => !had.includes(x)); };
// Words the student never used get underlined, so nothing new slips in unread.
const COMMON = new Set('that this with from into over under using used across between while which their them each both than then have been were where when after before within through against among during every without along built made designed developed analysed created wrote coded trained tested measured compared planned organised organized managed coordinated conducted secured achieved attained awarded ranked placed scored selected earned engineered programmed implemented prepared carried worked cutting raising reducing improving covering keeping reaching following running leading based'.split(' '));
const stem = w => w.toLowerCase().replace(/[^a-z]/g, '').slice(0, 4);
function invented(t, o) { const have = new Set(nums(told(o))); return nums(t).filter(n => !have.has(n)); }
const tidy = t => t.replace(/^\s*(?:[-–•*]\s+|\d+[.)]\s+)/, '').replace(/^["“]|["”],?$/g, '').replace(/\s+/g, ' ').trim().replace(/([^.])\.$/, '$1');
function parse(text) { // a JSON list if there is one, otherwise one bullet per line
  const s = String(text || ''), a = s.indexOf('['), b = s.lastIndexOf(']'); let out;
  if (a >= 0 && b > a) try { out = JSON.parse(s.slice(a, b + 1)); } catch {}
  if (!Array.isArray(out)) out = s.split(/\n+/).filter(l => l.trim().split(/\s+/).length > 5 && !/:\s*$/.test(l));
  return out.map(x => typeof x === 'string' ? x : x?.text || x?.bullet || '').map(tidy).filter(Boolean).slice(0, 16);
}
// Bold letters are wider, so a line that just misses can often be made to fit by bolding one more number, or one less.
function nudge(t, o) {
  const f = fit(t, o); if (full(f, o)) return t;
  const tries = [];
  if (f.lines === 1 && f.fill > .86) { const parts = t.split(/(\*\*[^*]+\*\*)/), add = (re) => parts.forEach((s, i) => { if (i % 2) return; for (const m of s.matchAll(re)) tries.push([...parts.slice(0, i), s.slice(0, m.index) + `**${m[0]}**` + s.slice(m.index + m[0].length), ...parts.slice(i + 1)].join('')); }); add(/\d[\d.,]*[%+]?(?: (?!among|with|from|for|and|that|the|during|using|across|over|into|in |at |to )[a-z]{3,})?/g); add(/\b[A-Z][A-Za-z]*(?: [A-Z][A-Za-z]*)+/g); }
  if (f.lines === 2 && f.fill < .12) { const m = [...t.matchAll(/\*\*([^*]+)\*\*/g)]; if (m.length > 1) m.forEach(x => tries.push(t.slice(0, x.index) + x[1] + t.slice(x.index + x[0].length))); }
  if (f.lines === 1 && tries.length > 1) tries.push(...tries.map(x => { const m = x.replace(/\*\*[^*]+\*\*/g, s => ' '.repeat(s.length)).match(/\d[\d.,]*[%+]?(?: [a-z]{3,})?/); return m ? x.slice(0, m.index) + `**${m[0]}**` + x.slice(m.index + m[0].length) : x; }));
  return tries.find(x => full(fit(x, o), o)) || t;
}
// How much of their wording two lines share, from 0 to 1.
const alike = (a, b) => { const [p, q] = [a, b].map(t => new Set(Resume.plain(t).toLowerCase().split(/[^a-z0-9.+]+/).filter(Boolean))), k = [...p].filter(w => q.has(w)).length; return k / (p.size + q.size - k); };
// Sorts new bullets into ones that fill the line and ones to repair.
function take(n, list) {
  n.bad = [];
  for (let t of list) {
    t = nudge(t, n);
    if (n.out.some(x => Resume.plain(x) === Resume.plain(t)) || Resume.plain(t) === Resume.plain(n.src)) continue;
    const f = fit(t, n), inv = invented(t, n), miss = Resume.missing(t), pad = filler(t, n);
    if (full(f, n) && !inv.length && !miss.length && !pad.length) { if (n.out.some(x => alike(x, t) > .75)) n.same.push(t); else if (n.out.length < WANT) n.out.push(t); } else n.bad.push({t, f, inv, miss, pad});
  }
}

// ---------- asking ----------
const CW = 4.72, span = n => { const room = fit('', n).slack; return {room, hi: Math.floor(room / CW), lo: Math.ceil(room * (floor(n) + .02) / CW)}; };
const why = (z, n, room) => [z.f.lines > 1 ? `too long, cut about ${Math.max(3, Math.round(((z.f.lines - 2) + z.f.fill) * room / CW))} characters` : z.f.fill < floor(n) ? `too short, add ${Math.max(2, Math.round(z.f.slack / CW / 5))} more words of real detail` : '', z.inv.length ? `remove ${z.inv.join(', ')}, which the student did not give` : '', z.miss.length ? `replace the symbols ${z.miss.join(' ')}` : '', z.pad.length ? `it is padded with "${z.pad.join('", "')}"; say something specific instead` : ''].filter(Boolean).join('; ');
const SAY = {day: 'Today’s free suggestions for the whole site are used up. They start again at 5:30 AM.', person: 'You have used today’s suggestions. They start again at 5:30 AM.', busy: 'Many people are asking at once. Try again in a minute.'};
async function ask(n) { // one quiet retry, because the server drops calls for a few seconds whenever it is updated
  try { return await send(n); } catch (e) { if (!e.again || !navigator.onLine) throw e; await new Promise(r => setTimeout(r, 4000)); return send(n); }
}
async function send(n) {
  const {room, lo, hi} = span(n), stop = new AbortController(), t = setTimeout(() => stop.abort(), 60000); let r, j;
  try { r = await fetch(server(), {method: 'POST', signal: stop.signal, headers: {'content-type': 'application/json'}, body: JSON.stringify({id: who(), kind: n.kind, src: Resume.plain(n.src), title: n.title, org: n.org, tag: n.tag, facts: n.facts, lo, hi, bad: n.bad.slice(0, 6).map(z => ({t: z.t, why: why(z, n, room)}))})}); j = await r.json(); }
  catch { throw {msg: navigator.onLine ? 'The suggestion service is not answering right now. Try again later.' : 'You are offline. Connect and try again.', again: !stop.signal.aborted}; } finally { clearTimeout(t); }
  if (!r.ok) throw {msg: SAY[j.error] || 'The suggestion service did not answer. Try again in a minute.', again: r.status === 500};
  return JSON.stringify(j.lines || []);
}
async function run(n, draw) {
  n.busy = true; n.err = ''; draw();
  try { for (let i = 0; i < 2 && n.out.length < (i ? 3 : WANT); i++) { const before = n.out.length; take(n, parse(await ask(n))); if (n.out.length > before) draw(); } while (n.out.length < 3 && n.same.length) n.out.push(n.same.shift()); n.done = true; }
  catch (e) { if (n.out.length < 3) n.err = e.msg || 'That did not work. Try again.'; n.done = n.out.length > 0; }
  n.busy = false; draw();
}

// ---------- panel ----------
function show(t, n) {
  const have = new Set(told(n).split(/[^A-Za-z]+/).map(stem)), first = Resume.plain(t).split(' ')[0];
  return Resume.parse(t).map(r => { const s = r.t.split(/([A-Za-z]{4,})/).map((w, i) => i % 2 && w !== first && !have.has(stem(w)) && !COMMON.has(w.toLowerCase()) ? `<u>${esc(w)}</u>` : esc(w)).join(''); return /B/.test(r.f) ? `<b>${s}</b>` : s; }).join('');
}
function html(n) {
  const near = n.bad.filter(z => !z.inv.length && !z.miss.length && !z.pad.length && z.f.lines === 1).sort((a, b) => b.f.fill - a.f.fill).slice(0, Math.max(0, 3 - n.out.length));
  const opt = (t, note, c = '') => `<li><button data-sg="use" data-t="${esc(t)}">${show(t, n)}<small class="${c}">${note}<em>Use this</em></small></button></li>`;
  const list = n.out.map(t => opt(t, n.date ? 'Fills the line up to the year' : 'Fills the line')).concat(n.busy || !n.done ? [] : near.map(z => opt(z.t, `Reaches ${Math.round(z.f.fill * 100)}% of the line`, 'near')));
  let h = `<div class="sg" id="sg" aria-live="polite"><div class="hd"><h3>${list.length ? 'Choose a line' : 'Suggest full lines'}</h3><button class="link" data-sg="close">Close</button></div>`;
  if (list.length) h += `<ul>${list.join('')}</ul>`;
  if (list.some(x => x.includes('<u>')) && !n.busy) h += `<p class="hint"><u>Underlined</u> words are not from your notes. Use a line only if they are true.</p>`;
  if (n.busy) h += `<div class="wait"></div><p class="hint">Writing lines and measuring each one…</p>`;
  if (n.err) h += `<p class="err" role="alert" style="margin-bottom:10px">${esc(n.err)}</p>`;
  if (n.done && !n.busy && n.out.length < 3) h += `<p class="hint">${n.out.length ? 'Only these fill' : 'Nothing yet fills'} the line honestly with what you gave. Add a detail below and ask again.</p>`;
  if (n.busy) return h + '</div>';
  h += `<p class="hint">${n.done ? 'Add a detail for better lines.' : 'A specific line needs specific facts. Add any you have, and skip the rest.'}</p><div class="grid">${ASK[n.kind].map(([k, q, ph], i) => `<label class="${i ? '' : 'w'}">${q}<input id="sg-f-${k}" data-fact="${k}" value="${esc(n.facts[k] || '')}" placeholder="${esc(ph)}" autocomplete="off"></label>`).join('')}</div>`;
  return h + `<button class="main" data-sg="run">${n.done ? 'Suggest again' : 'Suggest lines'}</button><p class="hint" style="margin:10px 0 0">This bullet, its heading and these details go to an AI service hosted by Cloudflare. Your name and roll number are not sent.</p></div>`;
}
return {enough, html, run, take, parse, fresh: o => ({out: [], bad: [], same: [], busy: false, done: false, err: '', facts: {}, kind: 'work', ...o})};
})();
