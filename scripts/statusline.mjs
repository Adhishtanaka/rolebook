#!/usr/bin/env node
// A status line for Claude Code. It saves the plan limits for the Usage tab. With a command as argument,
// it runs that command with the same input, so your own status line stays. Every error is silent.
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';

let raw = Buffer.alloc(0);
let input = {};
try { raw = readFileSync(0); input = JSON.parse(raw.toString('utf8')); } catch { /* no input */ }

try {
  const pick = (w) => (w ? { used_percentage: w.used_percentage, resets_at: w.resets_at } : undefined);
  const { five_hour: five, seven_day: week } = input.rate_limits ?? {};
  if (five || week) {
    const config = resolve(process.env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude'));
    const file = join(config, 'rolebook-limits.json');
    mkdirSync(config, { recursive: true });
    writeFileSync(`${file}.${process.pid}.tmp`, JSON.stringify({ at: new Date().toISOString(), five_hour: pick(five), seven_day: pick(week) }), { mode: 0o600 });
    renameSync(`${file}.${process.pid}.tmp`, file);
  }
} catch { /* the status line never fails for this */ }

try {
  const [command, ...args] = process.argv.slice(2);
  // One argument is a command line for the shell, as in the settings of Claude Code.
  if (command) spawnSync(command, args, { input: raw, stdio: ['pipe', 'inherit', 'inherit'], shell: !args.length });
  else {
    const part = (text, w) => (Number.isFinite(w?.used_percentage) ? `${text} ${Math.round(w.used_percentage)}%` : '');
    console.log([input.model?.display_name, part('5 hour', input.rate_limits?.five_hour), part('7 day', input.rate_limits?.seven_day)].filter(Boolean).join(', '));
  }
} catch { /* silent */ }
