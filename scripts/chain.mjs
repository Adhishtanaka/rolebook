// The history as a chain of hashes, like Git: each answer to a review keeps the reviewed files and the project model.
// It shows what changed between two reviews, and if an approved file was changed later.
import { createHash } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { UserError, insideProject, modelFile, readModel, shownFiles } from './core.mjs';

const MODEL = '.factory/model.json';
const SHOW_MAX = 400_000; // characters: a longer file is not compared on the page
const sha = (data) => createHash('sha256').update(data).digest('hex');
const objectFile = (dir, hash) => join(dir, '.factory/objects', hash);
const seal = ({ hash, ...rest }) => sha(JSON.stringify(rest));

const seen = new Map(); // path -> [stamp, hash], because the page asks every second
export function hashFile(dir, path) {
  const real = path === MODEL ? (existsSync(modelFile(dir)) ? modelFile(dir) : null) : insideProject(dir, path);
  if (!real) return null;
  const { mtimeMs, size, ino } = statSync(real);
  const stamp = `${mtimeMs}:${size}:${ino}`;
  if (seen.get(real)?.[0] !== stamp) seen.set(real, [stamp, sha(readFileSync(real))]);
  return seen.get(real)[1];
}
export const hashFiles = (dir, paths) => Object.fromEntries(paths.map((p) => [p, hashFile(dir, p)]));

export function readChain(dir) {
  const file = join(dir, '.factory/chain.jsonl');
  if (!existsSync(file)) return [];
  return readFileSync(file, 'utf8').split('\n').filter(Boolean).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return [{ hash: '', files: {} }]; } });
}
export const isWhole = (chain) => chain.every((r, i) => r.hash === seal(r) && r.parent === (chain[i - 1]?.hash ?? null));

export function addRecord(dir, info, paths) {
  const files = {};
  mkdirSync(join(dir, '.factory/objects'), { recursive: true });
  for (const path of ['tools', 'team'].includes(info.action) ? paths : [...paths, MODEL]) { // saving rules shows no model to the user
    const real = path === MODEL ? (existsSync(modelFile(dir)) ? modelFile(dir) : null) : insideProject(dir, path);
    if (!real) continue;
    const data = readFileSync(real);
    files[path] = sha(data);
    if (!existsSync(objectFile(dir, files[path]))) writeFileSync(objectFile(dir, files[path]), data);
  }
  const record = { parent: readChain(dir).at(-1)?.hash ?? null, at: new Date().toISOString(), ...info, files };
  record.hash = seal(record);
  appendFileSync(join(dir, '.factory/chain.jsonl'), JSON.stringify(record) + '\n');
  return record;
}

// Approved files that are different now. A saved diff and the model change all the time, so they do not count.
export function drift(dir, chain = readChain(dir)) {
  const last = new Map(chain.filter((r) => r.action === 'approve').flatMap((r) => Object.entries(r.files)));
  return [...last].filter(([path, hash]) => path !== MODEL && !/\.(diff|patch)$/.test(path) && hashFile(dir, path) !== hash).map(([path]) => path);
}

const textOf = (data) => (data === null || data.includes(0) || data.length > SHOW_MAX ? null : data.toString('utf8'));
const stored = (dir, hash) => (hash && existsSync(objectFile(dir, hash)) ? readFileSync(objectFile(dir, hash)) : null);

// One change: a record of the chain, or (without a hash) the review that is open now.
// since: 'approved' compares with the last approved version, 'seen' with the last version that the user looked at.
export function change(dir, gate, { hash, since }) {
  const chain = readChain(dir);
  const at = hash ? chain.findIndex((r) => r.hash === hash) : chain.length;
  if (at < 0 || (!hash && gate?.kind !== 'review')) throw new UserError('This change does not exist.');
  const target = chain[at];
  const earlier = chain.slice(0, at);
  const last = earlier.findLast((r) => r.run === (target ?? gate).run && r.step === (target ?? gate).step);
  const canSee = last?.action === 'changes';
  const mode = canSee && since !== 'approved' ? 'seen' : 'approved';
  const base = (path) => earlier.findLast((r) => r.files[path] && (mode === 'seen' || r.action !== 'changes'))?.files[path] ?? null;
  const names = target ? Object.keys(target.files).filter((p) => p !== MODEL) : shownFiles(gate.input);
  const files = names.map((path) => {
    const old = base(path);
    const now = target ? target.files[path] : hashFile(dir, path);
    const data = target ? stored(dir, now) : now && readFileSync(insideProject(dir, path));
    return { path, old, now, before: textOf(stored(dir, old)), after: textOf(data), picture: /^\.(png|jpe?g|webp|gif|svg)$/i.test(extname(path)) };
  });
  const parse = (data) => { try { return data ? JSON.parse(data) : {}; } catch { return {}; } };
  return {
    ...(target ?? {}), hash: target?.hash ?? null, parent: target?.parent ?? chain.at(-1)?.hash ?? null, mode, canSee, files,
    before: target && !target.files[MODEL] ? {} : parse(stored(dir, base(MODEL))), after: target ? parse(stored(dir, target.files[MODEL])) : readModel(dir) ?? {},
  };
}
