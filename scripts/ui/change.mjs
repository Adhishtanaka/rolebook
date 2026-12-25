// What one change did: the role book, the logic before and after, what it touches, and the code. Used by the open review and by the history.
import { TYPES, diffModels, itemsOf, linksOf } from '/ui/model.mjs';
import { drawing } from '/ui/diagram.mjs';
import { esc } from '/ui/text.mjs';
import { ROLES, S, block, empty, fileHref, files, fold, itemHref, list, mark, md, page, plural, ref, role, say, stepHref, stepOf, time, token } from '/ui/store.mjs';

// ---------- data: loaded once for each version ----------
const loaded = new Map();
export function changeData(hash, since = '') {
  const { gate, chain } = S.view;
  const key = hash ?? `${gate.id}:${JSON.stringify(gate.hashes)}:${chain.length}`;
  const id = `${key}:${since}`;
  if (!loaded.has(id)) {
    loaded.set(id, null);
    fetch(`/change?${hash ? `hash=${encodeURIComponent(hash)}&` : ''}since=${since}`, { headers: { 'x-factory-token': token } }).then(async (r) => { loaded.set(id, r.ok ? await r.json() : { error: (await r.json()).error }); })
      .catch(() => { loaded.delete(id); }).finally(() => dispatchEvent(new Event('loaded')));
  }
  return loaded.get(id);
}

