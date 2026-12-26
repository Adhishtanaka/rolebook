#!/usr/bin/env node
// Role Book: commands for Claude. The user decides and approves in the workspace page (server.mjs).
// Approval is only possible from the page: no command here can approve a step.
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join, relative } from 'node:path';
import {
  PLUGIN, SLICE_CHECKS, TRACKS, UserError, activeRun, addEvent, answersFile, checkDecide, checkReview, currentStep, describeAnswer, describeRequests, fail, findProject,
  CHECKS_FILE, insideProject, gateFile, getStep, guideText, inputFile, isDone, load, openComments, openGate, readEvents, readJson, readModel, readySections, repoRules, save, shownFiles, stepsOf, writeJson,
} from './core.mjs';
import { drift, hashFiles, isWhole, readChain } from './chain.mjs';
import { draw, notDrawn, weak } from './draw.mjs';
import { KINDS, RUNS, STORES, STYLES, TYPES, checkModel, dataHints, itemsOf, neighbours } from './model.mjs';
import { version } from './server.mjs';
import { checkCves, cveText, readCves } from './cve.mjs';
import { AGENTS, readTeam } from './team.mjs';

// ---------- commands ----------
function init(track, title) {
  if (!TRACKS[track] || !title) fail('Use: init <new|feature|bug|migrate> "<title>"');
  let dir;
  try { dir = findProject(); } catch { dir = process.cwd(); }
  const file = join(dir, '.factory/state.json');
  const state = existsSync(file) ? load(dir) : { app: basename(dir), runs: [] };
  const open = state.runs.length && currentStep(activeRun(state));
  if (open) fail(`"${activeRun(state).title}" is not finished (next step: ${open.id}). Finish it first.`);
  const id = `${String(state.runs.length + 1).padStart(3, '0')}-${track}`;
  state.runs.push({ id, v: 4, track, title, started: new Date().toISOString(), steps: {} });
  save(dir, state);
  writeFileSync(join(dir, '.factory/.gitignore'), 'local.json\ngate.json\nui.json\ngithub.json\ncves.json\ncommands.jsonl\nagents.jsonl\nsessions.jsonl\n*.tmp\n');
  addEvent(dir, { kind: 'started', run: id, text: title });
  console.log(`Started ${id} in ${dir}`);
  status(dir);
}

function status(dir = findProject()) {
  const run = activeRun(load(dir));
  const next = currentStep(run);
  const requests = describeRequests(dir);
  console.log(`${run.id}: ${run.title}`);
  if (requests) console.log(`\nRequests from the user. Do these first, then: reply <id> "<answer>". No gate opens before that\n${requests}\n`);
  const chain = readChain(dir);
  if (!isWhole(chain)) console.log('\nWARNING: .factory/chain.jsonl was edited. Tell the user.\n');
  const moved = drift(dir, chain);
  if (moved.length) console.log(`\nChanged after the user approved them. Put them in the next review: ${moved.join(', ')}\n`);
  for (const s of stepsOf(run)) console.log(`${s.id === next?.id ? '->' : '  '} ${s.id.padEnd(14)} ${s.status.padEnd(9)} ${s.size}${s.slices_done ? `  slices approved: ${s.slices_done.join('; ')}` : ''}`);
  if (!next) return console.log('Finished. Run: listen (in the background). It waits until the user asks for more work in the page. Then: init feature|bug|migrate "<title>"');
  const todo = {
    todo: 'read its context, then open the decide gate',
    decided: 'the user has decided: make the deliverable, then open the review gate',
    changes: `the user asked for changes: ${next.comment}`,
    recheck: 'an earlier step changed: check this deliverable again, then open the review gate',
  };
  console.log(`\nNext: ${next.id} (${todo[next.status]})`);
}

// The headings of a reference file that fit this app, so an agent does not read about stores and hosts that nobody uses.
function fits(dir, name) {
  let model = {};
  try { model = readModel(dir) ?? {}; } catch { /* the check of the model says what is wrong */ }
  const parts = model.parts ?? [];
  const used = { data: [...(model.tables ?? []).map((t) => STORES[t.store]), ...parts.map((p) => STORES[p.type])], apis: (model.endpoints ?? []).map((e) => STYLES[e.style ?? 'rest']), running: parts.map((p) => p.runs && { name: RUNS[p.runs.on] }) }[name];
  const names = [...new Set((used ?? []).filter(Boolean).map((x) => x.name))];
  return names.length ? names.join(', ') : 'all of it';
}

