import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';

const scripts = new URL('../scripts/', import.meta.url).href;
const ask = 'data:text/javascript,export const prompt = () => "";';
register(`data:text/javascript,${encodeURIComponent(`export const resolve = (spec, context, next) => spec === '/ui/ask.mjs' ? { url: ${JSON.stringify(ask)}, shortCircuit: true } : next(spec.startsWith('/ui/') ? '${scripts}' + (spec === '/ui/model.mjs' ? 'model.mjs' : spec.slice(1)) : spec, context)`)}`);
globalThis.location = { search: '', hash: '' };
const { use } = await import('../scripts/ui/store.mjs');
const { attackPath, riskRow } = await import('../scripts/ui/risk.mjs');
const { esc } = await import('../scripts/ui/text.mjs');
const example = (n) => JSON.parse(readFileSync(new URL(`../examples/${n}.model.json`, import.meta.url), 'utf8'));
// Ids become links and long text is wrapped, so only the words of the list are compared.
const words = (html) => html.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ');

test('every step, sent value, stop layer, result and test of an attack is on the page', () => {
  for (const name of ['roombook', 'chat']) {
    const m = example(name);
    use({ model: m, steps: [] });
    for (const t of m.threats) {
      const html = attackPath(t);
      assert.doesNotMatch(html, /undefined/, t.id);
      const tests = m.tests.filter((x) => x.covers.includes(t.id));
      for (const x of tests) assert.ok(html.includes(`>${x.id}</b>`), `${t.id}: ${x.id}`);
      if (!t.steps) { assert.match(html, /path-row/, t.id); continue; }
      const list = words(html.slice(html.indexOf('class="th-list"')));
      const layer = m.parts.find((p) => p.id === t.steps[t.stop.step - 1].to).layers.find((l) => l.id === t.stop.layer).title;
      for (const x of [...t.steps.flatMap((s) => [s.text, s.sends]), `Stopped here ${esc(layer)}`, t.without, t.defence].filter(Boolean)) assert.ok(list.includes(x.startsWith('Stopped') ? x : esc(x)), `${t.id}: ${x}`);
      assert.match(html, /class="sq-halt"/, t.id);
      assert.match(html, tests.some((x) => x.status === 'green') ? /Proven by a test/ : /Not proven yet/, t.id);
    }
  }
});

test('an old threat renders, strange text is escaped, and the first unproven high threat is open', () => {
  const bad = '<img src=x>';
  const old = { id: 'THR-OLD', title: bad, severity: 'high', attack: bad, defence: 'd', touches: [] };
  const odd = { ...old, id: 'THR-ODD', steps: [{ from: 'attacker', to: bad, text: bad, sends: bad }], stop: { step: 1, layer: bad }, without: bad };
  use({ model: { threats: [old, odd] }, steps: [] });
  const html = attackPath(old) + attackPath(odd) + attackPath({ ...odd, stop: undefined, without: undefined });
  assert.doesNotMatch(html, /<img|undefined/);
  assert.match(riskRow({ ...old, severity: `"><img src=x>` }, 'threats'), /class="risk l-none"/);
  assert.match(attackPath(old), /No test yet/);
  assert.match(riskRow(old, 'threats'), /<details [^>]*open/);
  assert.doesNotMatch(riskRow(odd, 'threats'), /<details [^>]*open/);
});
