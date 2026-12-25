import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { checkModel } from '../scripts/model.mjs';
import { AGENTS as TEAM, readTeam } from '../scripts/team.mjs';

const root = join(import.meta.dirname, '..');
const read = (f) => readFileSync(join(root, f), 'utf8');
const json = (f) => JSON.parse(read(f));
const phases = json('data/phases.json');
const tracks = json('data/tracks.json');
const AGENTS = { PM: 'product-manager', UX: 'ux-designer', TL: 'tech-lead', DEV: 'developer', QA: 'qa-engineer', OPS: 'devops-engineer', SEC: 'security' };

test('29 phase skills, each with its checklist', () => {
  const dirs = readdirSync(join(root, 'skills')).filter((d) => /^\d\d-/.test(d)).sort();
  assert.equal(dirs.length, 29);
  for (const [i, p] of phases.entries()) {
    assert.ok(dirs[i].startsWith(String(p.n).padStart(2, '0')), dirs[i]);
    const text = read(`skills/${dirs[i]}/SKILL.md`);
    assert.ok(text.includes(`name: ${dirs[i]}\n`), dirs[i]);
    for (const item of p.checklist) assert.ok(text.includes(`- [ ] ${item}\n`), `${dirs[i]}: ${item}`);
  }
});

test('7 roles and the router, with the models that the page shows first', () => {
  const found = readdirSync(join(root, 'agents')).map((f) => f.replace(/\.md$/, '')).sort();
  assert.deepEqual(found, Object.keys(TEAM).sort());
  assert.deepEqual(found, [...Object.values(AGENTS), 'router'].sort());
  const { start } = readTeam(root);
  for (const a of found) assert.match(read(`agents/${a}.md`), new RegExp(`^model: ${start[TEAM[a]]}$`, 'm'), a);
});

test('every guide file is used by a step, and every lead is an agent', () => {
  const used = new Set();
  for (const step of Object.values(tracks).flatMap((t) => t.steps)) {
    for (const ref of [...(step.guide ?? []), ...(step.more ?? []), ...(step.phases ?? []).map((n) => `s${n}`)]) used.add(ref.split('#')[0]);
    if (step.lead) assert.ok(AGENTS[step.lead], `${step.id}: ${step.lead}`);
    else assert.ok(AGENTS[phases[step.phases[0] - 1].lead], step.id);
  }
  for (const name of [...used]) {
    const ai = /^AI-STEP: (\S+)$/m.exec(read(`guide/${name}.md`))?.[1];
    if (ai) used.add(ai);
  }
  assert.deepEqual(readdirSync(join(root, 'guide')).filter((f) => f.endsWith('.md')).map((f) => f.replace(/\.md$/, '')).filter((f) => !used.has(f)), []);
});

test('the RoomBook example passes the model check', () => {
  assert.deepEqual(checkModel(json('examples/roombook.model.json')), []);
});

test('feeds link phases 1 to 29 only', () => {
  const feeds = json('data/feeds.json');
  assert.ok(feeds.length);
  for (const { from, to } of feeds) for (const n of [from, to]) assert.ok(Number.isInteger(n) && n >= 1 && n <= 29, String(n));
});

test('every figure of the guides is there, and has a caption', () => {
  const lines = readdirSync(join(root, 'guide')).filter((f) => f.endsWith('.md')).flatMap((f) => [...read(`guide/${f}`).matchAll(/^FIGURE: (\S+) \| (.+)$/gm)]);
  assert.deepEqual([...new Set(lines.map((m) => `${m[1]}.svg`))].sort(), readdirSync(join(root, 'guide/figures')).sort());
});

test('two parts of the page never give one class two looks', () => {
  const seen = new Map();
  for (const line of ['app', 'inbox', 'flow', 'proof', 'tools', 'policies', 'sequence', 'screens', 'usecase', 'process', 'system', 'threat'].map((f) => read(`scripts/ui/${f}.css`)).join('\n').split(/@media[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/).join('').matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    for (const name of line[1].split(',').map((s) => s.trim()).filter((s) => /^\.[\w-]+$/.test(s))) {
      for (const prop of line[2].split(';').map((d) => d.split(':')[0].trim()).filter(Boolean)) {
        assert.ok(!seen.has(`${name} ${prop}`), `${name} sets ${prop} twice`);
        seen.set(`${name} ${prop}`, 1);
      }
    }
  }
  assert.ok(seen.size > 100);
});