function context(id) {
  const dir = findProject();
  const state = load(dir);
  const run = activeRun(state);
  const step = getStep(run, id);
  const out = [`# ${step.title}  (step: ${id}, status: ${step.status}, size: ${step.size})`, `App: ${state.app}. Work: ${run.title}`];
  try { const about = readModel(dir)?.notes?.about; if (about) out.push(`What we are building: ${about}`); } catch { /* the check of the model says what is wrong */ }
  const kinds = run.kinds ?? state.runs.findLast((r) => r.kinds)?.kinds;
  if (kinds) out.push(`What the user builds: ${kinds.map((k) => KINDS[k]).join(', ')}. Read ${join(PLUGIN, 'skills/factory/references/platforms.md')} for what this means in each step.`);
  if (step.slices_done) out.push(`Slices already approved: ${step.slices_done.join('; ')}`);
  if (step.comment) out.push(`\n## The user asked for changes\n${step.comment}`);
  if (['threats', 'ci', 'launch', 'maintenance'].includes(id)) out.push(`\n## Known holes (CVE). Run: cve\n${cveText(readCves(dir))}`);
  const requests = describeRequests(dir);
  if (requests) out.push(`\n## Requests from the user. Do these first, then: reply <id> "<answer>"\n${requests}`);
  if (step.sizeReason) out.push(`Reason for the size: ${step.sizeReason}`);
  const list = (title, rows) => rows.length && out.push(`\n## ${title}\n${rows.map((r) => `- ${Array.isArray(r) ? `${r[0]}: ${r[1]}` : r}`).join('\n')}`);
  if (id === 'size') list('Steps to size (full, light or skip)', stepsOf(run).filter((s) => s.id !== 'size').map((s) => `${s.id}: ${s.title}${s.never ? ` [cannot be skipped: ${s.never}]` : ''}`));
  list('Input you need, and who would know (in this factory: ask the user)', step.inputs);
  list('Who decides what. Put these to the user', step.decides);
  list('Always ask these, with exactly this question id', step.mustAsk ?? []);
  list('Think about', step.think);
  list('Work per role', step.work);
  if (step.checklist.length) list(`Deliverable: ${step.deliverable}. Review checks must be exactly these`, step.checklist);
  if (step.accepted) out.push(`Accepted when: ${step.accepted}`);
  list('Usual files', step.files ?? []);
  if (step.read) list('Rules for this step. Read the general lines and the parts that fit', step.read.map((name) => [join(PLUGIN, `skills/factory/references/${name}.md`), fits(dir, name)]));
  if (step.model) list('Add these sections to .factory/model.json in this step (format: references/model.md)', step.model);
  if (step.slices) {
    list('Checks for each slice', SLICE_CHECKS);
    out.push(`\nBefore the review of a slice, run its checks from the project folder: node "${join(PLUGIN, 'scripts/check.mjs')}" <slice id> <worktree>\nPut "branch" (the branch of the slice) in the review file.`);
    if (!existsSync(join(dir, CHECKS_FILE))) out.push(`${CHECKS_FILE} is missing. Write it ({"checks": [{"name": "All tests", "command": "npm test", "timeout": 600}]}) and put it in the files of a review, so the user approves it.`);
  }
  const team = readTeam(dir).models;
  out.push(`Models that the user chose. Set "model" in each Agent call: ${Object.entries(AGENTS).map(([name, who]) => `rolebook:${name} ${team[who]}`).join(', ')}`);
  out.push(`Roles for the "roles" list of the review: ${[step.lead, ...step.helps].join(', ')}`);
  if (step.reviewer) out.push('\nThis step needs findings from a new review agent (tech-lead, security or qa-engineer, not the one who did the work) before the review gate.');

  const decisions = [];
  const files = [];
  for (const r of state.runs) {
    for (const s of stepsOf(r)) {
      if (s.files_approved) files.push(...s.files_approved.map((f) => `${f} (${r.id}/${s.id})`));
      for (const kind of ['decide', 'ask']) {
        const file = answersFile(dir, r, s.id, kind);
        if (!existsSync(file) || (kind === 'decide' && r === run && s.id === id && s.status === 'todo')) continue;
        // Older runs: only where to look. Their documents already hold the result.
        if (r !== run) decisions.push(`### ${r.id}/${s.id}: ${relative(dir, file)}`);
        else if (s.id !== 'size' || kind === 'ask') decisions.push(`### ${s.id}${kind === 'ask' ? ' (extra questions)' : ''}\n${describeAnswer(readJson(file))}`);
      }
    }
  }
  if (decisions.length) out.push('\n## Decisions the user already made. Do not contradict them', ...decisions);
  list('Approved files. Read the ones this step needs', [...new Set(files)]);

  const seen = new Set();
  for (const ref of step.guide) {
    const text = guideText(ref);
    const aiRef = /^AI-STEP: (\S+)$/m.exec(readFileSync(join(PLUGIN, 'guide', `${ref.split('#')[0]}.md`), 'utf8'))?.[1];
    out.push(`\n---- GUIDE ${ref} (its RoomBook example shows the level of detail, not your app) ----\n${text.replace(/^AI-STEP: .*$/m, '').trim()}`);
    if (aiRef) seen.add(aiRef);
  }
  for (const ref of seen) if (!step.guide.includes(ref) && !['ai-qa', 'ai-devops', 'ai-plan'].includes(ref)) out.push(`\n---- GUIDE ${ref} (traps when AI does this step) ----\n${guideText(ref).trim()}`);
  list('More guide files, read them when you need them', (step.more ?? []).map((m) => join(PLUGIN, 'guide', `${m}.md`)));
  console.log(out.join('\n'));
}

