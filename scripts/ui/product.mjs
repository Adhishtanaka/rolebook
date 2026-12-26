// Pages about the product itself: everything here is drawn from .factory/model.json.
import { STORES, STYLES, TYPES, flatFields, heldBy, isList } from '/ui/model.mjs';
import { drawing, label as makeLabel } from '/ui/diagram.mjs';
import { prompt } from '/ui/ask.mjs';
import { sequenceDrawing, stepsTable } from '/ui/sequence.mjs';
import { byRisk, counts, facts, riskMap, riskRow } from '/ui/risk.mjs';
import { esc } from '/ui/text.mjs';
import { endpointBody, partBody, placesOf, screenActions } from '/ui/system.mjs';
import { caseDetail, caseMap } from '/ui/usecase.mjs';
import { cveBlock } from '/ui/cve.mjs';
import { give } from '/ui/tools.mjs';
import { S, block, chain, empty, fileLink, fold, greenFor, itemHref, linked, list, mark, md, notYet, page, plural, ref, refs, role, say, table, testMark, wire } from '/ui/store.mjs';

const acts = (text, more = '') => `<p class="page-acts">${prompt('add', text)}${more}</p>`;
const model = (section) => list(S.view.model[section]);
const ids = (...sections) => sections.flatMap((s) => model(s).map((x) => x.id));
const PRIORITY = { must: 'Must have', should: 'Should have', later: 'Later' };
const na = (v) => typeof v === 'string' && v.startsWith('n/a: ');
const wide = (text, px = 7.4, pad = 26) => Math.round(String(text).length * px + pad);

// ---------- requirements ----------
const TRACE = ['usecases', 'screens', 'endpoints', 'tables', 'threats', 'tests'];
export function coverage() {
  const rows = model('requirements').map((r) => {
    const c = chain(r.id);
    return [`${ref(r.id)}<div class="quiet">${say(r.check ?? '')}</div>`, `<span class="pill p-${esc(r.priority)}">${PRIORITY[r.priority] ?? ''}</span>`,
      ...TRACE.map((t) => {
        if (c[t].length) return `<span class="ids">${refs(c[t], { title: false })}</span>`;
        const needed = r.priority === 'must' && model(t).length && (t === 'tests' || (r.kind === 'function' && t === 'usecases'));
        return needed ? '<span class="missing">Missing</span>' : '<span class="quiet">None</span>';
      })];
  });
  return rows.length ? table(['Requirement', 'Priority', ...TRACE.map((t) => TYPES[t].plural)], rows, 'matrix') : notYet('requirements');
}
export const map = () => page('Requirements', 'Each requirement, and everything that exists because of it. Read a row from left to right: from the need to the test that proves it.', acts('Add a requirement') + coverage());

