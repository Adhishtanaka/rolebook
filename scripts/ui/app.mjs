// The workspace: loads the state, shows the page for the address, sends decisions and comments.
import { KINDS, TYPES } from '/ui/model.mjs';
import { esc } from '/ui/text.mjs';
import { requests, requestsPage, showDock, startDock } from '/ui/ask.mjs';
import { designPage, isOpen, mount, refreshDesign } from '/ui/design.mjs';
import { icon } from '/ui/faces.mjs';
import { inboxKeys, inboxPage, oneByOne, waitingCount } from '/ui/inbox.mjs';
import { askAnswers, openAsks, startProof } from '/ui/proof.mjs';
import { policiesPage } from '/ui/policies.mjs';
import { usecases } from '/ui/usecase.mjs';
import { lookPicture, refreshScreens, screensPage, startScreens } from '/ui/screens.mjs';
import { sequencesPage } from '/ui/sequence.mjs';
import { startTools, toolsPage } from '/ui/tools.mjs';
import { startCve } from '/ui/cve.mjs';
import { startUsage, usageLink } from '/ui/usage.mjs';
import { longLists } from '/ui/lists.mjs';
import { processPage } from '/ui/process.mjs';
import * as product from '/ui/product.mjs';
import * as work from '/ui/work.mjs';
import { codePage, showCode, showTree, toggleTree, treeIsOpen } from '/ui/code.mjs';
import { ROLES, S, call, files, fileHref, itemHref, list, md, role, say, stepHref, stepMark, stepOf, token, use, laneOf, wordOf } from '/ui/store.mjs';

const $ = (sel, from = document) => from.querySelector(sel);
const $$ = (sel, from = document) => [...from.querySelectorAll(sel)];
const tell = (text) => { $('#say').textContent = text; };
const main = $('#main');

const PAGES = {
  '': inboxPage, inbox: inboxPage, overview: () => inboxPage(), // the old name of the first page
  flow: (id) => (id ? work.step(id) : work.timeline()), board: work.board, timeline: work.timeline, process: processPage, map: product.map, usecases, data: product.data, states: product.states, system: (id) => (id ? product.item(id, '') : product.system()),
  screens: screensPage, sequences: sequencesPage, tools: toolsPage, policies: policiesPage, design: designPage, threats: product.threats, tests: product.tests, decisions: work.decisions, files: codePage, requests: requestsPage, bugs: work.bugsPage, settings: product.settings, history: work.changes, roles: work.roleBookPage, role: work.rolePage, step: work.step, item: (id) => product.item(id, work.talk(id)),
};
const NAV = [
  ['', [['', 'Inbox', 'inbox', 'inbox'], ['board', 'Board', null, 'board'], ['requests', 'Requests', 'open', 'requests']]],
  ['Project', [['timeline', 'Timeline', null, 'timeline'], ['process', 'Process', null, 'process']]],
  ['Product', [['map', 'Requirements', 'requirements', 'list'], ['usecases', 'Use cases', 'usecases', 'people'], ['data', 'Data (ER)', 'tables', 'data'], ['states', 'States', 'states', 'states'], ['sequences', 'Sequences', 'flows', 'sequence'], ['system', 'System and API', 'parts', 'system'], ['screens', 'Screens', 'screens', 'screen'], ['threats', 'Threats', 'threats', 'shield'], ['tests', 'Tests', 'tests', 'test'], ['bugs', 'Bugs', 'issues', 'bug'], ['settings', 'Secrets, settings', 'settings', 'key']]],
  ['Record', [['history', 'Changes', null, 'history'], ['decisions', 'Decisions', null, 'decide'], ['policies', 'Policies', 'policies', 'policy'], ['tools', 'Tools', null, 'tools']]],
];
const THEMES = { '': 'System', light: 'Light', dark: 'Dark' };
const route = () => { try { return location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent); } catch { return ['']; } };