function reopen(id, reason) {
  if (!reason) fail('Use: reopen <step> "<reason>"');
  const dir = findProject();
  const state = load(dir);
  const run = activeRun(state);
  const target = getStep(run, id);
  if (target.status === 'todo') fail(`"${id}" was not started yet.`);
  const steps = stepsOf(run);
  run.steps[id] = { ...run.steps[id], status: 'changes', comment: reason };
  const later = id === 'size' ? [] : steps.slice(steps.findIndex((s) => s.id === id) + 1).filter((s) => s.status === 'approved' || s.slices_done);
  for (const s of later) run.steps[s.id].status = 'recheck';
  save(dir, state);
  addEvent(dir, { kind: 'reopened', run: run.id, step: id, text: reason, recheck: later.map((s) => s.id) });
  console.log(`Reopened ${id}. To check again: ${later.map((s) => s.id).join(', ') || 'nothing'}`);
}

function reply(id, answer) {
  const dir = findProject();
  if (!answer || !openComments(dir).some((c) => c.id === id)) fail('Use: reply <id of an open comment> "<answer>"');
  addEvent(dir, { kind: 'reply', to: id, ref: readEvents(dir).find((e) => e.id === id).ref, text: answer });
  console.log('Answer saved.');
}

function model() {
  const dir = findProject();
  const run = activeRun(load(dir));
  const data = readModel(dir) ?? fail('There is no .factory/model.json yet.');
  const errors = checkModel(data, readySections(run, currentStep(run)?.id), run.v ?? 1, ...repoRules(dir));
  if (errors.length) fail(`${errors.length} problems in model.json:\n- ${errors.map((e) => `${e.id}: ${e.message}`).join('\n- ')}`);
  const better = ['data', 'design', 'migrations', 'plan', 'expand'].includes(currentStep(run)?.id) ? dataHints(data) : [];
  console.log(`model.json is complete for this step. No broken links.${better.length ? `\nLook at the data again (skills/factory/references/data.md), or say in the review why it is right:\n- ${better.join('\n- ')}` : ''}`);
}

// Prints only what is asked for, so nobody has to read the whole model.
function show(...wanted) {
  const data = readModel(findProject()) ?? fail('There is no .factory/model.json yet.');
  const items = itemsOf(data);
  const near = neighbours(items);
  const line = (id) => `${id}  ${items.get(id).title}`;
  if (!wanted.length) return console.log(Object.keys(TYPES).map((t) => `${t}: ${(data[t] ?? []).length}`).join('\n'));
  for (const id of wanted) {
    if (TYPES[id]) console.log(`# ${id}\n${[...items.keys()].filter((x) => items.get(x).type === id).map(line).join('\n') || '(empty)'}\n`);
    else if (items.has(id)) console.log(`# ${items.get(id).type}\n${JSON.stringify(items.get(id).raw)}\nLinked:\n${[...(near.get(id) ?? [])].map((x) => `  ${line(x)}`).join('\n') || '  nothing'}\n`);
    else fail(`"${id}" is not in model.json. Use an id, or a section: ${Object.keys(TYPES).join(', ')}`);
  }
}

