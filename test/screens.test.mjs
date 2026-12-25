import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';

const ROOT = join(import.meta.dirname, '..');
const read = (file) => readFileSync(join(ROOT, file), 'utf8');
// Browser modules import '/ui/...'. Only the pure helpers are used here, so the imports are replaced by stubs.
const stubs = 'const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", \'"\': "&quot;" })[c]); const list = (v) => (Array.isArray(v) ? v : []); const S = { process: null, view: { kinds: [], app: "Corner <Cut>" }, items: new Map([["UC-1", { type: "usecases", title: "Book a visit" }]]) };';
const ui = await import(`data:text/javascript,${encodeURIComponent(stubs + read('scripts/ui/screens.mjs').replace(/^import .*$/gm, ''))}`);
const looks = JSON.parse(read('data/looks.json'));

test('each screen gets the frame of its kind', () => {
  assert.equal(ui.kindOf({ kind: 'cli' }, ['web']), 'cli');
  assert.equal(ui.kindOf({}, ['desktop', 'web']), 'desktop');
  assert.equal(ui.kindOf({}, ['api', 'mobile']), 'mobile');
  assert.equal(ui.kindOf({ kind: 'toString' }, []), 'web');
  assert.ok(ui.apiOnly([], ['api']));
  assert.ok(!ui.apiOnly([], ['api', 'web']));
  assert.ok(!ui.apiOnly([{}], ['api']));
  for (const kind of ['web', 'desktop', 'mobile', 'cli']) assert.match(ui.frame(kind, { w: 100, h: 100, k: 0.5 }), new RegExp(`sn-f-${kind}.*sandbox="allow-scripts"`, 's'));
  assert.doesNotMatch(ui.frame('web', { title: '<img>', w: 1, h: 1, k: 1 }), /<img>/);
});

test('every look is readable, also with any main color', () => {
  assert.equal(new Set(looks.map((l) => l.id)).size, looks.length);
  for (const kind of ['web', 'desktop', 'mobile', 'cli']) assert.ok(looks.some((l) => l.kinds.includes(kind)), kind);
  for (const { id, vars: v } of looks) {
    for (const [a, b] of [['ink', 'ground'], ['ink', 'panel'], ['soft', 'ground'], ['soft', 'panel'], ['accentInk', 'accent']]) assert.ok(ui.contrast(v[a], v[b]) >= 4.5, `${id}: ${a} on ${b}`);
  }
  for (let n = 0; n < 0xffffff; n += 0x050507) { const c = `#${n.toString(16).padStart(6, '0')}`; assert.ok(ui.contrast(c, ui.inkOn(c)) >= 4.5, c); }
});

test('a sample sits inside a label, and takes only a real color', () => {
  for (const look of looks) assert.doesNotMatch(ui.sample(look), /<(div|p|button|input|h\d|ul|li)\b/);
  assert.match(ui.sample(looks[0], '#ffee00'), /--lk-accent:#ffee00;--lk-accentInk:#000000/);
  assert.doesNotMatch(ui.sample(looks[0], 'red;} body{display:none'), /display:none/);
});

// only.mjs runs in the prototype. A small fake page is enough to see what it opens, hides and reports.
function run(screens, id) {
  const sent = [];
  const el = (name, hidden = false) => {
    const attrs = new Map(name ? [['data-screen', name]] : []);
    const self = { id: '', hidden, parentElement: null, getAttribute: (k) => attrs.get(k) ?? null, setAttribute: (k, v) => attrs.set(k, v), removeAttribute: (k) => attrs.delete(k), contains: (x) => x === self, attrs };
    return self;
  };
  const body = el();
  const all = screens.map(([name, hidden]) => Object.assign(el(name, hidden), { parentElement: body }));
  const css = { textContent: '' };
  const document = { body, currentScript: { dataset: { screen: id }, remove() {} }, createElement: () => css, head: { append() {} }, querySelectorAll: () => all };
  vm.runInNewContext(read('scripts/ui/only.mjs'), { document, parent: { postMessage: (m) => sent.push({ ...m }) }, location: { hash: '' }, addEventListener() {}, setTimeout, getComputedStyle: () => ({ display: 'block' }), MutationObserver: class { observe() {} } });
  return { all, sent, css: css.textContent };
}

test('one screen is shown, also when the prototype hides it', () => {
  const { all, sent, css } = run([['A', false], ['B', true]], 'B');
  assert.deepEqual(all.map((x) => x.hidden), [true, false]);
  assert.deepEqual(sent, [{ from: 'only', id: 'B', found: true }]);
  assert.match(css, /data-rb-only/);
});

test('a screen that is not drawn is reported, and nothing is hidden', () => {
  const { all, sent } = run([['A', false]], 'Z');
  assert.equal(all[0].hidden, false);
  assert.deepEqual(sent, [{ from: 'only', id: 'Z', found: false }]);
});

test('the pictures of the looks use the words of the project', () => {
  for (const look of looks) {
    const html = ui.sample(look);
    assert.doesNotMatch(html, /RoomBook|Find a room|Lake view|Hill house|undefined/, look.id);
    assert.match(html, /Corner &lt;Cut&gt;.*Book a visit.*First thing/s, look.id);
  }
});

test('pointing at a drawing only fades its lines: the drawing keeps its size and color', () => {
  const [, name] = /svg\.classList\.toggle\('([\w-]+)', on\)/.exec(read('scripts/ui/app.mjs'));
  const css = readdirSync(join(ROOT, 'scripts/ui')).filter((f) => f.endsWith('.css')).map((f) => read(`scripts/ui/${f}`)).join('\n');
  const used = [...css.matchAll(new RegExp(`\\.${name}\\b([^{,]*)[{,]`, 'g'))].map((m) => m[1].trim());
  assert.ok(used.length);
  for (const rest of used) assert.match(rest, /^(\[data-a\]|\.wire)/);
});
