// A project with one repo in each child folder: nothing of another repo, and nothing closed, gets through.
import assert from 'node:assert/strict';
import { execFile, execFileSync, spawn, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, test } from 'node:test';
import { addRecord } from '../scripts/chain.mjs';
import { SLICE_CHECKS, activeRun, checkReview, guarded, insideProject, load, parseDiff, readChecks, repos, save, snippet, stepsOf } from '../scripts/core.mjs';
import { checkModel } from '../scripts/model.mjs';
import { openFile, readTree } from '../scripts/tree.mjs';
import { queue } from '../scripts/ui/queue.mjs';

const ROOT = join(import.meta.dirname, '..');
const env = { ...process.env, FACTORY_NO_OPEN: '1', CLAUDE_PROJECT_DIR: '', GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@e.com', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@e.com', GIT_CONFIG_GLOBAL: '/dev/null' };
const REPOS = ['app-customer', 'app-driver', 'backend', 'web'];
const dirs = [];
const temp = () => { const d = mkdtempSync(join(tmpdir(), 'repos-')); dirs.push(d); return d; };
const put = (dir, file, value) => { const p = join(dir, file); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, typeof value === 'string' ? value : JSON.stringify(value)); };
const git = (cwd, ...a) => execFileSync('git', a, { cwd, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
const node = (cwd, script, ...args) => new Promise((done) => { execFile(process.execPath, [join(ROOT, 'scripts', script), ...args], { cwd, env }, (err, out, bad) => done({ code: err?.code ?? 0, out: out + bad })); });
after(async () => {
  for (const d of dirs) {
    try {
      const { port, token } = JSON.parse(readFileSync(join(d, '.factory/local.json'), 'utf8'));
      await fetch(`http://127.0.0.1:${port}/quit`, { method: 'POST', headers: { 'x-factory-token': token, origin: `http://127.0.0.1:${port}` } });
    } catch { /* no server */ }
    rmSync(d, { recursive: true, force: true });
  }
});

// The project folder has no Git here: the harder case.
function project() {
  const dir = temp();
  put(dir, 'docs/plan.md', 'plan');
  for (const name of REPOS) {
    put(dir, `${name}/.gitignore`, 'private.txt\nbuild/\n.env\n');
    put(dir, `${name}/app.js`, 'one\n');
    git(join(dir, name), 'init', '-q', '-b', 'main');
    git(join(dir, name), 'add', '-A');
    git(join(dir, name), 'commit', '-qm', 'start');
    put(dir, `${name}/private.txt`, 'closed');
    put(dir, `${name}/.env`, 'KEY=1');
  }
  return dir;
}

test('child repos are folders with their own Git, and nothing else', () => {
  const dir = project();
  mkdirSync(join(dir, '.hidden/.git'), { recursive: true });
  symlinkSync(join(dir, 'web'), join(dir, 'link'));
  mkdirSync(join(dir, 'plain'));
  git(join(dir, 'web'), 'worktree', 'add', '-q', '-b', 'w', join(dir, 'web-tree')); // a work tree is not a repo of its own
  assert.deepEqual(repos(dir), REPOS);
});

test('.git and .env of a child repo are closed, in any case of letters', () => {
  const dir = project();
  for (const path of ['backend/.git/config', 'backend/.GIT/config', 'backend/.env', 'backend/.ENV']) assert.equal(insideProject(dir, path), null, path);
  assert.ok(insideProject(dir, 'backend/app.js'));
});

test('the tree has the files of every repo, and what a repo ignores stays closed', () => {
  const dir = project();
  put(dir, 'backend/app.js', 'two\n'); put(dir, 'web/new.js', 'x'); put(dir, 'web/build/out.js', 'x');
  const { git: hasGit, files } = readTree(dir);
  assert.equal(hasGit, true);
  const paths = files.map((f) => f.path);
  assert.ok(paths.includes('docs/plan.md') && paths.includes('backend/app.js'));
  assert.ok(!paths.some((p) => /private|build|\.git\/|(^|\/)\.env$/.test(p) && p !== 'backend/.env'), paths.join());
  assert.deepEqual(files.filter((f) => f.state).map((f) => [f.path, f.state]), [['backend/app.js', 'changed'], ['web/new.js', 'new']]);
  assert.match(openFile(dir, 'backend/app.js', { diff: true }).text, /-one\n\+two/);
  for (const path of ['backend/private.txt', 'backend/.env', 'web/build/out.js', 'backend/.git/config']) assert.throws(() => openFile(dir, path), undefined, path);
  // The project folder is a repo too: the child folders are not files of it.
  git(dir, 'init', '-q');
  const again = readTree(dir).files.map((f) => f.path);
  assert.ok(!again.includes('backend') && !again.includes('backend/') && again.includes('web/app.js') && again.includes('docs/plan.md'));
  assert.throws(() => openFile(dir, 'backend/private.txt'));
});

test('an error of Git in one repo opens nothing', () => {
  for (const broken of ['index', 'HEAD']) {
    const dir = project();
    git(dir, 'init', '-q'); // a repo above: a broken child must not be read through it
    put(dir, `backend/.git/${broken}`, 'broken');
    assert.throws(() => readTree(dir), /Git cannot list/, broken);
    assert.throws(() => openFile(dir, 'backend/private.txt'), /Git cannot list/, broken);
  }
});

test('the repo of a slice, and of a check', () => {
  const dir = temp();
  const slices = (s) => checkModel({ slices: [{ id: 'S-1', title: 't', ...s }] }, [], 4, ['web'], true).map((e) => e.message).join();
  assert.equal(slices({ status: 'doing' }), '');
  assert.match(slices({ status: 'review' }), /needs "repo"/);
  assert.match(slices({ status: 'todo', repo: 'nope' }), /not a child repo/);
  assert.equal(slices({ status: 'done', repo: 'web' }), '');
  assert.equal(checkModel({ slices: [{ id: 'S-1', title: 't', status: 'done' }] }, [], 4, ['web'], false).length, 0);
  assert.equal(checkModel({ slices: [{ id: 'S-1', title: 't', status: 'done' }] }, [], 4, []).length, 0);
  put(dir, '.factory/checks.json', { checks: [{ name: 'a', command: 'x', repo: 'web' }, { name: 'b', command: 'x' }] });
  assert.deepEqual(readChecks(dir).map((c) => c.repo), [['web'], undefined]);
  for (const repo of ['', '../x', '.git', [], 5, ['web', 'a/b']]) {
    put(dir, '.factory/checks.json', { checks: [{ name: 'a', command: 'x', repo }] });
    assert.throws(() => readChecks(dir), /badly formed/, JSON.stringify(repo));
  }
});

test('a project with four repos: slice, check, review gate, approval', async () => {
  const dir = project();
  await node(dir, 'factory.mjs', 'init', 'new', 'App');
  const state = load(dir);
  const run = activeRun(state);
  for (const s of stepsOf(run)) { if (s.id === 'build') break; run.steps[s.id] = { status: 'approved', size: 'full' }; }
  run.steps.build = { status: 'decided', size: 'full' };
  save(dir, state);
  const model = JSON.parse(readFileSync(join(ROOT, 'examples/roombook.model.json'), 'utf8'));
  for (const s of model.slices) s.repo = 'backend';
  put(dir, '.factory/model.json', model);
  const setChecks = (...checks) => { put(dir, '.factory/checks.json', { checks }); addRecord(dir, { action: 'approve', run: '001-new', step: 'ci' }, ['.factory/checks.json']); };
  setChecks({ name: 'server', command: 'true', repo: 'backend' }, { name: 'site', command: 'exit 9', repo: ['web'] });

  const backend = join(dir, 'backend');
  const tree = join(dir, '.claude/worktrees/S-1');
  git(backend, 'worktree', 'add', '-q', '-b', 'slice/S-1', tree);
  put(tree, 'app.js', 'one\ntwo\n');
  git(tree, 'commit', '-qam', 'slice');
  const webTree = join(temp(), 'w'); // outside the project
  git(join(dir, 'web'), 'worktree', 'add', '-q', '-b', 'slice/S-1', webTree);

  // The hook guards a work tree of a child repo, wherever it is.
  const guard = spawnSync(process.execPath, [join(ROOT, 'scripts/guard.mjs')], { env, encoding: 'utf8', input: JSON.stringify({ hook_event_name: 'PreToolUse', tool_name: 'Bash', cwd: webTree, tool_input: { command: 'git push --force' } }) });
  assert.match(guard.stdout, /"deny"/);

  const check = (path) => node(dir, 'check.mjs', 'S-1', path);
  assert.match((await check(webTree)).out, /work tree of "web", but slice S-1 is in "backend"/);
  assert.match((await check(join(dir, 'web'))).out, /work tree of "web"/);
  assert.match((await check(dir)).out, /not a work tree/);

  const review = { summary: 'Ready', more: true, slice: '1 of 1: S-1', branch: 'slice/S-1', files: ['docs/S-1.diff'], notTested: [], findings: [],
    checks: SLICE_CHECKS.map((item) => ({ item, ok: true, proof: 'seen' })), logic: [{ title: 'Goal', before: 'Nothing', after: 'Two', why: 'First' }] };
  const step = stepsOf(run).find((s) => s.id === 'build');
  review.roles = [step.lead, ...step.helps].map((role) => ({ role, ok: true, note: 'Read it' }));
  const errors = () => checkReview(dir, run, step, review).join('\n');
  put(dir, 'docs/S-1.diff', git(backend, 'diff', 'HEAD...slice/S-1')); // paths without the folder
  assert.match(errors(), /there is no proof/);
  assert.match(errors(), /git -C backend diff --no-renames --src-prefix=a\/backend\/ --dst-prefix=b\/backend\/ HEAD\.\.\.slice\/S-1 > docs\/slices\/S-1\.diff/);

  const good = await check(tree);
  assert.equal(good.code, 0, good.out);
  assert.doesNotMatch(good.out, /site/);
  const proofAt = join(dir, '.factory/001-new/proof/S-1.json');
  const proof = JSON.parse(readFileSync(proofAt, 'utf8'));
  assert.deepEqual([proof.ok, proof.repo, proof.checks.length], [true, 'backend', 1]);

  put(dir, 'docs/S-1.diff', git(backend, 'diff', '--no-renames', '--src-prefix=a/backend/', '--dst-prefix=b/backend/', 'HEAD...slice/S-1'));
  assert.equal(errors(), '');
  const diff = parseDiff(readFileSync(join(dir, 'docs/S-1.diff'), 'utf8'));
  assert.deepEqual(diff.map((f) => f.path), ['backend/app.js']);
  assert.equal(snippet(dir, diff, { file: 'backend/app.js', line: 2 }).rows.at(-1).text, 'two');
  assert.deepEqual(guarded(parseDiff('diff --git a/web/package.json b/web/package.json\n')), ['web/package.json']);

  // No green proof for another repo: not by the file, and not by moving the slice.
  writeFileSync(proofAt, JSON.stringify({ ...proof, repo: 'web' }));
  assert.match(errors(), /from another repo/);
  writeFileSync(proofAt, JSON.stringify(proof));
  model.slices.find((s) => s.id === 'S-1').repo = 'web';
  put(dir, '.factory/model.json', model);
  assert.match(errors(), /from another repo/);
  delete model.slices.find((s) => s.id === 'S-1').repo;
  put(dir, '.factory/model.json', model);
  assert.match(errors(), /needs "repo"/);
  assert.match((await check(tree)).out, /has no "repo"/);
  model.slices.find((s) => s.id === 'S-1').repo = 'app-driver';
  put(dir, '.factory/model.json', model);
  const driver = join(dir, 'app-driver');
  setChecks({ name: 'server', command: 'true', repo: 'backend' });
  assert.match((await check(driver)).out, /No check in .*app-driver/);
  setChecks({ name: 'server', command: 'true', repo: 'gone' });
  assert.match((await check(driver)).out, /not in this project: gone/);
  setChecks({ name: 'server', command: 'true', repo: 'backend' });
  model.slices.find((s) => s.id === 'S-1').repo = 'backend';
  model.slices.find((s) => s.id === 'S-1').status = 'review';
  put(dir, '.factory/model.json', model);
  assert.equal((await check(tree)).code, 0);

  put(dir, '.factory/001-new/build.review.json', review);
  const gate = spawn(process.execPath, [join(ROOT, 'scripts/factory.mjs'), 'gate', 'build', 'review'], { cwd: dir, env });
  let out = '';
  for (const s of [gate.stdout, gate.stderr]) s.on('data', (c) => { out += c; });
  const done = new Promise((r) => { gate.on('exit', r); });
  for (let i = 0; i < 100 && !out.includes('http://') && gate.exitCode === null; i++) await new Promise((r) => { setTimeout(r, 100); });
  assert.match(out, /http:\/\/127/, out);
  const { port, token } = JSON.parse(readFileSync(join(dir, '.factory/local.json'), 'utf8'));
  const headers = { 'x-factory-token': token, origin: `http://127.0.0.1:${port}` };
  const { view } = await (await fetch(`http://127.0.0.1:${port}/state`, { headers })).json();
  assert.deepEqual(view.repos, REPOS);
  assert.equal(view.gate.proof.repo, 'backend');
  const sent = await fetch(`http://127.0.0.1:${port}/submit`, { method: 'POST', headers, body: JSON.stringify({ gateId: view.gate.id, action: 'approve', comment: 'ok' }) });
  assert.equal(sent.status, 200, await sent.text());
  assert.equal(await done, 0, out);
});

test('GitHub items say which repo, and their ids stay apart', () => {
  const data = { at: '2026-01-01', issues: [{ number: 1, title: 'x' }], checks: [{ name: 'ci', branch: 'b', state: 'failure' }], comments: [{ body: 'why' }] };
  const rows = queue({ github: { repos: { web: data, backend: data, gone: data } }, repos: ['backend', 'web'] }, []).filter((x) => x.id.startsWith('gh-'));
  assert.deepEqual(rows.map((x) => x.id).sort(), ['gh-checks-backend', 'gh-checks-web', 'gh-comments-backend', 'gh-comments-web', 'gh-issue-backend-1', 'gh-issue-web-1']);
  assert.ok(rows.every((x) => /\((web|backend)\)/.test(x.title)));
});

// A project whose folder is a repo, at the build step, with a slice branch of its own in a work tree.
async function rootProject() {
  const dir = temp();
  await node(dir, 'factory.mjs', 'init', 'new', 'App');
  const state = load(dir);
  const run = activeRun(state);
  for (const s of stepsOf(run)) { if (s.id === 'build') break; run.steps[s.id] = { status: 'approved', size: 'full' }; }
  run.steps.build = { status: 'decided', size: 'full' };
  save(dir, state);
  put(dir, '.factory/model.json', JSON.parse(readFileSync(join(ROOT, 'examples/roombook.model.json'), 'utf8')));
  put(dir, '.gitignore', '.factory/\nwt/\ndocs/\nbackend/\n');
  put(dir, 'app.js', 'one\n');
  git(dir, 'init', '-q', '-b', 'main');
  git(dir, 'add', '-A');
  git(dir, 'commit', '-qm', 'start');
  const setChecks = (...checks) => { put(dir, '.factory/checks.json', { checks }); addRecord(dir, { action: 'approve', run: '001-new', step: 'ci' }, ['.factory/checks.json']); };
  const step = stepsOf(run).find((s) => s.id === 'build');
  const review = { summary: 'Ready', more: true, slice: '1 of 1: S-1', branch: 'slice/S-1', files: ['docs/S-1.diff'], notTested: [], findings: [],
    checks: SLICE_CHECKS.map((item) => ({ item, ok: true, proof: 'seen' })), logic: [{ title: 'Goal', before: 'Nothing', after: 'Two', why: 'First' }],
    roles: [step.lead, ...step.helps].map((role) => ({ role, ok: true, note: 'Read it' })) };
  const slice = () => {
    const tree = join(dir, 'wt');
    git(dir, 'worktree', 'add', '-q', '-b', 'slice/S-1', tree);
    put(tree, 'app.js', 'one\ntwo\n');
    git(tree, 'commit', '-qam', 'slice');
    put(dir, 'docs/S-1.diff', git(dir, 'diff', 'HEAD...slice/S-1'));
    return tree;
  };
  return { dir, setChecks, slice, errors: () => checkReview(dir, run, step, review).join('\n') };
}

test('an old project with a submodule goes through check and review as before', async () => {
  const lib = temp();
  put(lib, 'lib.js', 'x');
  git(lib, 'init', '-q', '-b', 'main'); git(lib, 'add', '-A'); git(lib, 'commit', '-qm', 'lib');
  const { dir, setChecks, slice, errors } = await rootProject();
  git(dir, '-c', 'protocol.file.allow=always', 'submodule', 'add', '-q', lib, 'vendor-lib');
  git(dir, 'commit', '-qm', 'submodule');
  assert.deepEqual(repos(dir), ['vendor-lib']);
  setChecks({ name: 'all', command: 'true' });
  const tree = slice();
  const good = await node(dir, 'check.mjs', 'S-1', tree);
  assert.equal(good.code, 0, good.out);
  const proof = JSON.parse(readFileSync(join(dir, '.factory/001-new/proof/S-1.json'), 'utf8'));
  assert.equal('repo' in proof, false);
  assert.equal(errors(), '');
});

test('a slice without repo in a mixed project cannot use a child repo', async () => {
  const { dir, setChecks, slice, errors } = await rootProject();
  const backend = join(dir, 'backend');
  put(backend, 'api.js', 'one\n');
  git(backend, 'init', '-q', '-b', 'main'); git(backend, 'add', '-A'); git(backend, 'commit', '-qm', 'start');
  const childTree = join(temp(), 'b');
  git(backend, 'worktree', 'add', '-q', '-b', 'slice/S-1', childTree);
  put(childTree, 'api.js', 'two\n'); git(childTree, 'commit', '-qam', 'slice');
  put(dir, 'docs/S-1.diff', git(backend, 'diff', 'HEAD...slice/S-1'));
  setChecks({ name: 'server', command: 'true', repo: 'backend' });
  for (const tree of [childTree, backend]) assert.match((await node(dir, 'check.mjs', 'S-1', tree)).out, /slice S-1 is in the project folder/);
  assert.match(errors(), /does not exist in the git repo of the project/); // the branch is only in the child
  const tree = slice();
  assert.match((await node(dir, 'check.mjs', 'S-1', tree)).out, /No check in .* is for the project folder/);
  const commit = git(dir, 'rev-parse', 'slice/S-1').trim();
  put(dir, '.factory/001-new/proof/S-1.json', { slice: 'S-1', repo: 'backend', commit, ok: true, checks: [] });
  assert.match(errors(), /from another repo/);
});