function drawFile(file = 'docs/ui/prototype.json') {
  const dir = findProject();
  const real = insideProject(dir, file);
  if (!real || !/\.json$/i.test(real)) fail(`There is no ${file} in the project. Format: ${join(PLUGIN, 'skills/factory/references/screens.md')}`);
  let spec;
  try { spec = JSON.parse(readFileSync(real, 'utf8')); } catch (err) { fail(`${file} is not JSON: ${err.message}`); }
  const { html, errors } = draw(spec);
  if (errors.length) fail(`Not drawn. ${errors.length} problems in ${file}:\n- ${errors.join('\n- ')}`);
  const out = real.replace(/\.json$/i, '.html');
  if (existsSync(out) && !/ data-to-state|class="Screen"/.test(readFileSync(out, 'utf8'))) fail(`${relative(dir, out)} was written by hand. Move it to another name first, so it is not lost.`);
  writeFileSync(out, html);
  const open = notDrawn(spec, readModel(dir));
  const better = weak(spec);
  console.log(`Drawn: ${file.replace(/\.json$/i, '.html')}, ${Object.keys(spec.screens).length} screens.${open.length ? `\nNot there yet:\n- ${open.join('\n- ')}` : ''}${better.length ? `\nMake it better (skills/factory/references/design.md):\n- ${better.join('\n- ')}` : ''}`);
}

// ---------- workspace server ----------
function openBrowser(url) {
  if (process.env.FACTORY_NO_OPEN) return;
  const [cmd, args] = process.platform === 'darwin' ? ['open', [url]]
    : process.platform === 'win32' ? ['rundll32', ['url.dll,FileProtocolHandler', url]] : ['xdg-open', [url]];
  spawn(cmd, args, { stdio: 'ignore', detached: true }).on('error', () => {}).unref(); // the link is printed too
}
const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });

async function ensureServer(dir) {
  const file = join(dir, '.factory/local.json');
  const call = async (path, method = 'GET') => {
    const { port, token } = readJson(file);
    const origin = `http://127.0.0.1:${port}`;
    const res = await fetch(origin + path, { method, headers: { 'x-factory-token': token, origin }, signal: AbortSignal.timeout(2000) });
    return res.ok ? res.json() : null;
  };
  const ping = () => (existsSync(file) ? call('/ping').catch(() => null) : null);
  let live = await ping();
  if (live && live.version !== version()) { await call('/quit', 'POST').catch(() => {}); await wait(300); live = null; } // the plugin was updated
  if (!live) {
    spawn(process.execPath, [join(PLUGIN, 'scripts/server.mjs'), dir], { detached: true, stdio: 'ignore' }).unref();
    for (let i = 0; i < 50 && !live; i++) { await wait(100); live = await ping(); }
    if (!live) fail(`The workspace did not start. To see why: node "${join(PLUGIN, 'scripts/server.mjs')}" "${dir}"`);
  }
  const { port, token } = readJson(file);
  return { link: `http://127.0.0.1:${port}/?t=${token}`, ping };
}

async function open() {
  const { link } = await ensureServer(findProject());
  console.log(link);
  openBrowser(link);
}

// Writes the gate file, and removes it when this command ends in any way.
function hold(dir, mine) {
  writeJson(gateFile(dir), mine);
  const close = () => { try { if (readJson(gateFile(dir)).id === mine.id) rmSync(gateFile(dir)); } catch { /* already gone */ } };
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => { close(); process.exit(1); });
  return close;
}

// All steps are done: wait until the user asks for a feature, a bug fix or anything else in the page.
async function listen() {
  const dir = findProject();
  if (currentStep(activeRun(load(dir)))) fail('There is still a step to do. See: status');
  if (openGate(dir)) fail('Something is already waiting for the user in this project.');
  const close = hold(dir, { id: randomBytes(8).toString('hex'), pid: process.pid, kind: 'listen' });
  try {
    const { link, ping } = await ensureServer(dir);
    console.log(`Listening for new work from the user\n${link}`);
    for (let n = 0; !openComments(dir).length; n++) { await wait(1000); if (n % 10 === 9 && !(await ping())) await ensureServer(dir); }
    console.log(`\n=== REQUESTS FROM THE USER ===\n${describeRequests(dir)}\nStart new work with init, then reply to the request.`);
  } finally { close(); }
}

