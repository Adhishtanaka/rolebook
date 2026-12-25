// The token and money counter, with made-up session files.
import assert from 'node:assert/strict';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, test } from 'node:test';
import { cost, readLimits, readUsage } from '../scripts/usage.mjs';

process.env.TZ = 'Asia/Colombo'; // UTC+5:30, so the local day differs from the UTC day
const ROOT = join(import.meta.dirname, '..');
const dirs = [];
const temp = () => { const d = realpathSync(mkdtempSync(join(tmpdir(), 'rb-usage-'))); dirs.push(d); return d; };
after(() => { for (const d of dirs) rmSync(d, { recursive: true, force: true }); });
const put = (file, text) => { mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, text); };
const NOW = new Date('2026-03-10T12:00:00+05:30');
const line = (id, { model = 'claude-sonnet-5-6', at = '2026-03-10T10:00:00+05:30', ...usage } = {}) => `${JSON.stringify({ timestamp: at, message: { id, model, content: [{ type: 'text', text: 'SECRET WORDS' }], usage: { input_tokens: 0, output_tokens: 0, ...usage } } })}\n`;
function setup() {
  const config = temp(); const dir = temp();
  process.env.CLAUDE_CONFIG_DIR = config;
  const folder = join(config, 'projects', dir.replace(/[^a-zA-Z0-9]/g, '-'));
  return { config, dir, folder, session: join(folder, 'one.jsonl') };
}

test('one message counts once, only the new part is read, and a half line waits', () => {
  const { dir, folder, session } = setup();
  const last = line('m1', { input_tokens: 1000, output_tokens: 500 });
  put(session, line('m1', { input_tokens: 1000, output_tokens: 1 }) + last + 'not json "usage"\n' + line('s', { model: '<synthetic>', output_tokens: 9 }));
  put(join(folder, 'one/subagents/agent-a.jsonl'), line('a1', { output_tokens: 100 }) + last);
  put(join(folder, 'one/subagents/agent-a.meta.json'), '{"agentType":"rolebook:developer"}');
  put(join(folder, 'one/subagents/agent-b.jsonl'), line('b1', { output_tokens: 7 }));
  put(join(folder, 'one/subagents/agent-b.meta.json'), '{"agentType":"general-purpose"}');
  const first = readUsage(dir, NOW);
  assert.equal(first.today.output, 607);
  assert.deepEqual(first.roles.map((r) => [r.name, r.output]).sort(), [['Claude', 500], ['DEV', 100], ['Other agents', 7]]);
  assert.equal(JSON.stringify(first).includes('SECRET'), false);
  const next = line('m2', { output_tokens: 20 });
  writeFileSync(session, readFileSync(session, 'utf8').replaceAll('1000', '9999') + next.slice(0, 40)); // the old part changes, but is not read again
  assert.deepEqual([readUsage(dir, NOW).today.output, readUsage(dir, NOW).today.input], [607, 1000]);
  appendFileSync(session, next.slice(40));
  assert.equal(readUsage(dir, NOW).today.output, 627);
});

test('prices: cache 1 hour and 5 minutes, long Haiku prompts, fast, and an unknown model', () => {
  const tokens = { model: 'claude-sonnet-5-6-20261001', fast: false, input: 0, write: 2e6, hour: 1e6, read: 0, output: 0 };
  assert.equal(cost(tokens), 4 + 2.5);
  const haiku = { model: 'claude-haiku-5-5', fast: false, input: 100_000, write: 0, hour: 0, read: 0, output: 1e6 };
  assert.equal(cost(haiku), 0.01 + 0.5);
  assert.equal(cost({ ...haiku, input: 100_001 }), (100_001 * 0.5) / 1e6 + 2.5);
  assert.equal(cost({ ...haiku, model: 'claude-opus-5-6', fast: true, input: 1e6 }), 8 + 40);
  const { dir, session } = setup();
  put(session, line('u', { model: 'claude-next-9', output_tokens: 50 }) + line('w', { cache_creation_input_tokens: 1e6, cache_creation: { ephemeral_1h_input_tokens: 1e6 } }) + line('f', { model: 'claude-opus-5-6', speed: 'fast', output_tokens: 1e6 }));
  const { today } = readUsage(dir, NOW);
  assert.deepEqual([today.usd, today.unknown, today.lower, today.write, today.output], [4 + 40, 50, true, 1e6, 1e6 + 50]);
});

test('days are local days, 14 of them', () => {
  const { dir, session } = setup();
  put(session, line('late', { at: '2026-03-09T18:29:00Z', output_tokens: 1 }) + line('early', { at: '2026-03-09T18:31:00Z', output_tokens: 2 }) + line('old', { at: '2026-02-20T10:00:00Z', output_tokens: 4 }));
  const { today, days } = readUsage(dir, NOW);
  assert.equal(today.output, 2);
  assert.deepEqual([days.length, days.at(-2).output, days.reduce((n, d) => n + d.output, 0)], [14, 1, 3]);
});

