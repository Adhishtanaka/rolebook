// After an update the running server replaces itself: same port, same token, never two, never a loop.
import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import { appendFileSync, cpSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';

const ROOT = join(import.meta.dirname, '..');
const env = { ...process.env, FACTORY_NO_OPEN: '1' };
const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
const temps = [];

// The servers of one test: the only processes that hold its own temp project in their arguments.
const servers = (dir) => execFileSync('ps', ['-ax', '-o', 'pid=,args='], { encoding: 'utf8' }).split('\n')
  .filter((l) => l.includes('server.mjs') && l.trim().endsWith(dir)).map((l) => Number.parseInt(l, 10));
async function until(check) {
  for (let i = 0; i < 80; i++) { if (await check()) return; await wait(100); }
  assert.fail(`still not true: ${check}`);
}

async function start() {
  const temp = realpathSync(mkdtempSync(join(tmpdir(), 'factory-restart-')));
  const plugin = join(temp, 'plugin');
  const dir = join(temp, 'project');
  temps.push({ temp, dir });
  for (const part of ['scripts', 'data', 'guide', '.claude-plugin']) cpSync(join(ROOT, part), join(plugin, part), { recursive: true });
  execFileSync('mkdir', [dir]);
  const cli = (...args) => new Promise((done, bad) => { execFile(process.execPath, [join(plugin, 'scripts/factory.mjs'), ...args], { cwd: dir, env }, (err, out, errText) => (err ? bad(new Error(out + errText)) : done(out))); });
  await cli('init', 'new', 'App');
  await cli('open');
  const local = () => JSON.parse(readFileSync(join(dir, '.factory/local.json'), 'utf8'));
  const first = local();
  const get = async (path) => {
    const res = await fetch(`http://127.0.0.1:${first.port}${path}`, { headers: { 'x-factory-token': first.token }, signal: AbortSignal.timeout(2000) });
    assert.equal(res.status, 200);
    return res.json();
  };
  const ping = () => get('/ping').catch(() => null);
  const [pid] = servers(dir);
  assert.equal(servers(dir).length, 1);
  return { plugin, dir, local, first, get, ping, pid, version: (await ping()).version };
}

// The open page: it asks /state all the time.
const poll = (s, check) => until(async () => { await s.get('/state').catch(() => {}); return check(); });
const tookOver = async (s) => {
  await poll(s, async () => ((await s.ping())?.version ?? s.version) !== s.version);
  await until(() => !servers(s.dir).includes(s.pid) && servers(s.dir).length === 1);
  assert.deepEqual(s.local(), s.first, 'same port and token');
};

after(() => {
  for (const { temp, dir } of temps) {
    for (const pid of servers(dir)) process.kill(pid);
    rmSync(temp, { recursive: true, force: true });
  }
});

test('a changed plugin replaces the running server on the same port', { timeout: 15_000 }, async () => {
  const s = await start();
  appendFileSync(join(s.plugin, 'scripts/server.mjs'), '// update\n');
  await tookOver(s);
});

test('code that cannot load leaves the old server, and the repair takes over', { timeout: 15_000 }, async () => {
  const s = await start();
  const file = join(s.plugin, 'scripts/core.mjs');
  const good = readFileSync(file, 'utf8');
  writeFileSync(file, `${good}\nconst half = {\n`);
  for (let i = 0; i < 9; i++) { await s.get('/state').catch(() => {}); await wait(500); } // two checks of the version
  assert.equal((await s.ping()).version, s.version);
  assert.deepEqual(servers(s.dir), [s.pid]);
  writeFileSync(file, good);
  await tookOver(s);
});
