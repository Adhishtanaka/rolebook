// Tokens and money, from the session files that Claude Code writes. Only numbers are read: no text of a conversation is kept.
// The format is internal to Claude Code and may change: a line that does not fit is skipped.
import { execFileSync } from 'node:child_process';
import { closeSync, openSync, readFileSync, readSync, readdirSync, realpathSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import { PLUGIN, repos } from './core.mjs';
import { AGENTS } from './team.mjs';

const PRICES = JSON.parse(readFileSync(join(PLUGIN, 'data/prices.json'), 'utf8'));
export const configDir = () => resolve(process.env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude'));
const DAYS = 14;
const KINDS = ['input', 'write', 'read', 'output'];
const dayOf = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const num = (v) => (Number.isFinite(v) && v > 0 ? v : 0);
const real = (p) => { try { return realpathSync(p); } catch { return null; } };
const names = (dir, options) => { try { return readdirSync(dir, options); } catch { return []; } };

const trees = new Map(); // git is asked once a minute
function worktrees(dir) {
  let known = trees.get(dir);
  if (!known || Date.now() - known.at > 60_000) {
    let all = [];
    for (const at of [dir, ...repos(dir).map((name) => join(dir, name))]) {
      try { all.push(...execFileSync('git', ['worktree', 'list', '--porcelain'], { cwd: at, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 3000 }).split('\n').filter((l) => l.startsWith('worktree ')).map((l) => l.slice(9))); } catch { /* no git */ }
    }
    trees.set(dir, known = { at: Date.now(), all });
  }
  return known.all;
}

// The session files of this project and of their agents. Only real .jsonl files inside <config>/projects.
function sessionFiles(dir) {
  const root = real(join(configDir(), 'projects'));
  if (!root) return [];
  const sessions = new Set();
  for (const folder of new Set([dir, real(dir) ?? dir, ...worktrees(dir)])) {
    const at = join(root, folder.replace(/[^a-zA-Z0-9]/g, '-'));
    for (const f of names(at)) if (f.endsWith('.jsonl')) sessions.add(join(at, f));
  }
  // Sessions that started elsewhere, for example in a parent folder: the guard remembered them.
  let saved = '';
  try { saved = readFileSync(join(dir, '.factory/sessions.jsonl'), 'utf8'); } catch { /* none */ }
  for (const line of saved.split('\n')) { try { const { path } = JSON.parse(line); if (typeof path === 'string') sessions.add(path); } catch { /* empty or broken line */ } }
  const inside = (p) => { const r = p.endsWith('.jsonl') && real(p); return r && r.startsWith(root + sep) && r.endsWith('.jsonl') ? r : null; };
  const all = new Map(); // path -> is it a file of an agent
  for (const s of sessions) {
    const main = inside(s);
    if (!main) continue;
    all.set(main, false);
    const agents = join(main.slice(0, -6), 'subagents');
    for (const f of names(agents, { recursive: true })) { const a = /(^|[/\\])agent-[^/\\]*\.jsonl$/.test(f) && inside(join(agents, f)); if (a) all.set(a, true); }
  }
  return [...all];
}

// New whole lines after `from`. Gives back where the next read starts.
function readLines(file, from, size, each) {
  const fd = openSync(file, 'r');
  try {
    const chunk = Buffer.alloc(Math.min(1 << 20, size - from));
    let at = from; let rest = Buffer.alloc(0);
    while (at < size) {
      const n = readSync(fd, chunk, 0, Math.min(chunk.length, size - at), at);
      if (!n) break;
      at += n;
      const data = rest.length ? Buffer.concat([rest, chunk.subarray(0, n)]) : chunk.subarray(0, n);
      let start = 0;
      for (let end; (end = data.indexOf(10, start)) >= 0; start = end + 1) each(data.subarray(start, end));
      rest = Buffer.from(data.subarray(start)); // a half line stays for the next read
    }
    return at - rest.length;
  } finally { closeSync(fd); }
}

function row(line) {
  if (!line.includes('"usage"')) return null;
  try {
    const { message: m, timestamp } = JSON.parse(line);
    const u = m.usage; const at = new Date(timestamp);
    if (typeof m.id !== 'string' || !/^[\w.:[\]-]{1,80}$/.test(m.model) || Number.isNaN(at.getTime())) return null;
    const written = num(u.cache_creation_input_tokens); const hour = num(u.cache_creation?.ephemeral_1h_input_tokens);
    return { id: m.id, model: m.model, day: dayOf(at), fast: u.speed === 'fast', input: num(u.input_tokens), hour, write: Math.max(written, hour + num(u.cache_creation?.ephemeral_5m_input_tokens)), read: num(u.cache_read_input_tokens), output: num(u.output_tokens) };
  } catch { return null; }
}

const agentRole = (file) => {
  try {
    const type = String(JSON.parse(readFileSync(`${file.slice(0, -6)}.meta.json`, 'utf8')).agentType);
    const name = type.slice(9);
    return type.startsWith('rolebook:') && Object.hasOwn(AGENTS, name) ? AGENTS[name] : 'Other agents';
  } catch { return null; }
};

// Dollars of one message, or null when the model has no known price.
export function cost(r) {
  const id = Object.keys(PRICES.models).find((m) => r.model.startsWith(m));
  if (!id) return null;
  let p = PRICES.models[id];
  if (p.over && r.input + r.write + r.read > p.over) p = p.long;
  if (r.fast && p.fast) p = { ...p, ...p.fast };
  return (r.input * p.input + (r.write - r.hour) * p.write5m + r.hour * p.write1h + r.read * p.read + r.output * p.output) / 1e6;
}

const zero = () => ({ input: 0, write: 0, read: 0, output: 0, usd: 0, unknown: 0, lower: false });
function count(sum, r, usd) {
  for (const k of KINDS) sum[k] += r[k];
  if (usd === null) sum.unknown += KINDS.reduce((n, k) => n + r[k], 0); else sum.usd += usd;
  // The cache prices of a fast answer are not known, so its cost is a lower guess.
  if (r.fast && usd !== null) sum.lower = true;
}

const caches = new Map(); // for each project: what was already read
export function readUsage(dir, now = new Date()) {
  const key = `${configDir()}\n${dir}`;
  if (!caches.has(key)) caches.set(key, { files: new Map(), rows: new Map(), bytes: 0 });
  const cache = caches.get(key);
  const days = Array.from({ length: DAYS }, (_, i) => dayOf(new Date(now.getFullYear(), now.getMonth(), now.getDate() - (DAYS - 1 - i))));
  const since = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (DAYS - 1)).getTime();
  const files = sessionFiles(dir);
  for (const [file, isAgent] of files) {
    try {
      const { size, mtimeMs } = statSync(file);
      if (mtimeMs < since) continue; // nothing in it is new enough to be shown
      let seen = cache.files.get(file);
      if (!seen || size < seen.size) cache.files.set(file, seen = { size: 0, pos: 0, role: isAgent ? null : 'Claude' });
      if (size === seen.size) continue;
      seen.role ??= agentRole(file);
      seen.pos = readLines(file, seen.pos, size, (line) => {
        const r = row(line);
        if (!r || r.model === '<synthetic>') return;
        // A copy of a message of the main session in the file of an agent stays with the main session.
        cache.rows.set(r.id, { ...r, role: cache.rows.get(r.id)?.role === 'Claude' ? 'Claude' : seen.role ?? 'Other agents' });
      });
      cache.bytes += size - seen.size;
      seen.size = size;
    } catch { /* gone or not readable */ }
  }
  const byDay = new Map(days.map((d) => [d, zero()])); const roles = new Map(); const models = new Map();
  const into = (map, name) => map.get(name) ?? map.set(name, zero()).get(name);
  let counted = 0;
  for (const r of cache.rows.values()) {
    const day = byDay.get(r.day);
    if (!day) continue;
    const usd = cost(r);
    for (const sum of [day, into(roles, r.role), into(models, r.model)]) count(sum, r, usd);
    counted += 1;
  }
  const list = (map) => [...map].map(([name, sum]) => ({ name, ...sum })).sort((a, b) => b.usd - a.usd || b.output - a.output);
  return { today: byDay.get(days.at(-1)), days: days.map((day) => ({ day, ...byDay.get(day) })), roles: list(roles), models: list(models), files: files.length, counted, prices: { date: PRICES.date, source: PRICES.source } };
}

// The plan limits that scripts/statusline.mjs saved.
export function readLimits() {
  try {
    const saved = JSON.parse(readFileSync(join(configDir(), 'rolebook-limits.json'), 'utf8'));
    const window = (w) => (Number.isFinite(w?.used_percentage) && Number.isFinite(w?.resets_at) ? { used: Math.min(100, Math.max(0, w.used_percentage)), resets: w.resets_at * 1000 } : null);
    return { at: Date.parse(saved.at) || 0, fiveHour: window(saved.five_hour), sevenDay: window(saved.seven_day) };
  } catch { return null; }
}