// ---------- data ----------
const ROW = 25;
const HEAD = 34;
const storeOf = (t) => (Object.hasOwn(STORES, t.store ?? '') ? t.store : 'sql');
const word = (t) => STORES[storeOf(t)].one;
const depth = (f) => f.path.split('.').length - 1;
const pointed = (to) => { const at = to.indexOf('.'); return [to.slice(0, at), to.slice(at + 1)]; };
export function erDrawing(tables = model('tables'), name = 'ER diagram') {
  if (!tables.length) return '';
  const ids = new Set(tables.map((t) => t.id));
  const cut = (t) => (String(t).length > 24 ? `${t.slice(0, 23)}…` : t);
  const type = (f) => `${cut(f.type)}${isList(f) && Number.isInteger(f.max) ? `, max ${f.max}` : ''}`;
  const nodes = tables.map((t) => ({ id: t.id, raw: t, w: Math.max(wide(t.id, 9, storeOf(t) === 'sql' ? 30 : 110), ...flatFields(t.fields).map((f) => wide(f.name + type(f), 7, 74 + depth(f) * 14 + (f.copyOf ? 36 : 0)))), h: HEAD + flatFields(t.fields).length * ROW + 5 }));
  const middle = (id, path) => HEAD + (flatFields(S.items.get(id).raw.fields).findIndex((f) => f.path === path) + 0.5) * ROW;
  const edges = tables.flatMap((t) => flatFields(t.fields).filter((f) => f.ref && ids.has(pointed(f.ref)[0])).map((f) => {
    const [to, field] = pointed(f.ref);
    const single = f.unique || (f.pk && list(t.fields).filter((x) => x.pk).length === 1);
    return { from: to, to: t.id, fromY: middle(to, field), toY: middle(t.id, f.path), optional: f.null, single, title: `One ${to} has ${single ? 'at most one' : 'many'} ${t.id} (${f.path})` };
  }));
  const row = (f) => `<li class="${f.pk ? 'pk' : ''}" title="${esc([f.note, f.values && `Values: ${f.values.join(', ')}`].filter(Boolean).join('. '))}"><i>${f.pk ? 'PK' : f.ref ? 'FK' : f.unique ? 'UQ' : ''}</i><span${depth(f) ? ` class="sy-in" style="--d:${depth(f)}"` : ''}>${esc(f.name)}${f.null ? '<em>?</em>' : ''}${f.personal ? '<u title="Personal data">P</u>' : ''}${f.copyOf ? `<span class="sy-copy" title="A copy of ${esc(f.copyOf)}">copy</span>` : ''}</span><small>${esc(type(f))}</small></li>`;
  return drawing(name, nodes, edges, ({ raw }) => `<div class="entity${storeOf(raw) === 'sql' ? '' : ` sy-s-${storeOf(raw)}`}"><a href="${itemHref(raw.id)}">${esc(raw.id)}${storeOf(raw) === 'sql' ? '' : `<span class="sy-word">${word(raw)}</span>`}</a><ul>${flatFields(raw.fields).map(row).join('')}</ul></div>`, { ends: 'crow', gapX: 84 });
}
const onlySql = (tables = model('tables')) => tables.every((t) => storeOf(t) === 'sql');
const erKey = (tables) => `<p class="key"><span><i>PK</i> ${onlySql(tables) ? 'primary key' : 'key'}</span><span><i>FK</i> points to another ${onlySql(tables) ? 'table' : 'one'}</span><span><i>UQ</i> unique</span><span><em>?</em> may be empty</span><span><u>P</u> personal data</span>${tables.some((t) => flatFields(t.fields).some((f) => f.copyOf)) ? '<span><span class="sy-copy">copy</span> the same value is kept in another place too</span>' : ''}<span>One bar: one. Fork: many. Circle: zero or one.</span></p>`;
const rulesTable = () => {
  const sql = onlySql();
  const reads = model('tables').some((t) => list(t.reads).length);
  return table([sql ? 'Table' : 'Name', 'What it is for', sql ? 'Rules in the database' : 'Rules', 'Indexes', ...(reads ? ['Read in one go'] : [])], model('tables').map((t) => [`${ref(t.id)}${sql ? '' : `<div class="quiet">${word(t)}</div>`}`, say(t.purpose ?? ''), lines(t.rules), lines(t.indexes, true), ...(reads ? [lines(t.reads)] : [])]));
};
export const data = () => page('Data', onlySql() ? 'The tables, how they connect, and the rules that the database itself enforces.' : 'What the app stores, how it connects, and the rules for it.', acts(onlySql() ? 'Add a table or field' : 'Add stored data or a field') + (model('tables').length
  ? erDrawing() + erKey(model('tables')) + block('Rules and indexes', rulesTable())
  : S.view.model.notes?.noTables ? empty(`This app has no tables: ${esc(S.view.model.notes.noTables)}`) : notYet('tables')));
const lines = (v, code) => (list(v).length ? `<ul class="plain">${v.map((x) => `<li>${code ? `<code>${esc(x)}</code>` : say(x)}</li>`).join('')}</ul>` : '<span class="quiet">None</span>');

