#!/usr/bin/env node
// The workspace: a page on this computer only. It shows the project and takes the user's decisions.
// Started by factory.mjs. It stops by itself when nobody uses it.
import { spawn } from 'node:child_process';
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join } from 'node:path';
import { addRecord, change, drift, hashFiles, isWhole, readChain } from './chain.mjs';
import {
  ASKS, PLUGIN, TRACKS, UserError, activeRun, addEvent, answersFile, applyAsk, applyDecide, applyReview, currentStep, gateFile, getStep, inputFile, insideProject, load,
  guarded, needsReason, openGate, proofFile, readEvents, readJson, readModel, readProof, readySections, repoRules, repos, save, savedDiff, shownFiles, snippet, stepsOf, writeJson,
} from './core.mjs';
import { checkCves, readCves } from './cve.mjs';
import { getGithub, makePr, previewPr, readGithub, toolsReady } from './github.mjs';
import { readCommands, readRules, saveRules } from './rules.mjs';
import { openFile, readTree, realFile } from './tree.mjs';
import { readAgents, readTeam, saveTeam } from './team.mjs';
import { SECRET_VALUE, checkModel } from './model.mjs';
import { readLimits, readUsage } from './usage.mjs';

const UI = join(PLUGIN, 'scripts/ui');
const IDLE_MS = 45 * 60_000;
const PROTOTYPE_CSP = "sandbox allow-scripts; default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; font-src data:";
const PAGE_CSP = "default-src 'none'; style-src 'self' 'unsafe-inline'; script-src 'self'; img-src 'self' data:; connect-src 'self'; frame-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
const IMAGES = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.gif': 'image/gif' };
const PARTS = { '.css': 'text/css; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8' };

// Changes when a file of the plugin changes, so an old server is replaced after an update.
export const version = () => createHash('sha256').update([join(PLUGIN, 'scripts'), UI, join(PLUGIN, 'data')]
  .flatMap((d) => readdirSync(d).map((f) => statSync(join(d, f))).filter((s) => s.isFile()).map((s) => `${s.size}:${s.mtimeMs}`)).join()).digest('hex').slice(0, 16);

let lastModel = null; // Claude may be writing the file right now: then show the last good one
function modelView(dir, run, current) {
  const rules = repoRules(dir);
  let broken;
  try { lastModel = readModel(dir); } catch (err) { broken = err.message; }
  const model = lastModel ?? {};
  let problems = [];
  try { if (lastModel) problems = checkModel(model, readySections(run, current), run.v ?? 1, ...rules); } catch (err) { problems = [{ id: 'model', message: `cannot be checked: ${err.message}` }]; }
  return { model, problems: broken ? [{ id: 'model', message: broken }, ...problems] : problems };
}

// Which settings have a value in the local .env files. Only the names: a value never leaves the file.
const envNames = (dir) => ['.env', '.env.local'].flatMap((f) => {
  try { return [...readFileSync(join(dir, f), 'utf8').matchAll(/^\s*(?:export\s+)?([A-Za-z_]\w*)[ \t]*=[ \t]*\S/gm)].map((m) => m[1]); } catch { return []; }
});

// The choices of this page: the colors and the daily limit.
const readUi = (dir) => { try { return readJson(join(dir, '.factory/ui.json')); } catch { return {}; } };
const saveUi = (dir, more) => writeJson(join(dir, '.factory/ui.json'), { ...readUi(dir), ...more });

// Read from the diffs once for each version of them: the page asks every second.
let lastDiff = {};
function diffView(dir, gate) {
  const asks = gate.input.asks ?? [];
  const key = JSON.stringify([gate.id, hashFiles(dir, [...shownFiles(gate.input), ...asks.map((a) => a.file)])]);
  if (lastDiff.key !== key) {
    const diff = savedDiff(dir, gate.input);
    const snippets = Object.fromEntries(asks.map((a) => [a.id, snippet(dir, diff, a)]).filter(([, s]) => s));
    lastDiff = { key, value: { guarded: guarded(diff), snippets } };
  }
  return lastDiff.value;
}