// ---------- frame ----------
function frame() {
  const { view } = S;
  const at = stepOf(view.gate?.step ?? view.current);
  if (view.theme) document.documentElement.dataset.theme = view.theme; else delete document.documentElement.dataset.theme;
  document.title = `${view.gate ? '(1) Your turn: ' : ''}${at ? at.title : 'Done'}, ${view.app}`;
  const [name = '', arg] = route();
  $('#top').innerHTML = `<button type="button" id="menu" aria-expanded="${document.body.classList.contains('menu')}" aria-controls="nav">Menu</button><a class="app" href="#/" title="Role Book, project ${esc(view.app)}"><b>Role Book</b><span>${esc(view.app)}</span></a><button type="button" id="open-find"><span>Find<span class="wide"> anything</span></span> <kbd>${/Mac/.test(navigator.platform) ? '⌘' : 'Ctrl '}K</kbd></button>
<div class="top-right">${at ? `<a class="live s-${laneOf(at)}" href="${stepHref(at.id)}">${stepMark(at)}<span>${view.gate ? 'Your turn' : wordOf(at)}: ${esc(at.title)}</span></a>` : '<span class="live s-done">All steps are done</span>'}${usageLink()}<button type="button" id="open-tree" aria-controls="tree" aria-expanded="${treeIsOpen()}" aria-label="Files of the project" title="Files of the project">${icon('file')}</button><button type="button" id="theme" aria-label="Colors: ${THEMES[view.theme ?? '']}" title="Change the colors: system, light or dark">${icon('theme')}</button></div>`;
  const here = name === 'item' ? product.HOME[S.items.get(arg)?.type]?.slice(2).split('/')[0] : name === 'step' ? 'board' : ['inbox', 'overview'].includes(name) ? '' : name === 'design' ? 'screens' : name; // the editor opens from a screen
  const wrong = new Set(view.problems.map((p) => S.items.get(p.id)?.type));
  const shut = new Set($$('#nav details:not([open]) > summary').map((x) => x.textContent)); // what the user closed stays closed
  const count = (type) => (type === 'inbox' ? waitingCount() : (type === 'open' ? requests().filter((e) => !e.answer) : list(view.model[type])).length) || '';
  $('#nav').innerHTML = NAV.map(([title, links]) => {
    const rows = `<ul>${links.map(([href, text, type, pic]) => `<li><a href="#/${href}" ${href === here ? 'aria-current="page"' : ''}>${icon(pic)}<span>${text}</span>${type ? `<span class="n ${wrong.has(type) ? 'warn' : ''}" ${wrong.has(type) ? 'title="Something is missing here"' : ''}>${count(type)}</span>` : ''}</a></li>`).join('')}</ul>`;
    return title ? `<details ${shut.has(title) && !links.some(([h]) => h === here) ? '' : 'open'}><summary>${title}</summary>${rows}</details>` : rows;
  }).join('');
}

// ---------- the open decision ----------
let gate = null; // { id, node }: kept alive, so that a refresh never loses typed text
// The same question opened again after a request keeps what was typed.
const draftKey = (g) => `factory:${JSON.stringify([S.view.run.id, g.step, g.kind, g.input.slice, list(g.input.questions).map((q) => [q.question, list(q.options).map((o) => o.label)])])}`;
function gateNode() {
  const open = S.view.gate;
  if (!open) return null;
  if (gate?.id === open.id) return gate.node;
  S.since = '';
  const s = stepOf(open.step);
  const node = document.createElement('div');
  node.innerHTML = open.kind === 'review' ? reviewForm(open, s) : open.step === 'size' && open.kind === 'decide' ? sizeForm(open) : decideForm(open, s);
  gate = { id: open.id, node };
  const form = $('form', node);
  let saved = {};
  try { saved = JSON.parse(sessionStorage.getItem(draftKey(open)) ?? '{}'); } catch { /* no draft */ }
  for (const el of form.elements) {
    if (!el.name || !(el.name in saved)) continue;
    if (['radio', 'checkbox'].includes(el.type)) el.checked = saved[el.name].includes(el.value); else el.value = saved[el.name][0];
  }
  form.addEventListener('input', () => {
    const now = {};
    for (const el of form.elements) if (el.name) { now[el.name] ??= []; if (!['radio', 'checkbox'].includes(el.type) || el.checked) now[el.name].push(el.value); }
    try { sessionStorage.setItem(draftKey(open), JSON.stringify(now)); } catch { /* full or blocked */ }
  });
  form.addEventListener('submit', (e) => { e.preventDefault(); send(form, open, e.submitter?.value); });
  if (open.kind !== 'review') oneByOne(node);
  return node;
}
const assume = (input) => (list(input.assumptions).length ? `<section class="notice"><b>Claude assumed this. Correct it if it is wrong</b><ul>${input.assumptions.map((a) => `<li>${say(a)}</li>`).join('')}</ul></section>` : '');
const bar = (buttons) => `<div class="actions"><p class="form-error" role="alert"></p>${buttons}</div>`;

