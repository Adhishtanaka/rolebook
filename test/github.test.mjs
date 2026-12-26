// GitHub with a fake gh and a fake ssh: nothing leaves this computer.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { getGithub, makePr, previewPr, readGithub, toolsReady } from '../scripts/github.mjs';

const root = mkdtempSync(join(tmpdir(), 'gh-test-'));
const [bin, bare, dir, calls] = ['bin', 'bare.git', 'work', 'calls'].map((n) => join(root, n));
mkdirSync(bin);
const script = (name, text) => { writeFileSync(join(bin, name), text); chmodSync(join(bin, name), 0o755); };
script('gh', `#!${process.execPath}
const a = process.argv.slice(2);
require('node:fs').appendFileSync(${JSON.stringify(calls)}, JSON.stringify(a) + '\\n');
const is = (x, y) => a[0] === x && a[1] === y;
const out = (v) => console.log(JSON.stringify(v));
if (is('repo', 'view')) out({ visibility: 'PUBLIC', defaultBranchRef: { name: 'main' } });
else if (is('issue', 'list')) out([{ number: 3, title: 'T'.repeat(500), url: 'https://evil.example/', body: 'b' }]);
else if (is('pr', 'list')) out([{ number: 7, url: 'https://github.com/me/demo/pull/7', headRefName: 'x', statusCheckRollup: [{ name: 'ci', conclusion: 'FAILURE' }], reviews: [] }]);
else if (is('run', 'list')) out([{ workflowName: 'ci', status: 'completed', conclusion: 'success' }, { workflowName: 'ci', conclusion: 'failure' }]);
else if (a[0] === 'api') out([{ path: 'a.js', line: 2, body: 'why', html_url: 'https://github.com/me/demo/pull/7#r1' }]);
else if (is('pr', 'create')) console.log('https://github.com/me/demo/pull/8');
else if (is('auth', 'status')) { console.error('secret-account'); process.exit(1); }
`);
// git talks to "github.com" through this: it serves the local bare repository.
script('ssh', `#!/bin/sh
for last; do :; done
exec \${last%% *} '${bare}'
`);
// Only the fakes and the system tools: toolsReady must never reach the real accounts of the user.
process.env.PATH = [bin, '/usr/bin', '/bin'].join(delimiter);
process.env.GIT_SSH_COMMAND = join(bin, 'ssh');
process.env.GIT_SSH_VARIANT = 'simple';
process.env.GIT_CONFIG_GLOBAL = '/dev/null';

const git = (...args) => execFileSync('git', args, { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const commit = (file, text) => { writeFileSync(join(dir, file), text); git('add', file); git('commit', '-qm', `add ${file}`); return git('rev-parse', 'HEAD'); };
execFileSync('git', ['init', '-q', '--bare', bare]);
execFileSync('git', ['init', '-q', '-b', 'main', dir]);
git('config', 'user.name', 't'); git('config', 'user.email', 't@example.com');
commit('a', '1');
git('remote', 'add', 'origin', bare);
git('push', '-q', 'origin', 'main');
const remoteHas = (b) => execFileSync('git', ['for-each-ref', `refs/heads/${b}`], { cwd: bare, encoding: 'utf8' }).includes(b);
const made = () => readFileSync(calls, 'utf8').includes('"create"');

test('no GitHub remote gives a simple text', async () => {
  await assert.rejects(getGithub(dir), /no GitHub remote/);
  git('remote', 'set-url', 'origin', 'git@github.com:me/demo.git');
});

test('get: cut text, only github links, saved', async () => {
  git('switch', '-qc', 'slice/S-1'); commit('b', '2'); git('switch', '-q', 'main');
  const data = await getGithub(dir);
  assert.equal(data.issues[0].title.length, 200);
  assert.equal(data.issues[0].url, '');
  assert.deepEqual(data.checks.map((c) => [c.branch, c.state]), [['x', 'failure'], ['slice/S-1', 'success']]);
  assert.equal(data.comments[0].path, 'a.js');
  assert.equal(readGithub(dir).at, data.at);
});

test('preview refuses bad branches', async () => {
  assert.deepEqual((await previewPr(dir)).branches, ['slice/S-1']);
  for (const [branch, text] of [['main', /main branch/], ['nope', /not on this computer/], ['-f', /Choose a branch/], ['@{-1}', /not (a valid|on this)/], ['a..b', /valid/]]) await assert.rejects(previewPr(dir, { branch }), text);
});

test('a secret in any commit that goes out stops it', async () => {
  git('switch', '-qc', 'leak'); commit('k', 'AKIA1234567890ABCDEF'); git('rm', '-q', 'k'); git('commit', '-qm', 'remove it'); commit('c', '3'); git('switch', '-q', 'main');
  await assert.rejects(previewPr(dir, { branch: 'leak' }), /key or password \(k\)/);
  await assert.rejects(makePr(dir, { branch: 'leak', title: 't', body: '', commit: git('rev-parse', 'leak') }), /key or password/);
  assert.ok(!remoteHas('leak') && !made());
});

test('make: only the previewed commit, then push and a draft', async () => {
  const p = await previewPr(dir, { branch: 'slice/S-1' });
  assert.equal(p.visibility, 'PUBLIC');
  assert.deepEqual(p.files, [{ status: 'A', path: 'b' }]);
  await assert.rejects(makePr(dir, { ...p, title: 'AKIA1234567890ABCDEF' }), /key or password/);
  git('switch', '-q', 'slice/S-1'); commit('d', '4'); git('switch', '-q', 'main');
  await assert.rejects(makePr(dir, p), /changed after the preview/);
  assert.ok(!remoteHas('slice/S-1') && !made());
  const now = await previewPr(dir, { branch: 'slice/S-1' });
  assert.deepEqual(await makePr(dir, now), { url: 'https://github.com/me/demo/pull/8' });
  assert.ok(remoteHas('slice/S-1') && readFileSync(calls, 'utf8').includes('"--draft"'));
});

test('tools: only yes or no, never a name', async () => {
  const all = await toolsReady();
  assert.equal(all.length, 8);
  assert.deepEqual(all.find((t) => t.tool === 'gh'), { tool: 'gh', installed: true, signedIn: false });
  assert.ok(!JSON.stringify(all).includes('secret-account'));
});

test('child repos: each has its own answer and the same secret scan', async () => {
  const project = join(root, 'multi');
  const web = join(project, 'web');
  mkdirSync(join(project, '.factory'), { recursive: true });
  execFileSync('git', ['clone', '-q', bare, web]);
  const at = (...args) => execFileSync('git', args, { cwd: web, encoding: 'utf8' }).trim();
  at('config', 'user.name', 't'); at('config', 'user.email', 't@example.com');
  at('remote', 'set-url', 'origin', 'git@github.com:me/demo.git');
  at('switch', '-qc', 'leak'); writeFileSync(join(web, 'k'), 'AKIA1234567890ABCDEF'); at('add', 'k'); at('commit', '-qm', 'k'); at('switch', '-q', 'main');
  await assert.rejects(previewPr(project, { branch: 'leak', folder: 'web' }), /key or password/);
  await assert.rejects(makePr(project, { branch: 'leak', folder: 'web', title: 't', body: '', commit: at('rev-parse', 'leak') }), /key or password/);
  for (const folder of ['nope', '../work', 'web/../..', 5]) await assert.rejects(getGithub(project, { folder }), /no repo/, String(folder));
  await getGithub(project, { folder: 'web' });
  assert.deepEqual(Object.keys(readGithub(project).repos), ['web']);
  assert.equal(readGithub(project).repos.web.repo, 'me/demo');
});
