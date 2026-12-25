// The prompt bar at the bottom of every page: it knows where the user is, and takes items, files and pictures. And the list of requests.
import { TYPES } from '/ui/model.mjs';
import { esc } from '/ui/text.mjs';
import { pending, sent } from '/ui/design.mjs';
import { S, block, empty, files, list, mark, md, page, plural, ref, stepHref, stepOf, time, token } from '/ui/store.mjs';

export const VERBS = {
  any: ['Claude decides', 'Ask, change or add anything here'],
  add: ['Add', 'What do you want to add? For example: a guest can move a booking to other dates.'],
  change: ['Change', 'What must be different? For example: hold the room for 30 minutes, not 15.'],
  remove: ['Remove', 'Why is it not needed? For example: one server is enough, so no load balancer.'],
  bug: ['Report a bug', 'What goes wrong? For example: the price is one night too low in March.'],
  fix: ['Fix this bug', 'What do you know about it? For example: it started after the last release.'],
  ask: ['Ask', 'What do you want to know? For example: why do we need this part?'],
  feature: ['New feature', 'What must the app do that it cannot do today?'],
  design: ['Change the design', ''],
  idea: ['Design idea', ''],
  migrate: ['Migration', 'What must move or change shape? For example: money as whole cents.'],
};
const PRIORITY = ['Must have', 'Should have', 'Later'];
// Extra attributes for each kind of thing. All are optional: what stays empty, Claude asks.
const EXTRA = {
  requirements: [['Priority', PRIORITY], ['How can we test it?']],
  usecases: [['Who does it?', () => list(S.view.model.actors).map((a) => a.title)], ['What can go wrong?']],
  actors: [['Person or other system?', ['Person', 'Other system']]],
  tables: [['Which fields? One on each line', null, 3]],
  field: [['Type', ['Text', 'Whole number', 'Money', 'Yes or no', 'Date', 'Date and time', 'One of a fixed list', 'Link to another table']], ['May it be empty?', ['No', 'Yes']], ['Is it personal data?', ['No', 'Yes']], ['Default, limits or allowed values']],
  states: [['Which states, and who changes them?', null, 2]],
  parts: [['Which problem does it solve?'], ['Language or product, if you have a wish']],
  endpoints: [['Who may call it?']],
  screens: [['Who uses it, and for what?']],
  threats: [['How bad is it?', ['High', 'Medium', 'Low']]],
  tests: [['Which rule must it prove?']],
  settings: [['Is it a secret?', ['Yes', 'No']], ['Which part needs it?', () => list(S.view.model.parts).map((p) => p.title)]],
  issues: [['Steps to see it', null, 3], ['What did you expect?'], ['What happened?'], ['How bad is it?', ['SEV1: users cannot use the app, or data is lost', 'SEV2: an important part is wrong', 'SEV3: a small part is wrong', 'SEV4: only looks wrong']], ['Is it live in production?', ['No', 'Yes', 'I do not know']]],
  feature: [['Who asked for it, and why?'], ['When is it a success?']],
};
const EXAMPLE = {
  requirements: 'a guest can move a booking to other dates', usecases: 'a host blocks a room for repairs', actors: 'a cleaning team that sees which rooms are free', tables: 'reviews that guests write after the stay',
  field: 'the arrival time of the guest', states: 'a booking can be on hold', parts: 'a cache for the search', endpoints: 'a list of all bookings of one host', screens: 'a calendar for the host', threats: 'somebody tries many passwords',
  tests: 'two hosts change the same price at once', settings: 'the key of the email service. Write only the name, never the value',
};
const control = ([label, options, rows]) => {
  const all = typeof options === 'function' ? options() : options;
  return `<label>${esc(label)}${all ? `<select name="x:${esc(label)}"><option value="">Claude asks me</option>${all.map((o) => `<option>${esc(o)}</option>`).join('')}</select>` : `<textarea name="x:${esc(label)}" rows="${rows ?? 1}" maxlength="1500"></textarea>`}</label>`;
};
export function when() {
  const { gate, listening, current } = S.view;
  if (gate) return ['Send now', '"Send now" pauses the open question. Claude does this first, and then asks you again.', 'After my answer'];
  if (listening) return ['Send', 'Claude is waiting for new work and starts at once.'];
  return ['Send', current ? 'Claude is working. It does this before it asks you the next thing.' : 'No Claude session is listening now. After you send this, run /rolebook:factory in Claude.'];
}

