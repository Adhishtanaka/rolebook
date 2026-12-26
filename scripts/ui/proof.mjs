// The evidence of a review: pictures, questions about lines of code, and the real check results.
import { esc } from '/ui/text.mjs';
import { ROLES, list, mark, md, plural, say, time, token } from '/ui/store.mjs';
import { face } from '/ui/faces.mjs';

const url = (path) => `/file?path=${encodeURIComponent(path)}&t=${encodeURIComponent(token)}`;
const head = (title, n) => `<h2 class="pf-head">${title}${n === undefined ? '' : ` <span class="n">${n}</span>`}</h2>`;

// ---------- pictures ----------
// Which picture and where the slider is. Kept here: the page is drawn again when data changes.
const gallery = new Map();
const spot = (key) => gallery.get(key) ?? gallery.set(key, { i: 0, at: {} }).get(key);

export function shotsBlock(input) {
  const shots = list(input?.shots);
  if (!shots.length) return input?.noShots ? `<p class="quiet">No pictures: ${say(input.noShots)}</p>` : '';
  const key = shots.map((s) => s.after).join('|');
  const state = spot(key);
  if (state.i >= shots.length) state.i = 0;
  const hide = (i) => (i === state.i ? '' : 'hidden');
  const img = (path, alt) => `<img src="${esc(url(path))}" alt="${esc(alt)}" loading="lazy">`;
  const frame = (s, i) => {
    const at = state.at[i] ?? 50;
    return `<div class="pf-frame" data-pf-slide="${i}" ${hide(i)} style="--pf-at:${at}%">${img(s.after, s.before ? `After: ${s.title}` : s.title)}${s.before ? `<div class="pf-before">${img(s.before, `Before: ${s.title}`)}</div><span class="pf-line" aria-hidden="true"></span><span class="pf-tag pf-left" aria-hidden="true">Before</span><span class="pf-tag pf-right" aria-hidden="true">After</span><input class="pf-range" type="range" min="0" max="100" value="${at}" data-pf-range aria-label="Compare before and after: ${esc(s.title)}. A higher value shows more of before.">` : ''}</div>`;
  };
  const many = shots.length > 1;
  return `<section class="pf-shots" data-pf-key="${esc(key)}">${head('Evidence', shots.length)}
<div class="pf-stage">${shots.map(frame).join('')}${many ? '<button type="button" class="pf-arrow pf-left" data-pf-step="-1" aria-label="Previous picture">&lsaquo;</button><button type="button" class="pf-arrow pf-right" data-pf-step="1" aria-label="Next picture">&rsaquo;</button>' : ''}</div>
${shots.map((s, i) => `<div class="pf-caption" data-pf-slide="${i}" ${hide(i)}><b>${esc(s.title)}</b>${s.note ? `<p>${say(s.note)}</p>` : ''}${s.before ? '<p class="quiet">Drag the line to compare.</p>' : ''}</div>`).join('')}
<div class="pf-bar">${many ? `<span class="quiet" data-pf-count aria-live="polite">${state.i + 1} of ${shots.length}</span>` : ''}<button type="button" class="button small" data-pf-full>Show full size</button></div>
${many ? `<div class="pf-thumbs">${shots.map((s, i) => `<button type="button" data-pf-pick="${i}" aria-label="Picture ${i + 1}: ${esc(s.title)}" ${i === state.i ? 'aria-current="true"' : ''}>${img(s.after, '')}</button>`).join('')}</div>` : ''}</section>`;
}

function show(box, i) {
  const slides = box.querySelectorAll('.pf-stage [data-pf-slide]');
  const n = slides.length;
  const state = spot(box.dataset.pfKey);
  state.i = (i + n) % n;
  for (const el of box.querySelectorAll('[data-pf-slide]')) el.hidden = Number(el.dataset.pfSlide) !== state.i;
  const count = box.querySelector('[data-pf-count]');
  if (count) count.textContent = `${state.i + 1} of ${n}`;
  for (const b of box.querySelectorAll('[data-pf-pick]')) {
    if (Number(b.dataset.pfPick) === state.i) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
  }
}

// The dialog lives on the body, so a new drawing of the page does not close it.
function fullSize(box) {
  let dialog = document.querySelector('.pf-full');
  if (!dialog) {
    dialog = document.createElement('dialog');
    dialog.className = 'pf-full';
    dialog.setAttribute('aria-label', 'Picture in full size');
    document.body.append(dialog);
    addEventListener('hashchange', () => dialog.close());
  }
  dialog.innerHTML = '<button type="button" class="button small" data-pf-close autofocus>Close</button>';
  dialog.append(box.querySelector('.pf-frame:not([hidden])').cloneNode(true));
  for (const img of dialog.querySelectorAll('img')) img.loading = 'eager';
  dialog.showModal();
}