// ---------- states ----------
export function stateDrawing(d) {
  const nodes = [{ id: ' start', start: true, w: 18, h: 18 }, ...list(d.states).map((s) => ({ id: s.name, s, w: Math.max(92, wide(s.name, 7.8, 34)), h: 40 }))];
  const edges = [...[d.start].flat().map((to) => ({ from: ' start', to })), ...list(d.moves).map((m) => ({ from: m.from, to: m.to, label: makeLabel(m.on, 24), title: `${m.who}: ${m.on}` }))];
  return drawing(d.title, nodes, edges, (b) => (b.start ? '<div class="dot"></div>' : `<div class="state ${b.s.end ? 'end' : ''}" title="${esc(b.s.meaning ?? '')}">${esc(b.id)}</div>`));
}
const moves = (d) => table(['From', 'To', 'When', 'Who or what does it'], list(d.moves).map((m) => [`<code>${esc(m.from)}</code>`, `<code>${esc(m.to)}</code>`, say(m.on), esc(m.who)]));
export const states = () => page('States', 'Every status in the database, how it changes, and who changes it. A move that is not here must be impossible in the code.', acts('Add a state') + (model('states').length
  ? model('states').map((d) => block(`<a href="${itemHref(d.id)}">${esc(d.title)}</a>`, stateDrawing(d) + moves(d), `<span>${ref(d.table)} <code>${esc(d.field ?? 'status')}</code></span>`)).join('') + '<p class="key"><span>Filled dot: start.</span><span>Double border: end, nothing can change after it.</span></p>'
  : notYet('states')));

// ---------- system ----------
const KIND = { person: 'Person', browser: 'Browser of the user', app: 'Our program', store: 'Storage', job: 'Background job', outside: 'Outside service' };
export function systemDrawing(parts = model('parts')) {
  if (!parts.length) return '';
  const ids = new Set(parts.map((p) => p.id));
  // A browser has no language of ours: its box says what is stored in it.
  const under = (p) => p.tech ?? (p.kind === 'browser' ? placesOf(p).join(', ') : '');
  const nodes = parts.map((p) => ({ id: p.id, raw: p, w: Math.max(128, wide(p.title, 7.6, 30), Math.min(210, wide(under(p), 6.4, 22))), h: 38 + makeLabel(under(p), 26).lines.length * 18 }));
  const edges = parts.flatMap((p) => list(p.connects).filter((c) => ids.has(c.to)).map((c) => ({ from: p.id, to: c.to, label: makeLabel(c.how, 20), title: c.ifDown ? `If it is down: ${c.ifDown}` : c.how })));
  return drawing('Architecture', nodes, edges, ({ raw }) => `<a class="part k-${esc(raw.kind)}" href="${itemHref(raw.id)}"><b>${esc(raw.title)}</b><small>${esc(under(raw) || KIND[raw.kind] || '')}</small></a>`, { gapX: 36 });
}
// A project from before browsers were a part of their own.
const noBrowser = () => (list(S.view.kinds).includes('web') && !model('parts').some((p) => p.kind === 'browser') ? `<p class="quiet">The browser is not in this picture yet. ${give('Add the browser as a part of kind "browser" to the system: who uses it, which app it opens, and everything that is stored in it (cookies, localStorage, sessionStorage, IndexedDB, cache), with what it is for and until when.', 'Ask Claude to add it')}</p>` : '');
export const languages = () => table(['Part', 'Language or product', 'What it is', 'What it does', ''], model('parts').filter((p) => p.kind !== 'person').map((p) => [ref(p.id), p.tech ? `<b>${esc(p.tech)}</b>` : '<span class="quiet">Not ours</span>', KIND[p.kind] ?? '', say(p.note ?? ''), `<button type="button" class="button small" data-prompt="change" data-about="${esc(p.id)}">Change or remove</button>`]));
export const ifDown = () => table(['When this fails', 'It hurts', 'What the app does'], model('parts').flatMap((p) => list(p.connects).filter((c) => c.ifDown).map((c) => [ref(c.to), ref(p.id), say(c.ifDown)])));
export const api = () => table(['Call', 'What it does', 'Who may call it', 'Errors', 'Tables'], model('endpoints').map((e) => [`<a class="call" href="${itemHref(e.id)}"><b class="v-${esc(e.method)}">${esc(e.method)}</b> ${esc(e.path)}</a>`, esc(e.title ?? ''), say(e.who), list(e.errors).map((x) => `<code title="${esc(x.when)}">${esc(x.code)}</code>`).join(' '), refs(e.tables, { title: false })]));
export const system = () => page('System and API', 'The parts of the app, how they talk, and what happens when one of them stops. Click a part or a call to open its page.', acts('Add a part') + (model('parts').length
  ? systemDrawing() + noBrowser() + block('Languages and products', languages()) + block('When something is down', ifDown()) + (model('endpoints').length ? block('API', api()) : '') : notYet('parts')));