// ---------- the prompt bar ----------
// Which page the user is on, what can be asked there, and which file belongs to it.
const ADDABLE = ['requirements', 'usecases', 'tables', 'parts', 'endpoints', 'screens', 'threats', 'tests', 'settings', 'actors'];
const PLACE = {
  map: ['Requirements', ['requirements']], usecases: ['Use cases', ['usecases', 'actors']], data: ['Data', ['tables']], states: ['States', ['states']], system: ['System and API', ['parts', 'endpoints']], screens: ['Screens', ['screens']],
  sequences: ['Sequences', ['flows']], threats: ['Threats', ['threats']], tests: ['Tests', ['tests']], settings: ['Secrets and settings', ['settings']],
};
const PLAIN = { '': 'The whole project', inbox: 'The whole project', flow: 'Flow', board: 'Board', timeline: 'Timeline', process: 'Process', decisions: 'Decisions', files: 'Files', history: 'Changes', roles: 'Role book', requests: 'Requests', tools: 'Tools', policies: 'Policies' };
function place([name = '', arg = '']) {
  const fileOf = (types) => { const all = [...new Set(types.flatMap((t) => list(S.view.model[t]).map((x) => x.file)).filter(Boolean))]; return all.length === 1 ? all[0] : ''; };
  if (name === 'design') {
    const d = pending();
    if (d) return { ref: d.screen || d.path, title: d.part || 'Design', file: d.path, verbs: ['any'], types: [], design: d };
    return document.querySelector('#design, .ed') ? null : { ref: 'design', title: 'Design looks', file: '', verbs: ['any', 'ask'], types: [] };
  }
  const aCase = name === 'usecases' && S.items.has(arg); // one use case is open: the text is about it
  if (PLACE[name] && !aCase) return { ref: PLACE[name][1][0], title: PLACE[name][0], file: fileOf(PLACE[name][1]), verbs: ['any', 'add', 'ask'], types: PLACE[name][1] };
  if (name === 'bugs') return { ref: 'issues', title: 'Bugs', file: fileOf(['issues']), verbs: ['bug', 'fix', 'ask'], types: [] };
  if (aCase || (name === 'item' && S.items.has(arg))) {
    const { type, title, raw } = S.items.get(arg);
    return { ref: arg, fixed: arg, title: title === arg ? arg : `${arg} ${title}`, file: raw.file ?? '', verbs: type === 'issues' ? ['fix', 'change', 'ask'] : ['any', ...(type === 'tables' ? ['add'] : []), 'change', 'remove', 'bug', 'ask'], types: [] };
  }
  if (['step', 'flow'].includes(name) && stepOf(arg)) { const s = stepOf(arg); return { ref: arg, title: s.title, file: list(S.view.gate?.step === arg ? S.view.gate.input.files : s.files_approved)[0] ?? '', verbs: ['any', 'change', 'add', 'remove', 'bug', 'ask'], types: list(s.model).length ? s.model.filter((t) => EXTRA[t]) : ['parts'] }; }
  if (name === 'files' && files().has(arg)) return { ref: arg, title: arg.split('/').at(-1), file: arg, verbs: ['any', 'change', 'bug', 'ask'], types: [] };
  return { ref: name || 'now', title: PLAIN[name] ?? 'This page', file: '', verbs: S.view.current ? ['any', 'add', 'bug', 'ask'] : ['feature', 'bug', 'migrate', 'ask'], types: ADDABLE };
}
const dock = { sig: '', at: null, open: false, verb: '', about: [], attached: [], node: null };
const nameOf = (id) => { const i = S.items.get(id); return i ? (i.title === id ? id : `${id} ${i.title}`) : id.split('/').at(-1); };

