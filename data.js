// Section presets, sample resume, achievement forms and the LaTeX export.
(() => {
const uid = () => Math.random().toString(36).slice(2, 8);
const entry = (o = {}) => ({title: '', org: '', tag: '', link: '', from: '', to: '', now: false, bullets: [''], ...o});
const KINDS = {
  sch: {short: 'achievements', title: 'Scholastic Achievements', type: 'bullets', hint: 'Exam ranks or percentiles, scholarships, olympiads, top grades. One line each, year on the right.'},
  exp: {short: 'experience', title: 'Professional Experience', type: 'entries', hint: 'Internships and paid or research work, most recent first.', ph: ['Software Intern', 'Company | Guide: Dr. Name', 'What the company does, or how you were selected']},
  res: {short: 'research', title: 'Research Experience', type: 'entries', hint: 'Lab or summer research with a guide.', ph: ['Research Intern', 'University or lab', 'Guide: Prof. Name, Department']},
  thesis: {short: 'thesis', title: 'Thesis and Seminar', type: 'entries', hint: 'Your postgraduate thesis or project first, then the seminar. Say what you have finished, not only what is planned.', ph: ['Thesis title', 'M.Tech. Thesis', 'Guide: Prof. Name, Department | main tools']},
  key: {short: 'key projects', title: 'Key Projects', type: 'entries', hint: 'Your strongest three or four, best one first.', ph: ['Project name', 'Course Project, Seasons of Code or Self Project', 'Course code: Course name | Guide: Prof. Name | main tools']},
  other: {short: 'other projects', title: 'Other Projects', type: 'entries', hint: 'Smaller projects, two bullets each is enough.', ph: ['Project name', 'Course Project or Self Project', 'Guide or tools']},
  por: {short: 'positions', title: 'Positions of Responsibility', type: 'entries', hint: 'Lead with team size, budget, footfall and how you were selected.', ph: ['Events Coordinator', 'Club or council, IIT Bombay', 'Selected from N applicants after an interview and SOP']},
  comp: {short: 'competitions', title: 'Projects and Competitions', type: 'entries', hint: 'Case competitions, finance or course projects with a rank or result.', ph: ['Case competition', 'Organiser', 'Ranked N out of M teams']},
  skills: {short: 'skills', title: 'Technical Skills', type: 'skills', hint: 'Only what you can be questioned on.'},
  course: {short: 'courses', title: 'Courses Undertaken', type: 'skills', hint: 'Group by area. Full names, no course codes needed.'},
  extra: {short: 'extracurriculars', title: 'Extracurricular Activities', type: 'table', hint: 'Group under labels such as Technical, Sports, Cultural and Social.'},
  custom: {short: 'other', title: 'New Section', type: 'entries', hint: 'Rename it to whatever you need.', ph: ['Title', 'Organisation', 'One line of context']},
};
const TRACKS = {
  tech: {name: 'Software, data and quant', pages: 2, kinds: ['sch', 'exp', 'key', 'other', 'por', 'skills', 'course', 'extra']},
  core: {name: 'Core engineering and research', pages: 2, kinds: ['sch', 'exp', 'res', 'key', 'por', 'skills', 'course', 'extra']},
  biz: {name: 'Consulting, finance and FMCG', pages: 1, kinds: ['sch', 'exp', 'por', 'comp', 'extra']},
  early: {name: 'First or second year', pages: 1, kinds: ['sch', 'key', 'por', 'skills', 'extra']},
};
// Postgraduates list their earlier degree too, with its specialization, and get a thesis section.
const PROGS = ['B.Tech.', 'B.S.', 'B.Des.', 'Dual Degree (B.Tech. + M.Tech.)', 'M.Tech.', 'M.S. by Research', 'M.Sc.', 'M.Des.', 'M.B.A.', 'M.P.P.', 'Ph.D.'];
const isPG = p => /^(M\.|Ph\.D)/.test(p || '');
const BOARD = ['Intermediate', 'Matriculation'];
const eduRows = p => [...(/^Ph\.D/.test(p) ? ['Ph.D.', 'Post Graduation', 'Graduation'] : isPG(p) ? ['Post Graduation', 'Graduation'] : ['Graduation']), ...BOARD];
// The Examination column can say Graduation or name the degree, so rows are recognised by what they mean, not by the exact word.
const level = x => { x = (x || '').trim(); return /^(post[ -]?grad|pg\b|m\.|m(tech|e|s|sc|des|arch|com|a|ba|ca|pp)\b)/i.test(x) ? 'Post Graduation' : /^(grad|under[ -]?grad|ug\b|dual|b\.|b(tech|e|s|sc|des|arch|com|a|ba|ca|pharm)\b)/i.test(x) ? 'Graduation' : x; };
const degreeName = p => /^Dual/.test(p) ? 'Dual Degree' : /^M\.S\./.test(p) ? 'M.S.' : p;
const DEGREES = {'Graduation': ['B.Tech.', 'B.E.', 'B.S.', 'B.Sc.', 'B.Des.', 'B.Arch.', 'B.Com.', 'B.A.', 'B.B.A.'], 'Post Graduation': ['M.Tech.', 'M.E.', 'M.S.', 'M.Sc.', 'M.Des.', 'M.Arch.', 'M.B.A.', 'M.Com.', 'M.A.']};
const eduRow = (exam, o = {}) => ({exam, spec: '', uni: '', inst: '', year: '', score: '', ...o});
const eduMissing = d => eduRows(d.head.prog).slice(1).filter(x => !d.edu.some((r, i) => i && level(r.exam) === x));
function eduAdd(d, exam) { const o = eduRows(d.head.prog), at = d.edu.findIndex((r, i) => i && o.indexOf(level(r.exam)) > o.indexOf(exam)); d.edu.splice(at < 0 ? d.edu.length : at, 0, eduRow(exam)); }
const specLabel = r => (level(r.exam) === 'Graduation' ? 'Undergraduate ' : level(r.exam) === 'Post Graduation' ? 'Postgraduate ' : '') + 'Specialization:';
const hasText = s => s.items.some(e => [e.t, e.title, e.org, e.tag, e.text, ...(s.type === 'skills' ? [] : e.bullets || [])].some(x => (x || '').trim()));
const kindsFor = (track, prog) => { const k = [...TRACKS[track].kinds]; if (isPG(prog) && !/^M\.(B|P)/.test(prog) && track !== 'biz') k.splice(k.indexOf('exp') + 1 || 1, 0, 'thesis'); return k; };
function setProg(d, prog, sections = true) { // keeps everything typed; only empty rows and sections come and go
  const named = !['Graduation', 'Post Graduation', 'Ph.D.'].includes(d.edu[0].exam); d.head.prog = prog; const rows = eduRows(prog), deg = rows.filter(x => !BOARD.includes(x));
  d.edu[0].exam = named ? degreeName(prog) : rows[0];
  d.edu = d.edu.filter((r, i) => !i || r.spec || r.uni || r.inst || r.year || r.score || BOARD.includes(r.exam));
  if (isPG(prog)) deg.slice(1).forEach(x => { if (!d.edu.some((r, i) => i && level(r.exam) === x)) eduAdd(d, x); });
  if (!sections) return d;
  const want = kindsFor(d.track, prog).includes('thesis'), at = d.sections.findIndex(s => s.kind === 'thesis');
  if (want && at < 0) { const e = d.sections.findIndex(s => s.kind === 'exp'); d.sections.splice(e < 0 ? 1 : e + 1, 0, section('thesis')); }
  if (!want && at >= 0 && !hasText(d.sections[at])) d.sections.splice(at, 1);
  return d;
}
function section(kind) {
  const k = KINDS[kind], items = k.type === 'entries' ? [entry()] : k.type === 'bullets' ? [{t: '', d: ''}] : k.type === 'skills'
    ? (kind === 'course' ? ['Department', 'Mathematics'] : ['Programming', 'Libraries', 'Software']).map(l => ({label: l, text: ''})) : ['Technical', 'Sports', 'Cultural', 'Social'].map(l => ({label: l, bullets: ['']}));
  return {id: uid(), kind, title: k.title, type: k.type, hide: false, items};
}
const YR = new Date().getFullYear();
const blank = (track = 'tech', prog = 'B.Tech.') => setProg({v: 1, track, sample: false,
  head: {name: '', dept: '', inst: 'Indian Institute of Technology Bombay', roll: '', prog, spec: '', gender: '', dob: ''}, minor: '',
  edu: [eduRow('Graduation', {uni: 'IIT Bombay', inst: 'IIT Bombay'})],
  style: {pages: TRACKS[track].pages, color: 'blue', titles: 'blue', bracket: '(', logo: 'blue'},
  sections: TRACKS[track].kinds.map(section)}, prog);
function sample() {
  const d = blank('early'); d.sample = true;
  d.head = {...d.head, name: 'Tara Deshpande', dept: 'Mechanical Engineering', roll: '25B0000', gender: 'Female', dob: '2007-01-15'};
  d.edu[0].year = '2029'; d.minor = 'Pursuing a **Minor** in **Computer Science and Engineering** at IIT Bombay';
  const [s, k, p, t, x] = d.sections;
  s.items = [{t: 'Secured **99.4 percentile** in **JEE Main 2025** among **1.4 million+** candidates from across the country', d: '2025'}, {t: 'Placed in the **top 1%** of all students in the state in the National Standard Examination in Physics (**NSEP**)', d: '2024'}, {t: 'Awarded the **AA** grade in **4 courses**, including **Calculus** and **Makerspace**, over the first two semesters', d: "'25 - '26"}];
  k.title = 'Technical Projects';
  k.items = [entry({title: 'Line-Following Warehouse Robot', org: 'Course Project', tag: 'MS101: Makerspace, IIT Bombay | Arduino, Fusion 360, laser cutting', from: '2026-01', to: '2026-04', bullets: ['Built a **differential-drive** robot that follows a taped route and drops a **500 g** load at **3 stations** on command', 'Tuned a **PID controller** on **5 infrared sensors**, cutting the average lap time from **41 s to 26 s** over **30 runs**', 'Designed the chassis in **Fusion 360** and laser cut it from **3 mm acrylic**, keeping the total cost under **INR 2,500**']}),
    entry({title: 'Hostel Electricity Forecasting', org: 'Seasons of Code', tag: 'Web and Coding Club, IIT Bombay | Python, Pandas, Scikit-learn', from: '2026-05', to: '2026-07', bullets: ['Cleaned **14 months** of hourly meter data and engineered **11 features** covering weather, exams and holidays', 'Trained a **gradient boosting** model reaching **6.8% mean error** on unseen weeks, against **12.1%** for the baseline'] })];
  p.items = [entry({title: 'Organiser, Workshops', org: 'Techfest, IIT Bombay', tag: 'One of 40 organisers selected from 300+ applicants after two rounds of interviews', from: '2025-08', to: '2025-12', bullets: ['Coordinated **6 workshops** for **450+ participants** with a team of **8 volunteers** across the three festival days', 'Negotiated equipment support worth **INR 1.2 lakh** from **3 companies** and tracked every delivery and return'] })];
  t.items = [{label: 'Programming', text: 'Python, C++, MATLAB'}, {label: 'Libraries', text: 'NumPy, Pandas, Scikit-learn, Matplotlib'}, {label: 'Software', text: 'Fusion 360, SolidWorks, Git, Arduino IDE'}];
  x.items = [{label: 'Sports', bullets: ['Won **silver** in the inter-hostel **badminton** championship, representing the hostel against **15 teams**']}, {label: 'Social', bullets: ['Taught mathematics to **12 school students** for **80 hours** as a National Service Scheme volunteer']}];
  return d;
}
function sampleM() {
  const d = blank('core', 'M.Tech.'); d.sample = true; d.style.pages = 1;
  d.head = {...d.head, name: 'Kabir Sethi', dept: 'Mechanical Engineering', spec: 'Thermal and Fluids Engineering', roll: '25M0000', gender: 'Male', dob: '2002-08-20'};
  d.edu[0].year = '2027'; Object.assign(d.edu[1], {spec: 'Mechanical Engineering', uni: 'State University', inst: 'City College of Engineering', year: '2023'});
  const by = k => d.sections.find(s => s.kind === k); d.sections = ['sch', 'exp', 'thesis', 'key', 'por', 'skills'].map(by);
  by('sch').items = [{t: 'Secured **All India Rank 212** in **GATE 2025** (Mechanical Engineering) among **60,000+** candidates', d: '2025'}, {t: 'Ranked **2nd** in a batch of **120 students** in the four-year undergraduate programme in engineering', d: '2023'}];
  by('exp').items = [entry({title: 'Graduate Engineer', org: 'Pump manufacturer, Pune', tag: 'Full-time role before the M.Tech.', from: '2023-07', to: '2025-05', bullets: ['Redesigned the impeller of a **15 kW** centrifugal pump, raising its measured efficiency from **71% to 76%** on the rig', 'Automated test reports for **3 test rigs** in **Python**, cutting the time per report from **2 hours to 10 minutes**']})];
  by('thesis').title = 'M.Tech. Thesis and Seminar';
  by('thesis').items = [entry({title: 'Two-Phase Cooling of Battery Packs', org: 'M.Tech. Thesis', tag: 'Guide: Prof. Name, Mechanical Engineering | OpenFOAM, Python', from: '2026-05', now: true, bullets: ['Built a **conjugate heat transfer** model of a **24-cell** pack and validated it to within **4%** of published test data', 'Compared **6 channel layouts** and lowered the peak cell temperature by **7 °C** at the same pumping power']}),
    entry({title: 'Boiling in Microchannels', org: 'M.Tech. Seminar', tag: 'Guide: Prof. Name, Mechanical Engineering', from: '2026-01', to: '2026-04', bullets: ['Reviewed **35 papers** on flow boiling and compared **5 heat transfer correlations** against **2 open datasets**']})];
  by('key').items = [entry({title: 'Heat Exchanger Design Tool', org: 'Course Project', tag: 'Heat transfer course | MATLAB', from: '2025-08', to: '2025-11', bullets: ['Coded the **effectiveness-NTU** method for **4 flow arrangements** with a pressure drop check on both sides', 'Matched **10 textbook cases** within **2%** and used the tool to size an oil cooler for a **50 kW** diesel engine']})];
  by('por').items = [entry({title: 'Teaching Assistant', org: 'Mechanical Engineering, IIT Bombay', tag: 'Undergraduate thermodynamics course', from: '2025-07', now: true, bullets: ['Run weekly tutorials for **45 students** and grade **4 quizzes** and **2 written examinations** in every semester']})];
  by('skills').items = [{label: 'Simulation', text: 'OpenFOAM, ANSYS Fluent, COMSOL'}, {label: 'Programming', text: 'Python, MATLAB, C++'}];
  return d;
}
// Of several true wordings, the longest that still fits one line beside its year.
function best(ts, d, st) {
  const date = d ? (st.bracket === '[' ? `[${d}]` : `(${d})`) : '', m = ts.map(t => ({t, p: Resume.para(t, {w: Resume.W - Resume.IND, date})})), ok = m.filter(z => z.p.lines.length === 1 && !z.p.dateLine);
  return (ok.length ? ok : m).sort((a, b) => ok.length ? b.p.last - a.p.last : Resume.plain(a.t).length - Resume.plain(b.t).length)[0].t;
}
// fill-in-the-blank achievements; each gives several wordings of the same facts
const FORMS = [
  {n: 'JEE Advanced', f: [['rank', 'Your rank', '1234'], ['c', 'Out of how many candidates', '180,000+'], ['y', 'Year', '2025']], out: v => [[`Secured **All India Rank ${v.rank}** in **JEE Advanced ${v.y}** among **${v.c}** candidates`, `Secured **All India Rank ${v.rank}** in Joint Entrance Examination (**JEE**) **Advanced ${v.y}** among **${v.c}** candidates`, `Secured **All India Rank ${v.rank}** in **JEE Advanced ${v.y}** among **${v.c}** candidates across the country`, `Secured **All India Rank ${v.rank}** in the Joint Entrance Examination (**JEE**) **Advanced** among **${v.c}** candidates`], v.y]},
  {n: 'JEE Main', f: [['p', 'Percentile', '99.32'], ['c', 'Out of how many candidates', '1.4 million+'], ['y', 'Year', '2025']], out: v => [[`Attained **${v.p} percentile** in **JEE Main ${v.y}** among **${v.c}** candidates`, `Attained **${v.p} percentile** in the Joint Entrance Examination (**JEE**) **Main ${v.y}** among **${v.c}** candidates`, `Attained **${v.p} percentile** in **JEE Main ${v.y}** among **${v.c}** candidates from across the country`, `Attained **${v.p} percentile** in the Joint Entrance Examination (**JEE**) **Main** among **${v.c}** candidates`], v.y]},
  {n: 'GATE', pg: 1, f: [['rank', 'Your rank', '212'], ['s', 'Paper', 'Mechanical Engineering'], ['c', 'Out of how many candidates', '60,000+'], ['y', 'Year', '2025']], out: v => [[`Secured **All India Rank ${v.rank}** in **GATE ${v.y}** (${v.s}) among **${v.c}** candidates`, `Secured **All India Rank ${v.rank}** in **GATE ${v.y}** in the ${v.s} paper among **${v.c}** candidates`, `Secured **AIR ${v.rank}** in the Graduate Aptitude Test in Engineering (**GATE**) in ${v.s} among **${v.c}** candidates`, `Secured **All India Rank ${v.rank}** in the Graduate Aptitude Test in Engineering (**GATE**) among **${v.c}** candidates`, `Secured **All India Rank ${v.rank}** in **GATE** (${v.s}) among **${v.c}** candidates`], v.y]},
  {n: 'Rank in previous degree', pg: 1, f: [['r', 'Your rank', '2nd'], ['c', 'Students in the batch', '120'], ['p', 'Degree', 'B.E. programme'], ['y', 'Year', '2023']], out: v => [[`Ranked **${v.r}** in a batch of **${v.c} students** in the ${v.p}`, `Ranked **${v.r}** in a batch of **${v.c} students** in the ${v.p} for overall academic performance`, `Ranked **${v.r}** in a graduating batch of **${v.c} students** in the ${v.p} on overall academic performance`, `Ranked **${v.r}** on overall academic performance in a graduating batch of **${v.c} students** in the ${v.p}`], v.y]},
  {n: 'Olympiad', f: [['e', 'Exam', 'NSEP'], ['r', 'Placed in the', 'top 1% in the state'], ['b', 'Conducted by', 'Indian Association of Physics Teachers'], ['y', 'Year', '2024']], out: v => [[`Placed in the **${v.r}** in **${v.e}**, conducted by the ${v.b}`, `Placed in the **${v.r}** in **${v.e}**, a national examination conducted by the ${v.b}`, `Placed in the **${v.r}** in **${v.e}**, by the ${v.b}`], v.y]},
  {n: 'Scholarship', f: [['e', 'Scholarship', 'NTSE Scholarship'], ['b', 'Awarded by', 'NCERT, Government of India'], ['y', 'Year', '2023']], out: v => [[`Awarded the **${v.e}** by **${v.b}**`, `Awarded the **${v.e}** by **${v.b}** in recognition of academic merit`, `Selected for the **${v.e}**, awarded by **${v.b}** in recognition of academic merit`], v.y]},
  {n: 'Top grades', f: [['g', 'Grade', 'AA'], ['c', 'Number of courses', '6'], ['y', 'Years', "'24 - '26"]], out: v => [[`Awarded the **${v.g}** grade in **${v.c} courses** at IIT Bombay`, `Awarded the **${v.g}** grade in **${v.c} courses** in the degree programme at the Indian Institute of Technology Bombay`, `Awarded the **${v.g}** grade in **${v.c} courses** of the degree programme at the Indian Institute of Technology Bombay`, `Awarded the **${v.g}** grade in **${v.c} courses** for academic performance at the Indian Institute of Technology Bombay`, `Awarded the **${v.g}** grade in **${v.c} courses** at the Indian Institute of Technology Bombay`, `Awarded the **${v.g}** grade in **${v.c} courses** of the degree programme at IIT Bombay for academic performance`, `Awarded the **${v.g}** grade in **${v.c} courses** of the degree programme at IIT Bombay`, `Awarded the **${v.g}** grade in **${v.c} courses** in recognition of academic performance at IIT Bombay`], v.y]},
  {n: 'Board exam', f: [['p', 'Score', '95.4%'], ['b', 'Board and class', 'CBSE Class XII'], ['y', 'Year', '2025']], out: v => [[`Scored **${v.p}** in the **${v.b}** board examination`, `Scored an aggregate of **${v.p}** across all subjects in the **${v.b}** board examination`, `Scored an aggregate of **${v.p}** across all subjects in the **${v.b}** board examination held in ${v.y}`], v.y]},
];
const DEPTS = ['Aerospace Engineering', 'Biosciences and Bioengineering', 'Chemical Engineering', 'Chemistry', 'Civil Engineering', 'Climate Studies', 'Computer Science and Engineering', 'Earth Sciences', 'Economics', 'Educational Technology', 'Electrical Engineering', 'Energy Science and Engineering', 'Engineering Physics', 'Environmental Science and Engineering', 'Geoinformatics and Natural Resources Engineering', 'Industrial Design', 'Industrial Engineering and Operations Research', 'Machine Intelligence and Data Science', 'Management', 'Mathematics', 'Mechanical Engineering', 'Metallurgical Engineering and Materials Science', 'Physics', 'Systems and Control Engineering', 'Technology and Development'];

// ---------- LaTeX ----------
const tx = s => Resume.parse(s).map(r => { let t = r.t.replace(/\\/g, '\u0001').replace(/[&%$#_{}]/g, '\\$&').replace(/~/g, '\\textasciitilde{}').replace(/\^/g, '\\textasciicircum{}').replace(/\u0001/g, '\\textbackslash{}').replace(/</g, '\\textless{}').replace(/>/g, '\\textgreater{}')
  .replace(/–/g, '--').replace(/—/g, '---').replace(/[“]/g, '``').replace(/[”]/g, "''").replace(/[‘]/g, '`').replace(/[’]/g, "'").replace(/°/g, '\\textdegree{}').replace(/µ/g, '\\textmu{}').replace(/×/g, '\\texttimes{}').replace(/±/g, '\\textpm{}').replace(/→/g, '$\\rightarrow$').replace(/←/g, '$\\leftarrow$').replace(/√/g, '$\\surd$').replace(/∞/g, '$\\infty$').replace(/…/g, '\\ldots{}').replace(/•/g, '\\textbullet{}').replace(/€/g, '\\texteuro{}').replace(/[ΩΩ]/g, '\\textohm{}').replace(/²/g, '\\texttwosuperior{}').replace(/³/g, '\\textthreesuperior{}').replace(/¹/g, '\\textonesuperior{}');
  return r.f === 'B' ? `\\textbf{${t}}` : r.f === 'I' ? `\\textit{${t}}` : r.f === 'BI' ? `\\textbf{\\textit{${t}}}` : t; }).join('');
function tex(d, L) {
  const st = d.style, C = {blue: 'Blue', navy: 'MidnightBlue', black: 'black'}[st.color], TC = st.titles === 'black' ? 'black' : C;
  const gap = n => (n * L.g).toFixed(1) + 'pt', live = b => b.filter(z => (typeof z === 'string' ? z : z.t).trim());
  const br = t => !t ? '' : st.bracket === '[' ? '{[}' + tx(t) + '{]}' : '(' + tx(t) + ')';
  const list = b => { const l = live(b); return l.length ? '\\begin{itemize}\n' + l.map(z => { const t = typeof z === 'string' ? z : z.t, dt = typeof z === 'string' ? '' : (z.d || '').trim(); const p = Resume.para(t, {w: Resume.W - Resume.IND, date: dt}); return '\\item ' + ((!dt && p.lines.length > 0 && p.last >= Resume.FLUSH) ? '\\flushline ' : '') + tx(t) + (dt ? `\\hfill{\\small\\textit{${br(dt)}}}` : ''); }).join('\n') + '\n\\end{itemize}\n' : ''; };
  const h = d.head, dob = h.dob ? h.dob.split('-').reverse().join('/') : '';
  const nb = k => L.breaks.has(k) ? '\\newpage\n' : '';
  const body = d.sections.map((s, si) => {
    if (s.hide) return ''; let o = '';
    if (s.type === 'bullets') o = list(s.items);
    if (s.type === 'entries') o = s.items.map((e, ei) => { if (!(e.title || e.org)) return ''; const t = tx(e.title), dt = Resume.fmtDate(e, st).replace(/^[(\[]|[)\]]$/g, ''); return nb('s' + si + '.' + ei) + `\\entry{${/^https?:\/\/[^\s\\{}]+$/.test(e.link || '') ? `\\href{${e.link.replace(/[%#&]/g, '\\$&')}}{${t}}` : t}}{${tx(e.org)}}{${br(dt)}}{${tx(e.tag)}}\n` + list(e.bullets); }).join('\n');
    if (s.type === 'skills') { const r = s.items.filter(z => (z.text || '').trim()); if (r.length) o = '\\vspace{3pt}\n\\begin{tabularx}{\\textwidth}{@{\\hspace{4pt}}p{4cm}X@{}}\n' + r.map(z => `\\textbf{${tx(z.label)}} & ${tx(z.text)} \\\\[1pt]`).join('\n') + '\n\\end{tabularx}\\par\n'; }
    if (s.type === 'table') { const r = s.items.filter(z => live(z.bullets).length); if (r.length) o = '\\vspace{3pt}\n\\begin{tabularx}{\\textwidth}{@{}>{\\bfseries}m{2.6cm}|X@{}}\n' + r.map(z => `${tx(z.label)} & \\begin{minipage}[c]{\\linewidth}\\vspace{2pt}\n${list(z.bullets)}\\end{minipage} \\\\`).join(' \\hline\n') + '\n\\end{tabularx}\\par\n'; }
    return o.trim() ? nb('s' + si) + `\\section{${tx(s.title)}}\n${o}` : '';
  }).filter(Boolean).join('\n');
  return `% Made with the IITB resume maker. Put iitb_logo.png next to this file before compiling with pdfLaTeX.
\\documentclass[10pt]{article}
\\usepackage[T1]{fontenc}
\\usepackage[utf8]{inputenc}
\\usepackage{lmodern,textcomp,enumitem,tabularx,array,graphicx,anyfontsize}
\\usepackage[a4paper,bottom=6.4mm,left=14.11mm,right=14.11mm,top=10mm]{geometry}
\\usepackage[svgnames]{xcolor}
\\usepackage[hidelinks]{hyperref}
\\pagestyle{empty}\\setlength{\\parindent}{0pt}\\hyphenpenalty=10000\\exhyphenpenalty=10000\\emergencystretch=1.5em\\raggedbottom
\\renewcommand{\\section}[1]{\\par\\vspace{${gap(9)}}{\\color{${C}}\\Large\\scshape #1~\\leaders\\hrule height .5pt\\hfill\\kern0pt}\\par\\nobreak}
\\newcommand{\\entry}[4]{\\par\\vspace{${gap(5)}}{\\large{\\color{${TC}}\\textbf{#1}}\\if\\relax\\detokenize{#2}\\relax\\else{} | {\\normalsize\\slshape #2}\\fi\\hfill{\\small\\textit{#3}}\\par}\\nobreak\\vspace{.5pt}\\hrule height .35pt\\vspace{2pt}\\nobreak\\if\\relax\\detokenize{#4}\\relax\\else{\\slshape #4\\par}\\nobreak\\fi}
\\newcommand{\\flushline}{\\parfillskip=0pt }
\\renewcommand\\labelitemi{\\small$\\bullet$}
\\setlist[itemize]{itemsep=${gap(2)},parsep=0pt,topsep=${gap(2)},partopsep=0pt,leftmargin=15pt}
\\begin{document}
{\\fontfamily{ptm}\\selectfont\\noindent
\\begin{minipage}[c]{0.215\\textwidth}\\IfFileExists{iitb_logo.png}{\\includegraphics[height=2.05cm]{iitb_logo.png}}{}\\end{minipage}%
\\begin{minipage}[c]{0.465\\textwidth}\\fontsize{11}{14.5}\\selectfont\\bfseries ${tx(h.name)}\\\\ {\\fontsize{10}{14.5}\\selectfont ${tx(h.dept)}}\\\\ ${tx(h.inst)}\\\\ ${(h.spec || '').trim() ? '{\\fontsize{10}{14.5}\\selectfont Specialization: ' + tx(h.spec) + '}' : '\\mbox{}'}\\end{minipage}%
\\begin{minipage}[c]{0.31\\textwidth}\\fontsize{11}{14.5}\\selectfont\\bfseries ${[h.roll, h.prog, h.gender && 'Gender: ' + h.gender, dob && 'DOB: ' + dob].filter(Boolean).map(tx).join('\\\\ ')}\\end{minipage}
\\par\\vspace{3pt}\\setlength{\\tabcolsep}{0pt}\\fontsize{11}{13}\\selectfont
\\begin{tabular}{p{0.165\\textwidth}p{0.25\\textwidth}p{0.27\\textwidth}>{\\centering\\arraybackslash}p{0.11\\textwidth}>{\\raggedleft\\arraybackslash}p{0.2\\textwidth}}
\\noalign{\\hrule height .9pt}\\rule{0pt}{14pt}\\textbf{Examination} & \\textbf{University} & \\textbf{Institute} & \\textbf{Year} & \\textbf{CPI / \\%} \\\\[2pt]\\noalign{\\hrule height .4pt}
${d.edu.map((r, i) => (i && (r.spec || '').trim() ? `\\multicolumn{5}{l}{\\rule{0pt}{13pt}\\textbf{${specLabel(r)}} ${tx(r.spec)}} \\\\\n` : '') + `\\rule{0pt}{13pt}${[r.exam, r.uni, r.inst, r.year, r.score].map(z => tx(z || '')).join(' & ')} \\\\`).join('\n')}[2pt]
\\noalign{\\hrule height .9pt}
\\end{tabular}\\par}
${d.minor.trim() ? '\\vspace{6pt}\n' + tx(d.minor) + '\\par\n' : ''}
${body}
\\end{document}
`;
}
// ---------- checks ----------
const WEAK = /^(responsible for|helped|worked on|worked as|participated|completed|learn(ed|t)|gained|studied|attended|was |were |have |i |my |successfully|actively)\b/i;
function checks(d, L) {
  const out = [], add = (sev, k, t) => out.push({sev, k, t}), info = L.info;
  if (!d.head.name.trim()) add(2, 'head.name', 'Add your name.'); if (!d.head.dept.trim()) add(2, 'head.dept', 'Add your department.'); if (!d.head.roll.trim()) add(2, 'head.roll', 'Add your roll number.');
  if (!d.edu[0]?.year) add(1, 'edu.0.year', 'Add your graduation year.');
  d.edu.forEach((r, i) => { if (i && !BOARD.includes(r.exam) && r.exam && !(r.uni.trim() && r.inst.trim() && r.year.trim())) add(1, 'edu.' + i, `Finish the ${r.exam} row: university, institute and year.`); });
  if (L.over) add(2, 'style', `About ${L.over} line${L.over > 1 ? 's' : ''} too long for ${L.target} page${L.target > 1 ? 's' : ''}. Cut the weakest bullets or hide a section.`);
  else if (L.free > 150 && L.pages.length <= L.target) add(1, 'style', L.pages.length < L.target ? 'Your content fits on one page. Switch the length to 1 page, or add more.' : `The last page has room for about ${Math.floor(L.free / 13.5)} more lines.`);
  const seen = {}, chars = new Set();
  const one = (t, k, needNum) => {
    if (!t.trim()) return; const p = Resume.plain(t), i = info[k], ws = p.split(' '), q = '“' + ws.slice(0, 5).join(' ').replace(/[.,;:]+$/, '') + (ws.length > 5 ? '…' : '') + '”'; Resume.missing(t).forEach(c => chars.add(c));
    if (i && i.lines > 2) add(2, k, `${q} runs to ${i.lines} lines. Keep it to one, two at most.`);
    else if (i && i.lines === 2 && i.last < .55 && !i.dated) add(1, k, `${q} spills a few words onto a second line. Trim it to one line.`);
    else if (i && i.lines === 1 && i.last < Resume.FLUSH) add(0, k, `${q} stops at ${Math.round(i.last * 100)}% of the line. Use Suggest full lines under it.`);
    if (/\.$/.test(p) && !/(etc|Ltd|Inc)\.$/.test(p)) add(1, k, `${q} ends with a full stop. Senior resumes leave it off.`);
    const w = p.match(WEAK); if (w) add(1, k, `${q} opens with “${w[0].trim()}”. Start with what you did: Built, Designed, Led, Analysed.`);
    if (needNum && !/\d|\b(one|two|three|four|five|six|seven|eight|nine|ten)\b/i.test(p)) add(0, k, `${q} has no number. Add a size, count or result if you have one.`);
    if (!/\*\*/.test(t)) add(0, k, `${q} has nothing in bold. Bold the key tool or number.`);
    const v = p.split(' ')[0].toLowerCase(); (seen[v] = seen[v] || []).push(k);
  };
  d.sections.forEach((s, si) => { if (s.hide) return; const K = 'sections.' + si + '.items.';
    s.items.forEach((e, i) => {
      if (s.type === 'bullets') one(e.t, K + i);
      if (s.type === 'table') e.bullets.forEach((b, j) => one(b, K + i + '.bullets.' + j));
      if (s.type === 'entries' && (e.title || e.org)) {
        const n = e.bullets.filter(b => b.trim()).length, nm = '“' + (Resume.plain(e.title) || e.org) + '”';
        if (!e.from && !e.to && !e.now) add(1, K + i + '.from', `${nm} has no dates.`);
        if (e.from && e.to && !e.now && e.to < e.from) add(2, K + i + '.from', `${nm} ends before it starts.`);
        if (n > 5) add(1, K + i, `${nm} has ${n} bullets. Seniors usually keep 3 per entry, 4 for the strongest.`);
        if (!n) add(1, K + i, `${nm} has no bullets.`);
        if (info[K + i]?.over) add(2, K + i, `The heading of ${nm} is too long for one line. Move part of it to the italic line.`);
        e.bullets.forEach((b, j) => one(b, K + i + '.bullets.' + j, true));
      }
    }); });
  Object.entries(seen).forEach(([v, k]) => { if (k.length > 3 && v.length > 3) add(0, k[3], `“${v[0].toUpperCase() + v.slice(1)}” opens ${k.length} bullets. Vary a few.`); });
  if (chars.size) add(2, 'head', `The resume font has no ${[...chars].join(' ')}. Replace ${chars.size > 1 ? 'these characters' : 'this character'} with words.`);
  return out.sort((a, b) => b.sev - a.sev);
}
window.RData = {level, degreeName, DEGREES, best, PROGS, BOARD, isPG, eduMissing, eduAdd, specLabel, hasText, kindsFor, setProg, sampleM, uid, entry, section, blank, sample, KINDS, TRACKS, FORMS, DEPTS, tex, checks};
})();