// ---------- screens ----------
export function screenFlow() {
  const nodes = model('screens').map((s) => ({ id: s.id, w: Math.max(130, wide(s.title, 7.6, 30)), h: 52 }));
  const edges = model('screens').flatMap((s) => list(s.goesTo).map((g) => ({ from: s.id, to: g.to, label: g.on ? makeLabel(g.on, 20) : undefined })));
  return edges.length ? drawing('Screen flow', nodes, edges, (b) => `<a class="part k-screen" href="${itemHref(b.id)}"><b>${esc(S.items.get(b.id).title)}</b><small>${esc(b.id)}</small></a>`) : '';
}
const shown = (v) => (na(v) ? `<span class="quiet">Cannot happen: ${esc(v.slice(5))}</span>` : v ? say(v) : '<span class="missing">Missing</span>');
export const screenStates = (screens = model('screens')) => table(['Screen', 'While loading', 'When empty', 'On an error', 'Use cases'], screens.map((s) => [ref(s.id), shown(s.shows?.loading), shown(s.shows?.empty), shown(s.shows?.error), refs(s.usecases, { title: false })]));

// ---------- threats and tests ----------
const RISK = { high: 'High', medium: 'Medium', low: 'Low' };
const threatTable = () => table(['Threat', 'Risk', 'The attack', 'Our defence', 'Attacks', 'Proof'], ['high', 'medium', 'low'].flatMap((x) => model('threats').filter((t) => t.severity === x)).map((t) => [
  `${ref(t.id)}${t.stride ? `<div class="quiet">${esc(t.stride)}</div>` : ''}`, `<span class="pill risk-${esc(t.severity)}">${RISK[t.severity]}</span>`, say(t.attack), say(t.defence), refs(t.touches, { title: false }),
  greenFor(t.id) ? '<span class="pill t-green">Test passes</span>' : t.severity === 'high' ? '<span class="missing">No passing test</span>' : '<span class="quiet">No test</span>']), 'matrix');
export const threats = () => page('Threats', 'How somebody could attack the app, what stops them, and the test that proves it.', acts('Add a threat') + (model('threats').length ? `${counts([[model('threats').filter((t) => t.severity === 'high' && !greenFor(t.id)).length, 'very bad and not proven', 'high'], [model('threats').filter((t) => t.severity !== 'high' && !greenFor(t.id)).length, 'less bad, not proven', 'medium'], [model('threats').filter((t) => greenFor(t.id)).length, 'stopped, proven by a test', 'ok']])}<div class="risk-top">${riskMap()}<p class="key"><span>Up: it hurts more.</span><span>Right: it is easier to do.</span><span>${mark('done', '')} Stopped, a test proves it</span><span>${mark('you', '')} Not proven yet</span></p></div>`
  + cveBlock() + block('Each attack', byRisk(model('threats')).map((t) => riskRow(t, 'threats')).join('')) + fold('p-personal', 'Personal data we keep', '', personal()) + fold('p-table', 'All threats as a table', '', threatTable()) : notYet('threats') + cveBlock()));
export const personal = () => {
  const rows = model('tables').map((t) => [t, list(t.fields).filter((f) => f.personal)]).filter(([, f]) => f.length);
  return rows.length ? table(['Table', 'Fields', 'Rules'], rows.map(([t, f]) => [ref(t.id), f.map((x) => `<code>${esc(x.name)}</code>`).join(' '), lines(t.rules)])) : model('tables').length ? empty('No field is marked as personal data.') : '';
};
export const testTable = (tests = model('tests')) => table(['Test', 'Result', 'Proves', 'File'], tests.map((t) => [ref(t.id), testMark(t), refs(t.covers, { title: false }), t.file ? fileLink(t.file) : '']), 'matrix');
export function tests() {
  const kinds = [...new Set(model('tests').map((t) => t.type))];
  return page('Tests', 'What each test proves. A must-have requirement or a high threat without a passing test blocks the review.', acts('Add a test') + (kinds.length ? kinds.map((k) => {
    const all = model('tests').filter((t) => t.type === k);
    const good = all.filter((t) => t.status === 'green').length;
    return block(esc(k[0].toUpperCase() + k.slice(1)), testTable(all), `<span class="quiet">${good} of ${all.length} pass</span>`);
  }).join('') : notYet('tests')));
}
export const bugRows = () => byRisk(model('issues').filter((b) => b.status !== 'closed')).map((b) => riskRow(b, 'issues')).join('');
export const bugs = () => (model('issues').length ? table(['Bug', 'Severity', 'Status', 'What happened', 'Touches'], model('issues').map((b) => [ref(b.id), esc(b.severity ?? ''), esc(b.status ?? ''), say(b.note ?? ''), refs(b.covers, { title: false })])) : '');

