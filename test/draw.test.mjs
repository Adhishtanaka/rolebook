import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import vm from 'node:vm';
import { checkReview } from '../scripts/core.mjs';
import { PARTS, draw, notDrawn, weak } from '../scripts/draw.mjs';

const root = join(import.meta.dirname, '..');
const read = (f) => readFileSync(join(root, f), 'utf8');
const example = JSON.parse(read('examples/roombook.ui.json'));
const model = JSON.parse(read('examples/roombook.model.json'));
const one = (...parts) => draw({ screens: { A: parts } });

test('The example draws every screen and state of the model, with ids that are used once', () => {
  const { html, errors } = draw(example);
  assert.deepEqual(errors, []);
  assert.deepEqual(notDrawn(example, model), []);
  const ids = [...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.includes('SCR-ROOM@error/1/2/0'), 'an id is a place in the JSON');
  assert.match(html, /Hill house/);
  assert.doesNotMatch(html, /\{\w+\}<\//);
});

test('The guide shows a right example and names every part', () => {
  const guide = read('skills/factory/references/screens.md');
  const spec = JSON.parse(/```json\n([\s\S]+?)```/.exec(guide)[1]);
  assert.match(draw(spec).errors.join(), /^SCR-SEARCH.*go leads to nothing: SCR-ROOM$/, 'only the screen that the short example leaves out');
  for (const name of Object.keys(PARTS)) assert.ok(guide.includes(`\`${name}\``), name);
});

test('Search and Pages belong to the rows of a list, and shapes are only shapes', () => {
  const data = { d: [{ n: 'a' }, { n: 'b' }] };
  const { html, errors } = draw({ data, screens: { A: [{ Search: 'Find', of: 'd' }, { List: [{ Each: 'd', show: '{n}' }] }, { Table: ['n'], each: 'd', cells: ['{n}'] }, { Pages: 1, of: 'd' }] } });
  assert.deepEqual(errors, []);
  assert.equal(html.match(/ data-row="d"/g).length, 4);
  assert.equal(html.match(/<li>/g).length, 2, 'each row is its own item');
  new vm.Script(/<script>([\s\S]*)<\/script>/.exec(html)[1]);
  assert.match(one({ Search: 'Find', of: 'none' }).errors.join(), /needs "of"/);
  const shape = (...s) => one({ Picture: 'x', shapes: [s] });
  assert.match(shape('path', 'M0 0 L9 9', 'ink', 4).html, /<path d="M0 0 L9 9" fill="none" stroke="var\(--ink\)" stroke-width="4"/);
  for (const s of [['script', 'x', 'ink'], ['path', 'M0 0"><script>', 'ink'], ['rect', 0, 0, 5, 'ink'], ['circle', 1, 1, 1, 'url(x)'], ['toString', 'ink']]) assert.match(shape(...s).errors.join(), /is not right/, String(s));
});

test('A weak drawing is told what to make better', () => {
  assert.deepEqual(weak(example), []);
  const bad = weak({ data: { d: [{ n: 'a' }] }, screens: { A: [{ Each: 'd', show: { Picture: '{n}' } }, { Button: 'Submit' }] } }).join('\n');
  for (const say of [/look is not changed/, /only "Submit"/, /no shapes/, /A shows "d" without Search/]) assert.match(bad, say);
});

test('Text cannot become code', () => {
  const evil = '"><script>x</script>';
  const { html } = draw({ title: evil, nav: [[evil, 'A']], data: { d: [{ n: evil }] }, screens: { A: [evil, { Field: evil, value: evil, error: evil, options: [evil] }, { Each: 'd', show: { Picture: '{n}' } }, { Table: [evil], rows: [[evil]] }] } });
  assert.equal(html.split('<script>').length, 2);
  for (const css of [{ color: 'red;}</style>' }, { 'a}b': 'red' }]) {
    assert.match(one({ Text: 'x', css }).errors.join(), /not a plain CSS rule/);
    assert.match(draw({ vars: { ink: 'red}</style><script>' }, style: { Button: css }, screens: { A: ['x'] } }).errors.join(), /not a plain CSS rule/);
  }
});

test('Mistakes are found, with the place', () => {
  const says = (parts, text) => assert.match(one(...parts).errors.join('\n'), text);
  says([{ Row: ['x', { Buton: 'Go' }] }], /^A\/0\/1: unknown part "Buton"/);
  says([{ Button: 'Go', go: 'SCR-NO' }], /go leads to nothing: SCR-NO/);
  says([{ Button: 'Go', go: 'A/error' }], /go leads to nothing/);
  says([{ Button: 'Go', open: 'sure' }], /open leads to no Dialog/);
  says([{ Text: 'x', size: 3 }], /Text has no "size"/);
  says([{ Each: 'rooms', show: 'x' }], /data has no list "rooms"/);
  says([{ Table: ['a', 'b'], rows: [['1']] }], /row 0 needs 2 cells/);
  says([{ Same: '' }], /only for a state/);
  says([null], /a part must be/);
  assert.match(draw({ data: { d: [{ a: 1 }] }, screens: { A: [{ Each: 'd', show: '{b}' }] } }).errors.join(), /\{b\} has no value/);
  assert.match(draw({ parts: { Loop: { Row: [{ Loop: '' }] } }, screens: { A: [{ Loop: '' }] } }).errors.join(), /without end/);
  for (const nothing of [null, [], {}, { screens: {} }]) assert.match(draw(nothing).errors.join(), /screens is missing/);
});

test('draw keeps a file made by hand, show prints one item, and a review needs the right drawing', () => {
  const dir = mkdtempSync(join(tmpdir(), 'draw-'));
  const run = (...args) => spawnSync(process.execPath, [join(root, 'scripts/factory.mjs'), ...args], { cwd: dir, encoding: 'utf8' });
  execFileSync(process.execPath, [join(root, 'scripts/factory.mjs'), 'init', 'new', 'RoomBook'], { cwd: dir });
  writeFileSync(join(dir, '.factory/model.json'), JSON.stringify(model));
  mkdirSync(join(dir, 'docs/ui'), { recursive: true });
  const [json, html] = [join(dir, 'docs/ui/prototype.json'), join(dir, 'docs/ui/prototype.html')];
  assert.match(run('draw').stderr, /There is no/);
  writeFileSync(json, JSON.stringify(example)); writeFileSync(html, '<p>by hand</p>');
  assert.match(run('draw').stderr, /written by hand/);
  assert.equal(readFileSync(html, 'utf8'), '<p>by hand</p>');

  writeFileSync(join(dir, 'p2.json'), JSON.stringify(example));
  assert.match(run('draw', 'p2.json').stdout, /Drawn: p2\.html, 8 screens/);
  const errors = (files) => checkReview(dir, { id: '001-new', track: 'new', steps: {} }, { status: 'decided', checklist: [], helps: [], lead: 'UX' }, { files }).filter((e) => e.includes('p2'));
  assert.deepEqual(errors(['p2.json', 'p2.html']), []);
  assert.match(errors(['p2.html']).join(), /add p2\.json/);
  writeFileSync(join(dir, 'p2.json'), JSON.stringify({ ...example, title: 'New' }));
  assert.match(errors(['p2.json', 'p2.html']).join(), /is not the drawing of/);
  writeFileSync(join(dir, 'p2.json'), '{"screens":{"A":[{"Nope":""}]}}');
  const before = readFileSync(join(dir, 'p2.html'), 'utf8');
  assert.match(run('draw', 'p2.json').stderr, /unknown part/);
  assert.equal(readFileSync(join(dir, 'p2.html'), 'utf8'), before);
  assert.ok(existsSync(html));

  assert.match(run('show', 'UC-6').stdout, /"id":"UC-6"[\s\S]+Linked:[\s\S]+API-CANCEL {2}/);
  assert.match(run('show', 'usecases').stdout, /UC-6 {2}Cancel a booking/);
  assert.match(run('show', 'UC-99').stderr, /not in model\.json/);
});