function decideForm({ input }, s) {
  const option = (q, i, o) => `<label class="option"><input type="${q.type === 'many' ? 'checkbox' : 'radio'}" name="q${i}" value="${esc(o.label)}">${o.look ? lookPicture(o.look) : ''}<span class="o-body"><b>${esc(o.label)}</b>${o.recommended ? '<span class="pill rec">Claude recommends this</span>' : ''}<span class="o-detail">${say(o.detail)}</span>${list(o.pros).length + list(o.cons).length ? `<span class="o-sides">${list(o.pros).map((p) => `<span class="pro">${say(p)}</span>`).join('')}${list(o.cons).map((p) => `<span class="con">${say(p)}</span>`).join('')}</span>` : ''}</span></label>`;
  const code = (who) => Object.keys(ROLES).find((r) => who.toLowerCase().startsWith(ROLES[r].toLowerCase()));
  return `<div class="said lead">${md(input.summary)}</div>${s.comment ? `<div class="notice"><b>You asked for this change</b><p>${say(s.comment)}</p></div>` : ''}${assume(input)}<form novalidate>${input.questions.map((q, i) => `<fieldset class="question"><legend><span>${i + 1}.</span> ${say(q.question)}</legend><p class="why">${say(q.why)} <span class="quiet">In a team, ${code(q.who) ? role(code(q.who), { name: true }) : esc(q.who)} decides this.${q.type === 'many' ? ' You can choose more than one.' : ''}</span></p>${list(q.options).length ? `<div class="options n${Math.min(q.options.length, 4)}">${q.options.map((o) => option(q, i, o)).join('')}</div>` : ''}<label class="field">${q.type === 'text' ? 'Your answer' : 'Another answer, or a note'}<textarea name="o${i}" rows="${q.type === 'text' ? 3 : 1}"></textarea></label></fieldset>`).join('')}
<label class="field">Anything else for this step<textarea name="comment" rows="2"></textarea></label>${bar('<button class="button main" type="submit">Send my decisions</button>')}</form>`;
}
function sizeForm({ input }) {
  const steps = S.view.steps.filter((s) => s.id !== 'size');
  const row = (s) => {
    const r = input.sizes.find((x) => x.step === s.id);
    const pick = (v, text) => `<label><input type="radio" name="s-${esc(s.id)}" value="${v}" ${r.size === v ? 'checked' : ''} ${v === 'skip' && s.never ? 'disabled' : ''}><span>${text}</span></label>`;
    return `<div class="size" role="radiogroup" aria-label="${esc(s.title)}"><div><b>${esc(s.title)}</b> ${role(s.lead)}<p class="quiet">${say(r.reason)}${s.never ? ` Cannot be skipped: ${esc(s.never)}` : ''}</p></div><div class="picks">${pick('full', 'Full')}${pick('light', 'Light')}${pick('skip', 'Skip')}</div></div>`;
  };
  return `<div class="said lead">${md(input.summary)}</div>${assume(input)}<form novalidate>${input.kinds ? `<fieldset class="kinds"><legend>What do you build? You can choose more than one.</legend>${Object.entries(KINDS).map(([k, name]) => `<label><input type="checkbox" name="kinds" value="${k}" ${input.kinds.includes(k) ? 'checked' : ''}><span>${name}</span></label>`).join('')}</fieldset>` : ''}<p>Full: every question and a complete document. Light: only the most important ones. Skip: this app does not need it.</p>${[...new Set(steps.map((s) => s.group))].map((g) => `<h2>${esc(g)}</h2>${steps.filter((s) => s.group === g).map(row).join('')}`).join('')}<label class="field">Anything else Claude should know<textarea name="comment" rows="2"></textarea></label>${bar('<button class="button main" type="submit">Use these sizes</button>')}</form>`;
}
// The work itself is shown by work.mjs. This is only the answer.
function reviewForm({ input, needsReason }) {
  const n = new Set([...input.files, ...list(input.shots).flatMap((s) => [s.before, s.after]).filter(Boolean)]).size;
  return `<form novalidate><label class="field">${needsReason ? 'Why do you accept what is still open?' : 'Your comment, needed if you ask for changes'}<textarea name="comment" rows="3"></textarea></label>${bar('<button class="button main" type="submit" value="approve">Approve</button><button class="button" type="submit" value="changes">Ask for changes</button>')}<p class="quiet">You approve exactly ${n === 1 ? 'this version of 1 file' : `these versions of ${n} files`}. If one changes before you press the button, nothing is approved.</p></form>`;
}

