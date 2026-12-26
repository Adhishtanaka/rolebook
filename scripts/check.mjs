#!/usr/bin/env node
// Runs the checks that the user approved, on a clean commit of a slice, and writes the proof for its review.
// Not a command of factory.mjs on purpose: running project commands must ask the user for permission.
import { spawn } from 'node:child_process';
import { closeSync, copyFileSync, mkdirSync, mkdtempSync, openSync, readSync, realpathSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve, sep } from 'node:path';
import { hashFile } from './chain.mjs';
import { CHECKS_FILE, SLICE_ID, UserError, activeRun, approvedChecks, fail, findProject, git, load, proofFile, readChecks, readJson, readModel, repoDir, repoRules, repos, writeJson } from './core.mjs';
import { SECRET_VALUE } from './model.mjs';
import { runPhone } from './phone.mjs';
import { hide } from './rules.mjs';

const HIDDEN = 'Output hidden: it looked like it holds a key.';

// The work tree can belong to any repo of the project. `repo` is its child folder, or undefined for the project folder.
function workTree(dir, given) {
  const real = (p) => { try { return realpathSync(p); } catch { return null; } };
  const path = real(resolve(given ?? dir));
  for (const repo of path ? [undefined, ...repos(dir)] : []) {
    let trees;
    try {
      const at = repoDir(dir, repo);
      trees = git(at, ['worktree', 'list', '--porcelain', '-z']).split('\0').filter((l) => l.startsWith('worktree ')).map((l) => l.slice(9));
      if (repo) trees.push(at); // a submodule does not list its own folder
    } catch { continue; }
    if (trees.some((t) => real(t) === path)) return { path, repo };
  }
  return fail(`${given ?? dir} is not a work tree of the git repo of this project. See: git worktree list`);
}

// With child repos, the work tree must be of the repo of the slice (no "repo" = the project folder), and only the checks of that repo count.
function pickChecks(dir, id, repo, checks) {
  const [names, required] = repoRules(dir);
  if (names.length) {
    const want = readModel(dir)?.slices?.find((s) => s?.id === id)?.repo;
    if (!want && required) fail(`Slice ${id} has no "repo" in .factory/model.json. Write one of: ${names.join(', ')}`);
    if (want !== repo) fail(`This is a work tree of ${repo ? `"${repo}"` : 'the project folder'}, but slice ${id} is in ${want ? `"${want}". See: git -C ${want} worktree list` : 'the project folder. See: git worktree list'}`);
  }
  const unknown = checks.flatMap((c) => c.repo ?? []).filter((r) => !names.includes(r));
  if (unknown.length) fail(`${CHECKS_FILE} names a repo that is not in this project: ${unknown.join(', ')}`);
  const mine = checks.filter((c) => !c.repo || c.repo.includes(repo));
  if (!mine.length) fail(`No check in ${CHECKS_FILE} is for ${repo ? `"${repo}"` : 'the project folder'}. Add one, and let the user approve the file.`);
  return mine;
}

function stateOf(path) {
  const read = (...args) => { try { return git(path, args).trim(); } catch { return ''; } };
  const commit = read('rev-parse', '--verify', 'HEAD') || fail(`${path} has no commit yet. Commit the work first.`);
  return { commit, branch: read('rev-parse', '--abbrev-ref', 'HEAD'), dirty: git(path, ['status', '--porcelain', '--untracked-files=normal']).trim() !== '' };
}

let running; // the process group of the check that runs now
const killGroup = () => { try { process.kill(-running.pid, 'SIGKILL'); } catch { running?.kill('SIGKILL'); } };

