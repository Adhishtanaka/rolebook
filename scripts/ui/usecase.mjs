// Use cases: a picture of all of them, one with all its details, and the checks that nothing is missing.
import { prompt } from '/ui/ask.mjs';
import { ACCOUNT, LIFE, WHAT_IFS } from '/ui/model.mjs';
import { drawing } from '/ui/diagram.mjs';
import { sequenceDrawing } from '/ui/sequence.mjs';
import { esc } from '/ui/text.mjs';
import { S, block, chain, empty, fold, itemHref, list, md, notYet, page, plural, ref, refs, say, table } from '/ui/store.mjs';

const model = (section) => list(S.view.model[section]);
const na = (v) => typeof v === 'string' && v.startsWith('n/a: ');
const caseHref = (id) => `#/usecases/${encodeURIComponent(id)}`;

// ---------- the picture ----------
const FIGURE = {
  person: '<circle cx="14" cy="6" r="4.4"/><path d="M14 11v9M6 14h16M14 20l-6 7M14 20l6 7"/>',
  system: '<rect x="4" y="5" width="20" height="14" rx="2"/><path d="M10 24h8M14 19v5"/>',
};
const figure = (id) => `<svg viewBox="0 0 28 28" aria-hidden="true">${FIGURE[S.items.get(id)?.raw.kind === 'system' ? 'system' : 'person']}</svg>`;
const nameOf = (id) => esc(S.items.get(id)?.title ?? id);
// The use-case diagram: people on the left, the app in the middle, other systems on the right. A click opens the use case.
export function caseMap(cases = model('usecases'), now) {
  if (!cases.length) return '';
  const main = new Set(cases.map((u) => u.actor));
  const people = [...new Set(cases.flatMap((u) => [u.actor, ...list(u.others)]))].filter((id) => S.items.has(id));
  const nodes = [
    ...people.map((id) => ({ id, kind: 'actor', rank: main.has(id) ? 0 : 2, w: Math.max(56, S.items.get(id).title.length * 7.2 + 12), h: 66 })),
    ...cases.map((u) => ({ id: u.id, kind: 'case', rank: 1, w: 250, h: 45, u })),
  ];
  const edges = cases.flatMap((u) => [{ from: u.actor, to: u.id, cls: u === now ? 'uc-now' : '' }, ...list(u.others).map((o) => ({ ...(main.has(o) ? { from: o, to: u.id } : { from: u.id, to: o }), cls: u === now ? 'uc-now' : 'soft' }))]);
  return `<div class="uc-map">${drawing('Use-case diagram', nodes, edges, (b) => (b.kind === 'case'
    ? `<a class="uc-oval ${open(b.u).length ? 'uc-gap' : ''}" href="${caseHref(b.id)}" ${b.u === now ? 'aria-current="true"' : ''}><b>${esc(b.u.title)}</b><small>${esc(b.id)}</small></a>`
    : `<a class="uc-actor" href="${itemHref(b.id)}">${figure(b.id)}<span>${nameOf(b.id)}</span></a>`), { ends: 'none', gapX: 110, gapY: 9, frame: { title: S.view.app, ids: cases.map((u) => u.id) } })}</div>`;
}

// ---------- one use case ----------
// The answer to one "What if?" question: a failure of the use case, a reason why it cannot happen, or nothing.
const answer = (u, key) => { const v = u.whatIf?.[key]; const failure = list(u.failures).find((f) => f.id === v); return { failure, reason: na(v) ? v.slice(5) : '' }; };
const DOES = { create: 'Makes it', see: 'Shows it', change: 'Changes it', delete: 'Deletes it' };
const open = (u) => Object.keys(WHAT_IFS).filter((k) => { const a = answer(u, k); return !a.failure && !a.reason; });

