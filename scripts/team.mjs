// The team: which model works for each role, and the agents that ran.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { addRecord } from './chain.mjs';
import { fail, writeJson } from './core.mjs';
import { readLog, savedInPage } from './rules.mjs';

const FILE = '.factory/team.json';
export const MODELS = ['haiku', 'sonnet', 'opus'];
// Opus plans, Sonnet writes code, Haiku sorts. The agent files have the same models: a test checks it.
const START = { PM: 'opus', UX: 'opus', TL: 'opus', SEC: 'opus', DEV: 'sonnet', QA: 'sonnet', OPS: 'sonnet', ROUTE: 'haiku' };
export const AGENTS = { 'product-manager': 'PM', 'ux-designer': 'UX', 'tech-lead': 'TL', security: 'SEC', developer: 'DEV', 'qa-engineer': 'QA', 'devops-engineer': 'OPS', router: 'ROUTE' };
const roleOf = (agent) => { const name = String(agent ?? ''); return name.startsWith('rolebook:') && Object.hasOwn(AGENTS, name.slice(9)) ? AGENTS[name.slice(9)] : null; };

export function readTeam(dir) {
  const plain = { models: { ...START }, start: START, edited: false };
  const trust = savedInPage(dir, FILE, 'team');
  if (trust === null) return plain;
  if (!trust) return { ...plain, edited: true };
  try {
    for (const [who, model] of Object.entries(JSON.parse(readFileSync(join(dir, FILE), 'utf8')).models)) if (Object.hasOwn(START, who) && MODELS.includes(model)) plain.models[who] = model;
    return plain;
  } catch { return { ...plain, edited: true }; }
}
export function saveTeam(dir, body) {
  const { models } = readTeam(dir);
  const all = typeof body?.models === 'object' && body.models !== null ? Object.entries(body.models) : [];
  if (!all.length) fail('Send the models.');
  for (const [who, model] of all) {
    if (!Object.hasOwn(START, who) || !MODELS.includes(model)) fail(`Choose a role (${Object.keys(START).join(', ')}) and a model (${MODELS.join(', ')}).`);
    models[who] = model;
  }
  writeJson(join(dir, FILE), { models });
  addRecord(dir, { action: 'team', summary: 'Models of the team' }, [FILE]);
}

// May this agent start? Only for the agents of Role Book. The call can set the model, and that wins over the agent file.
export function checkAgent(dir, { subagent_type: agent, model }) {
  const who = roleOf(agent);
  if (!who) return null;
  const want = readTeam(dir).models[who];
  const got = model || START[who];
  return { who, want, ok: String(got).toLowerCase().includes(want), reason: `Role Book: the user chose ${want} for ${agent}, not ${got}. Start it again with "model": "${want}" in the Agent call.` };
}

// ---------- the agents that ran ----------
export function readAgents(dir) {
  const rows = new Map(); const byAgent = new Map();
  for (const { k, ...row } of readLog(dir, 'agents.jsonl')) {
    if (k === 'start') rows.set(row.id, { ...row });
    else if (k === 'stop') { const run = byAgent.get(row.agent); if (run) Object.assign(run, { ok: true, ms: new Date(row.at) - new Date(run.at) }); } // it worked in the background
    else if (rows.has(row.id)) { const { at, id, agent, ...rest } = row; Object.assign(rows.get(id), rest); if (agent) byAgent.set(agent, rows.get(id)); }
  }
  return [...rows.values()];
}
