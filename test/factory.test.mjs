// The rules that must never break: order, never-skip, honest reviews, approval only from the page, and page safety.
import assert from 'node:assert/strict';
import { execFile, execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, test } from 'node:test';
import { readySections, SLICE_CHECKS, activeRun, checkReview, guarded, load, parseDiff, save, stepsOf } from '../scripts/core.mjs';
import { checkModel, diffModels } from '../scripts/model.mjs';
import { addRecord, isWhole, readChain } from '../scripts/chain.mjs';

const ROOT = join(import.meta.dirname, '..');
const CLI = join(ROOT, 'scripts/factory.mjs');
const env = { ...process.env, FACTORY_NO_OPEN: '1' };
const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
const example = () => JSON.parse(readFileSync(join(ROOT, 'examples/roombook.model.json'), 'utf8'));
const dirs = [];

function project() {
  const dir = mkdtempSync(join(tmpdir(), 'factory-'));
  dirs.push(dir);
  return dir;
}
const put = (dir, file, value) => { const p = join(dir, file); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, typeof value === 'string' ? value : JSON.stringify(value)); };
const cli = (dir, ...args) => new Promise((done) => { execFile(process.execPath, [CLI, ...args], { cwd: dir, env }, (err, out, bad) => done({ code: err?.code ?? 0, out: out + bad })); });
const local = (dir) => JSON.parse(readFileSync(join(dir, '.factory/local.json'), 'utf8'));
// fetch cannot change the Host header, so this uses http directly.
function call(dir, method, path, body, headers = {}) {
  const { port, token } = local(dir);
  return new Promise((done, bad) => {
    const req = request({ host: '127.0.0.1', port, method, path, headers: { 'x-factory-token': token, origin: `http://127.0.0.1:${port}`, ...headers } }, (res) => {
      let text = '';
      res.on('data', (c) => { text += c; });
      res.on('end', () => done({ status: res.statusCode, headers: res.headers, text, json: () => JSON.parse(text) }));
    });
    req.on('error', bad); req.end(body && JSON.stringify(body));
  });
}
async function openGate(dir, step, kind) {
  const child = spawn(process.execPath, [CLI, 'gate', step, kind], { cwd: dir, env });
  let out = '';
  for (const s of [child.stdout, child.stderr]) s.on('data', (c) => { out += c; });
  const done = new Promise((r) => { child.on('exit', (code) => r({ code, out })); });
  for (let i = 0; i < 100 && !out.includes('http://') && child.exitCode === null; i++) await wait(100);
  assert.match(out, /http:\/\/127/, out);
  const { view } = (await call(dir, 'GET', '/state')).json();
  return { done, child, view, send: (body) => call(dir, 'POST', '/submit', { gateId: view.gate.id, ...body }) };
}
function setSteps(dir, until, patch = {}) {
  const state = load(dir);
  const run = activeRun(state);
  for (const s of stepsOf(run)) { if (s.id === until) break; run.steps[s.id] = { status: 'approved', size: 'full' }; }
  Object.assign(run.steps, patch);
  save(dir, state);
}
const sizesFor = (dir) => stepsOf(activeRun(load(dir))).filter((s) => s.id !== 'size').map((s) => ({ step: s.id, size: 'full', reason: 'test' }));
const review = (dir, id, extra) => {
  const s = stepsOf(activeRun(load(dir))).find((x) => x.id === id);
  return { summary: 'Ready', files: ['docs/problem.md'], checks: s.checklist.map((item) => ({ item, ok: true, proof: 'seen' })), accepted: { ok: true, proof: 'seen' }, notTested: [],
    logic: [{ title: 'Goal', before: 'Nothing', after: 'One page', why: 'First version' }], roles: [s.lead, ...s.helps].map((role) => ({ role, ok: true, note: 'Read it' })), ...extra };
};

