// What every page needs: the last state from the server, links, and small pieces of HTML.
import { TYPES, itemsOf, linksOf, neighbours } from '/ui/model.mjs';
import { esc, markdown } from '/ui/text.mjs';

export const token = new URLSearchParams(location.search).get('t') ?? '';
export const S = { since: '', view: null, items: new Map(), near: new Map(), process: null };
export const ROLES = {
  PM: 'Product manager', UX: 'UI/UX designer', TL: 'Tech lead', DEV: 'Developer', QA: 'QA engineer', OPS: 'DevOps engineer', SEC: 'Security',
};
// Sends something to the workspace and gives back its answer, or { error }.
export async function call(path, body) {
  const res = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json', 'x-factory-token': token }, body: JSON.stringify(body) }).catch(() => null);
  if (!res) return { error: 'The workspace does not answer. Your text is still here. Ask Claude to open the workspace again.' };
  const data = await res.json().catch(() => ({}));
  return res.ok ? data : { error: data.error ?? 'It could not be saved. Try again.' };
}
export const list = (v) => (Array.isArray(v) ? v : []);
export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function use(view) {
  S.view = view;
  S.items = itemsOf(view.model);
  S.near = neighbours(S.items);
}

export const itemHref = (id) => `#/item/${encodeURIComponent(id)}`;
export const stepHref = (id, tab) => `#/step/${id}${tab ? `/${tab}` : ''}`;
export const fileHref = (path) => `#/files/${encodeURIComponent(path)}`;
export const stepOf = (id) => S.view.steps.find((s) => s.id === id);

// Files that the server is allowed to show: approved, in the review that is open now, or in the last review of a step.
export function files() {
  const all = new Map();
  for (const s of S.view.steps) for (const f of [...list(s.files_approved), ...(S.view.gate?.step === s.id ? list(S.view.gate.input.files) : []), ...list(s.files_shown)]) if (!all.has(f)) all.set(f, s);
  return all;
}
// The step that the user approved this file with. A file that is only shown is not approved.
export const approvedIn = (path) => S.view.steps.find((s) => list(s.files_approved).includes(path));
// A prototype can read its own address, so it gets a key that opens only this one file.
export const frameHref = (path, more = '') => `/file?path=${encodeURIComponent(path)}&frame${more}&t=${S.view.frames?.[path] ?? ''}`;
const link = (word) => (S.items.has(word) ? itemHref(word) : files().has(word) ? fileHref(word) : undefined);
export const md = (text) => markdown(text, link);
// Plain text with ids turned into links. No other markup.
export const say = (text) => md(text).replace(/^<p>|<\/p>$/g, '');

export const role = (r, { name = false } = {}) => (ROLES[r] ? `<a class="role r-${r}" href="#/role/${r}" title="${ROLES[r]}">${name ? ROLES[r] : r}</a>` : '');
export function ref(id, { title = true } = {}) {
  const item = S.items.get(id);
  if (!item) return `<span class="broken" title="This link leads nowhere">${esc(id)}</span>`;
  const same = item.title === id;
  return `<a class="chip r-${TYPES[item.type].role}" href="${itemHref(id)}" title="${esc(TYPES[item.type].label)}: ${esc(item.title)}">${item.type === 'tests' ? mark({ green: 'done', red: 'again', planned: 'later' }[item.raw.status] ?? 'later', { green: 'Passes', red: 'Fails', planned: 'Not written yet' }[item.raw.status]) : ''}<b>${esc(id)}</b>${title && !same ? ` <span>${esc(item.title)}</span>` : ''}</a>`;
}
export const refs = (ids, options) => (list(ids).length ? `<span class="chips">${ids.map((i) => ref(i, options)).join('')}</span>` : '');
export const fileLink = (path) => (files().has(path) ? `<a class="path" href="${fileHref(path)}">${esc(path)}</a>` : `<span class="path">${esc(path)}</span>`);

// ---------- status ----------
export const LANES = { later: 'Later', claude: 'Claude is working', you: 'Needs you', again: 'Changes or recheck', done: 'Done' };
export function laneOf(s) {
  if (S.view.gate?.step === s.id) return 'you';
  if (s.status === 'approved' || s.status === 'skipped') return 'done';
  if (s.status === 'changes' || s.status === 'recheck') return 'again';
  return s.id === S.view.current || s.status === 'decided' ? 'claude' : 'later';
}
export function wordOf(s) {
  if (S.view.gate?.step === s.id) return S.view.gate.kind === 'review' ? 'Waiting for your review' : 'Waiting for your decision';
  return { approved: 'Approved', skipped: 'Skipped', decided: s.slices_done ? 'Building in slices' : 'Claude is making it', changes: 'You asked for changes', recheck: 'Must be checked again' }[s.status]
    ?? (s.id === S.view.current ? 'Claude is preparing it' : 'Not started');
}
const SHAPES = {
  later: '<circle cx="8" cy="8" r="5.6"/>',
  claude: '<circle cx="8" cy="8" r="5.6"/><path class="fill" d="M8 4.6a3.4 3.4 0 0 1 0 6.8z"/>',
  you: '<circle class="fill" cx="8" cy="8" r="6.4"/><path class="cut" d="M8 4.6v4M8 10.9v.4"/>',
  again: '<path d="M12.8 5.6A5.6 5.6 0 1 0 13.6 8M13.4 2.6v3.2h-3.2"/>',
  done: '<circle class="fill" cx="8" cy="8" r="6.4"/><path class="cut" d="m5.2 8.2 2 2 3.6-4"/>',
  skipped: '<circle cx="8" cy="8" r="5.6"/><path d="M5.6 8h4.8"/>',
};
export const mark = (lane, label = LANES[lane]) => `<svg class="mark m-${lane}" viewBox="0 0 16 16" role="img" aria-label="${esc(label)}">${SHAPES[lane]}</svg>`;
export const stepMark = (s) => mark(s.status === 'skipped' ? 'skipped' : laneOf(s), wordOf(s));
export const testMark = (t) => `<span class="pill t-${esc(t.status)}">${{ green: 'Passes', red: 'Fails', planned: 'Not written yet' }[t.status] ?? esc(t.status)}</span>`;

