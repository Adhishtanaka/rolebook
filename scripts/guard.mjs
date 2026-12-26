// Hook for the Bash tool: applies the user's rules before a command, and saves every command and its result.
// Hook for the Agent tool: a role works with the model that the user chose, and every agent is saved.
// It runs in every project of the user, so nothing heavy is imported before we know that this is a Role Book project.
import { execFileSync } from 'node:child_process';
import { appendFileSync, existsSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';

const WHO = { 'product-manager': 'PM', 'ux-designer': 'UX', 'tech-lead': 'TL', developer: 'DEV', 'qa-engineer': 'QA', 'devops-engineer': 'OPS', security: 'SEC' };
const GUARDED = /(?<![\w.-])(git|gh|gcloud|gsutil|aws|az|docker|kubectl|helm|terraform|tofu|npm|pnpm|yarn|adb|simctl|emulator)(?![\w-])/i;
const MAX = 2e6;
const KEEP = 1e6;

// A work tree may hold its own copy of .factory, or be far away: the main folder of its repo counts first.
function projectOf(from) {
  if (!from) return null;
  for (let dir = resolve(from); ; dir = dirname(dir)) {
    let linked = false;
    try { linked = statSync(join(dir, '.git')).isFile(); } catch { /* no .git here */ }
    if (linked) {
      try {
        const main = dirname(resolve(dir, execFileSync('git', ['rev-parse', '--git-common-dir'], { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 3000 }).trim()));
        // The main folder can be a child repo of the project, and the work tree can be anywhere.
        for (let up = main; ; up = dirname(up)) {
          if (existsSync(join(up, '.factory/state.json'))) return up;
          if (up === dirname(up)) break;
        }
      } catch { /* not a working git folder */ }
    }
    if (existsSync(join(dir, '.factory/state.json'))) return dir;
    if (dir === dirname(dir)) return null;
  }
}

function write(dir, row, name = 'commands.jsonl') {
  const file = join(dir, '.factory', name);
  // Projects that started before this log have no ignore line, and a new file would make the work tree dirty.
  const ignore = join(dir, '.factory/.gitignore');
  if (existsSync(ignore) && !readFileSync(ignore, 'utf8').split('\n').includes(name)) appendFileSync(ignore, `\n${name}\n`);
  appendFileSync(file, JSON.stringify(row) + '\n');
  if (statSync(file).size <= MAX) return;
  // shortcut: a row that another hook adds during this rewrite is lost. Lock the file if that ever matters.
  const data = readFileSync(file);
  writeFileSync(`${file}.tmp`, data.subarray(data.indexOf(10, data.length - KEEP) + 1));
  renameSync(`${file}.tmp`, file);
}

// Which session files belong to this project, for the token counter. Also for a session that started in a parent folder.
function remember(dir, path) {
  try {
    if (typeof path !== 'string' || !path.endsWith('.jsonl')) return;
    const file = join(dir, '.factory/sessions.jsonl');
    if (existsSync(file) && readFileSync(file, 'utf8').includes(JSON.stringify(path))) return;
    write(dir, { path }, 'sessions.jsonl');
  } catch { /* the counter never changes a decision */ }
}

const stepNow = async (dir) => {
  try {
    const { activeRun, currentStep, load } = await import('./core.mjs');
    return currentStep(activeRun(load(dir)))?.id ?? null;
  } catch { return null; /* a broken state.json has its own message */ }
};
const say = (permissionDecision, permissionDecisionReason) => process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision, permissionDecisionReason } }));