// ---------- questions about a line of code ----------
const answers = new Map(); // gate id -> { askId: { ok, reply, open, hide } }
function answersOf(gateId) {
  if (!answers.has(gateId)) {
    let saved;
    try { saved = JSON.parse(sessionStorage.getItem(`factory:asks:${gateId}`)); } catch { /* none */ }
    answers.set(gateId, saved ?? {});
  }
  return answers.get(gateId);
}
function keep(gateId) {
  try { sessionStorage.setItem(`factory:asks:${gateId}`, JSON.stringify(answersOf(gateId))); } catch { /* full or blocked */ }
}
export function askAnswers(gate) {
  const mine = answersOf(gate.id);
  return Object.fromEntries(list(gate.input.asks).flatMap(({ id }) => {
    const a = mine[id];
    const reply = a?.reply?.trim();
    return a?.ok ? [[id, { ok: true }]] : reply ? [[id, { reply }]] : [];
  }));
}
export const openAsks = (gate) => list(gate.input.asks).length - Object.keys(askAnswers(gate)).length;

const code = (snippet) => `<div class="pf-code" tabindex="0" role="group" aria-label="Code of ${esc(snippet.file)}"><p>${esc(snippet.file)}</p><div>${list(snippet.rows).map((r) => {
  const marked = r.n !== null && r.n === snippet.line;
  return `<div class="pf-row ${r.t === '+' ? 'pf-add' : r.t === '-' ? 'pf-del' : ''} ${marked ? 'pf-asked' : ''}"><i>${r.n ?? ''}</i><i>${r.t === '+' ? '+' : r.t === '-' ? '&minus;' : ''}</i><code>${esc(r.text) || ' '}</code></div>`;
}).join('')}</div></div>`;

export function asksBlock(gate) {
  const asks = list(gate?.input?.asks);
  if (!asks.length) return '';
  const mine = answersOf(gate.id);
  return `<section class="pf-asks">${head('Questions for you', asks.length)}${asks.map((q) => {
    const a = mine[q.id] ?? {};
    const snippet = gate.snippets?.[q.id];
    const open = a.open || (!a.ok && a.reply);
    return `<article class="pf-ask r-${esc(q.role)}" data-pf-gate="${esc(gate.id)}" data-pf-ask="${esc(q.id)}">
<header>${face(q.role, 28)}<b>${esc(ROLES[q.role] ?? q.role)}</b><span class="quiet">asks about</span><code class="pf-at">${esc(q.file)}${q.line ? `:${esc(q.line)}` : ''}</code></header>
<h3>${esc(q.title)}</h3><div class="said">${md(q.text ?? '')}</div>
<div class="pf-acts"><button type="button" class="button small" data-pf-ok aria-pressed="${Boolean(a.ok)}">Looks right</button><button type="button" class="button small" data-pf-reply aria-expanded="${Boolean(open)}">Reply</button>${snippet ? `<button type="button" class="pf-link" data-pf-code aria-expanded="${!a.hide}">${a.hide ? 'Show code' : 'Hide code'}</button>` : ''}</div>
<textarea rows="3" data-pf-text aria-label="Your reply about: ${esc(q.title)}" ${open ? '' : 'hidden'}>${esc(a.reply)}</textarea>
${snippet ? `<div data-pf-lines ${a.hide ? 'hidden' : ''}>${code(snippet)}</div>` : '<p class="quiet">These lines were not found in the file.</p>'}</article>`;
  }).join('')}</section>`;
}

export function asksDone(step) {
  const done = list(step?.approval?.asks);
  if (!done.length) return '';
  return `<section class="pf-asks">${head('Questions for you', done.length)}${done.map((q) => `<article class="pf-ask"><h3>${esc(q.title)}</h3><p>${q.reply ? `You replied: ${say(q.reply)}` : q.ok ? 'You said: Looks right' : 'No answer'}</p></article>`).join('')}</section>`;
}

function answer(card, change) {
  const { pfGate, pfAsk } = card.dataset;
  const mine = answersOf(pfGate);
  const a = (mine[pfAsk] = { ...mine[pfAsk] });
  change(a);
  keep(pfGate);
  dispatchEvent(new Event('asked'));
  return a;
}

// ---------- check results ----------
const long = (ms) => (!Number.isFinite(ms) ? '' : ms < 1000 ? 'under 1 s' : ms < 60_000 ? `${Math.round(ms / 1000)} s` : `${Math.floor(Math.round(ms / 1000) / 60)} min ${Math.round(ms / 1000) % 60} s`);

