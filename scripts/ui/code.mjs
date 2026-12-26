// The files of the project: a tree on the right of every page, and one page that shows a file, like a code editor. Only for reading.
// Both keep their own nodes, so a refresh does not move anything.
import { esc, markdown } from '/ui/text.mjs';
import { S, approvedIn, block, empty, fileHref, files, frameHref, list, plural, refs, stepHref, token } from '/ui/store.mjs';

const $ = (sel) => document.querySelector(sel);
let tree = null; let at = ''; let view = ''; let word = ''; let sig = '';
const open = new Set();
const KEY = 'rb-code';
const kept = (() => { try { return JSON.parse(sessionStorage.getItem(KEY)) ?? {}; } catch { return {}; } })();
let tabs = list(kept.tabs); let shown = kept.shown === true; // the open files, and if the tree is open: kept until the browser tab is closed
const keep = () => { try { sessionStorage.setItem(KEY, JSON.stringify({ tabs, shown })); } catch { /* full or blocked */ } };

// ---------- colors of the code ----------
const WORDS = 'abstract|and|as|async|await|break|case|catch|class|const|continue|def|default|delete|do|elif|else|enum|except|export|extends|false|finally|fn|for|from|func|function|if|implements|import|in|interface|is|let|match|new|nil|None|not|null|or|package|pass|private|public|raise|return|select|self|static|struct|super|switch|this|throw|true|True|False|try|type|undefined|use|var|void|where|while|with|yield';
const SQL = 'add|alter|and|as|between|by|check|constraint|create|default|delete|drop|exists|foreign|from|group|in|index|insert|into|is|join|key|limit|not|null|on|or|order|primary|references|select|set|table|unique|update|values|where';
const STRING = String.raw`"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'`;
const NUMBER = String.raw`\b\d[\w.]*\b`;
const rule = (comment, words, flags = 'g') => new RegExp(`(${comment})|(${STRING}|\`(?:\\\\[\\s\\S]|[^\`\\\\])*(?:\`|$))|(${NUMBER})|\\b(${words})\\b`, flags);
const SLASH = rule(String.raw`\/\*[\s\S]*?(?:\*\/|$)|\/\/[^\n]*`, WORDS);
const HASH = rule(String.raw`(?<![\w$&])#[^\n]*`, WORDS);
const DASH = rule(String.raw`--[^\n]*|\/\*[\s\S]*?(?:\*\/|$)`, SQL, 'gi');
const TAGS = new RegExp(String.raw`(<!--[\s\S]*?(?:-->|$))|("[^"\n]*"|'[^'\n]*')|(\b\B)|(<\/?[\w-]+)`, 'g');
const RULES = [[/\.(m?[jt]sx?|cjs|json|java|kt|swift|go|rs|c|h|cpp|cs|php|css|scss|dart|proto|graphql)$/i, SLASH], [/\.(py|rb|sh|ya?ml|toml|ini|conf|tf|env\.\w+)$|(^|\/)(Dockerfile|Makefile|\.gitignore|\.dockerignore)$/i, HASH], [/\.sql$/i, DASH], [/\.(html?|xml|svg|vue|svelte)$/i, TAGS]];
// Returns the lines as safe HTML. A comment over many lines gets its color on each line.
export function paint(path, text) {
  const find = text.length < 2e5 && RULES.find(([name]) => name.test(path))?.[1];
  const wrap = (cls, s) => s.split('\n').map((x) => (x ? `<i class="${cls}">${esc(x)}</i>` : '')).join('\n');
  let out = ''; let from = 0;
  if (find) for (const m of text.matchAll(find)) { out += esc(text.slice(from, m.index)) + wrap(m[1] !== undefined ? 'cd-c' : m[2] !== undefined ? 'cd-s' : m[3] !== undefined ? 'cd-n' : 'cd-k', m[0]); from = m.index + m[0].length; }
  return (out + esc(text.slice(from))).replace(/\n$/, '').split('\n');
}
const lines = (rows) => `<pre tabindex="0" class="cd-lines"><code>${rows.map((r) => `<span>${r || ' '}</span>`).join('')}</code></pre>`;
const diffRows = (text) => text.replace(/\n$/, '').split('\n').map((l) => `<b class="${/^(\+\+\+|---|diff |index )/.test(l) ? 'd-file' : l.startsWith('@@') ? 'd-at' : l[0] === '+' ? 'd-add' : l[0] === '-' ? 'd-del' : ''}">${esc(l) || ' '}</b>`);