const post = async (path, body) => (await call(path, body)).error ?? '';
async function send(form, open, action) {
  const data = new FormData(form);
  const body = { gateId: open.id, action, comment: data.get('comment'), ...(open.kind === 'review' && { asks: askAnswers(open) }) };
  if (open.input.questions) body.answers = Object.fromEntries(open.input.questions.map((q, i) => [q.id, { chosen: data.getAll(`q${i}`), other: data.get(`o${i}`) }]));
  if (open.input.sizes) body.sizes = Object.fromEntries(S.view.steps.filter((s) => s.id !== 'size').map((s) => [s.id, data.get(`s-${s.id}`)]));
  if (open.input.kinds) body.kinds = data.getAll('kinds');
  const error = $('.form-error', form);
  error.textContent = '';
  if (open.input.questions) {
    const at = open.input.questions.findIndex((q, i) => !data.getAll(`q${i}`).length && !data.get(`o${i}`).trim());
    if (at >= 0) { error.textContent = `Question ${at + 1} has no answer yet.`; $$('.question', form)[at].querySelector('input, textarea').focus(); return; }
  }
  if (action === 'approve' && openAsks(open)) { error.textContent = 'Answer the questions about the code first.'; $('#p-asks')?.scrollIntoView(); return; }
  const buttons = $$('.actions button', form);
  for (const b of buttons) b.disabled = true;
  const wrong = await post('/submit', body);
  for (const b of buttons) b.disabled = false;
  if (wrong) { error.textContent = wrong; if (/reason|why|change/i.test(wrong)) form.elements.comment.focus(); return; }
  try { sessionStorage.removeItem(draftKey(open)); } catch { /* blocked */ }
  tell(action === 'changes' ? 'Sent. Claude will change it.' : 'Saved. Claude goes on.');
  document.activeElement?.blur();
  await refresh(true);
  if (route()[0] === 'inbox') location.hash = '#/'; // this item is finished
  main.focus();
  scrollTo(0, 0);
}