export function showDock(route) {
  dock.node ??= document.querySelector('#dock');
  dock.route = route;
  const at = place(route);
  dock.node.hidden = !at;
  if (!at) return;
  const [send, note, later] = when();
  const fields = at.types.includes('tables') ? list(S.view.model.tables) : [];
  const news = [...at.types.map((t) => [`new:${t}`, `New ${TYPES[t].label.toLowerCase()}`]), ...fields.map((t) => [t.id, `New field in ${t.id}`])];
  if (dock.at?.ref !== at.ref) dock.verb = '';
  const verb = at.verbs.includes(dock.verb) ? dock.verb : at.verbs[0];
  const sig = JSON.stringify([at, send, note, news, dock.about, dock.attached, verb, dock.open]);
  if (sig === dock.sig) return;
  Object.assign(dock, { sig, at, verb });
  const old = dock.node.querySelector('form');
  const kept = old ? [...new FormData(old)].filter(([k]) => k !== 'ask') : [];
  const focus = old?.contains(document.activeElement) ? document.activeElement : null;
  const [focusName, caret] = [focus?.name, focus?.selectionStart];
  const near = at.fixed ? [...(S.near.get(at.fixed) ?? [])] : [];
  const kinds = [...new Set([...at.types, ...(fields.length || (at.fixed && S.items.get(at.fixed).type === 'tables') ? ['field'] : []), 'issues', 'feature'])].filter((k) => EXTRA[k]);
  const n = at.design?.count ?? 0;
  const chip = (text, remove = '') => `<span class="dk-chip" title="${esc(text)}"><span>${esc(text)}</span>${remove}</span>`;
  const drop = (kind, i, text) => `<button type="button" data-drop="${kind}" data-i="${i}" aria-label="Remove ${esc(text)}">&times;</button>`;
  dock.node.className = dock.open ? 'open' : '';
  dock.node.innerHTML = `<form novalidate><div class="dk-more"><div class="dk-line"><div class="picks" role="radiogroup" aria-label="What must Claude do?">${at.verbs.map((v) => `<label><input type="radio" name="ask" value="${v}" ${v === verb ? 'checked' : ''}><span>${VERBS[v][0]}</span></label>`).join('')}</div>${news.length ? `<select name="new" data-for="add" aria-label="What do you want to add?">${news.map(([v, t]) => `<option value="${esc(v)}">${esc(t)}</option>`).join('')}</select>` : ''}<button type="button" class="dk-close" data-dock="close" aria-label="Make the bar small">&times;</button></div>
${near.length ? `<p class="quiet" data-for="remove change">${plural(near.length, 'connected thing')} will be checked too: ${near.slice(0, 6).map((i) => esc(i)).join(', ')}${near.length > 6 ? ` and ${near.length - 6} more` : ''}.</p>` : ''}
${kinds.map((k) => `<details class="extra" data-extra="${k}"><summary>More details <span class="quiet">not needed: Claude asks what is missing</span></summary><div>${EXTRA[k].map(control).join('')}</div></details>`).join('')}</div>
<div class="dk-chips"><span class="dk-chip here" title="Claude knows that you are here${at.file ? `, and that this is written in ${esc(at.file)}` : ''}"><b>${esc(at.title)}</b>${at.file ? `<code>${esc(at.file)}</code>` : ''}</span>${n ? `<span class="dk-chip"><b>${plural(n, 'change')} by hand</b></span>` : ''}${dock.about.map((id, i) => chip(nameOf(id), drop('about', i, id))).join('')}${dock.attached.map((f, i) => chip(f.name, drop('attached', i, f.name))).join('')}</div>
<div class="dk-row"><button type="button" class="dk-add" data-dock="add" aria-label="Add an item, a project file or a picture" title="Add an item, a project file or a picture">+</button><label class="sr" for="dk-text">Ask Claude about this page</label><textarea id="dk-text" name="text" rows="1" maxlength="5000"></textarea>${later ? `<button class="button dk-later" type="submit" value="later">${later}</button>` : ''}<button class="button main" type="submit" value="now">${n ? `Send ${plural(n, 'change')}` : send}</button></div>
<p class="form-error" role="alert"></p><p class="dk-note quiet">${esc(note)}</p></form>`;
  const form = dock.node.querySelector('form');
  for (const [k, v] of kept) if (form.elements[k] && 'value' in form.elements[k]) form.elements[k].value = v;
  tune(form);
  const back = focusName && focusName !== 'ask' ? form.elements[focusName] : focusName === 'ask' ? form.querySelector('[name=ask]:checked') : null;
  if (back) { back.focus({ preventScroll: true }); if (caret !== null && caret !== undefined && back.setSelectionRange) back.setSelectionRange(caret, caret); }
}
const redraw = () => showDock(dock.route);
export function openDock(verb = '', about = '') {
  if (about && dock.at?.ref !== about && !dock.about.includes(about)) dock.about.push(about);
  dock.open = true;
  if (verb) dock.verb = verb;
  redraw();
  dock.node.querySelector('textarea[name=text]').focus();
}
function tune(form) {
  const verb = form.elements.ask.value ?? '';
  const target = form.elements.new?.value ?? '';
  for (const el of form.querySelectorAll('[data-for]')) el.hidden = !el.dataset.for.split(' ').includes(verb);
  const kind = verb === 'bug' ? 'issues' : verb === 'feature' ? 'feature' : verb !== 'add' ? '' : dock.at.fixed || !target.startsWith('new:') ? 'field' : target.slice(4);
  for (const el of form.querySelectorAll('[data-extra]')) el.hidden = el.dataset.extra !== kind;
  form.elements.text.placeholder = dock.at.design ? 'Say what you cannot show by hand' : EXAMPLE[kind] ? `For example: ${EXAMPLE[kind]}` : VERBS[verb]?.[1] ?? '';
}
function read(form, now) {
  const data = new FormData(form);
  const { at } = dock;
  const d = at.design;
  const ask = d ? (d.idea ? 'idea' : 'design') : data.get('ask');
  const extra = [...form.querySelectorAll('[data-extra]:not([hidden]) [name]')].filter((x) => x.value.trim()).map((x) => `- ${x.name.slice(2)} ${x.value.trim()}`);
  const item = ['fix', 'change', 'remove'].includes(ask) && !at.fixed && dock.about.find((id) => S.items.has(id));
  const target = ask === 'bug' ? 'new:issues' : ['feature', 'migrate'].includes(ask) ? 'new:work' : at.fixed || (ask === 'add' ? data.get('new') : '') || item || at.ref;
  const text = data.get('text').trim();
  const said = d ? (text ? `${d.part ? `About ${d.part} [${d.target}]: ` : ''}${text}` : d.count ? `Change the design in ${d.path}.` : '') : text;
  return { ask, ref: target, now, text: [said, ...(said ? extra : [])].filter(Boolean).join('\n'), page: at.title, file: at.file, about: dock.about.filter((x) => x !== target), attached: dock.attached.map((f) => f.path), ...(d && { edits: d.edits }) };
}