function view(dir) {
  const state = load(dir);
  const run = activeRun(state);
  const waiting = openGate(dir);
  const gate = waiting?.kind === 'listen' ? null : waiting;
  const chain = readChain(dir);
  const read = (file) => { try { return existsSync(file) ? readJson(file) : undefined; } catch { return undefined; } };
  const { model, problems } = modelView(dir, run, gate?.kind === 'review' && !gate.input.more ? currentStep(run)?.id : null);
  const steps = stepsOf(run).map((s) => {
    const review = read(inputFile(dir, run, s.id, 'review'));
    const { phases, slices, reviewer, group, id, title, status, size, never, sizeReason, slices_done, files_approved, files_shown, comment, lead, helps, plan, decides, think, inputs, work, checklist, accepted, deliverable, at, guide, more, model, mustAsk } = s;
    return { phases, slices, reviewer, group, id, title, status, size, never, sizeReason, slices_done, files_approved, files_shown, comment, lead, helps, plan, decides, think, inputs, work, checklist, accepted, deliverable, at, guide, more, model, mustAsk,
      extra: read(answersFile(dir, run, id, 'ask')), asked: read(inputFile(dir, run, id, 'decide')), answer: read(answersFile(dir, run, id, 'decide')),
      review, proof: readProof(dir, run, review, model), approval: read(answersFile(dir, run, id, 'review')) };
  });
  const current = currentStep(run)?.id;
  return {
    theme: readUi(dir).theme, app: state.app, run: { id: run.id, title: run.title, track: TRACKS[run.track].title, unit: TRACKS[run.track].unit, started: run.started },
    runs: state.runs.map((r) => ({ id: r.id, title: r.title, track: TRACKS[r.track].title, done: !currentStep(r) })),
    current, steps, gate: gate && { id: gate.id, step: gate.step, kind: gate.kind, at: gate.at, input: gate.input, hashes: gate.hashes, needsReason: gate.kind === 'review' && needsReason(gate.input),
      ...(gate.kind === 'review' && { proof: readProof(dir, run, gate.input, model), ...diffView(dir, gate) }) },
    designs: hashFiles(dir, [...new Set([...state.runs.flatMap((r) => stepsOf(r).flatMap((s) => [...(s.files_approved ?? []), ...(s.files_shown ?? [])])), ...(gate?.input.files ?? [])])].filter((f) => /\.html$/i.test(f))),
    kinds: run.kinds ?? state.runs.findLast((r) => r.kinds)?.kinds ?? ['web'], tools: readRules(dir), team: readTeam(dir), agents: readAgents(dir).slice(-100), github: readGithub(dir), repos: repos(dir), rootGit: existsSync(join(dir, '.git')), cves: readCves(dir),
    commands: readCommands(dir).slice(-300).map(({ tail, ...c }) => c),
    listening: waiting?.kind === 'listen', inEnv: envNames(dir), drift: drift(dir, chain), whole: isWhole(chain),
    chain: chain.map(({ hash, parent, at, action, run: r, step, slice, summary, files }) => ({ hash, parent, at, action, run: r, step, slice, summary, files: Object.keys(files) })),
    events: readEvents(dir), model, problems,
  };
}

function submit(dir, body) {
  const gate = openGate(dir);
  if (!gate || gate.kind === 'listen' || body.gateId !== gate.id) throw new UserError('This decision is not open any more. The page will refresh.');
  const state = load(dir);
  const run = activeRun(state);
  const step = getStep(run, gate.step);
  if (run.id !== gate.run || step.status !== gate.status) throw new UserError('The project changed. Ask Claude to open this step again.');
  if (gate.kind === 'review' && body.action === 'approve') {
    const hashes = hashFiles(dir, shownFiles(gate.input));
    const moved = shownFiles(gate.input).filter((f) => hashes[f] !== gate.hashes[f]);
    if (moved.length) {
      writeJson(gateFile(dir), { ...gate, hashes });
      throw new UserError(`Not approved: ${moved.join(', ')} changed while this page was open. The new version is shown now. Read it, then approve again.`);
    }
  }
  const answer = { decide: applyDecide, ask: applyAsk, review: applyReview }[gate.kind](run, step, gate.input, body);
  const file = answersFile(dir, run, step.id, gate.kind);
  const earlier = gate.kind === 'ask' && existsSync(file) ? readJson(file).questions : [];
  writeJson(file, { ...answer, ...(gate.kind === 'ask' && { questions: [...earlier, ...answer.questions] }), savedAt: new Date().toISOString() });
  if (gate.kind === 'review') {
    const { summary, logic, roles } = gate.input;
    addRecord(dir, { action: answer.action, run: run.id, step: step.id, slice: gate.input.slice, summary, logic, roles, comment: answer.comment }, shownFiles(gate.input));
  }
  save(dir, state);
  addEvent(dir, { kind: gate.kind !== 'review' ? 'decided' : answer.action === 'approve' ? 'approved' : 'changes', run: run.id, step: step.id, slice: gate.input.slice, text: answer.comment });
  writeJson(gateFile(dir), { ...gate, answer });
}