// ---------- show the page ----------
let shownRoute;
function show() {
  if (!S.view) return;
  const [name = '', ...args] = route();
  frame();
  showTree(name === 'files' ? args[0] : '');
  const same = shownRoute === location.hash;
  if (same && name === 'design' && isOpen()) { refreshDesign(); showDock(route()); return; } // a new page would lose the picture
  if (same && name === 'screens' && refreshScreens()) { showDock(route()); return; }
  if (name === 'files' && showCode(args[0])) { shownRoute = location.hash; showDock(route()); return; }
  document.body.classList.toggle('wide', name === 'design');
  const scroll = same ? $$('.board, .gantt, .sheet, .scroll', main).map((e) => [e.scrollLeft, e.scrollTop]) : [];
  const open = same ? new Set($$('details[open] > summary', main).map((x) => x.textContent)) : null;
  const shut = same ? new Set($$('details:not([open]) > summary', main).map((x) => x.textContent)) : null;
  const zooms = same ? $$('.sheet > svg', main).map((e) => e.getAttribute('width')) : [];
  const role = $('[data-lens][aria-pressed="true"]', main)?.dataset.lens;
  main.innerHTML = Object.hasOwn(PAGES, name) ? PAGES[name](...args.filter((a) => a !== '')) : '<header class="page-head"><h1>Not found</h1></header><p class="empty">This page does not exist. <a href="#/">Go to the inbox</a></p>';
  const slot = $('#gate', main);
  if (slot) slot.replaceWith(gateNode());
  shownRoute = location.hash;
  const one = !same && name === 'usecases' && args[0] && $('#uc-one', main);
  if (one && one.getBoundingClientRect().top > innerHeight * 0.8) one.scrollIntoView(); // a small screen shows only the picture
  const design = $('#design', main);
  if (design) mount(design);
  if (name === 'files') showCode(args[0]);
  if (open) for (const d of $$('details', main)) { const name = $('summary', d).textContent; if (open.has(name)) d.open = true; else if (shut.has(name)) d.open = false; }
  longLists(main, location.hash);
  if (role) useLens(role);
  $$('.sheet > svg', main).forEach((svg, i) => size(svg, zooms[i] ? zooms[i] / svg.dataset.w : fit(svg)));
  if (same) $$('.board, .gantt, .sheet, .scroll', main).forEach((e, i) => { if (scroll[i]) [e.scrollLeft, e.scrollTop] = scroll[i]; });
  fill(main);
  showDock([name, ...args]);
}
// Files and guides are loaded when they are visible.
function fill(from) {
  for (const el of $$('[data-file], [data-guide]', from)) {
    if (el.childNodes.length || el.parentElement.closest('details:not([open])')) continue;
    el.textContent = 'Loading.';
    (el.dataset.file ? work.fillViewer(el) : work.fillGuide(el));
  }
}
document.addEventListener('toggle', (e) => { if (e.target.open && e.target.matches?.('details')) { fill(e.target); for (const svg of $$('.sheet > svg', e.target)) if (!svg.dataset.fit) { svg.dataset.fit = 1; size(svg, fit(svg)); } } }, true);

// The whole picture, as long as its words can be read. A small screen scrolls.
const fit = (svg) => { const k = (svg.closest('.sheet').clientWidth - 4) / svg.dataset.w; return k < 0.55 ? 0.8 : Math.min(1, k); };
function size(svg, k) { svg.setAttribute('width', svg.dataset.w * k); svg.setAttribute('height', svg.dataset.h * k); stick(svg.parentElement); }
function useLens(r) {
  for (const b of $$('[data-lens]', main)) b.setAttribute('aria-pressed', String(b.dataset.lens === r));
  for (const el of $$('[data-role]', main)) el.classList.toggle('dim', r !== '' && !el.dataset.role.split(' ').includes(r));
}