// ---------- the tree ----------
export function folders(all) {
  const top = { dirs: new Map(), files: [] };
  for (const f of all) {
    const parts = f.path.split('/'); const name = parts.pop();
    let here = top;
    for (const p of parts) { if (!here.dirs.has(p)) here.dirs.set(p, { dirs: new Map(), files: [] }); here = here.dirs.get(p); }
    here.files.push({ ...f, name });
  }
  return top;
}
const STATE = { new: 'New', changed: 'Changed', gone: 'Deleted' };
const fileRow = (f, depth, shown = f.name) => `<li><a href="${fileHref(f.path)}" style="--d:${depth}" title="${esc(f.path)}" ${f.path === at ? 'aria-current="page"' : ''} class="${f.locked ? 'cd-locked' : ''}"><span>${esc(shown)}</span>${f.locked ? '<small>Closed</small>' : f.state ? `<small class="cd-${f.state}">${STATE[f.state]}</small>` : approvedIn(f.path) ? '<small class="cd-ok" title="You approved this file">&#10003;<span class="sr"> approved</span></small>' : ''}</a></li>`;
const inside = (d) => d.files.length + [...d.dirs.values()].reduce((n, x) => n + inside(x), 0);
const branch = (d, path = '', depth = 0) => `<ul>${[...d.dirs].map(([name, x]) => { const p = path ? `${path}/${name}` : name; return `<li><details data-dir="${esc(p)}" ${open.has(p) ? 'open' : ''}><summary style="--d:${depth}"><span>${esc(name)}</span><small>${inside(x)}</small></summary>${branch(x, p, depth + 1)}</details></li>`; }).join('')}${d.files.map((f) => fileRow(f, depth)).join('')}</ul>`;
function drawTree() {
  const box = $('#tree nav');
  if (!tree || !box) return;
  $('#tree .cd-root').textContent = tree.root.split(/[\\/]/).filter(Boolean).at(-1) ?? tree.root;
  $('#tree .cd-root').title = tree.root;
  const top = box.scrollTop;
  const hits = word && tree.files.filter((f) => f.path.toLowerCase().includes(word));
  box.innerHTML = word ? (hits.length ? `<ul>${hits.slice(0, 200).map((f) => fileRow(f, 0, f.path)).join('')}</ul>` : '<p class="quiet">No file has this name.</p>') : branch(folders(tree.files));
  if (tree.more) box.insertAdjacentHTML('beforeend', `<p class="quiet">${tree.more} more files are not shown.</p>`);
  box.scrollTop = top;
}