// Files that the user adds to a request. They can show private things, so they stay out of Git.
const ATTACHED = /^\.factory\/attachments\/[0-9a-f]{8}-[\w.-]{1,80}$/;
const ATTACH_TYPES = ['.png', '.jpg', '.jpeg', '.webp', '.gif', '.pdf', '.txt', '.md', '.csv', '.json', '.log'];
function upload(dir, name, data) {
  const clean = String(name).replace(/[^\w.-]+/g, '-').slice(-80);
  if (!ATTACH_TYPES.includes(extname(clean).toLowerCase())) throw new UserError(`This kind of file cannot be added. Use ${ATTACH_TYPES.join(', ')}`);
  if (!data.length) throw new UserError('This file is empty.');
  if (SECRET_VALUE.test(data.toString('latin1'))) throw new UserError('This file looks like it holds a real key or password. It was not saved.');
  const folder = join(dir, '.factory/attachments');
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, '.gitignore'), '*\n');
  const path = `.factory/attachments/${randomBytes(4).toString('hex')}-${clean}`;
  writeFileSync(join(dir, path), data);
  return path;
}

function comment(dir, body) {
  const text = typeof body.text === 'string' ? body.text.trim().slice(0, 5000) : '';
  const ref = typeof body.ref === 'string' ? body.ref.slice(0, 100) : '';
  if (!text || !ref) throw new UserError('Write what you want first.');
  // Changes made by hand on the Design page. They come from inside the prototype, so only short, plain text is kept.
  const plain = (v) => String(v ?? '').replace(/\s+/g, ' ').slice(0, 600);
  const edits = (body.ask === 'design' && Array.isArray(body.edits) ? body.edits : []).slice(0, 300).map((e) => Object.fromEntries(['what', 'op', 'label', 'target', 'screen', 'prop', 'before', 'after', 'all'].map((k) => [k, plain(e?.[k])])));
  const names = (v, ok = () => true) => (Array.isArray(v) ? v : []).filter((x) => typeof x === 'string' && ok(x)).slice(0, 20).map((x) => plain(x).slice(0, 300));
  const extra = Object.fromEntries(Object.entries({ page: plain(body.page).slice(0, 100), file: plain(body.file).slice(0, 300), about: names(body.about), attached: names(body.attached, (x) => ATTACHED.test(x) && existsSync(join(dir, x))) }).filter(([, v]) => v.length));
  if (!Object.hasOwn(ASKS, body.ask) || body.ask === 'idea') throw new UserError('Choose what Claude must do.');
  addEvent(dir, { kind: 'comment', id: `C${readEvents(dir).filter((e) => e.kind === 'comment').length + 1}`, run: activeRun(load(dir)).id, ref, ask: body.ask, text, ...(edits.length && { edits }), ...extra });
  // "Send now": closes the open question without an answer, so Claude wakes up. The step stays as it is.
  const gate = body.now && openGate(dir);
  if (gate && gate.kind !== 'listen') {
    addEvent(dir, { kind: 'paused', run: gate.run, step: gate.step });
    writeJson(gateFile(dir), { ...gate, answer: { action: 'requests' } });
  }
}

