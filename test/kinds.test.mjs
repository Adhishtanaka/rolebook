// Each kind of data, call, host and attack has its own rules. One good app, and one broken thing at a time.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { checkModel, dataHints, linksOf } from '../scripts/model.mjs';
const read = (name) => JSON.parse(readFileSync(fileURLToPath(new URL(`../examples/${name}.model.json`, import.meta.url)), 'utf8'));
const wrong = (m) => checkModel(m).map((e) => `${e.id}: ${e.message}`);
const every = (m, section, ok) => m[section].filter(ok);

test('a good app of each kind passes, and an old one is not asked for the new facts', () => {
  for (const name of ['roombook', 'chat']) assert.deepEqual(wrong(read(name)), [], name);
  const old = read('roombook');
  for (const t of old.tables) delete t.store;
  for (const p of old.parts) for (const k of ['type', 'layers', 'runs', 'backup', 'holds', 'fewerLayers']) delete p[k];
  for (const e of old.endpoints) for (const k of ['style', 'part', 'takes', 'gives', 'through', 'usedBy']) delete e[k];
  for (const s of old.screens) { s.endpoints = [...new Set([...(s.endpoints ?? []), ...(s.actions ?? []).map((a) => a.calls)])].filter((x) => old.endpoints.some((e) => e.id === x)); delete s.actions; delete s.part; }
  for (const t of old.threats) for (const k of ['steps', 'stop', 'without']) delete t[k];
  assert.deepEqual(checkModel(old, undefined, 2), []);
  assert.ok(checkModel(old).length > 5);
});

test('each missing fact is found', () => {
  const missing = [];
  const drop = (app, section, ok, key) => {
    const m = read(app); const [x] = every(m, section, ok);
    assert.ok(x, `${app} has no ${section} for ${key}`);
    delete x[key];
    if (!wrong(m).some((line) => line.startsWith(`${x.id}:`))) missing.push(`${app} ${x.id} ${key}`);
  };
  const lists = (f) => f?.some((x) => x.max || lists(x.fields));
  drop('chat', 'tables', (t) => t.store === 'document', 'reads');
  drop('chat', 'tables', (t) => t.store === 'key-value', 'reads');
  drop('chat', 'parts', (p) => p.type === 'document', 'type');
  drop('chat', 'parts', (p) => p.backup, 'backup');
  drop('roombook', 'parts', (p) => p.layers, 'layers');
  for (const [style, keys] of Object.entries({ graphql: ['limits', 'batch', 'takes', 'gives'], rpc: ['timeout', 'retry'], websocket: ['signIn', 'lost', 'size'], event: ['twice', 'failed'] })) for (const k of keys) drop('chat', 'endpoints', (e) => e.style === style, k);
  drop('roombook', 'endpoints', (e) => e.style === 'webhook', 'proof');
  drop('roombook', 'endpoints', (e) => e.style === 'webhook', 'twice');
  for (const k of ['steps', 'stop', 'without']) drop('roombook', 'threats', (t) => t.severity === 'high', k);
  assert.deepEqual(missing, []);

  const change = (app, f, expected) => { const m = read(app); f(m); assert.match(wrong(m).join('\n'), expected); };
  for (const k of ['copies', 'memory', 'cpu', 'health', 'update']) change('chat', (m) => { delete m.parts.find((p) => p.runs?.on === 'kubernetes').runs[k]; }, new RegExp(k));
  const listIn = (m) => { const all = (f) => (f ?? []).flatMap((x) => [x, ...all(x.fields)]); return m.tables.flatMap((t) => all(t.fields)).find((f) => f.max); };
  change('chat', (m) => { delete listIn(m).max; }, /max/);
  change('chat', (m) => { m.screens.find((s) => s.actions?.length).actions[0].calls = 'API-NOTHING'; }, /API-NOTHING/);
  change('roombook', (m) => { delete m.screens[0].actions[0].sends.city; }, /needs "sends" for city/);
  change('roombook', (m) => { m.screens[0].actions[0].sends.color = 'City'; }, /sends "color"/);
  change('chat', (m) => { m.tables[0].store = 'magic'; }, /store/);
  change('roombook', (m) => { m.threats.find((t) => t.stop).stop.step = 99; }, /stop/);
});

test('an empty step of an attack does not break the page', () => {
  assert.deepEqual(linksOf({ type: 'threats', raw: { id: 'T', touches: ['A'], steps: [null, { from: 'attacker', to: 'B' }] } }), ['A', 'B']);
});

test('a web app shows its browser, another app says what it keeps on the device', () => {
  const has = (parts, text, v) => assert.match(checkModel({ parts }, [], v).map((e) => e.message).join('\n'), text);
  const app = { id: 'P-APP', title: 'App', kind: 'app', tech: 'Swift', runs: { on: 'device' } };
  const browser = (keeps) => ({ id: 'P-B', title: 'Browser', kind: 'browser', keeps, connects: [{ to: 'P-APP', how: 'opens' }] });
  const cookie = { in: 'cookie', name: 'session', what: 'Who is signed in', until: '30 days', rule: 'HttpOnly' };
  has([app], /needs a part of kind "browser".*"keeps"/);
  assert.deepEqual(checkModel({ parts: [app] }, [], 3), []); // a run that started before this rule
  assert.deepEqual(checkModel({ parts: [app, browser([cookie])] }, []), []);
  assert.deepEqual(checkModel({ parts: [app, browser('n/a: a page without cookies')] }, []), []);
  for (const place of ['keychain', 'settings', 'database', 'files']) assert.deepEqual(checkModel({ parts: [{ ...app, keeps: [{ in: place, name: 'x', what: 'y', until: 'z' }] }] }, []), [], place);
  has([app, browser(undefined)], /what is stored in the browser/);
  has([app, browser([{ ...cookie, rule: '' }])], /cookie "session" needs "rule"/);
  has([app, browser([{ ...cookie, in: 'keychain' }])], /needs "in": cookie, local/);
  has([{ ...app, keeps: [cookie] }], /needs "in": keychain/);
  assert.match(dataHints({ parts: [browser([{ in: 'local', name: 'token', what: 'Sign-in', until: 'x' }])] }).join(), /HttpOnly cookie/);
});
