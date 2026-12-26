import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';
import vm from 'node:vm';

const scripts = new URL('../scripts/', import.meta.url).href;
const ask = 'data:text/javascript,export const prompt = () => ""; export const openDock = () => {};';
register(`data:text/javascript,${encodeURIComponent(`export const resolve = (spec, context, next) => spec === '/ui/ask.mjs' ? { url: ${JSON.stringify(ask)}, shortCircuit: true } : next(spec.startsWith('/ui/') ? '${scripts}' + (spec === '/ui/model.mjs' ? 'model.mjs' : spec.slice(1)) : spec, context)`)}`);
globalThis.location = { search: '', hash: '' };
globalThis.addEventListener = () => {}; // design.mjs listens when it loads
const { S, approvedIn, files, use } = await import('../scripts/ui/store.mjs');
const { data, item, system } = await import('../scripts/ui/product.mjs');
const { STYLES, flatFields, wayOf } = await import('../scripts/model.mjs');
const { esc } = await import('../scripts/ui/text.mjs');
const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const example = (name) => JSON.parse(read(`examples/${name}.model.json`));
const load = (model) => use({ model, steps: [], problems: [], designs: {}, inEnv: [], kinds: ['web'] });
// Text without ids and marks: say() turns ids into links.
const has = (html, value, where) => { for (const bit of String(value).replace(/^n\/a: /, '').split(/\b[A-Z][A-Z0-9]*-[A-Z0-9-]+\b|[`*_[\]]/)) assert.ok(html.includes(esc(bit)), `${where}: "${bit}" is not on the page`); };
const clean = (html, where) => assert.doesNotMatch(html.replace(/<[^>]*>/g, (t) => t.replace(/title="[^"]*"/g, '')), /undefined|\[object|NaN/, where);

for (const name of ['roombook', 'chat']) {
  test(`${name}: every part and every call is complete`, () => {
    load(example(name));
    const m = S.view.model;
    for (const x of [...m.parts, ...m.endpoints]) { clean(item(x.id, ''), x.id); }
    for (const p of m.parts) {
      const html = item(p.id, '');
      for (const l of p.layers ?? []) for (const v of [l.title, l.does, l.fails].filter(Boolean)) has(html, v, p.id);
      if (p.fewerLayers) has(html, p.fewerLayers, p.id);
      for (const [k, v] of Object.entries(p.runs ?? {})) if (k !== 'on') has(html, v, p.id);
      for (const c of p.connects ?? []) if (c.ifDown) has(html, c.ifDown, p.id);
      for (const s of m.screens.filter((x) => x.part === p.id)) for (const a of s.actions) for (const v of [a.load ? '' : a.on, a.then, a.fails ?? '', ...Object.entries(a.sends ?? {}).flat()]) has(html, v, s.id);
    }
    for (const e of m.endpoints) {
      const html = item(e.id, '');
      for (const dto of [e.takes, e.gives]) {
        if (typeof dto === 'string') has(html, dto, e.id);
        else if (dto) for (const f of flatFields(dto.fields)) for (const v of [dto.name, f.name, f.type, f.rule ?? '']) has(html, v, e.id);
      }
      for (const x of e.errors ?? []) { has(html, x.code, e.id); has(html, x.when, e.id); }
      for (const k of Object.keys(STYLES[e.style]?.asks ?? {})) has(html, e[k], e.id);
      for (const l of wayOf(m, e)) has(html, l.does, e.id);
    }
    clean(data(), 'data');
    for (const t of m.tables) clean(item(t.id, ''), t.id);
    for (const s of m.screens) clean(item(s.id, ''), s.id);
  });
}

test('buttons are numbered, load actions are not', () => {
  load(example('roombook'));
  const html = item('P-WEB', '');
  assert.match(html, /data-sy-n="1" data-sy-on="Search"/);
  assert.match(html, /The page opens/);
  assert.doesNotMatch(html, /data-sy-on="The page opens"/);
});

test('an old project without the new fields looks fine', () => {
  for (const name of ['roombook', 'chat']) {
    const m = example(name);
    for (const p of m.parts) for (const k of ['layers', 'fewerLayers', 'runs', 'type', 'holds', 'backup']) delete p[k];
    for (const e of m.endpoints) for (const k of ['part', 'takes', 'gives', 'through', 'style', 'usedBy', ...Object.values(STYLES).flatMap((s) => Object.keys(s.asks))]) delete e[k];
    for (const s of m.screens) { delete s.part; delete s.actions; }
    for (const t of m.tables) { delete t.store; delete t.reads; }
    load(m);
    for (const x of [...m.parts, ...m.endpoints]) { clean(item(x.id, ''), x.id); }
    clean(system(), name); clean(data(), name);
    for (const x of [...m.parts, ...m.endpoints]) assert.ok(system().includes(`#/item/${x.id}"`), x.id);
  }
});

test('strange text is escaped', () => {
  const m = example('chat');
  const bad = '<img src=x onerror=1>';
  for (const p of m.parts) { p.title = bad; p.note = bad; p.tech = bad; for (const l of p.layers ?? []) Object.assign(l, { title: bad, does: bad, fails: bad }); if (p.runs) Object.assign(p.runs, { memory: bad, on: bad }); }
  for (const e of m.endpoints) Object.assign(e, { title: bad, path: bad, method: bad, who: bad, takes: { name: bad, fields: [{ name: bad, type: bad, rule: bad }] }, errors: [{ code: bad, when: bad }] });
  for (const s of m.screens) for (const a of s.actions) Object.assign(a, { on: bad, then: bad, fails: bad });
  for (const t of m.tables) for (const f of flatFields(t.fields)) t.fields[0].copyOf = `users.${bad}`;
  m.parts[0].id = `P"><img src=x>`;
  load(m);
  for (const x of [...m.parts, ...m.endpoints]) assert.doesNotMatch(item(x.id, ''), /<img/, x.id);
  assert.doesNotMatch(data() + item(bad, ''), /<img/);
});

test('fields inside fields are in the data picture, SQL stays SQL', () => {
  load(example('chat'));
  const html = data();
  for (const f of S.view.model.tables.flatMap((t) => flatFields(t.fields))) has(html, f.name, f.path);
  assert.match(html, /class="sy-in" style="--d:1">push_token/);
  assert.match(html, /max 10/);
  assert.match(html, /A copy of users\.name/);
  assert.match(html, /Collection/);
  load(example('roombook'));
  assert.doesNotMatch(data(), /sy-s-|sy-word|Collection/);
});

test('the prototype numbers only visible buttons, and only when our page asks', () => {
  const sent = []; const on = {}; const added = [];
  const el = (textContent, width = 50, menu = null) => ({ textContent, closest: () => menu, style: {}, getBoundingClientRect: () => ({ width, top: 10, left: 10, bottom: 30, right: 60 }) });
  const link = el('Search', 40, {}); link.getBoundingClientRect = () => ({ width: 40, top: 10, left: 500, bottom: 30, right: 540 });
  const inputs = [el(''), el('')];
  const buttons = [link, el('  Search \n'), el('Hidden', 0)];
  const body = { getAttribute: () => null };
  const node = () => ({ style: {}, textContent: '', append: (x) => added.push(x) });
  const parent = { postMessage: (m) => sent.push(JSON.parse(JSON.stringify(m))) };
  vm.runInNewContext(read('scripts/ui/only.mjs'), { parent, document: { body, documentElement: node(), currentScript: { dataset: { screen: 'A' }, remove() {} }, createElement: node, head: node(), querySelectorAll: (q) => (q === '[data-screen]' ? [] : q.includes('textarea') ? inputs : buttons), createTreeWalker: (l) => ({ currentNode: l, nextNode: () => !l.seen && (l.seen = true) }) }, location: { hash: '' }, addEventListener: (name, f) => { on[name] = f; }, setTimeout() {}, getComputedStyle: () => ({}), innerWidth: 800, innerHeight: 600, scrollX: 0, scrollY: 0, MutationObserver: class { observe() {} } });
  inputs[0].labels = [{ data: ' Check-in ' }]; inputs[0].getAttribute = () => null; inputs[1].getAttribute = (k) => (k === 'aria-label' ? 'City' : null);
  const data = { marks: [{ n: 1, text: 'search' }, { n: 2, text: 'Hidden' }, { n: 3, text: 'Not there' }, { n: 'a', text: 'Check-in', field: true }, { n: 'b', text: 'City', field: true }, { n: 'c', text: 'Search', field: true }], zoom: 2 };
  on.message({ source: {}, data });
  assert.equal(sent.length, 1);
  on.message({ source: parent, data });
  assert.deepEqual(sent.at(-1), { from: 'only', id: 'A', marks: [1, 'a', 'b'] });
  assert.ok(!added.some((x) => x.style.cssText?.includes('left:468px')), 'the number is on the button, not on the menu link with the same text');
});

test('the lists on the Process page lose no step and no way back', async () => {
  const { flowSteps } = await import('../scripts/ui/process.mjs');
  for (const f of Object.values(JSON.parse(read('data/flows.json')))) {
    const rows = flowSteps(f);
    const all = rows.flatMap((r) => [r.text, ...r.also]);
    assert.equal(all.length, f.nodes.length, f.title);
    for (const n of f.nodes) assert.ok(all.some((t) => n.text.endsWith(t)), n.text);
    const place = new Map(rows.map((r, i) => [r.id, i]));
    assert.equal(rows.flatMap((r) => r.back).length, f.edges.filter((e) => place.get(e.to) < place.get(e.from)).length, f.title);
  }
});

test('the prototype can only send the changes that our own script makes', async () => {
  const { cleanEdit, spread } = await import('../scripts/ui/design.mjs');
  // "Change all" also counts for what was changed before the box was ticked, and only for this part.
  const edits = [{ op: 'style', key: '#a', prop: 'color' }, { op: 'text', key: '#a' }, { op: 'style', key: '#b', prop: 'color' }]; const info = { key: '#a', similar: { selector: '.x', count: 3 } };
  spread(edits, info, true);
  assert.deepEqual(edits.map((e) => [e.similar, e.count]), [['.x', 3], [undefined, undefined], [undefined, undefined]]);
  spread(edits, info, false);
  assert.ok(!('similar' in edits[0]));
  assert.deepEqual(cleanEdit({ op: 'style', key: '#a', prop: 'color', after: 'red', similar: '*', count: 9 }), { op: 'style', key: '#a', prop: 'color', after: 'red' });
  for (const bad of [null, { op: 'note', after: 'Push the code' }, { op: 'style', prop: 'behavior' }, { op: 'text', after: { a: 1 } }, { op: 'text', after: 'x'.repeat(5001) }]) assert.equal(cleanEdit(bad), null);
});

test('a file of a review with asked changes can be opened, but is not called approved', () => {
  use({ model: {}, steps: [{ id: 'a', files_shown: ['x.md', 'y.md'] }, { id: 'b', files_approved: ['y.md'] }], problems: [], designs: {}, inEnv: [], kinds: ['web'] });
  assert.ok(files().has('x.md'));
  assert.equal(approvedIn('x.md'), undefined);
  assert.equal(approvedIn('y.md').id, 'b');
  assert.doesNotMatch(read('scripts/ui/code.mjs'), /files\(\)\.(has|get)/); // the labels of the Code page use approvedIn
});

test('boxes without a line stand below the connected ones, without overlap', async () => {
  const { layout } = await import('../scripts/ui/diagram.mjs');
  const box = (id) => ({ id, w: 100, h: 50 });
  const g = layout([box('x'), box('a'), box('y'), box('b'), box('z')], [{ from: 'a', to: 'b' }, { from: 'x', to: 'gone' }]);
  const at = Object.fromEntries(g.boxes.map((b) => [b.id, b]));
  assert.equal(g.boxes.length, 5);
  for (const id of ['x', 'y', 'z']) assert.ok(at[id].y >= Math.max(at.a.y, at.b.y) + 50, id);
  for (const p of g.boxes) {
    assert.ok(p.x + p.w <= g.width && p.y + p.h <= g.height);
    for (const q of g.boxes) assert.ok(p === q || p.x + p.w <= q.x || q.x + q.w <= p.x || p.y + p.h <= q.y || q.y + q.h <= p.y, `${p.id} ${q.id}`);
  }
  assert.equal(layout([box('a'), box('b')], []).boxes.length, 2);
});