// ---------- secrets and settings ----------
export const settingTable = () => {
  const inEnv = (s) => (S.view.inEnv.includes(s.name) ? mark('done', '') + ' Set in .env' : '<span class="quiet">Not in .env</span>');
  const [secret, normal] = [model('settings').filter((s) => s.secret), model('settings').filter((s) => !s.secret)];
  const name = (s) => `<a class="path" href="${itemHref(s.id)}">${esc(s.name)}</a><div class="quiet">${say(s.purpose)}</div>`;
  const env = (s, k) => (s.environments?.[k] ? say(s.environments[k]) : '<span class="quiet">Not written</span>');
  return block('Secrets', secret.length ? table(['Name', 'Kept in', 'Who can read it', 'Looked after by', 'Used by', 'How to change it'], secret.map((s) => [name(s), say(s.where), say(s.readers), say(s.owner), refs(s.usedBy, { title: false }), say(s.rotate)]), 'matrix') : empty(S.view.model.notes?.noSecrets ? esc(S.view.model.notes.noSecrets) : 'No secret is listed yet.'))
    + (normal.length ? block('Normal settings', table(['Name', 'Used by'], normal.map((s) => [name(s), refs(s.usedBy, { title: false })]), 'matrix')) : '')
    + block('In each environment', table(['Name', 'Local', 'Staging', 'Production', 'On this computer'], model('settings').map((s) => [`<span class="path">${esc(s.name)}</span>${s.secret ? ' <span class="pill risk-high">Secret</span>' : ''}`, env(s, 'local'), env(s, 'staging'), env(s, 'production'), inEnv(s)]), 'matrix'));
};
export const settings = () => page('Secrets and settings', 'Every key and setting of the app: where it is kept, who can read it, and how to change it. Only names are here.',
  `<section class="notice"><b>Never type a secret value on this page or in the chat</b><p>You put the value in the secret manager yourself, or in the file .env on your computer. The app reads it from there when it starts. If a value was ever in Git or in a log, turn it off and make a new one: deleting the line is not enough.</p></section>${acts('Add a secret or setting')}${model('settings').length ? settingTable() : notYet('settings')}`);

