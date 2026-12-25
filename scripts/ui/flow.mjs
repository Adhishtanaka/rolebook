// The flow: the steps of the run from top to bottom, the sizes, the build slices and one panel about a chosen step.
import { esc } from '/ui/text.mjs';
import { ROLES, S, empty, fileLink, itemHref, laneOf, list, mark, page, plural, say, stepHref, stepMark, wordOf } from '/ui/store.mjs';
import { modelOf, face, icon, stepIcon } from '/ui/faces.mjs';
import { prompt } from '/ui/ask.mjs';

const href = (id) => `#/flow/${encodeURIComponent(id)}`;
const off = (s) => s.status === 'skipped' || s.size === 'skip';
const nowId = () => S.view.gate?.step ?? S.view.current;

const SLICE = { todo: ['later', 'To do'], doing: ['claude', 'Being built'], review: ['you', 'In review'], done: ['done', 'Done'] };

// Which slices can stand side by side: a slice comes one row below the lowest one it needs.
export function sliceRows(slices) {
  if (!slices.some((s) => list(s.needs).length)) return slices.map((s) => [s]);
  const byId = new Map(slices.map((s) => [s.id, s]));
  const rowOf = new Map();
  const row = (s, seen) => {
    if (rowOf.has(s.id)) return rowOf.get(s.id);
    if (seen.has(s.id)) return 0; // a circle in "needs" must not hang the page
    seen.add(s.id);
    const n = 1 + Math.max(0, ...list(s.needs).filter((id) => byId.has(id)).map((id) => row(byId.get(id), seen)));
    rowOf.set(s.id, n);
    return n;
  };
  const rows = [];
  for (const s of slices) (rows[row(s, new Set())] ??= []).push(s);
  return rows.filter(Boolean);
}

function slicesHtml() {
  const slices = list(S.view.model.slices);
  if (!slices.length) return '';
  const card = (x) => {
    const [lane, word] = SLICE[x.status] ?? SLICE.todo;
    return `<a class="fl-slice fl-${lane}" href="${itemHref(x.id)}"><span class="fl-state">${mark(lane, word)}${word}</span><b>${esc(x.title)}</b><small>${esc(x.id)}</small></a>`;
  };
  return `<li class="fl-item"><ol class="fl-rows" aria-label="Build slices">${sliceRows(slices).map((r) => `<li>${r.map(card).join('')}</li>`).join('')}</ol></li>`;
}

function card(s, selected) {
  const now = s.id === nowId();
  return `<a class="fl-card ${now ? `fl-now fl-${laneOf(s)}` : ''}" id="fl-${esc(s.id)}" href="${href(s.id)}" ${s.id === selected ? 'aria-current="true"' : ''}>
<span class="fl-top"><span class="fl-icon">${stepIcon(s.id)}</span><span class="fl-who">${face(s.lead, 24)}<span>${esc(ROLES[s.lead] ?? '')}</span><small>${esc(modelOf(s.lead))}</small></span></span>
<b class="fl-title">${esc(s.title)}${s.size === 'light' ? ' <span class="pill">light</span>' : ''}</b>${s.deliverable ? `<span class="fl-text">${esc(s.deliverable)}</span>` : ''}
<span class="fl-foot"><span class="fl-state">${stepMark(s)}${now ? 'Now: ' : ''}${esc(wordOf(s))}</span><span class="fl-helps">${list(s.helps).map((r) => face(r, 20)).join('')}</span></span></a>`;
}