// One server for each project. True when another one of ours already does this work; an older one is asked to quit.
// Runs only after all code of this process loaded, so a half saved file never takes a working server away.
async function taken({ port, token }, started) {
  const origin = `http://127.0.0.1:${port}`;
  const call = (path, method = 'GET') => fetch(origin + path, { method, headers: { 'x-factory-token': token, origin }, signal: AbortSignal.timeout(1000) })
    .then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const theirs = (await call('/ping'))?.version;
  if (!theirs) return false;
  if (theirs === started || theirs === version()) return true;
  await call('/quit', 'POST');
  return false;
}

function serve(dir) {
  const localFile = join(dir, '.factory/local.json');
  const local = existsSync(localFile) ? readJson(localFile) : { port: 0, token: randomBytes(24).toString('hex') };
  const started = version();
  let lastUse = Date.now();
  let watchedUntil = 0;
  let checked = 0;
  let tried = started;

  // The page reads its files fresh, so after an update it needs the new routes too. A new process takes over.
  // Each version is tried once: code that cannot load leaves this server running, without a restart loop.
  const renew = () => {
    if (Date.now() - checked < 2000) return;
    checked = Date.now();
    let now;
    try { now = version(); } catch { return; } // a file is being replaced
    if (now === started || now === tried) return;
    tried = now;
    spawn(process.execPath, [import.meta.filename, dir], { detached: true, stdio: 'ignore' }).on('error', () => {}).unref();
  };

  // Only files that a review of this project lists can be opened. They stay open while Claude works on the user's changes.
  const frameKey = (path) => createHmac('sha256', local.token).update(`frame ${path}`).digest('hex');
  const withFrames = (v) => ({ ...v, frames: Object.fromEntries(Object.keys(v.designs).map((f) => [f, frameKey(f)])) });
  const allowed = (path) => {
    if (ATTACHED.test(path ?? '')) return true;
    const state = load(dir);
    if (state.runs.some((r) => stepsOf(r).some((s) => s.files_approved?.includes(path) || s.files_shown?.includes(path)))) return true;
    // The picture of a phone check: only the one that the proof of its slice names.
    const slice = /^docs\/shots\/([A-Za-z0-9-]{1,40})\/(?:ios|android)(?:-\d+)?\.png$/.exec(path ?? '')?.[1];
    if (slice && state.runs.some((r) => { try { return readJson(proofFile(dir, r, slice)).checks.some((c) => c.shot === path); } catch { return false; } })) return true;
    const gate = openGate(dir);
    return gate?.kind === 'review' ? shownFiles(gate.input).includes(path) : gate?.input?.files?.includes(path);
  };

  const server = createServer((req, res) => {
    const send = (code, type, body, headers = {}) => {
      res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', ...headers });
      res.end(body);
    };
    const json = (code, value) => send(code, 'application/json', JSON.stringify(value));
    const host = `127.0.0.1:${server.address().port}`;
    if (req.headers.host !== host) return json(403, { error: 'wrong host' }); // stops DNS rebinding
    const url = new URL(req.url, `http://${host}`);
    // The files of the page itself hold no project data, so they need no token.
    if (req.method === 'GET' && /^\/ui\/[a-z]+\.(css|mjs)$/.test(url.pathname)) {
      const name = url.pathname.slice(4);
      const file = join(name === 'model.mjs' ? join(PLUGIN, 'scripts') : UI, name);
      return existsSync(file) ? send(200, PARTS[extname(file)], readFileSync(file)) : json(404, { error: 'not found' });
    }
    const token = Buffer.from(String(req.headers['x-factory-token'] ?? url.searchParams.get('t') ?? ''));
    // The key of a frame opens one prototype and nothing else. Its scripts can read it.
    const inFrame = req.method === 'GET' && url.pathname === '/file' && url.searchParams.has('frame') && /\.html$/i.test(url.searchParams.get('path') ?? '');
    const same = (key) => { const good = Buffer.from(key); return token.length === good.length && timingSafeEqual(token, good); };
    if (!same(local.token) && !(inFrame && same(frameKey(url.searchParams.get('path'))))) return json(403, { error: 'Open the link that Claude printed.' });
    lastUse = Date.now();

    try {
      if (req.method === 'GET' && url.pathname === '/') return send(200, 'text/html; charset=utf-8', readFileSync(join(UI, 'index.html')), { 'content-security-policy': PAGE_CSP });
      if (req.method === 'GET' && url.pathname === '/ping') return json(200, { version: started, watched: Date.now() < watchedUntil });
      if (req.method === 'GET' && url.pathname === '/state') {
        // Browsers slow down hidden tabs to one call a minute, so a hidden page counts as open for longer.
        watchedUntil = Date.now() + (url.searchParams.has('hidden') ? 65_000 : 5000);
        renew();
        const body = JSON.stringify(withFrames(view(dir)));
        const rev = createHash('sha256').update(body).digest('hex').slice(0, 16);
        return url.searchParams.get('rev') === rev ? json(200, { rev, same: true }) : send(200, 'application/json', `{"rev":"${rev}","view":${body}}`);
      }
      if (req.method === 'GET' && url.pathname === '/process') {
        const data = (name) => readJson(join(PLUGIN, 'data', name));
        return json(200, { phases: data('phases.json'), feeds: data('feeds.json'), roles: data('roles.json'), flows: data('flows.json'), looks: data('looks.json'), services: data('services.json'), guides: Object.fromEntries(readdirSync(join(PLUGIN, 'guide')).filter((f) => f.endsWith('.md')).map((f) => [f.slice(0, -3), /^#+ (.+)/m.exec(readFileSync(join(PLUGIN, 'guide', f), 'utf8'))?.[1] ?? f])) });
      }
      // Not part of /state: it changes often and the page asks for it less often.
      if (req.method === 'GET' && url.pathname === '/usage') return json(200, { ...readUsage(dir), limit: readUi(dir).limit, limits: readLimits(), statusline: join(PLUGIN, 'scripts/statusline.mjs') });
      if (req.method === 'GET' && url.pathname === '/command') return json(200, readCommands(dir).find((c) => c.id === url.searchParams.get('id')) ?? {});
      if (req.method === 'GET' && url.pathname === '/change') return json(200, change(dir, openGate(dir), { hash: url.searchParams.get('hash'), since: url.searchParams.get('since') }));
      if (req.method === 'GET' && url.pathname === '/guide') {
        const name = url.searchParams.get('name') ?? '';
        const figure = url.searchParams.has('figure');
        const file = join(PLUGIN, 'guide', figure ? `figures/${name}.svg` : `${name}.md`);
        return /^[a-z0-9-]+$/.test(name) && existsSync(file) ? send(200, figure ? IMAGES['.svg'] : 'text/plain; charset=utf-8', readFileSync(file), { 'content-security-policy': "sandbox; default-src 'none'; style-src 'unsafe-inline'" }) : json(404, { error: 'not found' });
      }
      if (req.method === 'GET' && url.pathname === '/tree') return json(200, readTree(dir));
      if (req.method === 'GET' && url.pathname === '/code') {
        const path = url.searchParams.get('path') ?? '';
        const type = extname(path).toLowerCase();
        if (!url.searchParams.has('image')) return json(200, openFile(dir, path, { diff: url.searchParams.has('diff') }));
        const real = IMAGES[type] && readTree(dir).files.some((f) => f.path === path && !f.locked) && realFile(dir, path);
        return real && extname(real).toLowerCase() === type ? send(200, IMAGES[type], readFileSync(real), { 'content-security-policy': "sandbox; default-src 'none'; style-src 'unsafe-inline'" }) : json(404, { error: 'not found' });
      }
      if (req.method === 'GET' && url.pathname === '/file') {
        const path = url.searchParams.get('path');
        const real = allowed(path) && insideProject(dir, path);
        if (!real) return json(404, { error: 'not found' });
        const type = extname(real).toLowerCase();
        // On the Design page the prototype gets one more script, which selects things. The file on disk stays the same.
        const screen = /^[\w.-]{1,80}$/.exec(url.searchParams.get('screen') ?? '')?.[0];
        const canvas = url.searchParams.has('edit') ? `<script data-v="${hashFiles(dir, [path])[path]}">${readFileSync(join(UI, 'canvas.mjs'), 'utf8')}</script>`
          : screen ? `<script data-screen="${screen}">${readFileSync(join(UI, 'only.mjs'), 'utf8')}</script>` : '';
        if (url.searchParams.has('frame') && type === '.html') return send(200, 'text/html; charset=utf-8', readFileSync(real, 'utf8') + canvas, { 'content-security-policy': PROTOTYPE_CSP });
        if (IMAGES[type]) return send(200, IMAGES[type], readFileSync(real), { 'content-security-policy': "sandbox; default-src 'none'; style-src 'unsafe-inline'" });
        return send(200, 'text/plain; charset=utf-8', readFileSync(real));
      }
      if (req.method === 'POST' && ['/submit', '/comment', '/upload', '/theme', '/limit', '/tools', '/team', '/github', '/cves', '/quit'].includes(url.pathname)) {
        if (req.headers.origin !== `http://${host}`) return json(403, { error: 'wrong origin' });
        const chunks = [];
        let size = 0;
        req.on('data', (c) => { size += c.length; if (size > (url.pathname === '/upload' ? 1e7 : 1e6)) req.destroy(); else chunks.push(c); });
        req.on('end', async () => {
          if (url.pathname === '/quit') {
            // The port is free at once. The process ends when the open requests have their answer.
            json(200, { ok: true });
            server.close(() => process.exit(0));
            setInterval(() => server.closeIdleConnections(), 100);
            setTimeout(() => process.exit(0), 30_000);
            return;
          }
          try {
            if (url.pathname === '/upload') return json(200, { path: upload(dir, url.searchParams.get('name') ?? '', Buffer.concat(chunks)) });
            const raw = Buffer.concat(chunks).toString('utf8');
            // The history goes into Git, so a key must not get into it.
            if (SECRET_VALUE.test(raw)) throw new UserError('This looks like a real key or password. It was not saved. Write only the name of the secret.');
            const body = JSON.parse(raw);
            if (url.pathname === '/theme') { if (!['', 'light', 'dark'].includes(body.theme)) throw new UserError('Choose system, light or dark.'); saveUi(dir, { theme: body.theme || undefined }); return json(200, { ok: true }); }
            if (url.pathname === '/limit') { if (body.limit !== '' && !(typeof body.limit === 'number' && body.limit > 0 && body.limit <= 1e6)) throw new UserError('Write the limit in dollars, more than 0.'); saveUi(dir, { limit: body.limit || undefined }); return json(200, { ok: true }); }
            if (url.pathname === '/tools') { if (body.do === 'ready') return json(200, { tools: await toolsReady() }); saveRules(dir, body); return json(200, { ok: true }); }
            if (url.pathname === '/team') { saveTeam(dir, body); return json(200, { ok: true }); }
            if (url.pathname === '/cves') { await checkCves(dir); return json(200, { ok: true }); }
            if (url.pathname === '/github') return json(200, await { get: getGithub, preview: previewPr, make: makePr }[Object.hasOwn({ get: 1, preview: 1, make: 1 }, body.do) ? body.do : 'get'](dir, body));
            if (url.pathname === '/submit') submit(dir, body); else comment(dir, body);
            return json(200, { ok: true });
          } catch (err) {
            return json(err instanceof UserError ? 422 : 400, { error: err instanceof UserError ? err.message : 'The answer could not be saved.' });
          }
        });
        return undefined;
      }
      return json(404, { error: 'not found' });
    } catch (err) { return json(err instanceof UserError ? 404 : 500, { error: err.message }); }
  });

  server.on('listening', () => { local.port = server.address().port; writeJson(localFile, local); });
  let tries = 3;
  const listen = async () => {
    if (local.port && await taken(local, started)) process.exit(0);
    server.listen(local.port, '127.0.0.1');
  };
  // A busy port can be another new server of ours, so look again before a second port is used.
  server.on('error', (err) => {
    if (err.code !== 'EADDRINUSE' || !local.port) throw err;
    if (!--tries) local.port = 0; // another program holds it
    setTimeout(listen, 100);
  });
  listen();
  setInterval(() => { if (Date.now() - lastUse > IDLE_MS && !openGate(dir)) process.exit(0); }, 60_000);
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(import.meta.filename)) serve(process.argv[2]);
