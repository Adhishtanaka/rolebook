// State, rules and checks. No network and no output here.
import { execFileSync } from 'node:child_process';
import { appendFileSync, closeSync, existsSync, lstatSync, mkdirSync, openSync, readdirSync, readFileSync, readSync, realpathSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join, relative, resolve, sep } from 'node:path';
import { hashFile, isWhole, readChain } from './chain.mjs';
import { draw } from './draw.mjs';
import { KINDS, TYPES, checkModel, itemsOf, neighbours } from './model.mjs';

export const PLUGIN = join(import.meta.dirname, '..');
export const TRACKS = JSON.parse(readFileSync(join(PLUGIN, 'data/tracks.json'), 'utf8'));
const PHASES = new Map(JSON.parse(readFileSync(join(PLUGIN, 'data/phases.json'), 'utf8')).map((p) => [p.n, p]));
export const SLICE_CHECKS = ['new tests were seen red first', 'all tests pass, old tests not edited', 'reviewed in a fresh context', 'small change, one behaviour'];

export class UserError extends Error {}
export const fail = (msg) => { throw new UserError(msg); };

// ---------- project and state ----------
export function findProject(from = process.cwd()) {
  for (let dir = resolve(from); ; dir = dirname(dir)) {
    if (existsSync(join(dir, '.factory/state.json'))) return dir;
    if (dir === dirname(dir)) fail('No factory project here. Start one with: init new "<app idea>"');
  }
}
export const readJson = (file) => {
  try { return JSON.parse(readFileSync(file, 'utf8')); } catch (err) { return fail(`Cannot read ${file}: ${err.message}`); }
};
export function writeJson(file, value) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(`${file}.tmp`, JSON.stringify(value, null, 2) + '\n');
  renameSync(`${file}.tmp`, file); // a crash never leaves half a file
}
export const load = (dir) => readJson(join(dir, '.factory/state.json'));
export const save = (dir, state) => writeJson(join(dir, '.factory/state.json'), state);
export const activeRun = (state) => state.runs.at(-1);

// ---------- repos ----------
// A project can have one repo in each child folder. A linked work tree of a repo of this project is not one.
function isRepo(dir, name) {
  try {
    const at = join(dir, name, '.git');
    const info = lstatSync(at);
    if (!info.isFile()) return info.isDirectory();
    const to = realpathSync(resolve(dir, name, readFileSync(at, 'utf8').replace(/^gitdir:/, '').trim()));
    return !(to.startsWith(realpathSync(dir) + sep) && /[\\/]worktrees[\\/][^\\/]+$/.test(to));
  } catch { return false; }
}
export function repos(dir) {
  try { return readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory() && !e.name.startsWith('.') && isRepo(dir, e.name)).map((e) => e.name).sort(); } catch { return []; }
}
// A slice without "repo" is one of the project folder. Only a project folder with no Git of its own needs "repo" on every slice.
export const repoRules = (dir) => { const names = repos(dir); return [names, names.length > 0 && !existsSync(join(dir, '.git'))]; };
// The folder of a child repo. No name = the project folder.
export function repoDir(dir, name) {
  if (!name) return dir;
  const all = repos(dir);
  if (!all.includes(name)) fail(`There is no repo "${name}" in this project. ${all.length ? `Repos: ${all.join(', ')}` : 'It has no child repos.'}`);
  const folder = join(dir, name);
  // With a broken .git, git would answer from the repo above.
  if (tryGit(folder, ['rev-parse', '--show-prefix'])?.trim() !== '') fail(`Git cannot list the files of the repo "${name}". Run "git status" in that folder to see why.`);
  return folder;
}

// A step of a track, joined with the phases of the guide that it covers.
export function stepsOf(run) {
  return TRACKS[run.track].steps.map((step) => {
    const phases = (step.phases ?? []).map((n) => PHASES.get(n));
    const all = (key) => [...(step[key] ?? []), ...phases.flatMap((p) => p[key])];
    return {
      ...step, phases: phases.map((p) => p.n),
      title: step.title ?? phases[0].title,
      deliverable: step.deliverable ?? phases.map((p) => p.deliverable).join('; '),
      accepted: step.accepted ?? phases.map((p) => p.accepted).join('; '),
      inputs: all('inputs'), decides: all('decides'), think: all('think'), checklist: all('checklist'), work: all('work'),
      lead: step.lead ?? phases[0].lead, plan: step.plan ?? (phases.length ? [Math.min(...phases.map((p) => p.plan[0])), Math.max(...phases.map((p) => p.plan[1]))] : undefined),
      helps: step.helps ?? [...new Set(phases.flatMap((p) => p.helps))].filter((r) => r !== phases[0].lead),
      status: 'todo', size: 'full', ...run.steps[step.id],
    };
  });
}
export const isDone = (s) => s.status === 'approved' || s.status === 'skipped';
export const currentStep = (run) => stepsOf(run).find((s) => !isDone(s));
export const getStep = (run, id) => stepsOf(run).find((s) => s.id === id)
  ?? fail(`Unknown step "${id}". Steps: ${stepsOf(run).map((s) => s.id).join(', ')}`);