document.addEventListener('click', (e) => {
  const zoom = e.target.closest('[data-zoom]');
  if (zoom) { const svg = $('.sheet > svg', zoom.closest('.drawing')); const d = Number(zoom.dataset.zoom); size(svg, d ? Math.min(2.5, Math.max(0.3, (svg.getAttribute('width') / svg.dataset.w) * (d > 0 ? 1.25 : 0.8))) : Math.min(1, (svg.closest('.sheet').clientWidth - 4) / svg.dataset.w)); }
  const jump = e.target.closest('[data-jump]');
  if (jump) { const to = document.getElementById(jump.dataset.jump); if (to) { if (to.matches('details')) to.open = true; to.tabIndex = -1; to.scrollIntoView(); to.focus({ preventScroll: true }); } }
  const since = e.target.closest('[data-since]');
  if (since) { S.since = since.dataset.since; show(); }
  const lens = e.target.closest('[data-lens]');
  if (lens) useLens(lens.dataset.lens);
  if (e.target.closest('#open-find')) openFind();
  if (e.target.closest('#theme')) { const all = Object.keys(THEMES); $('#theme-error')?.remove(); post('/theme', { theme: all[(all.indexOf(S.view.theme ?? '') + 1) % 3] }).then((wrong) => {
    if (wrong) { document.body.insertAdjacentHTML('afterbegin', `<div id="theme-error" class="notice bad" role="alert">The colors did not change: ${esc(wrong)}</div>`); setTimeout(() => $('#theme-error')?.remove(), 8000); }
    return refresh(true);
  }); }
  if (e.target.closest('#open-tree, #close-tree')) { toggleTree(); $('#open-tree').setAttribute('aria-expanded', String(treeIsOpen())); }
  if (e.target.closest('#menu')) { const on = document.body.classList.toggle('menu'); $('#menu').setAttribute('aria-expanded', String(on)); }
  if (e.target.closest('#nav a')) document.body.classList.remove('menu');
  if (e.target === $('#find')) $('#find').close();
});
// The names on top of a sequence stay visible while its steps scroll.
const stick = (sheet) => { const top = $('.sq-heads', sheet); if (top) top.setAttribute('transform', `translate(0 ${sheet.scrollTop * top.ownerSVGElement.dataset.h / top.ownerSVGElement.getAttribute('height')})`); };
document.addEventListener('scroll', (e) => { if (e.target.matches?.('.sheet')) stick(e.target); }, true);
// Point at a box: its lines stay, the others fade. Only when the pointer rests on it: a pointer that crosses a drawing must not make it flicker.
let lit = null; let rest;
const light = (node) => {
  if (lit === node) return;
  for (const svg of new Set([lit, node].map((x) => x?.closest('svg')).filter(Boolean))) {
    const on = node?.closest('svg') === svg;
    svg.classList.toggle('pointed', on);
    for (const x of $$('[data-a]', svg)) x.classList.toggle('on', on && [x.dataset.a, x.dataset.b].includes(node.dataset.node));
  }
  lit = node;
};
const point = (wait) => (e) => { const node = e.target.closest?.('[data-node]') ?? null; clearTimeout(rest); rest = setTimeout(light, wait, node); };
main.addEventListener('mouseover', point(180));
main.addEventListener('mouseleave', () => { clearTimeout(rest); rest = setTimeout(light, 180, null); });
main.addEventListener('focusin', point(0));

startProof(document);
startScreens(document, () => refresh(true));
startTools(document, () => refresh(true));
startCve(document, () => refresh(true));
startUsage(document, () => { if (!S.view) return; if (route().join('/') === 'tools/usage' && !typing()) show(); else frame(); });
startDock(async (path, body) => { const wrong = await post(path, body); if (!wrong) tell('Sent to Claude.'); return wrong; }, () => refresh(true));

