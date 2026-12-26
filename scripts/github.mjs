// GitHub, through the user's own git and gh. It reads; the only writes are one push and one draft pull request, both from the user's click.
// No shell: every value is one argument. Text from GitHub is cut and kept as plain data.
import { execFile } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { UserError, fail, repoDir, repos, writeJson } from './core.mjs';
import { SECRET_VALUE } from './model.mjs';

const savedAt = (dir) => join(dir, '.factory/github.json');
const NETWORK = 30_000;

function run(cmd, args, cwd, timeout = NETWORK) {
  // No prompts (nobody can answer them), and no replace refs: what we scan must be what we push.
  const env = { ...process.env, GH_PROMPT_DISABLED: '1', GH_NO_UPDATE_NOTIFIER: '1', GIT_TERMINAL_PROMPT: '0', GIT_NO_REPLACE_OBJECTS: '1' };
  return new Promise((done) => {
    const child = execFile(cmd, args, { cwd, env, timeout, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 },
      (error, out, err) => done({ error, out, err }));
    child.stdin?.end();
  });
}
async function need(cmd, args, cwd, timeout) {
  const { error, out, err } = await run(cmd, args, cwd, timeout);
  if (!error) return out;
  if (error.code === 'ENOENT') fail(`${cmd} is not installed on this computer.`);
  if (error.code === 'ERR_CHILD_PROCESS_STDIO_MAXBUFFER') fail('This is too big to check here. Send it from your terminal.');
  if (error.killed) fail(`${cmd} did not answer in time. Try again.`);
  if (/auth login|not logged|authentication|HTTP 401|permission denied \(publickey\)|could not read Username/i.test(err)) fail('You are not signed in to GitHub. Run "gh auth login" in your terminal, then try again.');
  if (/non-fast-forward|fetch first|\[rejected\]/i.test(err)) fail('GitHub has newer commits on this branch. Nothing was sent. Get them first.');
  const line = err.split('\n').find((l) => l.trim()) ?? '';
  return fail(`${cmd} could not do it: ${SECRET_VALUE.test(line) ? 'the message is hidden, it holds a secret.' : line.replace(/\/\/[^/@\s]+@/g, '//').slice(0, 200)}`);
}
const json = async (args, cwd) => {
  const out = await need('gh', args, cwd);
  try { return JSON.parse(out); } catch { return fail('GitHub gave an answer that cannot be read. Try again.'); }
};

// The repo that a push goes to. gh is told this repo too, so that what the user sees is where it goes.
async function repoOf(dir) {
  const urls = [];
  for (const extra of [[], ['--push', '--all']]) {
    const { error, out } = await run('git', ['remote', 'get-url', ...extra, 'origin'], dir);
    if (error?.code === 'ENOENT') fail('git is not installed on this computer.');
    if (error) fail('This project has no GitHub remote. Add one with the name "origin".');
    urls.push(...out.trim().split('\n'));
  }
  const slugs = urls.map((u) => /^(?:https:\/\/(?:[^@/]+@)?github\.com\/|git@github\.com:|ssh:\/\/git@github\.com\/)([\w.-]+\/[\w.-]+?)(?:\.git)?\/?$/.exec(u)?.[1]);
  if (slugs.length !== 2 || !slugs[0] || slugs[0] !== slugs[1]) fail('This project has no GitHub remote. "origin" must be one repository on github.com.');
  return slugs[0];
}

const cut = (v, n) => String(v ?? '').replace(/\r/g, '').slice(0, n);
const link = (v) => (String(v).startsWith('https://github.com/') ? cut(v, 300) : '');
const some = (v) => (Array.isArray(v) ? v : []);

export function readGithub(dir) {
  try { return existsSync(savedAt(dir)) ? JSON.parse(readFileSync(savedAt(dir), 'utf8')) : null; } catch { return null; }
}

// One repo: the file holds its answer. With child repos: one answer for each folder, "" is the project folder.
function save(dir, child, data) {
  writeJson(savedAt(dir), repos(dir).length ? { repos: { ...readGithub(dir)?.repos, [child]: data } } : data);
}