// ---------- project model, history, comments ----------
export const modelFile = (dir) => join(dir, '.factory/model.json');
export const readModel = (dir) => (existsSync(modelFile(dir)) ? readJson(modelFile(dir)) : null);
// Sections that must be complete: those of approved steps, and of the step in review.
// Work that started before version 0.4 has no sequences and no policies, and must still be able to go on.
export const readySections = (run, id) => stepsOf(run).filter((s) => s.status === 'approved' || s.id === id).flatMap((s) => s.model ?? []).filter((x) => run.v >= 2 || !['flows', 'policies'].includes(x));

// One line per event, so two writers cannot overwrite each other.
export const addEvent = (dir, event) => appendFileSync(join(dir, '.factory/history.jsonl'), JSON.stringify({ at: new Date().toISOString(), ...event }) + '\n');
export function readEvents(dir) {
  const file = join(dir, '.factory/history.jsonl');
  if (!existsSync(file)) return [];
  return readFileSync(file, 'utf8').split('\n').filter(Boolean).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } });
}
// What the user can ask for on any page. Kept as comments in the history, so each one has an id and an answer.
export const ASKS = { any: 'request: decide yourself if it is a question, a change, something new or a bug', add: 'add', change: 'change', remove: 'remove', bug: 'bug', fix: 'fix this bug', design: 'design change by hand', idea: 'design idea by hand: understand what the user means and draw it well, not exactly like this', ask: 'question', feature: 'new feature', migrate: 'migration' };
// Requests from the user that Claude has not answered yet.
export function openComments(dir) {
  const events = readEvents(dir);
  const answered = new Set(events.filter((e) => e.kind === 'reply').map((e) => e.to));
  return events.filter((e) => e.kind === 'comment' && !answered.has(e.id));
}

// The same requests for Claude, with what it needs to know: which step owns the item, and what is connected to it.
export function describeRequests(dir) {
  const run = activeRun(load(dir));
  let items = new Map();
  try { items = itemsOf(readModel(dir)); } catch { /* a broken model.json has its own message */ }
  const near = neighbours(items);
  const owner = (type) => { const s = run && stepsOf(run).find((x) => x.model?.includes(type)); return s ? `made in step ${s.id}, ${s.status}` : 'no step of this run makes it'; };
  return openComments(dir).map((c) => {
    const item = items.get(c.ref);
    const type = c.ref.startsWith('new:') ? c.ref.slice(4) : item?.type;
    const about = item ? ` (${TYPES[type].label} "${item.title}", ${owner(type)}${near.get(c.ref).size ? `, connected to ${[...near.get(c.ref)].join(', ')}` : ''})` : TYPES[type] ? ` (${owner(type)})` : '';
    const more = (c.about ?? []).map((id) => { const i = items.get(id); return i ? `${id} (${TYPES[i.type].label} "${i.title}"${near.get(id).size ? `, connected to ${[...near.get(id)].join(', ')}` : ''})` : id; });
    return `- ${c.id} [${ASKS[c.ask] ?? 'question'}] on ${c.ref}${about}: ${c.text.replace(/\n/g, '\n    ')}${(c.edits ?? []).map((e, i) => `\n    ${i + 1}. ${e.label}${e.screen ? ` on ${e.screen}` : ''}: ${e.what}  [${e.all ? `all ${e.all} that match ` : ''}${e.target}${e.prop ? `, ${e.prop}` : ''}]`).join('')}${c.page ? `\n    Sent from the page: ${c.page}` : ''}${c.file ? `\n    File: ${c.file}` : ''}${more.length ? `\n    Also about: ${more.join('; ')}` : ''}${c.attached?.length ? `\n    Attached, read these first: ${c.attached.join(', ')}` : ''}`;
  }).join('\n');
}

// ---------- the open gate ----------
export const gateFile = (dir) => join(dir, '.factory/gate.json');
export function openGate(dir) {
  if (!existsSync(gateFile(dir))) return null;
  let gate;
  try { gate = JSON.parse(readFileSync(gateFile(dir), 'utf8')); } catch { return null; }
  if (gate.answer) return null;
  try { process.kill(gate.pid, 0); } catch { return null; } // the command that waits for the answer is gone
  return gate;
}