function panel(s) {
  const gate = S.view.gate?.step === s.id ? S.view.gate : null;
  const files = list(gate ? gate.input.files : s.files_approved);
  const answers = [...list(s.answer?.questions), ...list(s.extra?.questions)];
  const checks = list((gate?.kind === 'review' ? gate.input : s.review)?.checks);
  const part = (title, body) => (body ? `<h3>${title}</h3>${body}` : '');
  const size = { full: 'Full', light: 'Light', skip: 'Skipped' }[off(s) ? 'skip' : s.size];
  return `<aside class="fl-panel" aria-label="About the step ${esc(s.title)}">
<p class="fl-state">${stepMark(s)}${esc(wordOf(s))}</p><h2>${esc(s.title)}</h2>${s.deliverable ? `<p>${esc(s.deliverable)}</p>` : ''}
${part('Size', size ? `<p>${size}${s.sizeReason ? `. ${say(s.sizeReason)}` : ''}</p>` : '')}
${part('Your decisions', answers.length || s.answer?.comment ? `<ul>${answers.map((q) => `<li>${say(q.question)}<br><b>${esc(list(q.chosen).join(', '))}</b>${q.other ? ` ${say(q.other)}` : ''}</li>`).join('')}${s.answer?.comment ? `<li>Your comment: ${say(s.answer.comment)}</li>` : ''}</ul>` : '')}
${part('Files', files.length ? `<ul>${files.map((f) => `<li>${fileLink(f)}</li>`).join('')}</ul>` : '')}
${part('Checks', checks.length ? `<p>${checks.filter((c) => c.ok).length} of ${plural(checks.length, 'check')} passed.</p>` : '')}
<div class="fl-acts"><a class="button main" href="${stepHref(s.id)}">Open this step</a>${prompt('change', 'Change this step', s.id)}<a href="#/flow">Close</a></div></aside>`;
}

const split = (steps) => {
  const sized = steps.filter((s) => s.id !== 'size');
  if (!sized.some((s) => s.size)) return '';
  const count = { full: 0, light: 0, skip: 0 };
  for (const s of sized) count[off(s) ? 'skip' : s.size === 'light' ? 'light' : 'full']++;
  return `<li class="fl-item"><div class="fl-split"><p><span class="fl-icon">${icon('decide')}</span><b>Size the work</b></p><dl>${Object.entries({ full: 'Full', light: 'Light', skip: 'Skip' }).map(([k, t]) => `<div><dt>${t}</dt><dd>${plural(count[k], 'step')}</dd></div>`).join('')}</dl></div></li>`;
};

// True when the user came to the page, false when new data only draws it again.
let moved = true;
globalThis.addEventListener?.('hashchange', () => { moved = true; });
function reveal(id) {
  if (!moved || !globalThis.requestAnimationFrame) return;
  moved = false;
  // After the app has drawn the page and scrolled to the top.
  requestAnimationFrame(() => {
    const el = document.getElementById(`fl-${id || nowId()}`);
    el?.scrollIntoView({ block: 'center' });
    if (id) el?.focus({ preventScroll: true });
  });
}

export function flowPage(id) {
  const steps = list(S.view.steps);
  const chosen = steps.find((s) => s.id === id);
  const items = [];
  let group;
  for (let i = 0; i < steps.length; i++) {
    const s = steps[i];
    if (s.group !== group) { group = s.group; items.push(`<li class="fl-group"><span>${esc(group)}</span></li>`); }
    if (off(s)) {
      const run = [s];
      while (steps[i + 1] && off(steps[i + 1]) && steps[i + 1].group === group) run.push(steps[++i]);
      items.push(`<li class="fl-side"><ul aria-label="Skipped steps">${run.map((x) => `<li><a class="fl-chip" id="fl-${esc(x.id)}" href="${href(x.id)}" ${x === chosen ? 'aria-current="true"' : ''}>${esc(x.title)} <small>skipped</small></a></li>`).join('')}</ul>${run.includes(chosen) ? panel(chosen) : ''}</li>`);
    } else items.push(`<li class="fl-item">${card(s, id)}${s === chosen ? panel(s) : ''}</li>`);
    if (s.id === 'size') items.push(split(steps));
    if (s.id === 'build' && !off(s)) items.push(slicesHtml());
  }
  if (steps.length) reveal(chosen?.id);
  return page('Flow', 'How this work goes, from top to bottom. Choose a step to see more.',
    steps.length ? `<div class="fl ${chosen ? 'fl-open' : ''}"><ol class="fl-line">${items.join('')}</ol></div>` : empty('There are no steps yet.'));
}
