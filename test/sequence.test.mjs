import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';
import { fileURLToPath } from 'node:url';
import { checkModel, diffModels } from '../scripts/model.mjs';

// The page imports '/ui/name.mjs', as the server gives it. Here the same names are read from the disk.
// ask.mjs needs a document, so only its button is stood in for.
const scripts = new URL('../scripts/', import.meta.url).href;
const ask = 'data:text/javascript,export const prompt = () => "";';
register(`data:text/javascript,${encodeURIComponent(`export const resolve = (spec, context, next) => spec === '/ui/ask.mjs' ? { url: ${JSON.stringify(ask)}, shortCircuit: true } : next(spec.startsWith('/ui/') ? '${scripts}' + (spec === '/ui/model.mjs' ? 'model.mjs' : spec.slice(1)) : spec, context);`)}`);
globalThis.location = { search: '', hash: '' };
const { S, use } = await import('../scripts/ui/store.mjs');
const { sequenceDrawing, sequenceLayout, sequencesPage } = await import('../scripts/ui/sequence.mjs');

const example = () => JSON.parse(readFileSync(fileURLToPath(new URL('../examples/roombook.model.json', import.meta.url)), 'utf8'));
const errors = (change, ready) => { const m = example(); change(m); return checkModel(m, ready).map((e) => `${e.id}: ${e.message}`).join('\n'); };

test('the example has no problems', () => assert.equal(errors(() => {}), ''));

test('each wrong sequence, policy and screen kind is found', () => {
  const cases = [
    [(m) => { m.flows[0].usecase = 'API-BOOK'; }, /SEQ-1: usecase is missing/],
    [(m) => { m.flows[0].steps.length = 1; }, /SEQ-1: needs at least 2 steps/],
    [(m) => { delete m.flows[0].steps[0].text; }, /each step needs from, to and text/],
    [(m) => { m.flows[0].steps[0].from = 'bookings'; }, /"bookings" must be an actor or a system part/],
    [(m) => { m.flows[0].steps[0].from = 'P-NONE'; }, /links to "P-NONE"/],
    [(m) => { m.flows[0].steps[1].to = 'P-DB'; }, /"P-WEB" and "P-DB" are not connected/],
    [(m) => { m.flows[0].paths[0].id = '9z'; }, /path "9z" is not a failure of UC-1/],
    [(m) => { m.flows[0].paths[0].after = 99; }, /needs "after"/],
    [(m) => { delete m.flows[0].paths[0].title; }, /each path needs id, title and steps/],
    [(m) => { m.flows[0].paths[1].id = '1b'; }, /there twice/],
    [(m) => { delete m.usecases.find((u) => u.id === 'UC-8').noFlow; }, /UC-8: no sequence/],
    [(m) => { m.policies[0].kind = 'law'; }, /kind must be app, service or rule/],
    [(m) => { m.policies[0].topic = 'ads'; }, /topic must be one of/],
    [(m) => { m.policies[0].status = 'done'; }, /status must be/],
    [(m) => { m.policies[5].url = 'javascript:alert(1)'; }, /url must start with http/],
    [(m) => { m.policies[0].url = 'http://roombook.example/privacy'; }, /"Privacy policy" is not ready/],
    [(m) => { m.policies.at(-1).covers = []; }, /a rule needs/],
    [(m) => { delete m.policies.at(-1).note; }, /a rule needs/],
    [(m) => { m.screens[0].kind = 'watch'; }, /kind must be one of web/],
  ];
  for (const [change, expected] of cases) assert.match(errors(change), expected);
  assert.equal(errors((m) => { m.policies = m.policies.filter((p) => p.topic !== 'cookies'); m.notes.policies = { cookies: 'n/a: no cookie is set' }; }), '');
  assert.equal(errors((m) => { m.flows = []; m.policies = []; }, ['usecases']), '', 'not due yet');
});

test('a product with no screens or no API says why, and is not asked for them', () => {
  for (const [section, note] of [['screens', 'noScreens'], ['endpoints', 'noEndpoints']]) {
    const bare = (m) => { m[section] = []; for (const f of m.flows) for (const s of [...f.steps, ...f.paths.flatMap((p) => p.steps)]) delete s.ref; };
    const about = new RegExp(section === 'screens' ? 'no screen (yet|shows)' : 'no endpoint (yet|serves)');
    const only = (change) => errors(change, [section]).split('\n').filter((l) => about.test(l));
    assert.ok(only(bare).length > 1);
    assert.deepEqual(only((m) => { bare(m); m.notes[note] = 'This product has none'; }), []);
  }
});