export function proofBlock(proof, { guarded = [] } = {}) {
  const warn = list(guarded).length ? `<div class="pf-warn"><b>This change touches the checks themselves</b><ul>${guarded.map((p) => `<li><code>${esc(p)}</code></li>`).join('')}</ul><p>These files decide what is tested. A change here can make a check pass when the work is not right.</p></div>` : '';
  if (!proof) return `<section class="pf-proof">${head('Check results')}${warn}<div class="pf-warn"><b>No real check result.</b><p>Only Claude says that the tests pass.</p></div></section>`;
  const checks = list(proof.checks);
  const row = (c) => {
    const ok = c.exit === 0 && !c.timedOut;
    const tail = [].concat(c.tail ?? []).join('\n').trimEnd();
    return `<li>${mark(ok ? 'done' : 'again', ok ? 'Passed' : 'Failed')}<div><p><b>${esc(c.name)}</b> <span class="${ok ? 'quiet' : 'pf-bad'}">${ok ? 'Passed' : 'Failed'}${c.timedOut ? ', stopped at the time limit' : ''}</span> <span class="quiet">${long(c.ms)}</span></p><code>${esc(c.command)}</code>${c.device ? `<p class="quiet">Ran on ${esc(c.device)}</p>` : ''}${ok && c.shot ? `<img class="pf-phone" src="${esc(url(c.shot))}" alt="${esc(`${c.name}: the app on ${c.device ?? 'the device'}, pictured by the check`)}" loading="lazy">` : ''}${tail ? `<details ${ok ? '' : 'open'}><summary>Last lines of output of ${esc(c.name)}</summary><pre tabindex="0">${esc(tail)}</pre></details>` : ''}</div></li>`;
  };
  return `<section class="pf-proof">${head('Check results', checks.length)}${warn}
<p class="quiet">${[proof.commit && `Commit <code>${esc(String(proof.commit).slice(0, 8))}</code>`, proof.branch && `branch <code>${esc(proof.branch)}</code>`, proof.at && time(proof.at)].filter(Boolean).join(', ')}</p>
${proof.clean ? '' : '<div class="pf-warn"><b>Some changes were not committed when the checks ran.</b><p>The result may not match this commit.</p></div>'}
${checks.length ? `<ul>${checks.map(row).join('')}</ul>` : '<p class="pf-bad">No check was run.</p>'}</section>`;
}

// What the app itself wrote while the checks ran: browser console, server, app.
export const logErrors = (proof) => list(proof?.logs).reduce((n, l) => n + list(l.errors).length, 0);
export function logsBlock(proof) {
  const lines = (rows) => `<pre tabindex="0">${rows.map(esc).join('\n')}</pre>`;
  return list(proof?.logs).length ? `<section class="pf-proof">${proof.logs.map((l) => `<h3>${esc(l.name)} <span class="quiet">${l.missing ? 'no file' : plural(l.lines, 'new line')}</span></h3>${l.missing ? `<p class="pf-bad">The checks did not make <code>${esc(l.file)}</code>.</p>` : `${list(l.errors).length ? `<p class="pf-bad">${l.errors.length} with an error</p>${lines(l.errors)}` : '<p class="quiet">No errors.</p>'}${list(l.tail).length ? `<details><summary>Last lines of ${esc(l.name)}</summary>${lines(l.tail)}</details>` : ''}`}`).join('')}</section>` : '';
}

export const whereWord = (where) => ({ planned: 'Planned', here: 'Tested here', staging: 'On staging', live: 'Live' })[where] ?? '';

// ---------- one set of listeners for all of it ----------
export function startProof(root = document) {
  root.addEventListener('input', (e) => {
    const t = e.target;
    if (t.matches('[data-pf-range]')) {
      t.closest('.pf-frame').style.setProperty('--pf-at', `${t.value}%`);
      // The copy in the full size dialog has no gallery around it.
      const box = t.closest('[data-pf-key]');
      if (box) spot(box.dataset.pfKey).at[t.closest('[data-pf-slide]').dataset.pfSlide] = Number(t.value);
    }
    if (t.matches('[data-pf-text]')) {
      const card = t.closest('[data-pf-ask]');
      answer(card, (a) => { a.reply = t.value; a.ok = false; a.open = true; });
      card.querySelector('[data-pf-ok]').setAttribute('aria-pressed', 'false');
    }
  });
  root.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const box = b.closest('[data-pf-key]');
    if (box) {
      if (b.dataset.pfStep) show(box, spot(box.dataset.pfKey).i + Number(b.dataset.pfStep));
      if (b.dataset.pfPick) show(box, Number(b.dataset.pfPick));
      if (b.matches('[data-pf-full]')) fullSize(box);
    }
    if (b.matches('[data-pf-close]')) b.closest('dialog').close();
    const card = b.closest('[data-pf-ask]');
    if (!card) return;
    const text = card.querySelector('[data-pf-text]');
    if (b.matches('[data-pf-ok]')) {
      const a = answer(card, (x) => { x.ok = !x.ok; if (x.ok) x.open = false; });
      b.setAttribute('aria-pressed', String(a.ok));
      if (a.ok) { text.hidden = true; card.querySelector('[data-pf-reply]').setAttribute('aria-expanded', 'false'); }
    }
    if (b.matches('[data-pf-reply]')) {
      const open = text.hidden;
      answer(card, (x) => { x.open = open; if (open) x.ok = false; });
      text.hidden = !open;
      b.setAttribute('aria-expanded', String(open));
      if (open) { card.querySelector('[data-pf-ok]').setAttribute('aria-pressed', 'false'); text.focus(); }
    }
    if (b.matches('[data-pf-code]')) {
      const a = answer(card, (x) => { x.hide = !x.hide; });
      card.querySelector('[data-pf-lines]').hidden = a.hide;
      b.textContent = a.hide ? 'Show code' : 'Hide code';
      b.setAttribute('aria-expanded', String(!a.hide));
    }
  });
}