// ---------- add an item or a file ----------
async function attach(list_) {
  const error = dock.node.querySelector('.form-error');
  for (const f of list_) {
    if (f.size > 1e7) { error.textContent = `${f.name} is too big. The limit is 10 MB.`; continue; }
    const res = await fetch(`/upload?name=${encodeURIComponent(f.name || 'picture.png')}`, { method: 'POST', headers: { 'x-factory-token': token }, body: f }).catch(() => null);
    const data = await res?.json().catch(() => null);
    if (!res?.ok) { redraw(); dock.node.querySelector('.form-error').textContent = data?.error ?? 'The file could not be sent.'; return; }
    dock.attached.push({ name: f.name || 'picture.png', path: data.path });
  }
  dock.open = true;
  redraw();
}
function chooser() {
  const box = document.querySelector('#add');
  box.innerHTML = `<label class="sr" for="add-text">Find an item or a file</label><input id="add-text" type="search" placeholder="Find an item or a project file" autocomplete="off"><label class="button" for="add-file">Add a file or picture from this computer</label><input id="add-file" class="sr" type="file" multiple accept=".png,.jpg,.jpeg,.webp,.gif,.pdf,.txt,.md,.csv,.json,.log"><ul></ul>`;
  const all = [...[...files().keys()].map((f) => [f, f.split('/').at(-1), 'File']), ...[...S.items.values()].map((i) => [i.id, i.title, TYPES[i.type].label])];
  const run = () => {
    const word = box.querySelector('#add-text').value.toLowerCase();
    box.querySelector('ul').innerHTML = all.filter((x) => x.join(' ').toLowerCase().includes(word)).slice(0, 40).map(([id, title, type]) => `<li><button type="button" data-pick-item="${esc(id)}"><span>${esc(title)}</span>${title === id ? '' : `<b>${esc(id)}</b>`}<small>${esc(type)}</small></button></li>`).join('') || '<li class="empty">Nothing found.</li>';
  };
  box.querySelector('#add-text').addEventListener('input', run);
  box.querySelector('#add-file').addEventListener('change', (e) => { const chosen = [...e.target.files]; box.close(); attach(chosen); });
  run();
  box.showModal();
}
document.querySelector('#add').addEventListener('click', (e) => {
  const b = e.target.closest('[data-pick-item]');
  if (b) { if (!dock.about.includes(b.dataset.pickItem)) dock.about.push(b.dataset.pickItem); dock.open = true; }
  if (b || e.target.id === 'add') { document.querySelector('#add').close(); redraw(); }
});
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-prompt], [data-dock], [data-drop]');
  if (!b) return;
  const d = b.dataset;
  if ('prompt' in d) openDock(d.prompt, d.about);
  if (d.dock === 'add') chooser();
  if (d.dock === 'close') { dock.open = false; document.activeElement.blur(); redraw(); }
  if (d.drop) { dock[d.drop].splice(Number(d.i), 1); redraw(); }
});
// Wires the bar once. `post` sends, `done` refreshes the page.
export function startDock(post, done) {
  const node = document.querySelector('#dock');
  dock.node = node;
  node.addEventListener('focusin', (e) => { if (e.target.name === 'text' && !dock.open) { dock.open = true; redraw(); } });
  node.addEventListener('input', (e) => { if (e.target.name === 'ask') dock.verb = e.target.value; tune(e.target.form); });
  node.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { dock.open = false; document.activeElement.blur(); redraw(); }
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); node.querySelector('form').requestSubmit(node.querySelector('[value=now]')); }
  });
  node.addEventListener('paste', (e) => { const f = [...e.clipboardData.files]; if (f.length) { e.preventDefault(); attach(f); } });
  node.addEventListener('dragover', (e) => { if (e.dataTransfer.types.includes('Files')) e.preventDefault(); });
  node.addEventListener('drop', (e) => { if (e.dataTransfer.files.length) { e.preventDefault(); attach([...e.dataTransfer.files]); } });
  node.addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target;
    const body = read(form, e.submitter?.value !== 'later');
    const error = form.querySelector('.form-error');
    if (!body.text) { error.textContent = 'Write what you want in one or two sentences first.'; form.elements.text.focus(); return; }
    for (const b of form.querySelectorAll('button')) b.disabled = true;
    const wrong = await post('/comment', body);
    for (const b of form.querySelectorAll('button')) b.disabled = false;
    if (wrong) { form.querySelector('.form-error').textContent = wrong; return; }
    if (dock.at.design) sent();
    Object.assign(dock, { open: false, about: [], attached: [], verb: '', sig: '' });
    form.reset(); form.replaceChildren();
    document.activeElement?.blur();
    redraw();
    await done();
  });
  addEventListener('edits', () => { if (dock.route) redraw(); });
  addEventListener('keydown', (e) => { if (e.key === '/' && !e.target.closest?.('input, textarea, select, [contenteditable]') && !document.querySelector('dialog[open]')) { e.preventDefault(); openDock(); } });
}
export const prompt = (verb, text, about = '') => `<button type="button" class="button small" data-prompt="${verb}" ${about ? `data-about="${esc(about)}"` : ''}>${text}</button>`;