export function caseDetail(u, more = '') {
  const failures = list(u.failures);
  const line = (f) => `<li><b>${esc(f.id)}</b><div><p>If ${say(String(f.if ?? '').replace(/^./, (c) => c.toLowerCase()))}</p><p class="uc-then">${say(f.then)}</p></div><span class="uc-tags">${Object.entries(WHAT_IFS).filter(([k]) => u.whatIf?.[k] === f.id).map(([, text]) => `<span>${text}</span>`).join('')}</span></li>`;
  const under = (all) => (all.length ? `<ul class="uc-fails">${all.map(line).join('')}</ul>` : '');
  const at = (f) => parseInt(f.id, 10);
  const rest = failures.filter((f) => !(at(f) >= 1 && at(f) <= list(u.steps).length)); // no step has this number, but it must be visible
  const never = Object.entries(WHAT_IFS).map(([k, text]) => [text, answer(u, k)]).filter(([, a]) => !a.failure);
  const stored = model('tables').map((t) => [t.id, Object.keys(LIFE).filter((k) => t.life?.[k] === u.id)]).filter(([, did]) => did.length);
  const facts = (rows) => `<dl class="uc-facts">${rows.map(([name, v]) => `<dt>${name}</dt><dd>${v}</dd>`).join('')}</dl>`;
  return `<div class="uc-cols"><div>${block('Steps, and what can go wrong', `<p class="uc-end"><b>Before</b> ${say(u.before)}</p><ol class="steps">${list(u.steps).map((s, i) => `<li><p>${say(s)}</p>${under(failures.filter((f) => at(f) === i + 1))}</li>`).join('')}</ol><p class="uc-end"><b>After</b> ${say(u.after)}</p>${rest.length ? `<h3>At any time</h3>${under(rest)}` : ''}`)}</div>
<div>${block('Cannot happen here', never.length ? facts(never.map(([text, a]) => [text, a.reason ? esc(a.reason) : '<span class="missing">No answer</span>'])) : '')}${block('Stored data', stored.length ? facts(stored.map(([id, did]) => [ref(id), did.map((k, i) => i ? DOES[k].toLowerCase() : DOES[k]).join(', ')])) : '')}${u.noEndpoint ? block('Why it has no endpoint', md(u.noEndpoint)) : ''}${more}</div></div>`;
}
const CONNECTED = [['requirements', 'Needed for'], ['screens', 'Screens'], ['endpoints', 'API'], ['threats', 'Threats']];
function connected(u) {
  const near = chain(u.id);
  const rows = [...CONNECTED.map(([type, name]) => [name, refs(near[type])]), ...(u.noFlow ? [['No sequence', `<span class="quiet">${say(u.noFlow)}</span>`]] : []), ['Tests', refs(near.tests) || '<span class="missing">No test</span>']].filter(([, v]) => v);
  return block('Connected to', `<dl class="uc-facts">${rows.map(([name, v]) => `<dt>${name}</dt><dd>${v}</dd>`).join('')}</dl>`);
}
function one(u) {
  const all = model('usecases'); const i = all.indexOf(u); const missing = open(u).length;
  const go = (x, text) => (x ? `<a class="button small" href="${caseHref(x.id)}" title="${esc(x.title)}">${text}</a>` : '');
  const flows = model('flows').filter((f) => f.usecase === u.id);
  return `<article class="uc-one" id="uc-one"><header><div><h2>${esc(u.title)} <span class="id">${esc(u.id)}</span></h2><p class="uc-sum">${nameOf(u.actor)}${list(u.others).length ? `, with ${u.others.map(nameOf).join(' and ')}` : ''}. ${plural(list(u.steps).length, 'step')}, ${plural(list(u.failures).length, 'failure')} handled.${missing ? ` <span class="missing">${plural(missing, '"What if?" question')} without an answer</span>` : ''}</p></div><p class="uc-go">${go(all[i - 1], 'Previous')}${go(all[i + 1], 'Next')}<a class="button small" href="${itemHref(u.id)}">Full page</a></p></header>
${fold('uc-flow', 'Sequence', 'Who sends what to whom', flows.map(sequenceDrawing).join(''))}${caseDetail(u, connected(u))}</article>`;
}