async function agent(input, dir) {
  const at = new Date().toISOString();
  const keep = (row) => write(dir, row, 'agents.jsonl');
  if (input.hook_event_name === 'SubagentStop') return input.agent_id && keep({ k: 'stop', agent: input.agent_id, at });
  const { checkAgent } = await import('./team.mjs');
  const found = checkAgent(dir, input.tool_input ?? {});
  if (!found) return undefined;
  const { hide } = await import('./rules.mjs');
  if (input.hook_event_name === 'PreToolUse') {
    if (!found.ok) say('deny', found.reason);
    return keep({ k: 'start', id: input.tool_use_id, at, who: found.who, want: found.want, step: await stepNow(dir), text: hide(input.tool_input.description ?? '').slice(0, 200), ...(!found.ok && { said: 'deny' }) });
  }
  const out = input.tool_response ?? {};
  const failed = input.hook_event_name === 'PostToolUseFailure';
  return keep({ k: 'end', id: input.tool_use_id, at, ...(out.resolvedModel && { model: out.resolvedModel }),
    ...(failed ? { ok: false } : Number.isFinite(out.totalDurationMs) ? { ok: true, ms: out.totalDurationMs, tools: out.totalToolUseCount } : { agent: out.agentId ?? out.agent_id }) });
}

async function main(input) {
  if (['Agent', 'Task'].includes(input.tool_name) || input.hook_event_name === 'SubagentStop') {
    const dir = projectOf(input.cwd) ?? projectOf(process.env.CLAUDE_PROJECT_DIR);
    if (!dir) return undefined;
    remember(dir, input.transcript_path);
    return agent(input, dir);
  }
  const command = input.tool_input?.command;
  if (input.tool_name !== 'Bash' || typeof command !== 'string') return undefined;
  // CLAUDE_PROJECT_DIR: a "cd" out of the project must not switch the rules off.
  const dir = projectOf(input.cwd) ?? projectOf(process.env.CLAUDE_PROJECT_DIR);
  if (!dir) return undefined;
  remember(dir, input.transcript_path);
  const before = input.hook_event_name === 'PreToolUse';
  let rules, decided;
  try {
    rules = await import('./rules.mjs');
    if (before) {
      const agent = String(input.agent_type ?? '');
      const who = (agent.startsWith('rolebook:') && WHO[agent.slice(9)]) || 'Claude';
      decided = { who, agent, ...rules.decide(command, who, rules.readRules(dir), input.cwd) };
    }
  } catch (err) {
    // A broken guard must not open the guarded tools, and must not stop all other work.
    if (before && GUARDED.test(command)) say('deny', `Role Book could not check this command (${String(err.message).slice(0, 200)}). Tell the user.`);
    return undefined;
  }
  if (decided && decided.said !== 'none') say(decided.said, decided.reason);
  try {
    const at = new Date().toISOString();
    if (before) {
      const step = await stepNow(dir);
      const { who, agent, tools, kind, said, reason } = decided;
      write(dir, { k: 'start', id: input.tool_use_id, at, who, agent, step, cwd: relative(dir, input.cwd ?? dir) || '.', command: rules.hide(command).slice(0, 4000), tools, kind, said, reason });
    } else {
      const out = input.tool_response ?? {};
      const failed = input.hook_event_name === 'PostToolUseFailure';
      const exit = failed ? Number(/^Exit code (\d+)/.exec(input.error)?.[1] ?? NaN) : 0;
      const text = failed ? String(input.error ?? '') : [out.stdout, out.stderr].filter(Boolean).join('\n');
      const result = out.backgroundTaskId ? { tail: 'Started in the background. No result is saved.' }
        : { ok: !failed && !out.interrupted, ...(Number.isNaN(exit) || out.interrupted ? {} : { exit }), ...((input.is_interrupt || out.interrupted) && { stopped: true }),
          tail: rules.hide(text.slice(-20_000)).replace(/\n$/, '').split('\n').slice(-40).join('\n').slice(-4000) };
      write(dir, { k: 'end', id: input.tool_use_id, at, ms: input.duration_ms, ...result });
    }
  } catch { /* the log never changes a decision */ }
  return undefined;
}

try {
  await main(JSON.parse(readFileSync(0, 'utf8')));
} catch { /* no opinion */ }
