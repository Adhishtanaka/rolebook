import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { register } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { openFile, readTree, safeText } from '../scripts/tree.mjs';

const scripts = new URL('../scripts/', import.meta.url).href;
register(`data:text/javascript,${encodeURIComponent(`export const resolve = (spec, context, next) => next(spec.startsWith('/ui/') ? '${scripts}' + (spec === '/ui/model.mjs' ? 'model.mjs' : spec.slice(1)) : spec, context);`)}`);
globalThis.location = { search: '', hash: '' };
const { folders, paint } = await import('../scripts/ui/code.mjs');

function project(t, git = true) {
  const dir = mkdtempSync(join(tmpdir(), 'rb-code-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const put = (path, text) => { mkdirSync(dirname(join(dir, path)), { recursive: true }); writeFileSync(join(dir, path), text); };
  const run = (...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'commit.gpgsign=false', ...a], { cwd: dir, stdio: 'ignore' });
  put('src/a b.mjs', 'one\n'); put('src/gone.mjs', 'x'); put('.gitignore', 'build/\nprivate.txt\n'); put('private.txt', 'no'); put('build/x.js', 'x'); put('certs/server.pem', 'x'); put('.env.example', 'KEY=\n'); put('.factory/local.json', '{"token":"t"}');
  if (git) { run('init', '-q'); run('add', '-A'); run('commit', '-qm', 'one'); }
  return { dir, put, run };
}

test('the tree follows Git, and shows what is new, changed and deleted', (t) => {
  const { dir, put } = project(t);
  put('src/a b.mjs', 'two\n'); put('new.md', '# hi'); rmSync(join(dir, 'src/gone.mjs'));
  const { git, files } = readTree(dir);
  assert.equal(git, true);
  assert.deepEqual(files.map((f) => [f.path, f.state ?? '', Boolean(f.locked)]), [['.env.example', '', false], ['.gitignore', '', false], ['certs/server.pem', '', true], ['new.md', 'new', false], ['src/a b.mjs', 'changed', false], ['src/gone.mjs', 'gone', false]]);
  assert.match(openFile(dir, 'src/a b.mjs', { diff: true }).text, /-one\n\+two/);
  // A project that is a folder of a bigger repo.
  assert.deepEqual(readTree(join(dir, 'src')).files, [{ path: 'a b.mjs', state: 'changed' }, { path: 'gone.mjs', state: 'gone' }]);
});

test('only files of the tree open, and no keys leave the server', (t) => {
  const { dir, put } = project(t);
  symlinkSync('/etc/hosts', join(dir, 'link.txt')); symlinkSync(join(dir, 'certs/server.pem'), join(dir, 'cert.txt')); symlinkSync(join(dir, 'private.txt'), join(dir, 'open.txt')); symlinkSync(join(dir, '.factory/local.json'), join(dir, 'state.txt'));
  for (const path of ['private.txt', 'build/x.js', '../../etc/hosts', '/etc/hosts', '.factory/local.json', '.git/config', 'certs/server.pem', 'link.txt', 'cert.txt', 'open.txt', 'state.txt', 'src', '', 'src/../private.txt']) assert.throws(() => openFile(dir, path), undefined, path);
  put('conf.txt', `a\nx = ${'AKIA'}1234567890ABCDEF\n-----BEGIN PRIVATE KEY-----\nMIIsecret\n-----END PRIVATE KEY-----\nb`);
  const { text } = openFile(dir, 'conf.txt');
  assert.doesNotMatch(text, /AKIA|MIIsecret/); assert.equal(text.split('\n').length, 6); assert.match(text, /^a\n[\s\S]*\nb$/);
  assert.equal(safeText('const token = make();'), 'const token = make();');
  put('big.txt', 'x'.repeat(6e5)); put('bin.dat', 'a\0b');
  assert.ok(openFile(dir, 'big.txt').why); assert.ok(openFile(dir, 'bin.dat').why);
});

test('a change inside a private key is not shown, and an error of Git opens nothing', (t) => {
  const { dir, put, run } = project(t);
  const key = (last) => `-----BEGIN PRIVATE KEY-----\n${Array.from({ length: 12 }, (_, i) => `MIIline${i}`).join('\n')}\n${last}\n-----END PRIVATE KEY-----\n`;
  put('conf.txt', key('MIIold')); run('add', 'conf.txt'); run('commit', '-qm', 'two'); put('conf.txt', key('MIInew'));
  assert.doesNotMatch(openFile(dir, 'conf.txt', { diff: true }).text, /MII/);
  put('conf.txt', 'no key now\n');
  assert.doesNotMatch(openFile(dir, 'conf.txt', { diff: true }).text, /MII/);
  put('.git/index', 'broken');
  assert.throws(() => readTree(dir), /Git cannot list/);
  assert.throws(() => openFile(dir, 'private.txt'), /Git cannot list/);
});

test('without Git the folder is read, without the heavy folders and our own', (t) => {
  const { dir } = project(t, false);
  const { git, files } = readTree(dir);
  assert.equal(git, false);
  assert.ok(files.some((f) => f.path === 'src/a b.mjs'));
  assert.ok(!files.some((f) => /^(\.factory|build)\//.test(f.path)));
});

test('colored code keeps every letter and is safe', () => {
  const text = '/* <b>\n two */ const a = "<img src=x>"; // `end\nlet b = 12;\n';
  const strip = (s) => s.replace(/<\/?i[^>]*>/g, '');
  for (const name of ['a.mjs', 'a.py', 'a.sql', 'a.html', 'a.txt']) {
    const rows = paint(name, text);
    assert.equal(rows.length, 3, name);
    assert.doesNotMatch(rows.join(''), /<(img|b)\b/, name);
    assert.equal(strip(rows.join('\n')).replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&quot;', '"'), text.slice(0, -1), name);
  }
  assert.match(paint('a.mjs', text)[1], /^<i class="cd-c"> two \*\/<\/i>/);
  const started = Date.now(); paint('a.mjs', '/*'.repeat(9e4)); paint('a.html', '<!--'.repeat(4e4)); paint('a.mjs', '`'.repeat(1.9e5)); assert.ok(Date.now() - started < 2000);
  assert.deepEqual([...folders([{ path: 'a/b/c.txt' }, { path: 'd.txt' }]).dirs.keys()], ['a']);
});