// ---------- all of them side by side ----------
// One question at a time: a table with a column for each question is wider than any screen.
export function whatIfs(all = model('usecases')) {
  return Object.entries(WHAT_IFS).map(([key, text]) => {
    const rows = all.map((u) => [u, answer(u, key)]);
    const [handled, never] = [rows.filter(([, a]) => a.failure).length, rows.filter(([, a]) => a.reason).length];
    const missing = rows.length - handled - never;
    const weight = ([, a]) => (a.failure ? 1 : a.reason ? 2 : 0); // what is missing comes first
    return fold(`p-w-${key}`, text, `${handled} handled, ${never} cannot happen${missing ? `, ${missing} without an answer` : ''}`, `<dl class="uc-answers">${rows.sort((x, y) => weight(x) - weight(y)).map(([u, a]) => `<dt><a href="${caseHref(u.id)}">${esc(u.title)}</a></dt><dd>${a.failure ? `<p>If ${say(String(a.failure.if ?? '').replace(/^./, (c) => c.toLowerCase()))}</p><p class="uc-then">${say(a.failure.then)}</p>` : a.reason ? `<span class="quiet">Cannot happen: ${esc(a.reason)}</span>` : '<span class="missing">No answer</span>'}</dd>`).join('')}</dl>`, { warn: missing > 0 });
  }).join('');
}
const caseOrReason = (v, name = '') => {
  if (S.items.has(v)) { const { title } = S.items.get(v); return `<a class="uc-link" href="${caseHref(v)}">${title === name ? '' : `${esc(title)} `}<small>${esc(v)}</small></a>`; }
  return na(v) ? `<span class="quiet">Not needed: ${esc(v.slice(5))}</span>` : '<span class="missing">Missing</span>';
};
export const accounts = () => (S.view.model.notes?.noAccounts ? empty(`This app has no accounts: ${esc(S.view.model.notes.noAccounts)}`) : `<ol class="uc-road">${Object.entries(ACCOUNT).map(([k, t]) => `<li><b>${t}</b>${caseOrReason(S.view.model.notes?.accounts?.[k], t)}</li>`).join('')}</ol>`);
export const lives = () => (model('tables').length ? table(['What we store', ...Object.values(LIFE)], model('tables').map((t) => [ref(t.id), ...Object.keys(LIFE).map((k) => caseOrReason(t.life?.[k]))]), 'uc-life') : '');

// ---------- the page ----------
// The checks over all use cases. Closed when they are complete, open when something is missing.
function complete() {
  const cases = model('usecases');
  const check = (id, title, what, values, body) => {
    const bad = values.filter((ok) => !ok).length;
    return values.length ? fold(id, title, `${values.length - bad} of ${values.length} ${what}`, body, { open: bad > 0, warn: bad > 0 }) : '';
  };
  const fine = (v) => S.items.has(v) || na(v);
  const { accounts: road, noAccounts } = S.view.model.notes ?? {};
  return block('Is anything missing?', (noAccounts ? accounts() : check('uc-c-road', 'From a new account to a deleted one', 'steps have a use case', Object.keys(ACCOUNT).map((k) => fine(road?.[k])), accounts()))
    + check('uc-c-life', 'The life of everything we store', 'answers: who makes, sees, changes and deletes it', model('tables').flatMap((t) => Object.keys(LIFE).map((k) => fine(t.life?.[k]))), lives())
    + check('uc-c-if', '"What if?" for every use case', 'questions have an answer', cases.flatMap((u) => Object.keys(WHAT_IFS).map((k) => !open(u).includes(k))), whatIfs()));
}
export function usecases(id) {
  const cases = model('usecases');
  const now = cases.find((u) => u.id === id) ?? cases[0];
  return page('Use cases', 'Who does what with the app. Click one to see its steps, and what happens when it goes wrong.', `<p class="page-acts">${prompt('add', 'Add a use case')}</p>${now ? caseMap(cases, now) + one(now) + complete() : notYet('usecases')}`);
}