export function guideText(ref) {
  const [name, pick] = ref.split('#');
  const md = readFileSync(join(PLUGIN, 'guide', `${name}.md`), 'utf8');
  if (!pick) return md;
  const parts = md.split(/^(?=### )/m);
  const wanted = pick.split('|');
  return parts.filter((p) => wanted.some((w) => p.startsWith(`### ${w}`) && !/^\w/.test(p.slice(4 + w.length)))).join('');
}

export const answersFile = (dir, run, id, kind) => join(dir, '.factory', run.id, `${id}.${kind}.answer.json`);
export const inputFile = (dir, run, id, kind) => join(dir, '.factory', run.id, `${id}.${kind}.json`);

export function describeAnswer(answer) {
  const lines = (answer.questions ?? []).map((q) => `- ${q.question}\n  -> ${[...q.chosen, q.other].filter(Boolean).join('; ') || '(no answer)'}`);
  if (answer.comment) lines.push(`- Comment: ${answer.comment}`);
  return lines.join('\n');
}

// ---------- checks, proof, pictures and diffs ----------
export const CHECKS_FILE = '.factory/checks.json';
export const SLICE_ID = /^[A-Za-z0-9-]{1,40}$/;
const ROLE_CODES = ['PM', 'UX', 'TL', 'DEV', 'QA', 'OPS', 'SEC'];
const WHERE = ['planned', 'here', 'staging', 'live'];
const SCREEN_FILE = /\.(html|css|scss|less|jsx|tsx|vue|svelte)$/i;
const DIFF_FILE = /\.(diff|patch)$/i;
const isText = (v) => typeof v === 'string' && v.trim() !== '';

// Every file that the user looks at in a review: all of them are part of what is approved.
export const shownFiles = (input) => [...new Set([...(input?.files ?? []), ...(Array.isArray(input?.shots) ? input.shots : []).flatMap((s) => [s?.before, s?.after])].filter(isText))];

export function readChecks(dir) {
  if (!existsSync(join(dir, CHECKS_FILE))) fail(`${CHECKS_FILE} is missing. Write it, put it in the files of a review, and let the user approve it.`);
  const rows = readJson(join(dir, CHECKS_FILE))?.checks;
  const folder = (v) => isText(v) && !/^\.|[/\\]/.test(v);
  const good = (c) => isText(c?.name) && isText(c?.command) && (c.timeout === undefined || (typeof c.timeout === 'number' && c.timeout >= 1 && c.timeout <= 1800))
    && (c.repo === undefined || ([c.repo].flat().length > 0 && [c.repo].flat().every(folder)))
    && (c.phone === undefined ? c.app === undefined && c.id === undefined
      : ['ios', 'android'].includes(c.phone) && isText(c.app) && !/^[/\\]|(^|[/\\])\.\.([/\\]|$)/.test(c.app) && typeof c.id === 'string' && /^[A-Za-z][\w.-]*$/.test(c.id));
  if (!Array.isArray(rows) || !rows.length || rows.length > 20 || !rows.every(good)) fail(`${CHECKS_FILE} is badly formed. Use {"checks": [{"name": "All tests", "command": "npm test", "timeout": 600}]}, 1 to 20 checks, timeout 1 to 1800 seconds. "repo" is a folder name or a list of them. A phone check also has "phone": "ios" or "android", "app": the built app (a path inside the work tree) and "id": its bundle or package id.`);
  return rows.map(({ name, command, timeout = 600, repo, phone, app, id }) => ({ name, command, timeout, ...(repo !== undefined && { repo: [repo].flat() }), ...(phone && { phone, app, id }) }));
}
export function approvedChecks(dir) {
  const chain = readChain(dir);
  return { whole: isWhole(chain), hash: chain.findLast((r) => r.action === 'approve' && r.files?.[CHECKS_FILE])?.files[CHECKS_FILE] ?? null };
}

export const git = (cwd, args) => execFileSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] });
const tryGit = (cwd, args) => { try { return git(cwd, args); } catch { return null; } };