// ---------- the window ----------
const link = (path) => `<a class="path" href="${fileHref(path)}">${esc(path)}</a>`;
const rows = (all, show = link) => `<ul class="plain">${all.map((x) => `<li>${show(x)}</li>`).join('')}</ul>`;
function start() {
  const changed = tree.files.filter((f) => f.state);
  const kinds = Object.entries(Object.groupBy(tree.files, (f) => /\.(\w+)$/.exec(f.path)?.[1].toLowerCase() ?? 'other')).map(([k, x]) => [k, x.length]).sort((a, b) => b[1] - a[1]);
  const most = kinds[0]?.[1];
  const approved = [...files().keys()].map((f) => [f, approvedIn(f)]).filter(([, s]) => s);
  const drift = list(S.view.drift).map((d) => d.path ?? d).filter((p) => typeof p === 'string');
  return `<p class="quiet">Choose a file in the tree on the right. You can only read here. To change something, write it in the bar below.</p>
${drift.length ? block('Changed after you approved it', rows(drift), plural(drift.length, 'file')) : ''}
${tree.git ? block('Not committed yet', changed.length ? rows(changed.slice(0, 50), (f) => `${link(f.path)} <small class="cd-${f.state}">${STATE[f.state]}</small>`) : '<p class="quiet">Everything is committed.</p>', plural(changed.length, 'file')) : '<p class="quiet">This project is not in Git yet, so the page cannot show what changed.</p>'}
${kinds.length ? block('What it is made of', `<ul class="cd-kinds">${kinds.slice(0, 8).map(([k, n]) => `<li><span>${esc(k)}</span><i style="width:${(n / most) * 100}%"></i><b>${n}</b></li>`).join('')}</ul>`, plural(tree.files.length, 'file')) : empty('There are no files yet.')}
${approved.length ? block('Approved, by step', S.view.steps.filter((s) => approved.some(([, x]) => x === s)).map((s) => `<h3><a href="${stepHref(s.id)}">${esc(s.title)}</a></h3>${rows(approved.filter(([, x]) => x === s).map(([f]) => f))}`).join('')) : ''}`;
}
const IMAGE = /\.(png|jpe?g|svg|webp|gif)$/i;
const LANGUAGE = { mjs: 'JavaScript', cjs: 'JavaScript', js: 'JavaScript', jsx: 'JavaScript', ts: 'TypeScript', tsx: 'TypeScript', py: 'Python', rb: 'Ruby', go: 'Go', rs: 'Rust', java: 'Java', kt: 'Kotlin', swift: 'Swift', cs: 'C#', c: 'C', cpp: 'C++', php: 'PHP', dart: 'Dart', sql: 'SQL', html: 'HTML', css: 'CSS', md: 'Markdown', yml: 'YAML', yaml: 'YAML', sh: 'Shell' };
const name = (path) => path.split('/').at(-1);
const bar = () => `<div class="cd-files">${tabs.map((p) => `<span ${p === at ? 'data-on' : ''}><a href="${fileHref(p)}" title="${esc(p)}" ${p === at ? 'aria-current="page"' : ''}>${esc(name(p))}</a><button type="button" data-close-file="${esc(p)}" aria-label="Close ${esc(name(p))}">&times;</button></span>`).join('')}</div>`;
async function drawFile() {
  const path = at; const box = $('#code');
  if (!box) return;
  if (!path) { sig = ''; if (tree) box.innerHTML = `${tabs.length ? bar() : ''}<div class="cd-start">${start()}</div>`; return; }
  const f = tree?.files.find((x) => x.path === path); const step = approvedIn(path);
  const picture = IMAGE.test(path) && !f?.locked;
  const drawn = /\.md$/i.test(path) || Boolean(S.view.frames?.[path]);
  const now = view === 'diff' && f?.state === 'changed' ? 'diff' : drawn && view !== 'code' ? 'page' : 'code';
  const tab = (id, text) => `<button type="button" data-view="${id}" aria-pressed="${now === id}">${text}</button>`;
  const views = picture ? '' : [drawn && tab('page', 'Preview'), (drawn || f?.state === 'changed') && tab('code', 'Code'), f?.state === 'changed' && tab('diff', 'What changed')].filter(Boolean).join('');
  const about = [...S.items.values()].filter((i) => i.raw.file === path).map((i) => i.id).slice(0, 12);
  let body; let size = '';
  if (picture) body = `<img src="/code?path=${encodeURIComponent(path)}&image&t=${token}" alt="${esc(path)}">`;
  else if (now === 'page' && S.view.frames?.[path]) body = `<iframe sandbox="allow-scripts" src="${esc(frameHref(path))}" title="${esc(path)}"></iframe>`;
  else {
    const res = await fetch(`/code?path=${encodeURIComponent(path)}${now === 'diff' ? '&diff' : ''}&t=${token}`).catch(() => null);
    const d = res ? await res.json().catch(() => ({})) : { error: 'The workspace does not answer.' };
    if (at !== path || !$('#code')) return; // the user went on
    if (d.text !== undefined && now !== 'diff') size = plural(d.text.replace(/\n$/, '').split('\n').length, 'line');
    body = d.text === undefined ? empty(esc(d.error ?? d.why ?? 'This file cannot be opened.')) : now === 'diff' ? lines(diffRows(d.text)).replace('cd-lines', 'cd-lines cd-diff') : now === 'page' ? `<div class="doc">${markdown(d.text, () => undefined)}</div>` : lines(paint(path, d.text));
  }
  const kind = LANGUAGE[/\.(\w+)$/.exec(path)?.[1].toLowerCase()];
  const html = `${bar()}<div class="cd-line"><p class="path">${path.split('/').map(esc).join(' <span class="quiet">/</span> ')}</p>${views ? `<div class="cd-tabs" role="group" aria-label="How to show the file">${views}</div>` : ''}</div>
<div class="viewer">${body}</div>
<footer class="cd-line cd-foot">${[kind, size, f?.state && `<span class="cd-${f.state}">${STATE[f.state]}, not committed</span>`, step && `<span>Approved with <a href="${stepHref(step.id)}">${esc(step.title)}</a></span>`, 'Read only'].filter(Boolean).map((x) => (x.startsWith('<') ? x : `<span>${x}</span>`)).join('')}</footer>${about.length ? `<p class="cd-about">Described here: ${refs(about)}</p>` : ''}`;
  if (html === sig) return; // nothing new: keep the place where the user reads
  sig = html; box.innerHTML = html;
  box.querySelector('.cd-files [data-on]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
async function load() {
  const res = await fetch(`/tree?t=${token}`).catch(() => null);
  const now = res?.ok ? await res.json() : null;
  if (!now) { if (!tree && $('#tree nav')) $('#tree nav').innerHTML = '<p class="quiet">The files cannot be read.</p>'; return; }
  const same = JSON.stringify(now) === JSON.stringify(tree);
  tree = now;
  if (!same) drawTree();
  drawFile();
}

// The tree is open on every page until the user closes it.
export const treeIsOpen = () => shown;
export function toggleTree(on = !shown) { shown = on; keep(); showTree(at); if (on) $('#tree input')?.focus(); else $('#open-tree')?.focus(); }
export function showTree(path = '') {
  const box = $('#tree');
  const fresh = path !== at || (shown && box.hidden);
  if (path !== at) { view = ''; sig = ''; at = path; }
  box.hidden = !shown;
  document.body.classList.toggle('with-tree', shown);
  if (!shown) return;
  if (!box.firstChild) box.innerHTML = '<header><a class="cd-root" href="#/files">Files</a><button type="button" id="close-tree" aria-label="Close the files" title="Close">&times;</button></header><input type="search" placeholder="Find a file" aria-label="Find a file"><nav aria-label="Folders and files" tabindex="-1"><p class="quiet">Loading.</p></nav>';
  if (fresh) {
    const parts = path.split('/').slice(0, -1);
    parts.forEach((_, i) => open.add(parts.slice(0, i + 1).join('/')));
    drawTree();
    const row = $('#tree [aria-current]'); const nav = $('#tree nav'); // only the tree scrolls, not the page
    if (row && (row.offsetTop < nav.scrollTop || row.offsetTop > nav.scrollTop + nav.clientHeight - 40)) nav.scrollTop = row.offsetTop - nav.clientHeight / 2;
  }
  load();
}
export const codePage = () => '<h1 class="sr">Code</h1><div id="code"><p class="quiet">Loading.</p></div>';
// Called after each change of the address and each refresh. Returns false when the page is not there yet.
export function showCode(path = '') {
  if (!$('#code')) return false;
  if (path && !tabs.includes(path)) { tabs = [...tabs.slice(-7), path]; keep(); }
  if (!shown) load();
  drawFile();
  return true;
}
function closeFile(path) {
  const i = tabs.indexOf(path);
  tabs = tabs.filter((p) => p !== path); keep(); sig = '';
  if (path === at) location.hash = tabs.length ? fileHref(tabs[Math.min(i, tabs.length - 1)]) : '#/files'; else drawFile();
}
if (globalThis.document) {
  document.addEventListener('toggle', (e) => { const dir = e.target.dataset?.dir; if (dir !== undefined) open[e.target.open ? 'add' : 'delete'](dir); }, true);
  document.addEventListener('input', (e) => { if (e.target.matches('#tree input')) { word = e.target.value.trim().toLowerCase(); drawTree(); } });
  document.addEventListener('click', (e) => {
    const shut = e.target.closest('[data-close-file]');
    if (shut) return closeFile(shut.dataset.closeFile);
    if (e.target.closest('#tree a') && matchMedia('(max-width: 760px)').matches) toggleTree(false); // on a phone the tree covers the file
    const b = e.target.closest('.cd-tabs [data-view]');
    if (b) { view = b.dataset.view; sig = ''; drawFile().then(() => $(`.cd-tabs [data-view="${view}"]`)?.focus()); }
    return undefined;
  });
}
