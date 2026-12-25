import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';

const scripts = new URL('../scripts/', import.meta.url).href;
const ask = 'data:text/javascript,export const prompt = () => "";';
register(`data:text/javascript,${encodeURIComponent(`export const resolve = (spec, context, next) => spec === '/ui/ask.mjs' ? { url: ${JSON.stringify(ask)}, shortCircuit: true } : next(spec.startsWith('/ui/') ? '${scripts}' + (spec === '/ui/model.mjs' ? 'model.mjs' : spec.slice(1)) : spec, context)`)}`);
globalThis.location = { search: '', hash: '' };
const { S, use } = await import('../scripts/ui/store.mjs');
const { accounts, caseDetail, lives, usecases, whatIfs } = await import('../scripts/ui/usecase.mjs');
const { WHAT_IFS } = await import('../scripts/model.mjs');
const { esc } = await import('../scripts/ui/text.mjs');
const example = () => JSON.parse(readFileSync(new URL('../examples/roombook.model.json', import.meta.url), 'utf8'));
const has = (html, text, where) => assert.ok(html.toLowerCase().includes(esc(text).toLowerCase()), `${where}: "${text}" is not on the page`);
const count = (html, text) => html.split(text).length - 1;

test('no detail of a use case is lost', () => {
  use({ model: example(), steps: [] });
  for (const u of S.view.model.usecases) {
    const html = usecases(u.id);
    for (const text of [u.title, u.before, u.after, ...u.steps, ...u.failures.flatMap((f) => [f.id, f.if, f.then])]) has(html, text, u.id);
    for (const [key, name] of Object.entries(WHAT_IFS)) { has(html, name, u.id); if (u.whatIf[key].startsWith('n/a: ')) has(html, u.whatIf[key].slice(5), u.id); }
    assert.equal(count(html, 'No answer'), 0, u.id);
  }
  assert.equal(count(whatIfs(), '<dt>'), S.view.model.usecases.length * 9);
  assert.equal(count(accounts(), '<li>'), 9);
  assert.equal(count(lives(), '<tr>'), S.view.model.tables.length + 1);
});

test('a missing answer, a failure without a step and strange text are visible and safe', () => {
  const m = example();
  const u = m.usecases[0];
  delete u.whatIf.twice;
  u.failures.push({ id: '99a', if: '<img src=x>', then: 'Nothing' });
  use({ model: m, steps: [] });
  assert.match(caseDetail(u), /At any time[\s\S]*99a/);
  assert.match(caseDetail(u), /Done twice<\/dt><dd><span class="missing">No answer/);
  assert.match(usecases(), /1 without an answer/);
  assert.doesNotMatch(usecases(u.id) + whatIfs() + usecases('<img src=x>'), /<img src=x/);
});