// The model slice that a review is about. The page finds it the same way, by id or title.
function sliceIdOf(input, model) {
  const said = String(input?.slice ?? '');
  const slices = (model?.slices ?? []).filter((s) => isText(s?.id));
  const word = (id) => new RegExp(`\\b${id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(said);
  const found = slices.find((s) => word(s.id)) ?? slices.find((s) => isText(s.title) && said.includes(s.title));
  return found?.id ?? (slices.length ? null : /\bS-\d+\b/.exec(said)?.[0] ?? null);
}
export const proofFile = (dir, run, id) => join(dir, '.factory', run.id, 'proof', `${id}.json`);
export function readProof(dir, run, input, model) {
  const id = input?.more ? sliceIdOf(input, model) : null;
  if (!id || !SLICE_ID.test(id)) return null;
  try { const p = JSON.parse(readFileSync(proofFile(dir, run, id), 'utf8')); return p?.slice === id && Array.isArray(p.checks) ? p : null; } catch { return null; }
}

// Git writes odd file names in quotes, with \ escapes of single bytes.
const unquote = (s) => (s.startsWith('"') ? Buffer.from(s.slice(1, -1).replace(/\\([0-7]{3}|.)/g, (_, c) => (c.length === 3 ? String.fromCharCode(parseInt(c, 8)) : ({ n: '\n', t: '\t' })[c] ?? c)), 'latin1').toString('utf8') : s);
const diffPath = (s) => unquote(s.replace(/\t$/, '')).replace(/^[abciwo12]\//, '');

// A unified diff as files: { path, old, hunks: [[{ n, t, text }]] }. n is the line number in the new file.
export function parseDiff(text) {
  const files = [];
  let file, hunk, left = 0, right = 0, n = 0;
  for (const line of String(text).split('\n')) {
    if (left > 0 || right > 0) { // inside a hunk, "+++" and "---" are content
      const t = line[0] === '+' || line[0] === '-' ? line[0] : ' ';
      if (line[0] === '\\') continue;
      hunk.push({ n: t === '-' ? null : n++, t, text: line.slice(1) });
      if (t !== '+') left--;
      if (t !== '-') right--;
      continue;
    }
    let m;
    if ((m = /^diff --git ("(?:[^"\\]|\\.)*"|.+?) ("(?:[^"\\]|\\.)*"|[abciwo12]\/.+)$/.exec(line))) files.push(file = { old: diffPath(m[1]), path: diffPath(m[2]), hunks: [] });
    else if ((m = /^--- (.+)$/.exec(line))) { if (!file || file.hunks.length) files.push(file = { old: null, path: null, hunks: [] }); if (m[1] !== '/dev/null') file.old = diffPath(m[1]); }
    else if (file && (m = /^\+\+\+ (.+)$/.exec(line))) { if (m[1] !== '/dev/null') file.path = diffPath(m[1]); }
    else if (file && (m = /^rename from (.+)$/.exec(line))) file.old = unquote(m[1]);
    else if (file && (m = /^rename to (.+)$/.exec(line))) file.path = unquote(m[1]);
    else if (file && (m = /^@@ -\d+(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/.exec(line))) { left = Number(m[1] ?? 1); n = Number(m[2]); right = Number(m[3] ?? 1); file.hunks.push(hunk = []); }
  }
  return files;
}
const changedPaths = (diff) => [...new Set(diff.flatMap((f) => [f.old, f.path]).filter(Boolean))];
export const savedDiff = (dir, input) => (input.files ?? []).filter((f) => isText(f) && DIFF_FILE.test(f)).flatMap((f) => { const real = insideProject(dir, f); return real ? parseDiff(readFileSync(real, 'utf8')) : []; });

// Changes to these files can make the checks weaker, so the page points at them.
const GUARDED = /(^|\/)(package\.json|\.gitlab-ci\.yml|\.travis\.yml|azure-pipelines\.yml|bitbucket-pipelines\.yml|Jenkinsfile|Makefile|\.eslintrc[^/]*|\.eslintignore|eslint\.config\.[^/]+|\.prettierrc[^/]*|\.prettierignore|prettier\.config\.[^/]+|biome\.jsonc?|tsconfig[^/]*\.json|(jest|vitest|playwright|cypress)\.(config|workspace)\.[^/]+|cypress\.json)$|(^|\/)(\.github\/(workflows|actions)|\.circleci|\.buildkite)\/|^\.factory\/checks\.json$/;
export const guarded = (diff) => changedPaths(diff).filter((p) => GUARDED.test(p));

// The lines around one line of code: from the diff, or else from the file in the project.
export function snippet(dir, diff, { file, line }) {
  for (const hunk of diff.filter((f) => f.path === file).flatMap((f) => f.hunks)) {
    const at = hunk.findIndex((r) => r.n === line);
    if (at >= 0) return { file, line, rows: hunk.slice(Math.max(0, at - 4), at + 5) };
  }
  const real = insideProject(dir, file);
  if (!real || statSync(real).size > 2e6) return null;
  const lines = readFileSync(real, 'utf8').replace(/\n$/, '').split('\n');
  if (line > lines.length) return null;
  const from = Math.max(0, line - 5);
  return { file, line, rows: lines.slice(from, line + 4).map((text, i) => ({ n: from + i + 1, t: ' ', text })) };
}

function isPicture(real) {
  const head = Buffer.alloc(12);
  const fd = openSync(real, 'r');
  try { readSync(fd, head, 0, 12, 0); } finally { closeSync(fd); }
  const hex = head.toString('hex');
  return /^\.(png|jpe?g|webp|gif)$/i.test(extname(real)) && (hex.startsWith('89504e470d0a1a0a') || hex.startsWith('ffd8ff') || /^GIF8[79]a/.test(head.toString('latin1')) || (head.toString('latin1', 0, 4) === 'RIFF' && head.toString('latin1', 8) === 'WEBP'));
}

function checkShown(dir, input) {
  const errors = [];
  if (input.shots !== undefined && (!Array.isArray(input.shots) || input.shots.length > 12)) errors.push('shots must be a list of at most 12 pictures');
  else for (const [i, s] of (input.shots ?? []).entries()) {
    if (![s?.title, s?.after, s?.note].every(isText)) errors.push(`shots[${i}] needs title, after and note`);
    for (const path of [s?.before, s?.after].filter((p) => p !== undefined && p !== '')) {
      const real = insideProject(dir, path);
      if (!real) errors.push(`shots[${i}]: picture is missing, secret, or outside the project: ${path}`);
      else if (!isPicture(real)) errors.push(`shots[${i}]: not a png, jpg, webp or gif picture: ${path}`);
      else if (statSync(real).size > 2 * 1024 * 1024) errors.push(`shots[${i}]: picture is larger than 2 MB: ${path}`);
    }
  }
  if (input.noShots !== undefined && typeof input.noShots !== 'string') errors.push('noShots must be text');
  if (input.asks !== undefined && (!Array.isArray(input.asks) || input.asks.length > 5)) errors.push('asks must be a list of at most 5 questions');
  else {
    const ids = new Set();
    const diff = input.asks?.length ? savedDiff(dir, input) : [];
    for (const [i, a] of (input.asks ?? []).entries()) {
      if (![a?.id, a?.role, a?.title, a?.text, a?.file].every(isText) || !Number.isInteger(a.line) || a.line < 1) { errors.push(`asks[${i}] needs id, role, title, text, file and line (a whole number above 0)`); continue; }
      if (ids.has(a.id)) errors.push(`asks[${i}].id "${a.id}" is used twice`);
      ids.add(a.id);
      if (!ROLE_CODES.includes(a.role)) errors.push(`asks[${i}].role must be one of ${ROLE_CODES.join(', ')}`);
      if (!snippet(dir, diff, a)) errors.push(`asks[${i}]: line ${a.line} of ${a.file} is not in the saved diff and not in the project file`);
    }
  }
  return errors;
}

// With checks.json, a slice needs proof for the exact commit, and a saved diff of the exact branch.
function checkProof(dir, run, input, model) {
  if (!existsSync(join(dir, CHECKS_FILE))) return [];
  const id = sliceIdOf(input, model);
  if (!id || !SLICE_ID.test(id)) return []; // said by the slice id rule
  const run_ = `node "${join(PLUGIN, 'scripts/check.mjs')}" ${id} <worktree>`;
  // The first review of a new checks.json cannot have proof yet: no check runs before the user approves it.
  const approved = approvedChecks(dir).hash;
  const fresh = input.files?.includes(CHECKS_FILE) && approved !== hashFile(dir, CHECKS_FILE);
  if (fresh) { try { readChecks(dir); } catch (err) { if (!(err instanceof UserError)) throw err; return [err.message]; } }
  else if (!approved) return [`the user has not approved ${CHECKS_FILE} yet. Put it in files, so the user approves it`];
  const [names, required] = repoRules(dir);
  const repo = model?.slices?.find((s) => s?.id === id)?.repo || undefined;
  if (required && !repo) return [`slice ${id} needs "repo" in model.json: ${names.join(', ')}`];
  let at;
  try { at = repoDir(dir, repo); } catch (err) { if (!(err instanceof UserError)) throw err; return [err.message]; }
  const { branch } = input;
  if (!isText(branch)) return ['branch is missing: write the branch of the slice, for example "slice/S-1-search"'];
  if (branch.startsWith('-') || branch.includes('@{') || tryGit(at, ['check-ref-format', '--branch', branch]) === null) return [`branch is not a valid branch name: ${branch}`];
  const ref = `refs/heads/${branch}`;
  const commit = tryGit(at, ['rev-parse', '--verify', '--quiet', `${ref}^{commit}`])?.trim();
  if (!commit) return [`branch "${branch}" does not exist in ${repo ? `the repo "${repo}"` : 'the git repo of the project'}`];
  const errors = [];
  if (!fresh) {
    const proof = readProof(dir, run, input, model);
    if (!proof) errors.push(`there is no proof for ${id}. Run: ${run_}`);
    else if (proof.ok !== true) errors.push(`the checks of ${id} did not pass (or the work tree was not clean). Fix it, commit, then run: ${run_}`);
    else if (proof.repo !== repo) errors.push(`the proof of ${id} is from another repo. Run again: ${run_}`);
    else if (proof.commit !== commit) errors.push(`the proof of ${id} is for an older commit than branch "${branch}". Run again: ${run_}`);
  }
  // The paths in the diff of a child repo start with its folder, so they are paths of the project.
  const flags = repo ? ['--no-renames', `--src-prefix=a/${repo}/`, `--dst-prefix=b/${repo}/`] : [];
  // Both quotepath settings: the diff was saved with the settings of this computer.
  const now = ['true', 'false'].map((q) => tryGit(at, ['-c', `core.quotepath=${q}`, '-c', 'color.ui=false', 'diff', '--no-ext-diff', '--no-color', ...flags, `HEAD...${ref}`, '--'])?.trim());
  const same = input.files?.some((f) => { const real = isText(f) && f.endsWith('.diff') && insideProject(dir, f); return real && now.includes(readFileSync(real, 'utf8').trim()); });
  const word = (w) => (/^[\w./=-]+$/.test(w) ? w : `'${w.replaceAll("'", "'\\''")}'`);
  const command = repo ? `git -C ${[repo, 'diff', ...flags].map(word).join(' ')}` : 'git diff';
  if (!same) errors.push(`no saved .diff in files is the same as branch "${branch}". Run: ${command} HEAD...${branch} > docs/slices/${id}.diff`);
  return errors;
}

// ---------- gate: validate what Claude wrote ----------

export function insideProject(dir, path) {
  if (!isText(path)) return null;
  const root = realpathSync(dir);
  const full = resolve(root, path);
  if (!existsSync(full)) return null;
  const real = realpathSync(full); // follows links, so a link cannot lead outside
  const rel = relative(root, real);
  if (rel === '' || rel === '..' || rel.startsWith(`..${sep}`) || !statSync(real).isFile()) return null;
  // Any case, and at any depth: child repos have their own .git and .env.
  if (/^\.env($|\.(?!example$))/i.test(basename(real)) || rel.split(sep).some((x) => x.toLowerCase() === '.git')) return null;
  return real;
}

// kind 'ask' is a short extra question in a step. It does not replace the decisions of the step.
const goodKinds = (v) => Array.isArray(v) && v.length > 0 && v.every((k) => Object.hasOwn(KINDS, k));
export function checkDecide(step, run, input, kind = 'decide') {
  const errors = [];
  if (!isText(input.summary)) errors.push('summary is missing');
  if (step.id === 'size' && kind === 'decide') {
    if (run.track === 'new' && run.v >= 2 && !goodKinds(input.kinds)) errors.push(`kinds is missing: what does the user build? A list of ${Object.keys(KINDS).join(', ')}. The user can change it in the page`);
    const steps = stepsOf(run).filter((s) => s.id !== 'size');
    for (const s of steps) {
      const row = input.sizes?.find((r) => r.step === s.id);
      if (!row) errors.push(`sizes: "${s.id}" is missing`);
      else if (!['full', 'light', 'skip'].includes(row.size) || !isText(row.reason)) errors.push(`sizes: "${s.id}" needs size full, light or skip, and a reason`);
      else if (row.size === 'skip' && s.never) errors.push(`sizes: "${s.id}" cannot be skipped. ${s.never}`);
    }
    return errors;
  }
  if (!Array.isArray(input.questions) || !input.questions.length) errors.push('questions is empty. If there is nothing to decide, go to the review gate and set noDecision');
  const ids = new Set();
  for (const [i, q] of (input.questions ?? []).entries()) {
    const at = `questions[${i}]`;
    for (const key of ['id', 'question', 'who', 'why']) if (!isText(q[key])) errors.push(`${at}.${key} is missing`);
    if (ids.has(q.id)) errors.push(`${at}.id "${q.id}" is used twice`);
    ids.add(q.id);
    if (!['one', 'many', 'text'].includes(q.type)) { errors.push(`${at}.type must be one, many or text`); continue; }
    if (q.type === 'text') continue;
    if (!Array.isArray(q.options) || q.options.length < 2) { errors.push(`${at} needs at least 2 options`); continue; }
    if (q.options.some((o) => !isText(o.label) || !isText(o.detail))) errors.push(`${at}: each option needs label and detail`);
    if (new Set(q.options.map((o) => o.label)).size !== q.options.length) errors.push(`${at}: option labels must be different`);
    if (q.type === 'one' && q.options.filter((o) => o.recommended).length > 1) errors.push(`${at}: recommend only one option`);
  }
  if (kind === 'decide') for (const [id, what] of step.mustAsk ?? []) if (!ids.has(id)) errors.push(`questions: the user always decides this here. Add a question with the id "${id}": ${what}`);
  return errors;
}

// "docs/ui/prototype.html" is drawn from "docs/ui/prototype.json". Null: this file was written by hand.
const drawingOf = (dir, file) => {
  const source = /\.html$/i.test(String(file)) && insideProject(dir, file.replace(/\.html$/i, '.json'));
  const spec = source && readJson(source);
  return spec?.screens ? spec : null;
};

export function checkReview(dir, run, step, input) {
  const errors = [];
  if (!isText(input.summary)) errors.push('summary is missing');
  if (step.status === 'todo' && !isText(input.noDecision)) errors.push('the user has not decided anything in this step. Open the decide gate first, or set noDecision with the reason');
  if (input.more && !step.slices) errors.push('"more" is only for steps that are built in slices');
  if (input.more && !isText(input.slice)) errors.push('slice is missing, for example "2 of 5: search rooms"');
  if (!Array.isArray(input.files) || !input.files.length) errors.push('files is empty: list the deliverable files');
  for (const f of input.files ?? []) if (!insideProject(dir, f)) errors.push(`file is missing, secret, or outside the project: ${f}`);
  for (const f of input.files ?? []) {
    const spec = insideProject(dir, f) && drawingOf(dir, f);
    if (!spec) continue;
    const json = f.replace(/\.html$/i, '.json');
    if (!input.files.includes(json)) errors.push(`files: add ${json}, because ${f} is drawn from it`);
    if (draw(spec).html !== readFileSync(insideProject(dir, f), 'utf8')) errors.push(`${f} is not the drawing of ${json}. Change only the JSON, then run: draw ${json}`);
  }
  errors.push(...checkShown(dir, input));
  for (const c of input.checks ?? []) if (c?.where !== undefined && !WHERE.includes(c.where)) errors.push(`checks: "${c.item}" has a "where" that is not ${WHERE.join(', ')}`);
  const wanted = input.more ? SLICE_CHECKS : step.checklist;
  for (const item of wanted) {
    const row = input.checks?.find((c) => c.item === item);
    if (!row) errors.push(`checks: "${item}" is missing`);
    else if (typeof row.ok !== 'boolean' || !isText(row.proof)) errors.push(`checks: "${item}" needs ok (true or false) and proof`);
  }
  if (!input.more && (typeof input.accepted?.ok !== 'boolean' || !isText(input.accepted?.proof))) errors.push('accepted needs ok (true or false) and proof');
  for (const [i, l] of (input.logic ?? []).entries()) if (![l.title, l.before, l.after, l.why].every(isText)) errors.push(`logic[${i}] needs title, before, after and why. If there was nothing before, write that`);
  if (!Array.isArray(input.logic) || !input.logic.length) errors.push('logic is empty: say how the app (or its plan) behaves differently now: [{title, before, after, why, refs}]');
  for (const role of [step.lead, ...step.helps]) {
    const row = input.roles?.find((r) => r.role === role);
    if (!row || typeof row.ok !== 'boolean' || !isText(row.note)) errors.push(`roles: "${role}" is missing. Each role of the step needs ok (true or false) and note: what this role must know about the change`);
  }
  if (step.reviewer && !Array.isArray(input.findings)) errors.push('findings is missing: send a new review agent (tech-lead, security or qa-engineer). Use [] if it found nothing');
  for (const [i, f] of (input.findings ?? []).entries()) if (!['high', 'medium', 'low'].includes(f.severity) || !isText(f.text) || !['fixed', 'open'].includes(f.status)) errors.push(`findings[${i}] needs severity (high, medium, low), text and status (fixed, open)`); else if (f.severity !== 'low' && !isText(f.impact)) errors.push(`findings[${i}] needs impact: what would a user or the business lose? One sentence`);
  for (const [i, l] of (input.links ?? []).entries()) if (!isText(l.label) || !/^https?:\/\//.test(l.url ?? '')) errors.push(`links[${i}] needs label and an http(s) url`);
  const model = readModel(dir);
  if (step.model && !model) errors.push('.factory/model.json is missing. This step adds: ' + step.model.join(', '));
  if (model) { const known = itemsOf(model); for (const [i, l] of (input.logic ?? []).entries()) for (const r of l.refs ?? []) if (!known.has(r)) errors.push(`logic[${i}].refs: "${r}" is not in model.json`); }
  if (model) for (const e of checkModel(model, readySections(run, input.more ? null : step.id), run.v ?? 1, ...repoRules(dir))) errors.push(`model.json, ${e.id}: ${e.message}`);
  if (!Array.isArray(input.notTested)) errors.push('notTested is missing: say what you did not check. Use [] only if you checked all of it');
  if (input.more && isText(input.slice)) {
    const id = sliceIdOf(input, model);
    if (!id && (model?.slices?.length || existsSync(join(dir, CHECKS_FILE)))) errors.push('slice does not say which slice of model.json it is. Write the id in it, for example "4 of 8: S-4 cancel"');
    errors.push(...checkProof(dir, run, input, model));
    if (!input.shots?.length && !isText(input.noShots) && changedPaths(savedDiff(dir, input)).some((p) => SCREEN_FILE.test(p))) errors.push('this slice changes a screen file. Add shots: [{title, before, after, note}], or noShots with the reason');
  }
  return errors;
}

export const needsReason = (input) => (input.checks ?? []).some((c) => !c.ok) || input.accepted?.ok === false
  || (input.roles ?? []).some((r) => !r.ok) || (input.findings ?? []).some((f) => f.status === 'open' && f.severity === 'high');

// ---------- gate: use what the user sent ----------
const text = (v) => (typeof v === 'string' ? v.slice(0, 20000).trim() : '');

function readAnswers(input, body) {
  return input.questions.map((q) => {
    const given = body.answers?.[q.id] ?? {};
    const labels = (q.options ?? []).map((o) => o.label);
    const chosen = (Array.isArray(given.chosen) ? given.chosen : []).filter((c) => labels.includes(c));
    const other = text(given.other);
    if (!chosen.length && !other) fail(`Please answer: ${q.question}`);
    if (q.type === 'one' && chosen.length > 1) fail(`Choose one answer: ${q.question}`);
    return { id: q.id, question: q.question, chosen, other };
  });
}
export const applyAsk = (run, step, input, body) => ({ questions: readAnswers(input, body), comment: text(body.comment) });

export function applyDecide(run, step, input, body) {
  if (step.id === 'size') {
    if (input.kinds) { if (!goodKinds(body.kinds)) fail('Choose what you build.'); run.kinds = body.kinds; }
    const sizes = {};
    for (const s of stepsOf(run).filter((x) => x.id !== 'size')) {
      const size = body.sizes?.[s.id];
      if (!['full', 'light', 'skip'].includes(size)) fail(`Choose a size for "${s.title}"`);
      if (size === 'skip' && s.never) fail(`"${s.title}" cannot be skipped. ${s.never}`);
      sizes[s.id] = size;
    }
    for (const [id, size] of Object.entries(sizes)) {
      const old = run.steps[id] ?? { status: 'todo' };
      const status = size === 'skip' ? 'skipped' : old.status === 'skipped' ? 'todo' : old.status;
      run.steps[id] = { ...old, status, size, sizeReason: input.sizes.find((r) => r.step === id).reason };
    }
    run.steps.size = { ...run.steps.size, status: 'approved', at: new Date().toISOString() };
    return { sizes, ...(input.kinds && { kinds: run.kinds }), comment: text(body.comment) };
  }
  const questions = readAnswers(input, body);
  run.steps[step.id] = { ...run.steps[step.id], status: 'decided', comment: undefined };
  return { questions, comment: text(body.comment) };
}

export function applyReview(run, step, input, body) {
  const asks = (input.asks ?? []).map(({ id, title }) => {
    const given = body.asks && Object.hasOwn(body.asks, id) ? body.asks[id] : {};
    return { id, title, ok: given?.ok === true, reply: typeof given?.reply === 'string' ? given.reply.trim().slice(0, 5000) : '' };
  });
  let comment = text(body.comment);
  const old = run.steps[step.id] ?? {};
  if (body.action === 'changes') {
    comment ||= asks.filter((a) => a.reply).map((a) => `${a.title}: ${a.reply}`).join('\n');
    if (!comment) fail('Say what must change.');
    run.steps[step.id] = { ...old, status: 'changes', comment };
    return { action: 'changes', comment, ...(asks.length && { asks }) };
  }
  if (body.action !== 'approve') fail('Choose Approve or Request changes.');
  if (asks.some((a) => !a.ok && !a.reply)) fail('Answer the questions about the code first.');
  if (needsReason(input) && !comment) fail('Something is not passed. Write why you accept it.');
  const at = new Date().toISOString();
  const filesApproved = [...new Set([...(old.files_approved ?? []), ...shownFiles(input)])];
  run.steps[step.id] = input.more
    ? { ...old, status: 'decided', comment: undefined, files_approved: filesApproved, slices_done: [...(old.slices_done ?? []), input.slice] }
    : { ...old, status: 'approved', comment: undefined, files_approved: filesApproved, at };
  return { action: 'approve', slice: input.more ? input.slice : undefined, comment, at, ...(asks.length && { asks }) };
}