async function gate(id, kind) {
  if (!['decide', 'ask', 'review'].includes(kind)) fail('Use: gate <step> <decide|ask|review>');
  const dir = findProject();
  const state = load(dir);
  const run = activeRun(state);
  const step = getStep(run, id);
  const next = currentStep(run);
  if (isDone(step)) fail(`"${id}" is already ${step.status}. To change it: reopen ${id} "<reason>"`);
  if (next.id !== id) fail(`"${next.id}" comes first (status: ${next.status}).`);
  if (id === 'size' && kind === 'review') fail('The size step has only a decide gate.');
  const requests = describeRequests(dir);
  if (requests && kind !== 'ask') fail(`The user asked for something first. Do it, then: reply <id> "<answer>". If you need a fact from the user, use: gate ${id} ask\n${requests}`);
  const file = inputFile(dir, run, id, kind);
  if (!existsSync(file)) fail(`Write ${relative(process.cwd(), file)} first.`);
  const input = readJson(file);
  const errors = kind !== 'review' ? checkDecide(step, run, input, kind) : checkReview(dir, run, step, input);
  if (errors.length) fail(`${relative(process.cwd(), file)} is not ready:\n- ${errors.join('\n- ')}`);
  if (openGate(dir)) fail('A decision is already open for this project. Answer it, or stop that gate first.');

  const mine = { id: randomBytes(8).toString('hex'), pid: process.pid, run: run.id, step: id, kind, status: step.status, input, at: new Date().toISOString(), ...(kind === 'review' && { hashes: hashFiles(dir, shownFiles(input)) }) };
  // The user can still open these files when the review is closed and Claude works on the changes.
  if (kind === 'review') { run.steps[id] = { ...run.steps[id], files_shown: shownFiles(input) }; save(dir, state); }
  const close = hold(dir, mine);
  try {
    const { link, ping } = await ensureServer(dir);
    addEvent(dir, { kind: 'asked', run: run.id, step: id, gate: kind, slice: input.slice, text: input.summary });
    console.log(`Waiting for the user: ${step.title} (${kind})\n${link}`);
    if (!process.env.FACTORY_NO_OPEN) {
      await wait(2500); // an open page finds the new gate by itself in this time
      if (!(await ping())?.watched) openBrowser(link);
    }
    let answer;
    for (let n = 0; !answer; n++) {
      await wait(400);
      const now = existsSync(gateFile(dir)) ? readJson(gateFile(dir)) : null;
      if (now?.id !== mine.id) fail('This gate was replaced by another one.');
      answer = now.answer;
      if (!answer && n % 25 === 24 && !(await ping())) await ensureServer(dir); // the page must stay reachable
    }
    console.log('\n=== ANSWER FROM THE USER ===');
    if (answer.action === 'requests') console.log('NOT ANSWERED YET. The user sent requests first. The step stays as it is. Do the requests, reply, then open this gate again.');
    else if (kind !== 'review') console.log(answer.sizes ? `${answer.kinds ? `The user builds: ${answer.kinds.join(', ')}\n` : ''}Sizes: ${JSON.stringify(answer.sizes)}${answer.comment ? `\nComment: ${answer.comment}` : ''}` : describeAnswer(answer));
    else console.log(`${answer.action === 'approve' ? 'APPROVED' : 'CHANGES REQUESTED'}${answer.slice ? ` (slice ${answer.slice})` : ''}${answer.comment ? `: ${answer.comment}` : ''}`);
    if (answer.asks) {
      console.log(`Answers to the questions about the code:\n${answer.asks.map((a) => `- ${a.id} ${a.title}: ${[a.ok && 'OK', a.reply.replace(/\n/g, '\n    ')].filter(Boolean).join('. ') || '(no answer)'}`).join('\n')}`);
      if (answer.action === 'approve' && answer.asks.some((a) => a.reply)) console.log('The review is approved. A reply is a note from the user: do it, or answer it, in the next slice.');
    }
    console.log('');
    status(dir);
  } finally { close(); }
}

const [command, ...args] = process.argv.slice(2);
const commands = { listen, cve: async () => console.log(cveText(await checkCves(findProject()))), init: () => init(...args), status: () => status(), context: () => context(args[0]), model, show: () => show(...args), draw: () => drawFile(args[0]), open, gate: () => gate(...args), reopen: () => reopen(...args), reply: () => reply(...args) };
try {
  if (!Object.hasOwn(commands, command)) fail('Use: factory.mjs init <new|feature|bug|migrate> "<title>" | status | context <step> | model | show [id or section]... | draw [file.json] | cve | open | gate <step> <decide|ask|review> | listen | reopen <step> "<reason>" | reply <id> "<answer>"');
  await commands[command]();
} catch (err) {
  if (!(err instanceof UserError)) throw err;
  console.error(err.message);
  process.exitCode = 1;
}