test('work trees and remembered sessions count, paths outside the projects folder do not', () => {
  const { config, dir } = setup();
  const tree = join(temp(), 'tree');
  const git = (...args) => execFileSync('git', ['-c', 'user.email=a@b', '-c', 'user.name=a', ...args], { cwd: dir, stdio: 'ignore' });
  git('init'); git('commit', '--allow-empty', '-m', 'x'); git('worktree', 'add', tree);
  put(join(config, 'projects', tree.replace(/[^a-zA-Z0-9]/g, '-'), 't.jsonl'), line('t', { output_tokens: 1 }));
  const parent = join(config, 'projects/-parent/p.jsonl');
  put(parent, line('p', { output_tokens: 2 }));
  const outside = join(temp(), 'o.jsonl');
  put(outside, line('o', { output_tokens: 4 }));
  const sneaky = join(config, 'projects/-parent/../../x.jsonl');
  put(sneaky, line('x', { output_tokens: 8 }));
  put(join(dir, '.factory/sessions.jsonl'), [parent, outside, sneaky].map((path) => JSON.stringify({ path })).join('\n'));
  assert.equal(readUsage(dir, NOW).today.output, 3);
});

test('the guard remembers a session file once', () => {
  const { config, dir } = setup();
  put(join(dir, '.factory/state.json'), '{"runs":[{"id":"001-new","track":"new","steps":{}}]}');
  put(join(dir, '.factory/.gitignore'), 'local.json\n');
  const path = join(config, 'projects/-parent/p.jsonl');
  const input = { hook_event_name: 'PreToolUse', tool_name: 'Bash', cwd: dir, transcript_path: path, tool_input: { command: 'ls' } };
  for (let i = 0; i < 2; i++) spawnSync(process.execPath, [join(ROOT, 'scripts/guard.mjs')], { input: JSON.stringify(input) });
  assert.equal(readFileSync(join(dir, '.factory/sessions.jsonl'), 'utf8'), `${JSON.stringify({ path })}\n`);
  assert.match(readFileSync(join(dir, '.factory/.gitignore'), 'utf8'), /^sessions\.jsonl$/m);
});

test('the status line saves only the limits and keeps the old output', () => {
  const { config } = setup();
  const file = join(config, 'rolebook-limits.json');
  const run = (input, ...args) => spawnSync(process.execPath, [join(ROOT, 'scripts/statusline.mjs'), ...args], { input, encoding: 'utf8' });
  const input = JSON.stringify({ model: { display_name: 'Opus' }, cwd: '/secret', rate_limits: { five_hour: { used_percentage: 41.5, resets_at: 2000000000 } } });
  assert.equal(run(input, 'cat').stdout, input);
  assert.equal(run(input).stdout, 'Opus, 5 hour 42%\n');
  assert.deepEqual(Object.keys(JSON.parse(readFileSync(file, 'utf8'))), ['at', 'five_hour']);
  assert.equal(statSync(file).mode & 0o777, 0o600);
  assert.deepEqual([readLimits().fiveHour, readLimits().sevenDay], [{ used: 41.5, resets: 2000000000000 }, null]);
  const broken = run('nonsense', 'printf ok');
  assert.deepEqual([broken.status, broken.stdout, broken.stderr], [0, 'ok', '']);
  assert.equal(existsSync(file), true);
});

test('the theme keeps the limit, and the other way round', { timeout: 15_000 }, async (t) => {
  const { dir } = setup();
  put(join(dir, '.factory/state.json'), '{"app":"x","runs":[{"id":"001-new","track":"new","title":"t","steps":{}}]}');
  const server = spawn(process.execPath, [join(ROOT, 'scripts/server.mjs'), dir], { stdio: 'ignore' });
  t.after(() => server.kill());
  let local;
  while (!local?.port) { await new Promise((r) => setTimeout(r, 50)); try { local = JSON.parse(readFileSync(join(dir, '.factory/local.json'), 'utf8')); } catch { /* not yet */ } }
  const origin = `http://127.0.0.1:${local.port}`;
  const post = (path, body) => fetch(origin + path, { method: 'POST', headers: { 'x-factory-token': local.token, origin }, body: JSON.stringify(body) }).then((r) => r.status);
  assert.equal(await post('/limit', { limit: 5 }), 200);
  assert.equal(await post('/theme', { theme: 'dark' }), 200);
  assert.equal(await post('/limit', { limit: -1 }), 422);
  assert.deepEqual(JSON.parse(readFileSync(join(dir, '.factory/ui.json'), 'utf8')), { theme: 'dark', limit: 5 });
  assert.equal((await fetch(`${origin}/usage`)).status, 403);
});