// ---------- time ----------
function ago(at) {
  const m = Math.round((Date.now() - new Date(at)) / 60_000);
  if (!Number.isFinite(m)) return '';
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  return m < 60 * 24 ? `${plural(Math.round(m / 60), 'hour')} ago` : new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}
export const time = (at) => `<time datetime="${esc(at)}" title="${esc(new Date(at).toLocaleString())}">${esc(ago(at))}</time>`;

// ---------- layout pieces ----------
export const page = (title, lead, body, aside = '') => `<header class="page-head"><h1>${title}</h1>${lead ? `<p>${lead}</p>` : ''}</header>${aside ? `<div class="with-side"><div>${body}</div><aside>${aside}</aside></div>` : body}`;
export const block = (title, body, extra = '') => (body ? `<section class="block"><div class="block-head"><h2>${title}</h2>${extra}</div>${body}</section>` : '');
// One row that opens: the name, one short line that says if you must look, and the details.
export const fold = (id, title, hint, body, { open = false, warn = false } = {}) => (body ? `<details class="fold" id="${esc(id)}" ${open ? 'open' : ''}><summary><b>${title}</b><span class="${warn ? 'missing' : 'quiet'}">${hint}</span></summary><div class="fold-body">${body}</div></details>` : '');
export const table = (head, rows, cls = '') => `<div class="scroll" tabindex="0"><table class="${cls}"><thead><tr>${head.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c ?? ''}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
export const empty = (text) => `<p class="empty">${text}</p>`;
export const tabs = (all, now) => `<nav class="tabs" aria-label="Views of this page">${all.map(([href, text, n]) => `<a href="${href}" ${href === now ? 'aria-current="page"' : ''}>${text}${n !== undefined ? ` <span class="n">${n}</span>` : ''}</a>`).join('')}</nav>`;
// Which step fills a section of the model. Used when that section is still empty.
export function notYet(section) {
  const s = S.view.steps.find((x) => list(x.model).includes(section));
  return empty(s ? `Nothing here yet. The step ${`<a href="${stepHref(s.id)}">${esc(s.title)}</a>`} adds this.` : `This piece of work has no ${TYPES[section].plural.toLowerCase()}.`);
}

// ---------- the trace wire: how one item is connected from the need to the test ----------
const WIRE = ['requirements', 'usecases', 'screens', 'endpoints', 'tables', 'threats', 'tests'];
export function chain(id) {
  const self = S.items.get(id);
  const near = (from, type) => [...new Set(from.flatMap((x) => [...(S.near.get(x) ?? [])]))].filter((x) => S.items.get(x).type === type);
  const out = Object.fromEntries(WIRE.map((t) => [t, t === self.type ? [id] : near([id], t)]));
  if (self.type === 'states') out.tables = [self.raw.table];
  if (!out.usecases.length) out.usecases = near([...out.endpoints, ...out.screens, ...out.requirements], 'usecases');
  if (!out.usecases.length && out.tables.length) { out.endpoints = near(out.tables, 'endpoints'); out.usecases = near(out.endpoints, 'usecases'); }
  const fill = (type, from) => { if (type !== self.type) out[type] = [...new Set([...out[type], ...from()])]; };
  fill('requirements', () => (out.requirements.length ? [] : near(out.usecases, 'requirements')));
  fill('screens', () => (out.screens.length ? [] : near(out.usecases, 'screens')));
  fill('endpoints', () => (out.endpoints.length ? [] : near(out.usecases, 'endpoints')));
  fill('tables', () => near(out.endpoints, 'tables'));
  fill('threats', () => near([...out.endpoints, ...out.usecases], 'threats'));
  // A requirement needs its own test, so tests of its neighbours do not count for it.
  fill('tests', () => (['requirements', 'threats'].includes(self.type) ? [] : near([...out.usecases, ...out.requirements], 'tests')));
  return out;
}
export function wire(sets, focus) {
  return `<ol class="wire-row">${WIRE.map((type) => {
    const ids = sets[type];
    const wait = !list(S.view.model[type]).length;
    return `<li class="r-${TYPES[type].role} ${ids.length ? '' : wait ? 'wait' : 'gap'} ${type === focus ? 'here' : ''}"><span class="knot" aria-hidden="true"></span><b>${ids.length === 1 ? TYPES[type].label : TYPES[type].plural}</b><span class="chips">${ids.length ? ids.slice(0, 6).map((i) => ref(i, { title: ids.length < 3 })).join('') + (ids.length > 6 ? `<span class="quiet">and ${ids.length - 6} more</span>` : '') : `<span class="none">${wait ? 'Not made yet' : 'None'}</span>`}</span></li>`;
  }).join('')}</ol>`;
}
export const greenFor = (id) => list(S.view.model.tests).some((t) => t.status === 'green' && list(t.covers).includes(id));
export const linked = (id) => {
  const item = S.items.get(id);
  const to = linksOf(item).filter((x) => S.items.has(x));
  return { to, from: [...(S.near.get(id) ?? [])].filter((x) => !to.includes(x)) };
};