// ---------- one item ----------
const DETAIL = {
  flows: (f) => block('Diagram', sequenceDrawing(f) + fold('sq-t-item', 'Steps as a table', '', stepsTable(f))),
  policies: (p) => block('Policy', `<dl class="facts">${[['State', esc(p.status ?? '')], ['Link', /^https?:\/\//i.test(p.url ?? '') ? `<a href="${esc(p.url)}" target="_blank" rel="noopener noreferrer">${esc(p.url)}</a>` : ''], ['Note', say(p.note)], ['Applies to', refs(p.covers)]].filter(([, v]) => v).map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>`),
  requirements: (r) => block('How we test it', md(r.check)),
  actors: (a) => block('Use cases', caseMap(model('usecases').filter((u) => u.actor === a.id || list(u.others).includes(a.id)))),
  usecases: caseDetail,
  tables: (t) => {
    const near = model('tables').filter((x) => x.id === t.id || S.near.get(t.id).has(x.id));
    const sql = storeOf(t) === 'sql';
    const inside = model('parts').filter((p) => p.kind === 'store' && heldBy(S.view.model, p).some((x) => x.id === t.id));
    const to = (path) => `<a href="${itemHref(pointed(path)[0])}">${esc(path)}</a>`;
    return (inside.length ? block('Kept in', refs(inside.map((p) => p.id))) : '') + block('Fields', table(['Field', 'Type', 'Key', 'Points to', 'May be empty', 'Values', 'Note'], flatFields(t.fields).map((f) => [`<span class="sy-in" style="--d:${depth(f)}"><code>${esc(f.name)}</code></span>${f.personal ? ' <span class="pill">Personal</span>' : ''}`, `<code>${esc(f.type)}</code>${isList(f) && f.max !== undefined ? ` <span class="quiet">max ${esc(f.max)}</span>` : ''}`, f.pk ? 'Primary' : f.unique ? 'Unique' : '', f.ref ? to(f.ref) : '', f.null ? 'Yes' : 'No', list(f.values).map((v) => `<code>${esc(v)}</code>`).join(' '), `${f.copyOf ? `<span class="sy-copy">copy</span> of ${to(f.copyOf)}. ` : ''}${say(f.note ?? '')}`])))
      + (list(t.reads).length ? block('Read in one go', lines(t.reads)) : '') + block(sql ? 'Rules in the database' : 'Rules', lines(t.rules)) + block('Indexes', lines(t.indexes, true)) + block('When it is deleted', t.onDelete ? `<p>${say(t.onDelete)}</p>` : '') + (near.length > 1 ? block(`${STORES[storeOf(t)].many} around it`, erDrawing(near, `${STORES[storeOf(t)].many} around ${t.id}`) + erKey(near)) : '');
  },
  states: (d) => block('Diagram', stateDrawing(d)) + block('Moves', moves(d)),
  parts: (p) => `<p class="lead">${KIND[p.kind] ?? ''}${p.tech ? `, <b>${esc(p.tech)}</b>` : ''}${p.note ? `. ${say(p.note)}` : ''}</p>` + partBody(p) + block('Around it', systemDrawing(model('parts').filter((x) => x.id === p.id || S.near.get(p.id).has(x.id)))),
  endpoints: (e) => `<p class="call big"><b class="v-${esc(e.method)}">${esc(e.method)}</b> ${esc(e.path)}</p>` + endpointBody(e),
  screens: (s) => block('Buttons and calls', screenActions(s)) + block('What the user sees', `<dl class="facts"><dt>While loading</dt><dd>${shown(s.shows?.loading)}</dd><dt>When empty</dt><dd>${shown(s.shows?.empty)}</dd><dt>On an error</dt><dd>${shown(s.shows?.error)}</dd></dl>`) + (list(s.goesTo).length ? block('Goes to', table(['Screen', 'When'], s.goesTo.map((g) => [ref(g.to), say(g.on ?? '')]))) : ''),
  threats: (t) => facts(t, 'threats'),
  settings: (s) => block('Where and who', `<dl class="facts">${[['Name in the code', `<code>${esc(s.name)}</code>`], ['Secret', s.secret ? 'Yes. The value is never in Git, on this page or in the chat' : 'No'], ['Kept in', say(s.where ?? '')], ['Who can read it', say(s.readers ?? '')], ['Looked after by', say(s.owner ?? '')], ['Used by', refs(s.usedBy)], ['How to change it', say(s.rotate ?? '')], ...Object.entries(s.environments ?? {}).map(([k, v]) => [words(k), say(v)])].filter(([, v]) => v).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join('')}</dl>`),
  tests: () => '', slices: () => '', issues: (b) => facts(b, 'issues'),
};
const DRAWN = new Set(['onDelete', 'usecase', 'paths', 'topic', 'url', 'note', 'id', 'title', 'name', 'file', 'links', 'covers', 'status', 'priority', 'severity', 'kind', 'type', 'check', 'actor', 'others', 'reqs', 'before', 'after', 'steps', 'stop', 'without', 'failures', 'whatIf', 'noEndpoint', 'purpose', 'fields', 'rules', 'indexes', 'table', 'field', 'start', 'states', 'moves', 'connects', 'method', 'path', 'who', 'errors', 'usecases', 'tables', 'endpoints', 'shows', 'goesTo', 'attack', 'defence', 'touches', 'stride', 'tech', 'secret', 'usedBy', 'owner', 'where', 'readers', 'rotate', 'environments', 'life', 'impact', 'likelihood', 'affected', 'cause', 'fix', 'part', 'takes', 'gives', 'through', 'style', 'actions', 'layers', 'fewerLayers', 'runs', 'holds', 'keeps', 'backup', 'store', 'reads', 'stop', 'without', ...Object.values(STYLES).flatMap((x) => Object.keys(x.asks))]);
const words = (key) => key.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase());