// `folder` is a child repo of the project. Not "repo": that is the name on GitHub.
export async function getGithub(dir, { folder: child = '' } = {}) {
  const folder = repoDir(dir, child);
  const repo = await repoOf(folder);
  const at = ['--repo', `github.com/${repo}`];
  const [issues, pulls, local] = await Promise.all([
    json(['issue', 'list', ...at, '--label', 'rolebook', '--state', 'open', '--limit', '30', '--json', 'number,title,url,body'], folder),
    json(['pr', 'list', ...at, '--state', 'open', '--limit', '10', '--json', 'number,title,url,headRefName,statusCheckRollup,reviews'], folder),
    need('git', ['for-each-ref', '--no-merged=HEAD', '--sort=-committerdate', '--count=10', '--format=%(refname:lstrip=2)', 'refs/heads/slice/'], folder),
  ]);
  const check = (branch, c) => ({ branch: cut(branch, 200), name: cut(c.name ?? c.workflowName ?? c.context, 100), state: cut(c.conclusion || c.status || c.state, 30).toLowerCase(), url: link(c.detailsUrl ?? c.targetUrl ?? c.url) });
  const checks = some(pulls).flatMap((p) => some(p.statusCheckRollup).map((c) => check(p.headRefName, c)));
  // A slice branch with no pull request can still have runs.
  const alone = local.split('\n').filter((b) => b && !some(pulls).some((p) => p.headRefName === b));
  for (const runs of await Promise.all(alone.map(async (b) => [b, await json(['run', 'list', ...at, '--branch', b, '--limit', '10', '--json', 'workflowName,status,conclusion,url'], folder)]))) {
    const seen = new Set(); // newest first: keep one row for each workflow
    for (const r of some(runs[1])) if (!seen.has(r.workflowName)) { seen.add(r.workflowName); checks.push(check(runs[0], r)); }
  }
  const comments = (await Promise.all(some(pulls).map(async (p) => {
    const pr = Number(p.number);
    const lines = await json(['api', '--hostname', 'github.com', `repos/${repo}/pulls/${pr}/comments?per_page=50`], folder);
    return [
      ...some(p.reviews).filter((r) => r.body).map((r) => ({ pr, path: '', line: null, body: cut(r.body, 2000), url: link(p.url) })),
      ...some(lines).map((c) => ({ pr, path: cut(c.path, 300), line: Number(c.line ?? c.original_line) || null, body: cut(c.body, 2000), url: link(c.html_url) })),
    ];
  }))).flat();
  const data = {
    at: new Date().toISOString(), repo,
    issues: some(issues).map((i) => ({ number: Number(i.number), title: cut(i.title, 200), url: link(i.url), body: cut(i.body, 2000) })),
    checks: checks.slice(0, 100), comments: comments.slice(0, 100),
  };
  save(dir, child, data);
  return data;
}

async function repoInfo(dir) {
  const repo = await repoOf(dir);
  const info = await json(['repo', 'view', `github.com/${repo}`, '--json', 'visibility,defaultBranchRef'], dir);
  const base = info.defaultBranchRef?.name;
  if (!base) fail('The repository on GitHub is empty. Push the main branch first.');
  return { repo, base, visibility: String(info.visibility).toUpperCase() };
}

async function commitOf(dir, branch, base) {
  if (typeof branch !== 'string' || !branch || branch.startsWith('-')) fail('Choose a branch.');
  if ((await run('git', ['check-ref-format', `refs/heads/${branch}`], dir)).error) fail('This is not a valid branch name.');
  const { error, out } = await run('git', ['rev-parse', '--verify', '--quiet', `refs/heads/${branch}^{commit}`], dir);
  if (error) fail('This branch is not on this computer.');
  if (branch === base) fail(`"${base}" is the main branch. Choose another branch.`);
  return out.trim();
}

