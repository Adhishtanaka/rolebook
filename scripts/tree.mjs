// The Code page: which files the project has, and the text of one of them. It only reads. Keys are never sent to the page.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { basename, join } from 'node:path';
import { UserError, git, insideProject } from './core.mjs';
import { SECRET_VALUE } from './model.mjs';

const MAX_FILES = 5000; // shortcut: a longer list is cut, load folder by folder when a project needs more
const MAX_SIZE = 5e5;
const SKIP = new Set(['.git', '.factory', 'node_modules', '.venv', 'venv', '__pycache__', 'dist', 'build', 'target', '.next']);
const own = (path) => path.split('/').some((x) => x === '.git' || x === '.factory');
const LOCKED = /^(\.env(\..+)?|\.npmrc|\.netrc|\.pgpass|\.pypirc|\.git-credentials|credentials(\.json)?|id_(rsa|dsa|ecdsa|ed25519)|secrets?\.(json|ya?ml|toml)|service-account.*\.json|.+\.(pem|key|p12|pfx|jks|keystore|tfstate|tfvars))$/i;
const OPEN = /^\.env\.(example|sample|template)$/i;
const locked = (path) => LOCKED.test(basename(path)) && !OPEN.test(basename(path));

function walk(dir, at = '', out = []) {
  for (const x of readdirSync(join(dir, at), { withFileTypes: true })) {
    if (out.length > MAX_FILES) break;
    const path = at ? `${at}/${x.name}` : x.name;
    if (x.isDirectory()) { if (!SKIP.has(x.name)) walk(dir, path, out); } else if (x.isFile()) out.push(path);
  }
  return out;
}
const split = (text) => text.split('\0').filter(Boolean);

// With Git: what Git knows, and new files that it does not ignore. Without Git: the folder, without the usual heavy ones.
export function readTree(dir) {
  let paths; let state = null;
  try {
    paths = split(git(dir, ['ls-files', '-z', '--cached', '--others', '--exclude-standard']));
    const prefix = git(dir, ['rev-parse', '--show-prefix']).trim();
    state = new Map();
    const rows = split(git(dir, ['status', '--porcelain', '-z', '--untracked-files=all', '--no-renames', '--', '.']));
    for (const r of rows) state.set(r.slice(3 + prefix.length), /[?A]/.test(r.slice(0, 2)) ? 'new' : r.slice(0, 2).includes('D') ? 'gone' : 'changed');
  } catch { state = null; paths = walk(dir); }
  const all = [...new Set(paths)].filter((p) => !own(p) && !p.endsWith('/')).sort();
  const files = all.slice(0, MAX_FILES).map((path) => ({ path, ...(state?.has(path) && { state: state.get(path) }), ...(locked(path) && { locked: true }) }));
  return { root: dir, git: Boolean(state), files, more: all.length - files.length };
}

// A line with a key is hidden, and all of a private key.
export function safeText(text) {
  let inKey = false;
  return text.split('\n').map((line) => {
    if (/-----BEGIN/.test(line)) inKey = true;
    const bad = inKey || SECRET_VALUE.test(line);
    if (/-----END/.test(line)) inKey = false;
    return bad ? '[hidden: this line looks like it holds a key]' : line;
  }).join('\n');
}

// Only a file of the tree can be opened, so what Git ignores stays closed.
export function openFile(dir, path, { diff = false } = {}) {
  const file = readTree(dir).files.find((f) => f.path === path);
  if (!file) throw new UserError('This file is not in the project, or Git ignores it.');
  if (file.locked) throw new UserError('This file can hold keys, so the page does not open it.');
  if (diff) {
    const text = file.state === 'new' ? '' : git(dir, ['diff', '--no-ext-diff', '--no-textconv', '--no-color', '--relative', 'HEAD', '--', `:(literal)${path}`]);
    return { text: safeText(text.length > MAX_SIZE ? `${text.slice(0, MAX_SIZE)}\n[cut: the change is too long]` : text) };
  }
  const real = insideProject(dir, path);
  if (!real || locked(real)) throw new UserError(file.state === 'gone' ? 'This file was deleted.' : 'This file cannot be opened.');
  const { size } = statSync(real);
  if (size > MAX_SIZE) return { size, why: 'This file is too long for the page. Open it in your editor.' };
  const data = readFileSync(real);
  return data.includes(0) ? { size, why: 'This is not a text file.' } : { size, text: safeText(data.toString('utf8')) };
}