// ---------- all requests, like a list of issues ----------
const whereOf = (r) => {
  const name = r.startsWith('new:') ? TYPES[r.slice(4)]?.label : null;
  return name ? `new ${name.toLowerCase()}` : r === 'new:work' ? 'new work' : S.items.has(r) ? ref(r) : stepOf(r) ? `<a href="${stepHref(r)}">${esc(stepOf(r).title)}</a>` : esc(r);
};
export const requests = (test = () => true) => {
  const answers = new Map(S.view.events.filter((e) => e.kind === 'reply').map((e) => [e.to, e]));
  return S.view.events.filter((e) => e.kind === 'comment' && test(e)).map((e) => ({ ...e, answer: answers.get(e.id) })).reverse();
};
export const requestList = (all) => `<ol class="requests">${all.map((e) => `<li>${mark(e.answer ? 'done' : 'you', e.answer ? 'Answered' : 'Open')}<div><p><b>${e.ask === 'any' ? 'Request' : esc(VERBS[e.ask]?.[0] ?? 'Comment')}</b> ${e.page && whereOf(e.ref) === esc(e.ref) ? `on ${esc(e.page)}` : whereOf(e.ref)} <span class="quiet">${esc(e.id)}, ${time(e.at)}</span></p><div class="said">${md(e.text)}</div>${list(e.edits).length ? `<details class="past"><summary>${plural(e.edits.length, 'change')} by hand</summary><ol class="edits">${e.edits.map((x) => `<li><b>${esc(x.label)}</b>${x.all ? ` and all ${esc(x.all)} like it` : ''}: ${esc(x.what)}</li>`).join('')}</ol></details>` : ''}${list(e.about).length ? `<p class="chips">${e.about.map((x) => (S.items.has(x) ? ref(x) : `<code>${esc(x)}</code>`)).join('')}</p>` : ''}${list(e.attached).length ? `<p class="shots">${e.attached.map((f) => (/\.(png|jpe?g|webp|gif)$/i.test(f) ? `<a href="/file?path=${encodeURIComponent(f)}&t=${token}" target="_blank" rel="noopener"><img src="/file?path=${encodeURIComponent(f)}&t=${token}" alt="${esc(f.split('/').at(-1).slice(9))}"></a>` : `<code>${esc(f.split('/').at(-1).slice(9))}</code>`)).join('')}</p>` : ''}${e.answer ? `<div class="reply"><p class="quiet">Claude, ${time(e.answer.at)}</p><div class="said">${md(e.answer.text)}</div></div>` : '<p class="quiet">Claude did not answer this yet.</p>'}</div></li>`).join('')}</ol>`;
export function requestsPage() {
  const all = requests();
  const [open, done] = [all.filter((e) => !e.answer), all.filter((e) => e.answer)];
  return page('Requests', 'Everything you asked for in the bar below. Claude cannot open the next decision while a request has no answer.', block(`Open <span class="n">${open.length}</span>`, open.length ? requestList(open) : empty('Nothing is open.')) + (done.length ? block(`Answered <span class="n">${done.length}</span>`, requestList(done)) : ''));
}