test('changed steps of a sequence are not mixed up', () => {
  const [a, b] = [example(), example()];
  const steps = b.flows[0].steps;
  steps.push({ ...steps[0], text: 'Gives new dates' });
  assert.deepEqual(diffModels(a, b)[0].fields, [{ path: 'steps', before: [], after: [steps.at(-1)] }]);
  steps.pop(); [steps[0], steps[1]] = [steps[1], steps[0]];
  assert.equal(diffModels(a, b)[0].fields.length, 1, 'a new order is a change');
});

const hit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const long = 'A very long sentence about https://roombook.example/v1/bookings/0123456789abcdef0123456789abcdef/cancel and THEWORDWITHOUTANYSPACESATALLTHATNEVERSTOPSGOING and more words to fill many lines of text';
const nasty = {
  id: 'SEQ-9', title: '<b>"nasty"</b>', usecase: 'UC-2',
  steps: [...Array(30)].map((_, i) => ({ from: ['P-WEB', 'P-LB', 'P-API', 'A-WORKER'][i % 4], to: ['P-LB', 'P-API', 'P-API', 'A-WORKER', 'P-WEB'][i % 5], text: i % 3 ? long : '<script>x</script>', back: i % 2 === 1, ref: 'API-BOOK' })),
  paths: [{ id: '4a', title: long, after: 30, ends: true, steps: [{ from: 'P-API', to: 'P-API', text: long }] }, { id: '3a', title: '<img src=x>', after: 1, steps: [{ from: 'P-LB', to: 'P-WEB', text: long }] }],
};

// Attacks: values that are sent, and the sign where a defence stops them.
const attacks = ['roombook', 'chat'].flatMap((n) => JSON.parse(readFileSync(new URL(`../examples/${n}.model.json`, import.meta.url), 'utf8')).threats)
  .filter((a) => a.steps).map((a) => ({ id: a.id, steps: a.steps, stop: { step: a.stop.step, name: a.stop.layer } }));
const hard = { id: 'ATK', steps: [{ from: 'attacker', to: 'P-API', text: long, sends: long }, { from: 'P-API', to: 'P-API', text: 'x', sends: long }, { from: 'P-API', to: 'attacker', text: 'No', back: true }] };

test('no text or box of a drawing covers another', () => {
  use({ model: example() });
  for (const flow of [...S.view.model.flows, nasty, ...attacks, ...[1, 2, 3].map((step) => ({ ...hard, stop: { step, name: long } }))]) {
    const g = sequenceLayout(flow);
    const boxes = [...g.heads, ...g.rows.map((r) => r.box), ...g.frames.flatMap((f) => [f.title, ...(f.stop ? [f.stop] : [])]), ...(g.halt ? [g.halt] : [])];
    assert.equal(!!g.halt, !!flow.stop, flow.id);
    boxes.forEach((a, i) => {
      assert.ok(a.x >= 0 && a.y >= 0 && a.x + a.w <= g.width && a.y + a.h <= g.height, `${flow.id}: inside the drawing ${JSON.stringify(a)}`);
      for (const b of boxes.slice(i + 1)) assert.ok(!hit(a, b), `${flow.id}: ${JSON.stringify(a)} covers ${JSON.stringify(b)}`);
    });
    // no arrow goes through a text
    for (const r of g.rows.filter((x) => !x.self)) for (const o of [...g.rows.map((x) => ({ n: x.n, box: x.box })), ...(g.halt ? [{ n: 'stop', box: g.halt }] : [])]) assert.ok(!hit(o.box, { x: Math.min(r.x1, r.x2), y: r.line - 1, w: Math.abs(r.x2 - r.x1), h: 2 }), `${flow.id}: line of ${r.n} crosses the text of ${o.n}`);
  }
});

test('text in a drawing and on the page is escaped', () => {
  use({ model: { ...example(), flows: [nasty] }, steps: [] });
  for (const html of [sequenceDrawing(nasty), sequencesPage(), sequencesPage('SEQ-9')]) assert.doesNotMatch(html, /<script|<img src=x|<b>"nasty/);
  assert.match(sequenceDrawing(nasty), /data-zoom="0".*data-w="\d+" data-h="\d+"/s);
  assert.doesNotMatch(sequencesPage('<img src=x>'), /<img/);
});