after(async () => {
  for (const dir of dirs) {
    if (existsSync(join(dir, '.factory/local.json'))) await call(dir, 'POST', '/quit').catch(() => {});
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a whole step: sizes, decide, review with changes, approve', async () => {
  const dir = project();
  assert.equal((await cli(dir, 'init', 'new', 'App')).code, 0);
  put(dir, '.factory/001-new/size.decide.json', { summary: 'Small', sizes: sizesFor(dir) });
  assert.match((await cli(dir, 'gate', 'size', 'decide')).out, /kinds is missing/);
  put(dir, '.factory/001-new/size.decide.json', { summary: 'Small', kinds: ['web'], sizes: sizesFor(dir) });
  let g = await openGate(dir, 'size', 'decide');
  const sizes = Object.fromEntries(sizesFor(dir).map((r) => [r.step, 'full']));
  const refused = await g.send({ kinds: ['web'], sizes: { ...sizes, data: 'skip' } });
  assert.equal(refused.status, 422); assert.match(refused.text, /cannot be skipped/);
  assert.equal((await g.send({ sizes: { ...sizes, incident: 'skip' } })).status, 422, 'kinds are chosen too');
  assert.equal((await g.send({ kinds: ['mobile', 'cli'], sizes: { ...sizes, incident: 'skip' } })).status, 200);
  assert.deepEqual(load(dir).runs[0].kinds, ['mobile', 'cli']);
  assert.equal((await g.done).code, 0);
  assert.equal(load(dir).runs[0].steps.incident.status, 'skipped');

  put(dir, '.factory/001-new/problem.decide.json', { summary: 'x', questions: [{ id: 'a', type: 'one', question: 'Who?', who: 'Product manager', why: 'y', options: [{ label: 'A', detail: 'a' }, { label: 'B', detail: 'b' }] }] });
  g = await openGate(dir, 'problem', 'decide');
  assert.equal((await g.send({ answers: {} })).status, 422);
  assert.equal((await g.send({ answers: { a: { chosen: ['not an option'] } } })).status, 422);
  assert.equal((await g.send({ answers: { a: { chosen: ['A'], other: 'and more' } } })).status, 200);
  assert.match((await g.done).out, /-> A; and more/);

  put(dir, '.factory/001-new/problem.review.json', review(dir, 'problem'));
  assert.match((await cli(dir, 'gate', 'problem', 'review')).out, /file is missing/);
  put(dir, 'docs/problem.md', '# Problem');
  g = await openGate(dir, 'problem', 'review');
  assert.equal((await call(dir, 'GET', '/file?path=docs/problem.md')).text, '# Problem');
  assert.equal((await g.send({ action: 'changes', comment: '' })).status, 422);
  assert.equal((await g.send({ action: 'changes', comment: 'Shorter' })).status, 200);
  assert.match((await g.done).out, /CHANGES REQUESTED: Shorter/);
  assert.equal((await call(dir, 'GET', '/file?path=docs/problem.md')).status, 200); // still open while Claude works on the changes
  g = await openGate(dir, 'problem', 'review');
  assert.equal((await g.send({ gateId: 'old', action: 'approve' })).status, 422);
  assert.equal((await g.send({ action: 'approve' })).status, 200);
  await g.done;
  assert.equal(load(dir).runs[0].steps.problem.status, 'approved');
  const kinds = (await call(dir, 'GET', '/state')).json().view.events.map((e) => e.kind);
  assert.deepEqual(kinds, ['started', 'asked', 'decided', 'asked', 'decided', 'asked', 'changes', 'asked', 'approved']);
});

test('order is fixed, and a failed check needs a reason', async () => {
  const dir = project();
  await cli(dir, 'init', 'new', 'App');
  assert.match((await cli(dir, 'gate', 'data', 'decide')).out, /"size" comes first/);
  setSteps(dir, 'problem', { problem: { status: 'decided', size: 'full' } });
  put(dir, 'docs/problem.md', 'x');
  const input = review(dir, 'problem'); input.checks[0].ok = false;
  put(dir, '.factory/001-new/problem.review.json', input);
  const g = await openGate(dir, 'problem', 'review');
  assert.match((await g.send({ action: 'approve' })).text, /Write why/);
  assert.equal((await g.send({ action: 'approve', comment: 'ok for now' })).status, 200);
  await g.done;
});

test('the review is refused while the model has gaps', async () => {
  const dir = project();
  await cli(dir, 'init', 'new', 'App');
  setSteps(dir, 'requirements', { requirements: { status: 'decided', size: 'full' } });
  put(dir, 'docs/problem.md', 'x');
  put(dir, '.factory/001-new/requirements.review.json', review(dir, 'requirements'));
  assert.match((await cli(dir, 'gate', 'requirements', 'review')).out, /model\.json is missing/);
  put(dir, '.factory/model.json', { requirements: [{ id: 'REQ-1', title: 'Search', kind: 'function', priority: 'must' }] });
  assert.match((await cli(dir, 'gate', 'requirements', 'review')).out, /REQ-1: has no check/);
});

test('reopen marks later steps, and comments get an answer', async () => {
  const dir = project();
  await cli(dir, 'init', 'new', 'App');
  setSteps(dir, 'api', { build: { status: 'decided', size: 'full', slices_done: ['one'] } });
  assert.match((await cli(dir, 'reopen', 'use-cases', 'New rule')).out, /data, design, build/);
  const { steps } = load(dir).runs[0];
  assert.deepEqual([steps['use-cases'].status, steps.data.status, steps.build.status, steps.problem.status], ['changes', 'recheck', 'recheck', 'approved']);
  await cli(dir, 'open');
  assert.equal((await call(dir, 'POST', '/comment', { ref: 'bookings', text: 'Why text?' })).status, 422);
  assert.equal((await call(dir, 'POST', '/comment', { ref: 'bookings', ask: 'ask', text: 'Why text?' })).status, 200);
  assert.match((await cli(dir, 'status')).out, /C1 \[question\] on bookings: Why text\?/);
  assert.equal((await cli(dir, 'reply', 'C1', 'Because')).code, 0);
  assert.doesNotMatch((await cli(dir, 'status')).out, /C1/);
});

test('page safety', async () => {
  const dir = project();
  await cli(dir, 'init', 'new', 'App');
  setSteps(dir, 'problem', { problem: { status: 'approved', size: 'full', files_approved: ['docs/problem.md', 'docs/link.md', '.env', 'docs/p.html'] } });
  put(dir, 'docs/problem.md', 'x'); put(dir, 'docs/secret.md', 'no'); put(dir, '.env', 'KEY=1'); put(dir, 'docs/p.html', '<b>hi</b>');
  symlinkSync('/etc/hosts', join(dir, 'docs/link.md'));
  await cli(dir, 'open');
  const status = async (...a) => (await call(dir, ...a)).status;
  assert.equal(await status('GET', '/state', null, { 'x-factory-token': 'wrong' }), 403);
  assert.equal(await status('GET', '/state', null, { host: 'evil.example' }), 403);
  assert.equal(await status('POST', '/comment', { ref: 'a', text: 'b' }, { origin: 'http://evil.example' }), 403);
  assert.equal(await status('POST', '/submit', { gateId: 'x', action: 'approve' }), 422);
  assert.equal(await status('GET', '/file?path=docs/problem.md'), 200);
  for (const p of ['docs/secret.md', '../../etc/hosts', '.env', 'docs/link.md', '.factory/state.json']) assert.equal(await status('GET', `/file?path=${encodeURIComponent(p)}`), 404, p);
  assert.match((await call(dir, 'GET', '/file?path=docs/p.html&frame')).headers['content-security-policy'], /^sandbox allow-scripts; default-src 'none'/);
  // The Design page adds its script only to its own view of the prototype.
  const frame = async (q) => (await call(dir, 'GET', `/file?path=docs/p.html&frame${q}`));
  assert.equal((await frame('')).text, '<b>hi</b>');
  // A prototype can read its own address. Its key opens only that prototype.
  const key = (await call(dir, 'GET', '/state')).json().view.frames['docs/p.html'];
  const withKey = (m, path) => status(m, path, null, { 'x-factory-token': key });
  assert.equal(await withKey('GET', '/file?path=docs/p.html&frame'), 200);
  for (const path of ['/state', '/', '/file?path=docs/p.html', '/file?path=docs/problem.md&frame', '/file?path=docs/other.html&frame']) assert.equal(await withKey('GET', path), 403, path);
  assert.equal(await withKey('POST', '/quit'), 403);
  const edit = await frame('&edit');
  assert.match(edit.text, /^<b>hi<\/b><script data-v="[0-9a-f]{64}">/);
  assert.equal(edit.text.split('</script>').length, 2);
  assert.match(edit.headers['content-security-policy'], /^sandbox allow-scripts; default-src 'none'/);
  const edits = [{ label: 'Button "Book"', what: 'Background: #111 to #222', target: '#a > button', prop: 'background-color', screen: 'SCR-ROOM', secretField: 'x' }];
  assert.equal(await status('POST', '/comment', { ref: 'docs/p.html', ask: 'design', text: 'Calm', edits, file: 'docs/p.html' }), 200);
  assert.equal(await status('POST', '/comment', { ref: 'docs/p.html', ask: 'idea', text: 'Calm' }), 422); // only old history has it
  const { out } = await cli(dir, 'status');
  assert.match(out, /\[design change by hand\] on docs\/p\.html: Calm\n    1\. Button "Book" on SCR-ROOM: Background: #111 to #222  \[#a > button, background-color\]\n    File: docs\/p\.html/);
  // Files that the user adds to a request.
  const local = JSON.parse(readFileSync(join(dir, '.factory/local.json')));
  const base = `http://127.0.0.1:${local.port}`;
  const send = async (name, body, origin = base) => { const r = await fetch(`${base}/upload?name=${encodeURIComponent(name)}`, { method: 'POST', headers: { 'x-factory-token': local.token, origin }, body }); return { status: r.status, ...(await r.json()) }; };
  const shot = await send('../../my shot.png', 'png');
  assert.match(shot.path, /^\.factory\/attachments\/[0-9a-f]{8}-[\w.-]*my-shot\.png$/);
  assert.equal(readFileSync(join(dir, '.factory/attachments/.gitignore'), 'utf8'), '*\n');
  assert.equal(await status('GET', `/file?path=${encodeURIComponent(shot.path)}`), 200);
  assert.equal(await status('GET', `/file?path=${encodeURIComponent('.factory/attachments/../state.json')}`), 404);
  assert.equal((await send('page.html', 'x')).status, 422);
  assert.equal((await send('log.txt', `key=${'sk_live_'}abcdefgh12`)).status, 422);
  assert.equal((await send('a.png', 'x', 'http://evil.example')).status, 403);
  assert.equal(await status('POST', '/comment', { ref: 'usecases', ask: 'any', text: 'Late check-out', page: 'Use cases', file: 'docs/use-cases.md', about: ['docs/p.html'], attached: [shot.path, '/etc/passwd'] }), 200);
  const asked = (await cli(dir, 'status')).out;
  assert.match(asked, /Late check-out\n    Sent from the page: Use cases\n    File: docs\/use-cases\.md\n    Also about: docs\/p\.html\n    Attached, read these first: \.factory\/attachments\/\S+my-shot\.png\n/);
  assert.equal(await status('GET', '/guide?name=s4'), 200);
  assert.equal(await status('GET', `/guide?name=${encodeURIComponent('../README')}`), 404);
  assert.equal((await call(dir, 'GET', '/process')).json().phases.length, 29);
});

test('the model check finds each kind of gap', () => {
  assert.deepEqual(checkModel(example()), []);
  const broken = (change, expected) => { const m = example(); change(m); assert.match(checkModel(m).map((e) => `${e.id}: ${e.message}`).join('\n'), expected); };
  broken((m) => { m.tables.find((t) => t.id === 'bookings').fields.find((f) => f.ref).ref = 'nothing.id'; }, /bookings: links to "nothing"/);
  broken((m) => { m.tables.find((t) => t.id === 'bookings').fields.find((f) => f.name === 'total_cents').type = 'float'; }, /never store money/);
  broken((m) => { delete m.usecases[0].whatIf.twice; }, /no answer for "Done twice"/);
  broken((m) => { m.states[0].moves = m.states[0].moves.filter((x) => x.to !== 'expired'); }, /"expired" can never be reached/);
  broken((m) => { m.states[0].states.find((s) => s.name === 'cancelled').end = false; }, /"cancelled" has no way out/);
  broken((m) => { m.tests = m.tests.filter((t) => !t.covers.includes('REQ-3')); }, /REQ-3: this must-have has no green test/);
  broken((m) => { delete m.screens[0].shows.empty; }, /state is "empty"/);
  broken((m) => { m.screens[0].goesTo = [m.screens[1].id]; }, /each "goesTo" needs/);
  broken((m) => { delete m.parts.find((p) => p.id === 'P-API').tech; }, /P-API: needs "tech"/);
  broken((m) => { m.threats[0].impact = []; }, /needs "impact"/);
  broken((m) => { m.issues[0].impact[0].level = 'huge'; }, /each row of impact needs/);
  broken((m) => { delete m.issues[0].affected; }, /needs "affected"/);
  broken((m) => { m.notes.about = 'A site for rooms. It costs $1.50 a night.'; }, /3 sentences/);
  broken((m) => { delete m.notes.accounts.delete; }, /no use case for "Delete my account"/);
  broken((m) => { delete m.tables.find((t) => t.id === 'rooms').life.change; }, /rooms: no use case for "is changed"/);
  broken((m) => { delete m.settings[0].rotate; }, /SET-1: needs "rotate"/);
  broken((m) => { m.settings[0].environments.local = 'postgres://app:hunter2@localhost/db'; }, /SET-1: looks like it holds a secret value/);
  broken((m) => { m.tests = m.tests.filter((t) => !t.covers.includes('BUG-142')); }, /BUG-142: a closed bug needs a green test/);
});

test('the difference between two models', () => {
  const [a, b] = [example(), example()];
  assert.deepEqual(diffModels(a, b), []);
  b.parts = b.parts.filter((p) => p.id !== 'P-LB');
  b.tables.find((t) => t.id === 'bookings').fields.push({ name: 'note', type: 'text' });
  b.tests[0].status = 'red';
  const d = diffModels(a, b);
  assert.deepEqual(d.map((x) => [x.id, x.state, x.progress]).sort(), [['P-LB', 'removed', false], [b.tests[0].id, 'changed', true], ['bookings', 'changed', false]].sort());
  assert.deepEqual(d.find((x) => x.id === 'bookings').fields, [{ path: 'fields: note', before: undefined, after: { name: 'note', type: 'text' } }]);
  assert.equal(diffModels({}, a).every((x) => x.state === 'added'), true);
});

test('requests stop the next gate, can close an open one, and an extra question keeps the old decisions', async () => {
  const dir = project();
  await cli(dir, 'init', 'new', 'App');
  setSteps(dir, 'design');
  put(dir, '.factory/model.json', example());
  const question = (id) => ({ id, type: 'text', question: `${id}?`, who: 'Tech lead', why: 'x' });
  put(dir, '.factory/001-new/design.decide.json', { summary: 'x', questions: [question('parts')] });
  assert.match((await cli(dir, 'gate', 'design', 'decide')).out, /id "languages"/);
  put(dir, '.factory/001-new/design.decide.json', { summary: 'x', questions: ['parts', 'languages', 'runs', 'structure'].map(question) });
  let g = await openGate(dir, 'design', 'decide');
  assert.equal((await call(dir, 'POST', '/comment', { ref: 'P-LB', ask: 'remove', text: 'Too much for one server', now: true })).status, 200);
  const { out, code } = await g.done;
  assert.equal(code, 0);
  assert.match(out, /NOT ANSWERED YET/);
  assert.match(out, /C1 \[remove\] on P-LB \(System part "Load balancer", made in step design, todo, connected to P-WEB, P-API, P-PAY, SEQ-1, SEQ-2, SEQ-3, SEQ-4, SEQ-5, THR-S, THR-D\)/);
  assert.equal(load(dir).runs[0].steps.design, undefined);
  assert.match((await cli(dir, 'gate', 'design', 'decide')).out, /The user asked for something first/);

  for (const id of ['one', 'two']) {
    put(dir, '.factory/001-new/design.ask.json', { summary: 'x', questions: [question(id)] });
    g = await openGate(dir, 'design', 'ask');
    assert.equal((await g.send({ answers: { [id]: { other: `answer ${id}` } } })).status, 200);
    await g.done;
  }
  assert.match((await cli(dir, 'context', 'design')).out, /answer one[\s\S]*answer two/);
  await cli(dir, 'reply', 'C1', 'Removed');
  g = await openGate(dir, 'design', 'decide');
  g.child.kill(); await g.done;
});

test('an approval belongs to one exact version, and later changes are seen', async () => {
  const dir = project();
  await cli(dir, 'init', 'new', 'App');
  setSteps(dir, 'problem', { problem: { status: 'decided', size: 'full' } });
  put(dir, 'docs/problem.md', 'one');
  put(dir, '.factory/001-new/problem.review.json', review(dir, 'problem'));
  let g = await openGate(dir, 'problem', 'review');
  assert.equal((await g.send({ action: 'changes', comment: 'Shorter' })).status, 200);
  await g.done;
  put(dir, 'docs/problem.md', 'two');
  g = await openGate(dir, 'problem', 'review');
  const [file] = (await call(dir, 'GET', '/change')).json().files;
  assert.deepEqual([file.before, file.after], ['one', 'two']);
  assert.equal((await call(dir, 'GET', '/change?since=approved')).json().files[0].before, null);
  put(dir, 'docs/problem.md', 'three');
  assert.match((await g.send({ action: 'approve' })).text, /changed while this page was open/);
  assert.equal((await g.send({ action: 'approve' })).status, 200);
  await g.done;
  const chain = readChain(dir);
  assert.deepEqual(chain.map((r) => r.action), ['changes', 'approve']);
  assert.ok(isWhole(chain));
  assert.ok(!isWhole([{ ...chain[0], comment: 'other' }, chain[1]]));
  assert.equal((await call(dir, 'GET', `/change?hash=${chain[0].hash}`)).json().files[0].after, 'one');
  assert.equal((await call(dir, 'GET', '/change?hash=../../state')).status, 404);
  assert.doesNotMatch((await cli(dir, 'status')).out, /Changed after/);
  put(dir, 'docs/problem.md', 'four');
  assert.match((await cli(dir, 'status')).out, /Changed after the user approved them.*docs\/problem\.md/);
});

test('after the last step, a request in the page wakes Claude, and .env values stay secret', async () => {
  const dir = project();
  await cli(dir, 'init', 'new', 'App');
  assert.match((await cli(dir, 'listen')).out, /still a step to do/);
  setSteps(dir, 'none');
  put(dir, '.env', 'DATABASE_URL=postgres://secret\nEMPTY=\n');
  const listening = cli(dir, 'listen');
  for (let i = 0; i < 50 && !existsSync(join(dir, '.factory/local.json')); i++) await wait(100);
  await wait(300);
  const { text } = await call(dir, 'GET', '/state');
  assert.equal(JSON.parse(text).view.listening, true);
  assert.deepEqual(JSON.parse(text).view.inEnv, ['DATABASE_URL']);
  assert.doesNotMatch(text, /postgres:/);
  assert.match((await call(dir, 'POST', '/comment', { ref: 'new:issues', ask: 'bug', text: 'key is sk_live_12345678abc' })).text, /real key/);
  await call(dir, 'POST', '/comment', { ref: 'new:issues', ask: 'bug', text: 'Price is wrong' });
  assert.match((await listening).out, /C1 \[bug\] on new:issues.*Price is wrong/);
});

test('diagram: no boxes overlap, and markdown is safe', async () => {
  const load = async (file) => import(`data:text/javascript,${encodeURIComponent(readFileSync(join(ROOT, 'scripts/ui', file), 'utf8').replace("import { esc } from '/ui/text.mjs';", 'const esc = String;'))}`);
  const { layout } = await load('diagram.mjs');
  const { tables } = example();
  const edges = tables.flatMap((t) => t.fields.filter((f) => f.ref).map((f) => ({ from: f.ref.split('.')[0], to: t.id })));
  const { boxes, links, width, height } = layout(tables.map((t) => ({ id: t.id, w: 200, h: 30 + t.fields.length * 25 })), [...edges, { from: 'payments', to: 'users' }]);
  assert.equal(links.length, edges.length + 1);
  for (const a of boxes) {
    assert.ok(a.x >= 0 && a.y >= 0 && a.x + a.w <= width && a.y + a.h <= height, a.id);
    for (const b of boxes) if (a !== b) assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, `${a.id} covers ${b.id}`);
  }
  const { markdown } = await load('text.mjs');
  const html = markdown('<img src=x onerror=alert(1)> [x](javascript:alert(1)) REQ-1 `bookings`', (id) => (id === 'REQ-1' ? '#/item/REQ-1' : undefined));
  assert.doesNotMatch(html, /<img|href="javascript/);
  assert.match(html, /<a class="ref" href="#\/item\/REQ-1">REQ-1<\/a> <code>bookings<\/code>/);
});

// ---------- checks and proof ----------
const CHECK = join(ROOT, 'scripts/check.mjs');
const sh = (cwd, ...args) => execFileSync('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.com', '-c', 'commit.gpgsign=false', ...args], { cwd, encoding: 'utf8' });
const runCheck = (dir, ...args) => new Promise((done) => { execFile(process.execPath, [CHECK, ...args], { cwd: dir, env }, (err, out, bad) => done({ code: err?.code ?? 0, out: out + bad })); });
const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');
const approve = (dir) => addRecord(dir, { action: 'approve', run: '001-new', step: 'setup' }, ['.factory/checks.json']);
const setChecks = (dir, ...checks) => { put(dir, '.factory/checks.json', { checks }); approve(dir); };

// A project at the build step, with a slice branch in its own work tree and the saved diff of that branch.
async function sliceProject(file = 'app.js') {
  const dir = project();
  await cli(dir, 'init', 'new', 'App');
  setSteps(dir, 'build', { build: { status: 'decided', size: 'full' } });
  put(dir, '.factory/model.json', example());
  put(dir, '.gitignore', '.factory/\nwt/\ndocs/\n');
  put(dir, file, 'one\n');
  sh(dir, 'init', '-q', '-b', 'main');
  sh(dir, 'add', '-A'); sh(dir, 'commit', '-q', '-m', 'start');
  const tree = join(dir, 'wt');
  sh(dir, 'worktree', 'add', '-q', '-b', 'slice/S-1', tree);
  const commit = (text) => { put(tree, file, text); sh(tree, 'commit', '-qam', 'slice'); put(dir, 'docs/S-1.diff', sh(dir, 'diff', 'HEAD...slice/S-1')); };
  commit('one\ntwo\n');
  const run = activeRun(load(dir));
  const step = stepsOf(run).find((s) => s.id === 'build');
  const input = (extra) => review(dir, 'build', { more: true, slice: '1 of 1: S-1 search', branch: 'slice/S-1', files: ['docs/S-1.diff'], accepted: undefined,
    checks: SLICE_CHECKS.map((item) => ({ item, ok: true, proof: 'seen' })), findings: [], ...extra });
  const errors = (extra) => checkReview(dir, run, step, input(extra)).filter((e) => !e.startsWith('model.json')).join('\n');
  return { dir, tree, commit, input, errors };
}

test('check.mjs runs only the checks that the user approved, in a work tree of the project', async () => {
  const { dir, tree } = await sliceProject();
  assert.match((await runCheck(dir, 'S-1', tree)).out, /checks\.json is missing/);
  put(dir, '.factory/checks.json', { checks: [{ name: 'a', command: '' }] });
  assert.match((await runCheck(dir, 'S-1', tree)).out, /badly formed/);
  put(dir, '.factory/checks.json', { checks: [{ name: 'a', command: 'true' }] });
  assert.match((await runCheck(dir, 'S-1', tree)).out, /has not approved this version/);
  approve(dir);
  assert.match((await runCheck(dir, '../S-1', tree)).out, /Use: check\.mjs/);
  assert.match((await runCheck(dir, 'S-1', project())).out, /is not a work tree/);
  const good = await runCheck(dir, 'S-1', tree);
  assert.equal(good.code, 0, good.out);
  const proof = JSON.parse(readFileSync(join(dir, '.factory/001-new/proof/S-1.json'), 'utf8'));
  assert.deepEqual([proof.ok, proof.clean, proof.branch, proof.commit], [true, true, 'slice/S-1', sh(tree, 'rev-parse', 'HEAD').trim()]);
  put(dir, '.factory/checks.json', { checks: [{ name: 'a', command: 'exit 0' }] });
  assert.match((await runCheck(dir, 'S-1', tree)).out, /has not approved this version/);
});

test('a failed check or a dirty tree is not ok, later checks still run, and keys are hidden', async () => {
  const { dir, tree, errors } = await sliceProject();
  setChecks(dir, { name: 'bad', command: 'echo boom; exit 3' }, { name: 'key', command: `echo sk_live_${'abcdefgh12'}` });
  const bad = await runCheck(dir, 'S-1', tree);
  assert.equal(bad.code, 1);
  assert.match(bad.out, /FAIL {2}bad[\s\S]*PASS {2}key/);
  const { checks } = JSON.parse(readFileSync(join(dir, '.factory/001-new/proof/S-1.json'), 'utf8'));
  assert.deepEqual(checks.map((c) => [c.exit, c.tail]), [[3, 'boom'], [0, 'Output hidden: it looked like it holds a key.']]);
  assert.match(errors(), /did not pass/);
  setChecks(dir, { name: 'a', command: 'true' });
  put(tree, 'new.txt', 'x');
  assert.match((await runCheck(dir, 'S-1', tree)).out, /NOT CLEAN/);
});

test('the time limit stops a check and its children', async () => {
  const { dir, tree } = await sliceProject();
  const pid = join(project(), 'pid');
  setChecks(dir, { name: 'slow', command: `sleep 30 & echo $! > "${pid}"; wait`, timeout: 1 });
  const { out } = await runCheck(dir, 'S-1', tree);
  assert.match(out, /FAIL {2}slow {2}\(stopped after 1 s/);
  await wait(200);
  assert.throws(() => process.kill(Number(readFileSync(pid, 'utf8')), 0), /ESRCH/);
});

test('a slice review needs proof and a diff for the exact commit of the branch', async () => {
  const { dir, tree, commit, errors } = await sliceProject();
  assert.equal(errors(), '', 'a project without checks.json still passes');
  assert.match(errors({ slice: 'the search' }), /Write the id/);
  put(dir, '.factory/checks.json', { checks: [{ name: 'a', command: 'true' }] });
  assert.match(errors(), /has not approved/);
  assert.equal(errors({ files: ['docs/S-1.diff', '.factory/checks.json'] }), '', 'the review that approves checks.json has no proof yet');
  approve(dir);
  assert.match(errors({ branch: undefined }), /branch is missing/);
  assert.match(errors({ branch: '-x' }), /not a valid branch name/);
  assert.match(errors(), /there is no proof for S-1/);
  assert.equal((await runCheck(dir, 'S-1', tree)).code, 0);
  assert.equal(errors(), '');
  put(dir, 'docs/S-1.diff', 'other');
  assert.match(errors(), /no saved \.diff in files is the same/);
  commit('one\ntwo\nthree\n');
  assert.match(errors(), /older commit/);
});

test('pictures are real pictures, and a screen change needs them', async () => {
  const { dir, errors } = await sliceProject('page.html');
  assert.match(errors(), /changes a screen file/);
  assert.equal(errors({ noShots: 'Only a comment' }), '');
  const shots = (after) => ({ shots: [{ title: 'List', after, note: 'New' }] });
  assert.match(errors(shots('docs/no.png')), /picture is missing/);
  put(dir, 'docs/text.png', 'just text');
  assert.match(errors(shots('docs/text.png')), /not a png, jpg, webp or gif/);
  writeFileSync(join(dir, 'docs/ok.png'), PNG);
  assert.equal(errors(shots('docs/ok.png')), '');
  assert.match(errors({ noShots: 'x', asks: [{ id: 'A1', role: 'DEV', title: 't', text: 'x', file: 'page.html', line: 99 }] }), /is not in the saved diff/);
  assert.match(errors({ noShots: 'x', checks: SLICE_CHECKS.map((item) => ({ item, ok: true, proof: 'seen', where: 'moon' })) }), /"where"/);
});

test('questions about the code are answered before approval, and the replies reach Claude', async () => {
  const { dir, input } = await sliceProject('page.html');
  writeFileSync(join(dir, 'docs/ok.png'), PNG);
  put(dir, '.factory/001-new/build.review.json', input({ shots: [{ title: 'List', after: 'docs/ok.png', note: 'New' }], asks: [{ id: 'A1', role: 'TL', title: 'Is two right?', text: 'x', file: 'page.html', line: 2 }] }));
  const g = await openGate(dir, 'build', 'review');
  assert.ok(g.view.gate.at);
  assert.deepEqual(g.view.gate.snippets.A1.rows.at(-1), { n: 2, t: '+', text: 'two' });
  assert.equal((await call(dir, 'GET', '/file?path=docs/ok.png')).status, 200);
  assert.match((await g.send({ action: 'approve' })).text, /Answer the questions about the code first/);
  writeFileSync(join(dir, 'docs/ok.png'), Buffer.concat([PNG, PNG]));
  assert.match((await g.send({ action: 'approve', asks: { A1: { ok: true } } })).text, /docs\/ok\.png changed/);
  assert.equal((await g.send({ action: 'approve', asks: { A1: { reply: 'Use three next time' } } })).status, 200);
  const { out } = await g.done;
  assert.match(out, /- A1 Is two right\?: Use three next time/);
  assert.match(out, /in the next slice/);
  assert.ok(load(dir).runs[0].steps.build.files_approved.includes('docs/ok.png'));
  assert.ok(readChain(dir).at(-1).files['docs/ok.png']);
  assert.equal((await call(dir, 'GET', '/file?path=docs/ok.png')).status, 200);
});

test('guarded files in a diff, and slices that need each other', () => {
  const diff = parseDiff('diff --git a/web/package.json b/web/package.json\n--- a/web/package.json\n+++ b/web/package.json\n@@ -1 +1 @@\n-a\n+b\ndiff --git a/.github/workflows/ci.yml b/.github/workflows/ci.yml\ndeleted file mode 100644\ndiff --git a/package-lock.json b/package-lock.json\n');
  assert.deepEqual(guarded(diff), ['web/package.json', '.github/workflows/ci.yml']);
  const errors = (a, b) => { const m = example(); [m.slices[0].needs, m.slices[1].needs] = [a, b]; return checkModel(m).map((e) => e.message).join('\n'); };
  const [one, two] = example().slices.map((s) => s.id);
  assert.equal(errors(undefined, [one]), '');
  assert.match(errors([two], [one]), /in a circle/);
  assert.match(errors([one], []), /cannot need itself/);
  assert.match(errors(['S-99'], []), /not a slice/);
});

test('work from before version 0.4 goes on without sequences and policies', () => {
  const steps = Object.fromEntries(['size', 'api', 'launch'].map((id) => [id, { status: 'approved' }]));
  assert.ok(!readySections({ track: 'new', steps }).some((s) => ['flows', 'policies'].includes(s)));
  assert.ok(['flows', 'policies'].every((x) => readySections({ v: 2, track: 'new', steps }).includes(x)));
});

test('context names the model of each agent, and only the rules that fit the app', async () => {
  const dir = project();
  await cli(dir, 'init', 'new', 'App');
  setSteps(dir, 'api');
  put(dir, '.factory/model.json', JSON.parse(readFileSync(join(ROOT, 'examples/chat.model.json'), 'utf8')));
  const { out } = await cli(dir, 'context', 'api');
  assert.match(out, /apis\.md/);
  assert.match(out, /sonnet|opus/);
  const line = out.split('\n').find((l) => l.includes('apis.md'));
  assert.match(line, /GraphQL/);
  assert.doesNotMatch(line, /Webhook/i);
});