// ---------- find ----------
function everything() {
  return [
    ...NAV.flatMap(([, links]) => links.map(([href, text]) => ['Page', text, `#/${href}`, ''])),
    ['Page', 'Who does what', '#/roles', ''], ...Object.entries(ROLES).map(([r, n]) => ['Page', n, `#/role/${r}`, r]), // not in the menu
    ...S.view.steps.map((s) => ['Step', s.title, stepHref(s.id), s.id]),
    ...[...S.items.values()].map((i) => [TYPES[i.type].label, i.title, itemHref(i.id), i.id]),
    ...[...files().keys()].map((f) => ['File', f, fileHref(f), '']),
  ];
}
function openFind() {
  const box = $('#find');
  if (!S.view || box.open) return;
  box.innerHTML = '<label class="sr" for="find-text">Find a page, step, item or file</label><input id="find-text" type="search" placeholder="A name or an ID, for example REQ-1" autocomplete="off"><ul></ul>';
  const all = everything();
  const run = () => {
    const parts = $('#find-text').value.toLowerCase().split(/\s+/).filter(Boolean);
    const hits = all.filter(([type, text, , id]) => parts.every((p) => `${type} ${text} ${id}`.toLowerCase().includes(p)));
    const word = parts.join(' ');
    const rank = ([, text, , id]) => ([text, id].some((x) => x.toLowerCase() === word) ? 0 : text.toLowerCase().startsWith(word) ? 1 : 2);
    if (word) hits.sort((x, y) => rank(x) - rank(y));
    $('ul', box).innerHTML = hits.slice(0, 40).map(([type, text, href, id]) => `<li><a href="${esc(href)}"><span>${esc(text)}</span>${id && id !== text ? `<b>${esc(id)}</b>` : ''}<small>${esc(type)}</small></a></li>`).join('') || '<li class="empty">Nothing found. Try a shorter word.</li>';
  };
  $('#find-text').addEventListener('input', run);
  run();
  box.showModal();
}
$('#find').addEventListener('click', (e) => { if (e.target.closest('a')) $('#find').close(); });
$('#find').addEventListener('keydown', (e) => {
  const links = $$('#find a');
  const at = links.indexOf(document.activeElement);
  if (e.key === 'ArrowDown') { e.preventDefault(); links[Math.min(at + 1, links.length - 1)]?.focus(); }
  if (e.key === 'ArrowUp') { e.preventDefault(); (at > 0 ? links[at - 1] : $('#find-text')).focus(); }
  if (e.key === 'Enter' && at < 0) { e.preventDefault(); links[0]?.click(); }
});
addEventListener('keydown', (e) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openFind(); } else if (['', 'inbox'].includes(route()[0])) inboxKeys(e); });

// ---------- keep it fresh ----------
let rev = '';
let waiting = false; // a change arrived while the user was typing
const typing = () => main.contains(document.activeElement) && document.activeElement.matches('textarea, input:not([type=range]), select');
let lost = false;
function offline(is) {
  if (is === lost) return;
  lost = is;
  $('#lost')?.remove();
  if (is) document.body.insertAdjacentHTML('afterbegin', '<div id="lost" role="alert">The workspace stopped. What you typed is still here. In Claude, run /rolebook:factory to open it again.</div>');
}
async function refresh(now = false) {
  const res = await fetch(`/state?rev=${rev}${document.hidden ? '&hidden' : ''}`, { headers: { 'x-factory-token': token } }).catch(() => null);
  if (res?.status === 403) { main.innerHTML = '<header class="page-head"><h1>This link is not valid</h1></header><p class="empty">Open the full link that Claude printed.</p>'; return false; }
  const data = await res?.json().catch(() => null);
  offline(!res?.ok || !data);
  if (!res?.ok || !data) return true;
  if (!data.same) {
    const before = S.view?.gate?.id;
    rev = data.rev; use(data.view); waiting = true;
    if (data.view.gate && data.view.gate.id !== before) tell(`Your turn: ${stepOf(data.view.gate.step).title}`);
  }
  if (waiting && (now || !typing())) { waiting = false; show(); } else if (waiting) frame();
  return true;
}
addEventListener('loaded', () => { if (typing()) waiting = true; else show(); });
addEventListener('hashchange', () => { if ($('#find').open) $('#find').close(); show(); main.focus({ preventScroll: true }); scrollTo(0, 0); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });

fetch('/process', { headers: { 'x-factory-token': token } }).then((r) => (r.ok ? r.json() : null)).then((p) => { S.process = p; if (['process', 'roles', 'role', 'policies'].includes(route()[0])) show(); }).catch(() => {});
(async function loop() { if (await refresh()) setTimeout(loop, 1500); }());