// ---------- lines: compare two texts, or read a saved diff ----------
export function compare(before, after) {
  const [a, b] = [before, after].map((t) => t.replace(/\r/g, '').replace(/\n$/, '').split('\n'));
  let start = 0; while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let end = 0; while (end < a.length - start && end < b.length - start && a[a.length - 1 - end] === b[b.length - 1 - end]) end++;
  const [m, n] = [a.length - start - end, b.length - start - end];
  const rows = a.slice(0, start).map((text, i) => ({ t: ' ', a: i + 1, b: i + 1, text }));
  // shortcut: above 4 million cells the middle is shown as "all old, then all new". Use a linear-space diff if long files are common.
  const big = m * n > 4e6;
  const w = n + 1;
  const best = big ? null : new Uint32Array((m + 1) * w);
  if (best) for (let i = m - 1; i >= 0; i--) for (let j = n - 1; j >= 0; j--) best[i * w + j] = a[start + i] === b[start + j] ? best[(i + 1) * w + j + 1] + 1 : Math.max(best[(i + 1) * w + j], best[i * w + j + 1]);
  for (let i = 0, j = 0; i < m || j < n;) {
    if (best && i < m && j < n && a[start + i] === b[start + j]) { rows.push({ t: ' ', a: start + i + 1, b: start + j + 1, text: a[start + i] }); i++; j++; }
    else if (i < m && (j >= n || big || best[(i + 1) * w + j] >= best[i * w + j + 1])) { rows.push({ t: '-', a: start + i + 1, text: a[start + i] }); i++; }
    else { rows.push({ t: '+', b: start + j + 1, text: b[start + j] }); j++; }
  }
  for (let k = end; k > 0; k--) rows.push({ t: ' ', a: a.length - k + 1, b: b.length - k + 1, text: a[a.length - k] });
  return rows;
}
// Only the changed lines, with 3 lines around them.
export function hunks(rows, around = 3) {
  const out = [];
  let last = -Infinity;
  rows.forEach((r, i) => {
    if (r.t === ' ') return;
    const from = Math.max(0, i - around);
    if (from > last + 1) out.push([]);
    for (let k = Math.max(from, last + 1); k <= Math.min(rows.length - 1, i + around); k++) out.at(-1).push(rows[k]);
    last = Math.max(last, Math.min(rows.length - 1, i + around));
  });
  return out;
}
export function readPatch(text) {
  const out = [];
  let left = 0; let right = 0; let [a, b] = [0, 0];
  for (const line of text.replace(/\r/g, '').split('\n')) {
    const at = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@ ?(.*)/.exec(line);
    if (line.startsWith('diff --git ')) out.push({ path: / b\/(.+)$/.exec(line)?.[1] ?? line.slice(11), hunks: [] });
    else if (at && left <= 0 && right <= 0) { if (!out.length) out.push({ path: '', hunks: [] }); [a, b] = [+at[1], +at[3]]; left = +(at[2] ?? 1); right = +(at[4] ?? 1); out.at(-1).hunks.push(Object.assign([], { title: at[5] })); }
    else if (left > 0 || right > 0) {
      const t = line[0] ?? ' ';
      if (t === '\\') continue;
      const row = { t: '+-'.includes(t) ? t : ' ', text: line.slice(1) };
      if (row.t !== '+') { row.a = a++; left--; } if (row.t !== '-') { row.b = b++; right--; }
      out.at(-1).hunks.at(-1).push(row);
    } else if (line.startsWith('+++ ') && !out.length) out.push({ path: line.slice(4).replace(/^b\//, ''), hunks: [] });
    else if (/^new file/.test(line)) out.at(-1).state = 'New'; else if (/^deleted file/.test(line)) out.at(-1).state = 'Deleted'; else if (/^rename to /.test(line)) out.at(-1).state = 'Renamed';
    else if (/^Binary files/.test(line)) out.at(-1).note = 'Not a text file.';
  }
  return out;
}
const count = (groups, t) => groups.reduce((n, g) => n + g.filter((r) => r.t === t).length, 0);
const amount = (groups) => `<span class="amount"><span class="plus">+${count(groups, '+')}</span> <span class="minus">&minus;${count(groups, '-')}</span></span>`;
const lines = (groups) => `<div class="lines" tabindex="0" role="group" aria-label="Changed lines">${groups.map((g) => `<div class="hunk">${g.title ? `<p class="d-at">${esc(g.title)}</p>` : ''}${g.map((r) => `<div class="${r.t === '+' ? 'd-add' : r.t === '-' ? 'd-del' : ''}"><i>${r.a ?? ''}</i><i>${r.b ?? ''}</i><b>${r.t === ' ' ? '' : r.t === '+' ? '+' : '&minus;'}</b><code>${esc(r.text) || ' '}</code></div>`).join('')}</div>`).join('')}</div>`;

// ---------- code change ----------
export const short = (hash) => (hash ? `<code class="hash" title="${esc(hash)}">${esc(hash.slice(0, 8))}</code>` : '');
const isPatch = (path) => /\.(diff|patch)$/i.test(path);
// Every file of the change with its lines. A saved diff counts as the files that are inside it.
function filesOf(data) {
  return data.files.flatMap((f) => {
    if (isPatch(f.path) && f.after !== null) return readPatch(f.after).map((p) => ({ ...p, from: f.path, state: p.state ?? 'Changed', now: f.now }));
    const same = f.old === f.now;
    const groups = !same && f.before !== null && f.after !== null ? hunks(compare(f.before, f.after)) : [];
    return [{ path: f.path, own: f, hunks: groups, state: !f.now ? 'Deleted' : !f.old ? 'New' : same ? 'Same as before' : 'Changed', old: f.old, now: f.now }];
  });
}
const whole = (f, current) => (current && files().has(f.path) ? `<div class="viewer" data-file="${esc(f.path)}"></div>` : f.after === null ? empty(f.picture ? 'A picture of an older version is not shown.' : 'This file is too long or not a text file.') : /\.md$/i.test(f.path) ? `<div class="doc">${md(f.after)}</div>` : `<pre tabindex="0"><code>${esc(f.after)}</code></pre>`);
function codeBlock(data, current) {
  const all = filesOf(data);
  return all.map((f, i) => `<details class="file" ${i < 3 ? 'open' : ''}><summary><span class="path">${esc(f.path)}</span> <span class="pill">${f.state}</span> ${f.hunks.length ? amount(f.hunks) : ''}<span class="hashes">${f.old && f.old !== f.now ? `${short(f.old)} to ` : ''}${f.from ? '' : short(f.now)}</span></summary>${f.note ? `<p class="quiet">${f.note}</p>` : ''}${f.hunks.length ? lines(f.hunks) : ''}${f.own ? (f.hunks.length ? `<details class="whole"><summary>The whole file</summary>${whole(f.own, current)}</details>` : whole(f.own, current)) : ''}${f.own && files().has(f.path) ? `<p class="quiet"><a href="${fileHref(f.path)}">Open on its own page</a></p>` : ''}</details>`).join('') || empty('No files.');
}

// ---------- logic change ----------
const value = (v) => (v === undefined ? '<span class="quiet">Nothing</span>' : Array.isArray(v) ? (v.length ? v.map((x) => `<div>${value(x)}</div>`).join('') : '<span class="quiet">Nothing</span>')
  : v !== null && typeof v === 'object' ? Object.entries(v).map(([k, x]) => `<span class="pair"><span class="quiet">${esc(k)}</span> ${typeof x === 'object' ? esc(JSON.stringify(x)) : esc(x)}</span>`).join(' ') : esc(typeof v === 'boolean' ? (v ? 'Yes' : 'No') : v));
const beforeAfter = (a, b) => `<div class="ba"><div class="was"><small>Before</small><div>${a}</div></div><div class="is"><small>After</small><div>${b}</div></div></div>`;
const STATE = { added: 'New', changed: 'Changed', removed: 'Removed' };
const chip = (id, type, title) => (S.items.has(id) ? `<a href="${itemHref(id)}"><b>${esc(id)}</b>${title === id ? '' : ` ${esc(title)}`}</a>` : `<span><b>${esc(id)}</b>${title === id ? '' : ` ${esc(title)}`}</span>`);
const said = (logic) => list(logic).map((l) => `<article class="logic"><h3>${say(l.title)}</h3>${beforeAfter(say(l.before), say(l.after))}<p class="why">Why: ${say(l.why)}</p>${list(l.refs).length ? `<p class="chips">${l.refs.map((r) => ref(r)).join('')}</p>` : ''}</article>`).join('');
function modelBlock(changes, now) {
  const about = (c) => { const raw = c.state === 'added' && now.get(c.id)?.raw; return raw ? raw.purpose ?? raw.check ?? raw.after ?? raw.attack ?? raw.tech ?? '' : ''; };
  const real = changes.filter((c) => !c.progress);
  const moved = changes.filter((c) => c.progress);
  const row = (c) => `<li class="i-${c.state}"><span class="pill">${STATE[c.state]}</span><div><p class="r-${TYPES[c.type].role}"><span class="quiet">${TYPES[c.type].label}</span> ${chip(c.id, c.type, c.title)}</p>${about(c) ? `<p class="quiet">${say(about(c))}</p>` : ''}${c.fields.map((f) => `<div class="field-change"><p class="quiet">${esc(f.path)}</p>${beforeAfter(value(f.before), value(f.after))}</div>`).join('')}</div></li>`;
  const more = real.length > 12;
  return (real.length ? `<ul class="items">${real.slice(0, 12).map(row).join('')}</ul>${more ? `<details class="past"><summary>${real.length - 12} more</summary><ul class="items">${real.slice(12).map(row).join('')}</ul></details>` : ''}` : '<p class="quiet">Nothing changed in the requirements, use cases, data, system, screens or threats.</p>')
    + (moved.length ? `<details class="past"><summary>Progress: ${plural(moved.length, 'status', 'statuses')} moved</summary><ul class="plain">${moved.map((c) => `<li>${chip(c.id, c.type, c.title)}: ${c.fields.filter((f) => f.path === 'status').map((f) => `${esc(f.before)} to ${esc(f.after)}`).join('')}</li>`).join('')}</ul></details>` : '');
}

// ---------- what it touches: the changed items and everything one link away ----------
function touchGraph(changes, now, before) {
  const real = changes.filter((c) => !c.progress);
  if (!real.length) return '';
  const all = new Map([...before, ...now]);
  const state = new Map(real.map((c) => [c.id, c.state]));
  const links = [...all.values()].flatMap((i) => linksOf(i).filter((to) => all.has(to)).map((to) => ({ from: to, to: i.id, title: `${i.id} uses ${to}` })));
  const wide = links.filter((l) => state.has(l.from) || state.has(l.to));
  let ids = new Set([...state.keys(), ...wide.flatMap((l) => [l.from, l.to])]);
  let note = '';
  if (ids.size > 30) { ids = new Set(state.keys()); note = 'Only the changed items are drawn, because too many others are connected.'; }
  if (ids.size > 40) return empty(`${plural(ids.size, 'item')} changed. That is too many for one picture. See the list above.`);
  const nodes = [...ids].map((id) => { const i = all.get(id); return { id, item: i, w: Math.min(230, Math.max(130, i.title.length * 6.6 + 26)), h: 58 }; });
  const edges = wide.filter((l) => ids.has(l.from) && ids.has(l.to));
  return `${drawing('What this change touches', nodes, edges, ({ item: i }) => `<a class="touch i-${state.get(i.id) ?? 'near'} r-${TYPES[i.type].role}" ${S.items.has(i.id) ? `href="${itemHref(i.id)}"` : ''} title="${esc(i.title)}"><b>${esc(i.id)}</b><span>${esc(i.title === i.id ? TYPES[i.type].label : i.title)}</span></a>`)}<p class="key"><span><i class="sw new"></i> New</span><span><i class="sw changed"></i> Changed</span><span><i class="sw removed"></i> Removed</span><span><i class="sw near"></i> Not changed, but connected: look here for side effects</span>${note ? `<span>${note}</span>` : ''}</p>`;
}

// ---------- role book ----------
export function roleBook(rows, s) {
  const word = (r) => ROLES[r].toLowerCase();
  const strip = (t) => t.replace(/^[^:]+: /, '');
  return `<div class="rolebook">${list(rows).filter((r) => ROLES[r.role]).map((r) => {
    const work = list(s?.work).filter((w) => w.toLowerCase().startsWith(word(r.role))).map(strip);
    const decides = list(s?.decides).filter(([w]) => w.toLowerCase().startsWith(word(r.role))).map(([, what]) => what);
    return `<div class="r-${r.role}"><div>${role(r.role, { name: true })}${s?.lead === r.role ? '<span class="quiet">leads</span>' : ''}</div><div><p>${mark(r.ok ? 'done' : 'you', r.ok ? 'No problem' : 'Has a concern')} ${say(r.note)}</p>${work.length || decides.length ? `<p class="quiet">${work.length ? `Its job here: ${esc(work.join(' '))}` : ''}${decides.length ? ` You decide for this role: ${esc(decides.join(', '))}.` : ''}</p>` : ''}</div></div>`;
  }).join('')}</div>`;
}

// ---------- all parts together ----------
// First what behaves differently, in plain words. Everything else is one line that opens.
export function changeView(hash, { logic, roles, stepId, since, first = '', last = '', openCode = false }) {
  const data = changeData(hash, since);
  const rows = list(logic);
  const doubts = list(roles).filter((r) => !r.ok);
  const top = rows.length ? `<section id="p-logic" class="block"><div class="block-head"><h2>What changes</h2></div>${said(rows.slice(0, 3))}${rows.length > 3 ? `<details class="past"><summary>${rows.length - 3} more</summary>${said(rows.slice(3))}</details>` : ''}</section>` : '';
  const book = list(roles).length ? fold('p-roles', 'What each role says', doubts.length ? `${doubts.map((r) => ROLES[r.role]).join(', ')}: ${plural(doubts.length, 'concern')}` : `All ${roles.length} have no problem`, roleBook(roles, stepOf(stepId)), { warn: doubts.length > 0 }) : '';
  const wrap = (pick, inner) => `${top}<section class="folds"><div class="block-head"><h2>Details</h2>${pick}</div>${first}${inner}${book}${last}</section>`;
  if (!data) return wrap('', '<p class="quiet">Loading the changes.</p>');
  if (data.error) return wrap('', empty(esc(data.error)));
  const after = hash ? data.after : S.view.model;
  const changes = diffModels(data.before, after);
  const real = changes.filter((c) => !c.progress);
  const n = (k) => real.filter((c) => c.state === k).length;
  const words = [[n('added'), 'new'], [n('changed'), 'changed'], [n('removed'), 'removed']].filter(([x]) => x).map(([x, t]) => `${x} ${t}`).join(', ');
  const pick = data.canSee && !hash ? `<div class="picks" role="group" aria-label="Compare with">${[['seen', 'Since you last looked'], ['approved', 'Since your last approval']].map(([k, t]) => `<button type="button" data-since="${k}" aria-pressed="${data.mode === k}">${t}</button>`).join('')}</div>` : '';
  const code = filesOf(data);
  const groups = code.flatMap((f) => f.hunks);
  return wrap(pick, `${fold('p-touch', 'What it touches', words || 'Nothing in the project model', touchGraph(changes, itemsOf(after), itemsOf(data.before)) + (changes.length ? modelBlock(changes, itemsOf(after)) : ''))}
${fold('p-code', 'Code and documents', `${plural(code.length, 'file')} ${groups.length ? amount(groups) : ''}`, codeBlock(data, !hash), { open: openCode })}`);
}

// ---------- history: the chain of hashes ----------
const ACTION = { approve: ['done', 'Approved'], changes: ['again', 'Sent back'], tools: ['done', 'Saved'], team: ['done', 'Saved'] };
const titleOf = (r) => r.action === 'tools' ? 'Rules for tools' : r.action === 'team' ? 'Models of the team' : `${esc(stepOf(r.step)?.title ?? r.step)}${r.slice ? `, slice ${esc(r.slice)}` : ''}`;
export function history(hash) {
  const { chain, whole: ok, drift, gate } = S.view;
  if (hash) {
    const r = chain.find((x) => x.hash === hash);
    if (!r) return page('Not found', '', empty('There is no change with this hash. <a href="#/history">See all changes</a>'));
    const data = changeData(hash);
    const i = chain.indexOf(r);
    const next = chain[i + 1];
    return `<header class="page-head"><p class="where"><a href="#/history">Changes</a></p><h1>${titleOf(r)} <span class="id">${esc(hash.slice(0, 8))}</span></h1><p class="under">${mark(ACTION[r.action][0], '')} ${ACTION[r.action][1]} ${time(r.at)}${stepOf(r.step) ? `<a href="${stepHref(r.step)}">Go to the step</a>` : ''}</p></header>
<div class="with-side"><div>${r.summary ? `<div class="said lead">${md(r.summary)}</div>` : ''}${data?.comment ? `<div class="notice"><b>You wrote</b><p>${say(data.comment)}</p></div>` : ''}${changeView(hash, { logic: data?.logic, roles: data?.roles, stepId: r.step })}</div><aside><h3>Hash</h3><p class="full-hash"><code>${esc(hash)}</code></p><h3>Built on</h3><p>${r.parent ? `<a href="#/history/${r.parent}">${short(r.parent)}</a>` : 'Nothing. This is the first one.'}</p>${next ? `<h3>Next change</h3><p><a href="#/history/${next.hash}">${short(next.hash)}</a></p>` : ''}</aside></div>`;
  }
  const rows = [...chain].reverse().map((r) => `<li class="${r.action === 'changes' ? 'side' : ''}"><span class="rail" aria-hidden="true"></span>${mark(ACTION[r.action]?.[0] ?? 'later', ACTION[r.action]?.[1] ?? '')}<div><p><a href="#/history/${r.hash}"><b>${titleOf(r)}</b></a> <span class="quiet">${ACTION[r.action]?.[1] ?? ''} ${time(r.at)}</span></p>${r.summary ? `<div class="said">${md(r.summary)}</div>` : ''}</div><a class="hash" href="#/history/${r.hash}" title="${esc(r.hash)}">${esc(r.hash.slice(0, 8))}</a></li>`).join('');
  const open = gate?.kind === 'review' ? `<li class="open"><span class="rail" aria-hidden="true"></span>${mark('you', '')}<div><p><a href="${stepHref(gate.step)}"><b>${titleOf({ step: gate.step, slice: gate.input.slice })}</b></a> <span class="quiet">Waits for your review</span></p></div><span class="quiet">no hash yet</span></li>` : '';
  return page('Changes', 'Every version you reviewed. Each hash is made from the files, your answer and the hash before it, so an old approval cannot be changed without a trace.', `${ok ? '' : '<section class="notice bad"><b>The history was edited</b><p>One or more hashes do not fit. Do not trust these approvals before you know why.</p></section>'}${drift.length ? `<section class="notice"><b>${plural(drift.length, 'file')} changed after you approved ${drift.length === 1 ? 'it' : 'them'}</b><p>This is normal while Claude works on a later step. The next review must show ${drift.length === 1 ? 'it' : 'them'} again.</p><ul>${drift.map((f) => `<li class="path">${esc(f)}</li>`).join('')}</ul></section>` : ''}${rows || open ? `<ol class="graph">${open}${rows}</ol>` : empty('No review was answered yet.')}`);
}