// shortcut: process groups are POSIX; on Windows only the shell itself is stopped. Use taskkill if Windows matters.
function run({ name, command, timeout }, cwd) {
  return new Promise((done) => {
    const start = Date.now();
    let out = '';
    let timedOut = false;
    let grace;
    const child = running = spawn(command, { cwd, shell: true, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
    for (const stream of [child.stdout, child.stderr]) stream.setEncoding('utf8').on('data', (c) => { out = (out + c).slice(-20_000); });
    const timer = setTimeout(() => { timedOut = true; killGroup(); }, timeout * 1000);
    child.on('exit', () => {
      killGroup(); // nothing that the check started stays alive
      grace = setTimeout(() => { child.stdout.destroy(); child.stderr.destroy(); }, 1000); // a process that left the group can hold the pipe
    });
    child.on('error', (err) => { out += err.message; });
    child.on('close', (code) => {
      clearTimeout(timer); clearTimeout(grace);
      const tail = SECRET_VALUE.test(out) ? HIDDEN : out.replace(/\n$/, '').split('\n').slice(-40).join('\n').slice(-4000);
      done({ name, command, exit: timedOut ? code || 1 : code ?? 1, ms: Date.now() - start, tail, timedOut });
    });
  });
}

// The picture of a phone check goes into the project folder, never through a link to another place.
function keepPicture(dir, from, to) {
  rmSync(join(dir, to), { force: true }); // an old picture must not look like one of this run
  if (!from) return;
  mkdirSync(dirname(join(dir, to)), { recursive: true });
  if (!realpathSync(dirname(join(dir, to))).startsWith(realpathSync(dir) + sep)) fail(`${dirname(to)} leads outside the project.`);
  copyFileSync(from, join(dir, to));
}

// Log files that the app writes while the checks run. Errors in them are shown, they do not fail the run.
function readLogs(dir) {
  const logs = readJson(join(dir, CHECKS_FILE)).logs ?? [];
  const good = (l) => [l?.name, l?.file].every((v) => typeof v === 'string' && v.trim()) && ['browser', 'server', 'app'].includes(l.kind);
  if (!Array.isArray(logs) || logs.length > 10 || !logs.every(good)) fail(`${CHECKS_FILE} has bad logs. Use "logs": [{"name": "Server", "file": "logs/server.log", "kind": "browser|server|app"}], at most 10.`);
  return logs;
}
// Size of a log file, or null if it is not a file inside the work tree (a link must not lead outside).
function logSize(tree, file) {
  try {
    const real = realpathSync(resolve(tree, file));
    const info = statSync(real);
    return real.startsWith(realpathSync(tree) + sep) && info.isFile() ? { real, size: info.size } : null;
  } catch { return null; }
}
function newLines(tree, { name, kind, file }, before) {
  const now = logSize(tree, file);
  if (!now) return { name, kind, file, missing: true, lines: 0, errors: [], tail: [] };
  const from = Math.max(now.size < before ? 0 : before, now.size - 1e6); // smaller: the file was started again
  const data = Buffer.alloc(now.size - from);
  const fd = openSync(now.real, 'r');
  try { readSync(fd, data, 0, data.length, from); } finally { closeSync(fd); }
  const lines = data.toString('utf8').replace(/-----BEGIN[\s\S]*?(-----END[^\n]*|$)/g, '[hidden]').split('\n').filter((l) => l.trim());
  const safe = (list) => list.map((l) => hide(l).slice(0, 400));
  const errors = lines.filter((l) => /error|exception|fatal|panic|unhandled|uncaught|traceback|\bfail(ed|ure)?\b|\bERR\b/i.test(l));
  return { name, kind, file, lines: lines.length, errors: safe(errors.slice(-30)), tail: safe(lines.slice(-60)) };
}

async function main(id, given) {
  if (!SLICE_ID.test(id ?? '')) fail('Use: check.mjs <slice id> [worktree path]. A slice id has only letters, digits and "-", at most 40.');
  const dir = findProject();
  const checks = readChecks(dir);
  const approved = approvedChecks(dir);
  if (!approved.whole) fail('.factory/chain.jsonl was edited, so no approval can be trusted. Tell the user.');
  if (approved.hash !== hashFile(dir, CHECKS_FILE)) fail(`The user has not approved this version of ${CHECKS_FILE}. Put it in the files of a review first.`);
  const { path, repo } = workTree(dir, given);
  const mine = pickChecks(dir, id, repo, checks);
  const file = proofFile(dir, activeRun(load(dir)), id);
  // A phone run stops its devices first, so the process waits for it.
  const stop = new AbortController();
  let onPhone = false;
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => { stop.abort(); if (running) killGroup(); if (!onPhone) process.exit(1); });
  const logs = readLogs(dir).map((log) => ({ log, size: logSize(path, log.file)?.size ?? 0 }));
  const before = stateOf(path);
  const results = [];
  const pictures = []; // [where it was taken, path in the project]
  const temp = mine.some((c) => c.phone) && mkdtempSync(join(tmpdir(), 'rolebook-phone-'));
  for (const check of mine) {
    const result = await run(check, path);
    if (check.phone) {
      const n = pictures.filter(([, , phone]) => phone === check.phone).length;
      const to = `docs/shots/${id}/${check.phone}${n ? `-${n + 1}` : ''}.png`;
      const from = join(temp, `${pictures.length}.png`);
      let ok = false;
      if (result.exit === 0) { // the build worked: the time limit of the check is for the build and the run together
        const start = Date.now();
        onPhone = true;
        const phone = await runPhone({ ...check, timeout: check.timeout - result.ms / 1000 }, path, from, { signal: stop.signal });
        onPhone = false;
        if (stop.signal.aborted) process.exit(1);
        ok = phone.ok;
        Object.assign(result, { exit: ok ? 0 : 1, ms: result.ms + Date.now() - start, tail: phone.tail, ...(phone.device && { device: phone.device }), ...(ok && { shot: to }) });
      }
      pictures.push([ok ? from : null, to, check.phone]);
    }
    results.push(result);
    console.log(`${result.exit === 0 ? 'PASS' : 'FAIL'}  ${result.name}  (${result.timedOut ? `stopped after ${check.timeout} s` : `exit ${result.exit}`}, ${(result.ms / 1000).toFixed(1)} s)`);
  }
  const after = stateOf(path);
  // Only now: a new file in the project folder must not make the work tree look dirty.
  for (const [from, to] of pictures) keepPicture(dir, from, to);
  if (temp) rmSync(temp, { recursive: true, force: true });
  const clean = !before.dirty && !after.dirty && before.commit === after.commit;
  const ok = clean && results.every((r) => r.exit === 0);
  writeJson(file, { slice: id, ...(repo && { repo }), branch: after.branch, commit: after.commit, clean, at: new Date().toISOString(), checks: results, ...(logs.length && { logs: logs.map(({ log, size }) => newLines(path, log, size)) }), ok });
  if (!clean) console.log('NOT CLEAN: there are changes that are not committed (before or after the checks), or the commit moved. Commit, or ignore the files that the checks make. A log file must be ignored by Git too.');
  console.log(`${ok ? 'OK' : 'NOT OK'}  ${id} at ${after.commit.slice(0, 8)}. Proof: ${file}`);
  if (!ok) process.exitCode = 1;
}

try {
  await main(...process.argv.slice(2));
} catch (err) {
  if (!(err instanceof UserError)) throw err;
  console.error(err.message);
  process.exitCode = 1;
}