export function item(id, talk) {
  const it = S.items.get(id);
  if (!it) return page('Not found', '', empty(`There is no item "${esc(id)}" in the project. It may have been renamed. <a href="#/">Go to the inbox</a>`));
  const { raw, type } = it;
  const more = Object.entries(raw).filter(([k, v]) => !DRAWN.has(k) && v !== null && v !== '').map(([k, v]) => block(words(k), typeof v === 'string' ? md(v) : `<pre tabindex="0"><code>${esc(JSON.stringify(v, null, 2))}</code></pre>`)).join('');
  const { to, from } = linked(id);
  const group = (ids) => Object.keys(TYPES).map((t) => [t, ids.filter((x) => S.items.get(x).type === t)]).filter(([, x]) => x.length).map(([t, x]) => `<h4>${x.length === 1 ? TYPES[t].label : TYPES[t].plural}</h4><ul class="plain">${x.map((i) => `<li>${ref(i)}</li>`).join('')}</ul>`).join('');
  const wrong = S.view.problems.filter((p) => p.id === id);
  const state = type === 'tests' ? testMark(raw) : raw.priority ? `<span class="pill p-${esc(raw.priority)}">${PRIORITY[raw.priority]}</span>` : type === 'threats' ? `<span class="pill risk-${esc(raw.severity)}">${RISK[raw.severity]} risk</span>${raw.stride ? ` <span class="quiet">${esc(raw.stride)}</span>` : ''}` : ['slices', 'issues'].includes(type) && raw.status ? `${raw.severity ? `<span class="pill">${esc(raw.severity)}</span> ` : ''}<span class="pill">${esc(raw.status)}</span>` : '';
  const side = `<h3>Looked after by</h3><p>${role(TYPES[type].role, { name: true })}</p>${raw.file ? `<h3>Written in</h3><p>${fileLink(raw.file)}</p>` : ''}${to.length ? `<h3>Points to</h3>${group(to)}` : ''}${from.length ? `<h3>Used by</h3>${group(from)}` : ''}${to.length + from.length ? '' : '<p class="missing">Not linked to anything</p>'}`;
  const below = ['parts', 'endpoints'].includes(type);
  return `<header class="page-head item-head"><p class="where"><a href="${HOME[type]}">${type === 'tables' ? STORES[storeOf(raw)].many : TYPES[type].plural}</a></p><h1>${esc(it.title)} <span class="id">${esc(id)}</span></h1><p class="under">${state}${raw.purpose ? ` <span>${say(raw.purpose)}</span>` : ''}${type === 'issues' ? (raw.status === 'closed' ? '' : prompt('fix', 'Ask Claude to fix it')) : prompt('change', 'Change or remove')}</p></header>
${wrong.length ? `<div class="notice bad"><b>${plural(wrong.length, 'problem')} to fix</b><ul>${wrong.map((p) => `<li>${esc(p.message)}</li>`).join('')}</ul></div>` : ''}
${['actors', 'parts', 'settings', 'threats', 'issues', 'flows', 'policies'].includes(type) ? '' : wire(chain(id), type === 'states' ? 'tables' : type)}
<div class="with-side${below ? ' side-below' : ''}"><div>${DETAIL[type](raw)}${more}${talk}</div><aside>${below ? fold('p-links', 'All links', plural(to.length + from.length, 'item'), side) : side}</aside></div>`;
}
export const HOME = { requirements: '#/map', actors: '#/usecases', usecases: '#/usecases', tables: '#/data', states: '#/states', parts: '#/system', endpoints: '#/system', screens: '#/screens', threats: '#/threats', tests: '#/tests', slices: '#/board/slices', issues: '#/bugs', settings: '#/settings', flows: '#/sequences', policies: '#/policies' };