// Every added line and message of every commit that goes out: a secret that a later commit removes is still sent.
async function outgoing(dir, base, commit) {
  await need('git', ['fetch', '--no-tags', 'origin', `+refs/heads/${base}:refs/remotes/origin/${base}`], dir);
  const range = `refs/remotes/origin/${base}..${commit}`;
  const patch = await need('git', ['log', '--format=medium', '--no-decorate', '--no-show-signature', '-p', '--unified=0', '--text', '--no-ext-diff', '--no-textconv', '--no-color', '--diff-merges=cc', '--src-prefix=a/', '--dst-prefix=b/', range, '--'], dir);
  let at = '';
  let file = '';
  for (const line of patch.split('\n')) {
    if (line.startsWith('commit ')) { at = line.slice(7, 14); file = 'the message'; }
    if (line.startsWith('+++ ')) file = line.slice(6);
    if (!/^ ?-/.test(line) && SECRET_VALUE.test(line)) fail(`Not sent: commit ${at} has what looks like a real key or password (${cut(file, 200)}). Remove it from the branch history first.`);
  }
  const rows = (text) => text.split('\n').filter(Boolean).map((l) => l.split('\t'));
  const commits = rows(await need('git', ['log', '--format=%h%x09%s', range, '--'], dir)).map(([hash, ...s]) => ({ hash, subject: cut(s.join(' '), 200) }));
  if (!commits.length) fail(`This branch has nothing new for "${base}".`);
  const files = rows(await need('git', ['-c', 'core.quotepath=false', 'diff', '--name-status', '--no-renames', `refs/remotes/origin/${base}...${commit}`, '--'], dir)).map(([status, path]) => ({ status, path }));
  return { commits, files };
}

// With no branch: the branches to choose from.
export async function previewPr(project, { branch, folder } = {}) {
  const dir = repoDir(project, folder);
  const info = await repoInfo(dir);
  if (!branch) {
    const names = (await need('git', ['for-each-ref', '--sort=-committerdate', '--format=%(refname:lstrip=2)', 'refs/heads/'], dir)).split('\n').filter((b) => b && b !== info.base);
    return { ...info, branches: names };
  }
  const commit = await commitOf(dir, branch, info.base);
  const { commits, files } = await outgoing(dir, info.base, commit);
  return { ...info, branch, commit, commits, files, title: commits[0].subject, body: commits.map((c) => `- ${c.subject}`).reverse().join('\n') };
}

export async function makePr(project, { branch, title, body, commit, folder } = {}) {
  const dir = repoDir(project, folder);
  const { repo, base } = await repoInfo(dir);
  if (await commitOf(dir, branch, base) !== commit) fail('The branch changed after the preview. Look at the preview again.');
  if (typeof title !== 'string' || !title.trim() || title.length > 200) fail('Write a title of 1 to 200 characters.');
  if (typeof body !== 'string' || body.length > 20_000) fail('The text is too long.');
  if (SECRET_VALUE.test(`${title}\n${body}`)) fail('The title or text looks like it holds a real key or password. Nothing was sent.');
  await outgoing(dir, base, commit);
  // The checked commit, not the branch name: a commit made in this second does not go out. Never force.
  await need('git', ['push', '--no-follow-tags', '--recurse-submodules=no', '-u', 'origin', `${commit}:refs/heads/${branch}`], dir, 120_000);
  await run('git', ['branch', `--set-upstream-to=origin/${branch}`, branch], dir); // -u does nothing when a commit is pushed
  try {
    const out = await need('gh', ['pr', 'create', '--repo', `github.com/${repo}`, '--draft', '--base', base, '--head', branch, '--title', title, '--body', body], dir, 60_000);
    return { url: link(out.trim().split('\n').at(-1)) };
  } catch (err) {
    if (!(err instanceof UserError)) throw err;
    return fail(`The branch is on GitHub now, but the pull request was not made. ${err.message}`);
  }
}

// [tool, version arguments, sign-in check or null when the tool has no simple one, what a good answer looks like]
const TOOLS = [
  ['git', ['--version']],
  ['gh', ['--version'], ['auth', 'status']],
  ['gcloud', ['--version'], ['auth', 'list', '--filter=status:ACTIVE', '--format=value(account)'], (out) => Boolean(out.trim())],
  ['aws', ['--version'], ['sts', 'get-caller-identity']],
  ['az', ['version'], ['account', 'show']],
  ['docker', ['--version']],
  ['kubectl', ['version', '--client'], ['auth', 'whoami']],
  ['terraform', ['version']],
];
// Only yes or no leaves this function: the output can name accounts.
export const toolsReady = () => Promise.all(TOOLS.map(async ([tool, version, login, good = () => true]) => {
  const [has, signed] = await Promise.all([run(tool, version, undefined, 5000), login ? run(tool, login, undefined, 5000) : null]);
  const installed = has.error?.code !== 'ENOENT';
  return { tool, installed, signedIn: !installed || !signed || signed.error?.killed ? null : !signed.error && good(signed.out) };
}));
