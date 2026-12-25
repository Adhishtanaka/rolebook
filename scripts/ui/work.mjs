// Pages about the work: board, timeline, changes, roles, decisions, files, and one step.
import { TYPES } from '/ui/model.mjs';
import { esc, markdown } from '/ui/text.mjs';
import { VERBS, prompt, requestList, requests } from '/ui/ask.mjs';
import { changeView, history } from '/ui/change.mjs';
import { byRisk, counts, riskMap, riskRow } from '/ui/risk.mjs';
import * as product from '/ui/product.mjs';
import { sequenceDrawing } from '/ui/sequence.mjs';
import * as cases from '/ui/usecase.mjs';
import { stepCommands } from '/ui/tools.mjs';
import { asksBlock, asksDone, logErrors, logsBlock, openAsks, proofBlock, shotsBlock, whereWord } from '/ui/proof.mjs';
import {
  LANES, ROLES, S, block, empty, fileHref, fileLink, files, fold, itemHref, laneOf, list, mark, md, notYet, page, plural, ref, refs, role, say, stepHref, stepMark, stepOf, table, tabs, testMark, time, token, wordOf,
} from '/ui/store.mjs';

const model = (section) => list(S.view.model[section]);
const isDone = (s) => ['approved', 'skipped'].includes(s.status);
const helpers = (s) => list(s.helps).map((r) => role(r)).join('');
const stepLink = (s) => `<a href="${stepHref(s.id)}">${esc(s.title)}</a>`;
const phaseNo = (s) => (s.phases.length ? `<span class="num">${s.phases.join('+')}</span>` : '');
const runEvents = () => S.view.events.filter((e) => e.run === S.view.run.id || (e.kind === 'reply' && !e.run));

// ---------- what happened ----------
const EVENT = {
  started: 'Work started', asked: 'Claude asked you', decided: 'You decided', approved: 'You approved', changes: 'You asked for changes', reopened: 'Opened again', paused: 'You sent a request first', comment: 'You wrote', reply: 'Claude answered',
};
const eventLane = { asked: 'you', approved: 'done', decided: 'claude', changes: 'again', reopened: 'again' };
function feed(events, place = true) {
  return `<ol class="feed">${events.map((e) => {
    const s = e.step && stepOf(e.step);
    const where = s ? stepLink(s) : e.ref ? (S.items.has(e.ref) ? ref(e.ref) : stepOf(e.ref) ? stepLink(stepOf(e.ref)) : '') : '';
    return `<li>${eventLane[e.kind] ? mark(eventLane[e.kind], '') : '<span class="tick"></span>'}<div><p><b>${e.kind === 'comment' && VERBS[e.ask] && e.ask !== 'any' ? e.ask === 'ask' ? 'You asked' : `You sent: ${VERBS[e.ask][0].toLowerCase()}` : EVENT[e.kind] ?? esc(e.kind)}</b>${place && where ? ` in ${where}` : ''}${e.slice ? `, slice ${esc(e.slice)}` : ''} ${time(e.at)}</p>${e.text ? `<div class="said">${md(e.text)}</div>` : ''}${list(e.recheck).length ? `<p class="quiet">To check again: ${e.recheck.map((id) => (stepOf(id) ? stepLink(stepOf(id)) : esc(id))).join(', ')}</p>` : ''}</div></li>`;
  }).join('')}</ol>`;
}
// The page of changes: the approved versions, and below them what happened and the earlier work.
export const changes = (hash) => history(hash) + (hash ? '' : block('What happened', feed(runEvents().slice(-20).reverse()))
  + (S.view.runs.length > 1 ? block('Earlier work', `<ul class="plain">${S.view.runs.slice(0, -1).reverse().map((r) => `<li>${esc(r.title)} <span class="quiet">${esc(r.track)}</span></li>`).join('')}</ul>`) : ''));

// ---------- board ----------
const lanes = (cols) => `<div class="board" tabindex="0">${cols.map(([title, cards, icon = '']) => `<section><h2>${icon}${title} <span class="n">${cards.length}</span></h2>${cards.join('') || '<p class="quiet">Nothing here</p>'}</section>`).join('')}</div>`;
export function board(tab = 'steps') {
  const head = tabs([['#/board', 'Steps', S.view.steps.length], ['#/board/slices', 'Build slices', model('slices').length], ['#/board/requirements', 'Requirements', model('requirements').length]], tab === 'steps' ? '#/board' : `#/board/${tab}`);
  let body;
  if (tab === 'slices') {
    const card = (s) => `<article class="card r-DEV"><h3><a href="${itemHref(s.id)}">${esc(s.title)}</a></h3><p class="id">${esc(s.id)}</p>${refs(s.covers, { title: false })}<p>${model('tests').filter((t) => list(t.covers).some((c) => list(s.covers).includes(c))).length ? `${plural(model('tests').filter((t) => list(t.covers).some((c) => list(s.covers).includes(c)) && t.status === 'green').length, 'test')} pass for this` : 'No tests yet'}</p></article>`;
    body = model('slices').length ? lanes([['To do', 'todo', 'later'], ['Being built', 'doing', 'claude'], ['In review', 'review', 'you'], ['Merged', 'done', 'done']].map(([t, k, m]) => [t, model('slices').filter((s) => s.status === k).map(card), mark(m, '')])) : notYet('slices');
  } else if (tab === 'requirements') {
    const stage = (r) => {
      const tests = model('tests').filter((t) => list(t.covers).includes(r.id));
      if (tests.some((t) => t.status === 'red')) return 2;
      if (tests.some((t) => t.status === 'green')) return 3;
      if (tests.length) return 2;
      return model('usecases').some((u) => list(u.reqs).includes(r.id)) ? 1 : 0;
    };
    const card = (r) => `<article class="card r-PM"><h3><a href="${itemHref(r.id)}">${esc(r.title)}</a></h3><p class="id">${esc(r.id)}</p><span class="pill p-${esc(r.priority)}">${esc({ must: 'Must have', should: 'Should have', later: 'Later' }[r.priority] ?? '')}</span></article>`;
    body = model('requirements').length ? lanes(['Only written', 'Has a use case', 'Has a test', 'Test passes'].map((t, i) => [t, model('requirements').filter((r) => stage(r) === i).map(card), mark(['later', 'claude', 'you', 'done'][i], '')])) : notYet('requirements');
  } else {
    const card = (s) => `<article class="card r-${s.lead} ${laneOf(s) === 'you' ? 'yours' : ''}" data-role="${[s.lead, ...list(s.helps)].join(' ')}"><h3>${phaseNo(s)}${stepLink(s)}</h3><p>${esc(s.status === 'skipped' ? s.sizeReason ?? 'Skipped' : ['you', 'again', 'claude'].includes(laneOf(s)) ? wordOf(s) : s.deliverable)}</p><footer>${role(s.lead)}${helpers(s)}${s.size === 'light' ? '<span class="quiet">light</span>' : ''}</footer></article>`;
    body = lanes(Object.entries(LANES).map(([k, t]) => [t, S.view.steps.filter((s) => laneOf(s) === k).map(card), mark(k, '')]));
  }
  return page('Board', `${esc(S.view.run.title)}. ${S.view.steps.filter(isDone).length} of ${S.view.steps.length} steps are done.`, head + (tab === 'steps' ? lens() : '') + body);
}
const lens = () => `<div class="lens" role="group" aria-label="Show the steps of one role"><button type="button" data-lens="" aria-pressed="true">Everyone</button>${Object.entries(ROLES).map(([r, n]) => `<button type="button" class="r-${r}" data-lens="${r}" aria-pressed="false" title="${n}">${r}</button>`).join('')}</div>`;

// ---------- timeline ----------
const HOUR = 3_600_000;
export function timeline(tab = 'plan') {
  const head = tabs([['#/timeline', 'Example team plan'], ['#/timeline/actual', 'What really happened']], tab === 'plan' ? '#/timeline' : '#/timeline/actual');
  return page('Timeline', tab === 'plan' ? 'From your guide: how long this takes a small team of people, and what can run at the same time. It is an example, not a promise about Claude.' : 'Built from the history of this project. It shows where the time went: Claude working, or waiting for your answer.', head + lens() + (tab === 'plan' ? plan() : actual()));
}
const ganttRow = (s, bars, sum) => `<div class="g-row r-${s.lead}" data-role="${[s.lead, ...list(s.helps)].join(' ')}"><div class="g-name">${stepMark(s)}${phaseNo(s)}${stepLink(s)}</div><div class="g-track">${bars}</div>${sum ? `<span class="sum">${sum}</span>` : ''}</div>`;
const byGroup = (steps, row) => [...new Set(steps.map((s) => s.group))].map((g) => `<div class="g-group">${esc(g)}</div>${steps.filter((s) => s.group === g).map(row).join('')}`).join('');
function plan() {
  const steps = S.view.steps.filter((s) => s.plan);
  const last = Math.max(...steps.map((s) => s.plan[1]));
  const unit = S.view.run.unit ?? 'week';
  const at = stepOf(S.view.current);
  return `<div class="gantt" tabindex="0" style="--n:${last}"><div class="g-row g-head"><div class="g-name">Step</div><div class="g-track">${Array.from({ length: last }, (_, i) => `<span style="grid-column:${i + 1}">${i ? '' : `${unit[0].toUpperCase()}${unit.slice(1)} `}${i + 1}</span>`).join('')}</div></div>
${byGroup(steps, (s) => ganttRow(s, `<a class="bar ${s.status === 'skipped' ? 'off' : ''} ${s === at ? 'at' : ''}" href="${stepHref(s.id)}" style="grid-column:${s.plan[0]} / ${s.plan[1] + 1}" title="${esc(s.title)}: ${unit} ${s.plan[0]}${s.plan[1] > s.plan[0] ? ` to ${s.plan[1]}` : ''}, led by ${ROLES[s.lead]}">${s.lead}</a>`))}</div>`;
}
// Splits the history into pieces: who was busy, in which step, for how long.
function pieces() {
  const order = S.view.steps.map((s) => s.id);
  const events = runEvents().filter((e) => ['started', 'asked', 'decided', 'approved', 'changes', 'reopened', 'paused'].includes(e.kind));
  return events.map((e, i) => {
    const end = events[i + 1]?.at ?? (S.view.current ? new Date().toISOString() : e.at);
    const step = e.kind === 'started' ? order[0] : e.kind === 'approved' || (e.kind === 'decided' && e.step === 'size') ? (events[i + 1]?.step ?? S.view.current) : e.step;
    return { step, you: e.kind === 'asked', real: new Date(end) - new Date(e.at) };
  }).filter((p) => p.step && p.real >= 0);
}
const long = (ms) => { const m = Math.round(ms / 60_000); return m < 1 ? 'under 1 min' : m < 60 ? `${m} min` : m < 60 * 24 ? `${Math.floor(m / 60)} h ${m % 60} min` : plural(Math.round(m / 1440), 'day'); };
function actual() {
  const all = pieces();
  if (!all.length) return empty('Nothing happened yet.');
  let x = 0;
  for (const p of all) { p.cut = p.real > HOUR; p.x = x; p.w = Math.max(Math.min(p.real, HOUR), 20_000); x += p.w; }
  const sum = (you) => long(all.filter((p) => p.you === you).reduce((t, p) => t + p.real, 0));
  const used = S.view.steps.filter((s) => all.some((p) => p.step === s.id));
  return `<p class="key"><span><i class="sw claude"></i> Claude worked: ${sum(false)}</span><span><i class="sw you"></i> Waited for you: ${sum(true)}</span>${all.some((p) => p.cut) ? '<span><i class="sw cut"></i> Longer than 1 hour, drawn shorter</span>' : ''}</p>
<div class="gantt real" tabindex="0">${byGroup(used, (s) => ganttRow(s, all.filter((p) => p.step === s.id).map((p) => `<span class="seg ${p.you ? 'you' : 'claude'} ${p.cut ? 'cut' : ''}" style="left:${(p.x / x) * 100}%;width:max(3px,${(p.w / x) * 100}%)" title="${p.you ? 'Waited for you' : 'Claude worked'}: ${long(p.real)}"></span>`).join(''), long(all.filter((p) => p.step === s.id).reduce((t, p) => t + p.real, 0))))}</div>`;
}

// ---------- decisions and files ----------
const answersOf = (s) => [...list(s.answer?.questions), ...list(s.extra?.questions)];
const answerRows = (s) => answersOf(s).map((q) => `<div class="decision"><p>${say(q.question)}</p><p><b>${esc(list(q.chosen).join(', '))}</b>${q.other ? ` ${say(q.other)}` : ''}</p></div>`).join('') + (s.answer?.comment ? `<div class="decision"><p>Your comment</p><p>${say(s.answer.comment)}</p></div>` : '');
export const decisions = () => page('Decisions', 'Every choice you made, step by step. To change one, open its step and choose Change. Later steps are then checked again.',
  S.view.steps.filter((s) => answersOf(s).length).map((s) => block(stepLink(s), answerRows(s), time((s.extra ?? s.answer).savedAt))).join('') || empty('You have not decided anything yet.'));

export function filesPage(path) {
  const all = files();
  if (!path) {
    const steps = S.view.steps.filter((s) => [...all.values()].includes(s));
    return page('Files', 'The documents and code that you approved, or that wait for your review.', steps.map((s) => block(stepLink(s), `<ul class="plain">${[...all].filter(([, x]) => x === s).map(([f]) => `<li>${fileLink(f)}</li>`).join('')}</ul>`)).join('') || empty('No files yet. They appear with the first review.'));
  }
  const s = all.get(path);
  if (!s) return page('File', '', empty(`"${esc(path)}" is not part of an approved step or an open review.`));
  const about = [...S.items.values()].filter((i) => i.raw.file === path).map((i) => i.id);
  return `<header class="page-head"><p class="where"><a href="#/files">Files</a></p><h1 class="path">${esc(path)}</h1><p>From ${stepLink(s)}</p></header>${about.length ? `<p>${refs(about.slice(0, 12))}</p>` : ''}<div class="viewer" data-file="${esc(path)}"></div>`;
}
const colorDiff = (text) => text.split('\n').map((l) => `<span class="${l.startsWith('+++') || l.startsWith('---') || l.startsWith('diff ') ? 'd-file' : l.startsWith('@@') ? 'd-at' : l.startsWith('+') ? 'd-add' : l.startsWith('-') ? 'd-del' : ''}">${esc(l) || ' '}</span>`).join('');
export async function fillViewer(el) {
  const path = el.dataset.file;
  const url = `/file?path=${encodeURIComponent(path)}&t=${token}`;
  if (/\.html$/i.test(path)) { el.innerHTML = `<iframe sandbox="allow-scripts" src="${esc(url)}&frame" title="${esc(path)}"></iframe><p><a class="button" href="#/screens">Open the screens to change one</a></p>`; return; }
  if (/\.(png|jpe?g|svg|webp|gif)$/i.test(path)) { el.innerHTML = `<img src="${esc(url)}" alt="${esc(path)}">`; return; }
  const res = await fetch(url).catch(() => null);
  const text = res?.ok ? await res.text() : null;
  el.innerHTML = text === null ? empty('This file cannot be opened. It may have been moved or deleted.') : /\.md$/i.test(path) ? `<div class="doc">${md(text)}</div>` : `<pre tabindex="0"><code class="${/\.(diff|patch)$/.test(path) ? 'diff' : ''}">${/\.(diff|patch)$/.test(path) ? colorDiff(text) : esc(text)}</code></pre>`;
}
const guides = new Map();
export async function fillGuide(el) {
  const name = el.dataset.guide;
  if (!guides.has(name)) {
    const res = await fetch(`/guide?name=${name}&t=${token}`).catch(() => null);
    if (!res?.ok) { el.innerHTML = empty('This guide cannot be opened.'); return; }
    guides.set(name, await res.text());
  }
  const text = guides.get(name);
  const ai = /^AI-STEP: (\S+)$/m.exec(text)?.[1];
  // The guide talks about its own example app, so its ids are not links into this project.
  el.innerHTML = `<div class="doc">${markdown(text.replace(/^AI-STEP: .*$/m, '').replace(/^FIGURE: .*$/gm, '\n$&\n')).replace(/<p>FIGURE: ([a-z0-9-]+) \| (.*?)<\/p>/g, (_, f, caption) => `<figure class="figure"><img src="/guide?figure&name=${f}&t=${esc(token)}" alt="${caption}"><figcaption>${caption}</figcaption></figure>`)}</div>${ai ? `<details class="guide"><summary>Traps when AI does this step</summary><div data-guide="${esc(ai)}"></div></details>` : ''}`;
}

// ---------- one step ----------
export function talk(id) {
  const mine = requests((e) => e.ref === id || list(e.about).includes(id));
  return mine.length ? block('What you asked here', requestList(mine)) : '';
}
const checksOf = (s) => (S.view.gate?.step === s.id && S.view.gate.kind === 'review' ? S.view.gate.input : s.review);
export function checkList(input) {
  if (!input) return empty('The checks appear with the first review.');
  const row = (ok, item, proof, where) => `<li class="${ok ? 'ok' : 'no'}">${mark(ok ? 'done' : 'you', ok ? 'Passed' : 'Not passed')}<div><p>${say(item)}${whereWord(where) ? ` <span class="pill">${whereWord(where)}</span>` : ''}</p><p class="quiet">${say(proof ?? '')}</p></div></li>`;
  return `<ul class="checks">${list(input.checks).map((c) => row(c.ok, c.item, c.proof, c.where)).join('')}${input.accepted ? row(input.accepted.ok, `Accepted when: ${input.acceptedText ?? ''}`, input.accepted.proof) : ''}</ul>`;
}
const findingList = (rows) => `<ul class="checks">${rows.map((f) => `<li>${mark(f.status === 'fixed' ? 'done' : 'you', f.status === 'fixed' ? 'Fixed' : 'Open')}<div><p>${f.impact ? `<b>${say(f.impact)}</b>` : say(f.text)}</p><p class="quiet"><span class="pill risk-${esc(f.severity)}">${esc(f.severity[0].toUpperCase() + f.severity.slice(1))}</span> ${f.status === 'fixed' ? 'Fixed.' : 'Still open.'} ${f.impact ? say(f.text) : ''}</p></div></li>`).join('')}</ul>`;
export function findings(input) {
  if (!Array.isArray(input?.findings)) return '';
  return block('What the other reviewer found', input.findings.length ? findingList(input.findings) : '<p class="quiet">Nothing. It was checked by an agent that did not do the work.</p>');
}
export const notTested = (input) => (input ? block('Not checked', list(input.notTested).length ? `<ul class="plain">${input.notTested.map((t) => `<li>${say(t)}</li>`).join('')}</ul>` : '<p class="quiet">Claude says that everything was checked.</p>') : '');

const MODEL_VIEW = { flows: () => model('flows').map(sequenceDrawing).join(''), requirements: product.coverage, usecases: () => cases.caseMap() + cases.accounts() + cases.whatIfs(), tables: () => product.erDrawing() + cases.lives(), states: () => model('states').map(product.stateDrawing).join(''), parts: () => product.systemDrawing() + product.languages() + product.ifDown(), settings: product.settingTable, issues: () => model('issues').map((b) => riskRow(b, 'issues', true)).join(''), endpoints: product.api, screens: () => product.screenFlow() + product.screenStates(), threats: () => riskMap() + byRisk(model('threats')).map((t) => riskRow(t, 'threats')).join(''), slices: () => '', tests: product.testTable };
const MODEL_NAME = { flows: 'Sequences', policies: 'Policies', requirements: 'Requirements and what they lead to', usecases: 'Use cases', tables: 'ER diagram', states: 'State diagrams', parts: 'Architecture', settings: 'Secrets and settings', issues: 'Bugs', endpoints: 'API', screens: 'Screens', threats: 'Threats', tests: 'Tests' };
export const drawn = (s) => list(s.model).filter((x) => MODEL_VIEW[x] && MODEL_NAME[x] && model(x).length).map((x) => block(`<a href="${product.HOME[x]}">${MODEL_NAME[x]}</a>`, MODEL_VIEW[x]())).join('');

// The answer to "can I approve this?" on one screen: what it is, what needs attention, what changes. The rest opens.
// What the user must look at before the decision. The inbox counts the same list.
export function lookList(s, input, gate) {
  const failed = [...list(input.checks).filter((c) => !c.ok), ...(input.accepted?.ok === false ? [{ item: `Accepted when: ${s.accepted ?? ''}`, proof: input.accepted.proof }] : [])];
  const open = list(input.findings).filter((f) => f.status === 'open');
  const doubts = list(input.roles).filter((r) => !r.ok);
  const skipped = list(input.notTested);
  const guarded = list(gate.guarded);
  const real = input.more ? gate.proof : undefined; // only a slice has a real check result
  return [
    ...(guarded.length ? [['again', 'This change touches the checks themselves', esc(guarded.join(', ')), 'p-real']] : []),
    ...(input.more && !real ? [['you', 'No real check result', 'Only Claude says that the tests pass.', 'p-real']] : []),
    ...(logErrors(gate.proof) ? [['again', `${plural(logErrors(gate.proof), 'error')} in the logs`, 'The app wrote them while the checks ran.', 'p-logs']] : []),
    ...(openAsks(gate) ? [['you', `${plural(openAsks(gate), 'question')} about the code`, 'Answer before you approve.', 'p-asks']] : []),
    ...failed.map((c) => ['again', 'Not passed', say(c.item), 'p-checks']), ...open.map((f) => [f.severity === 'high' ? 'again' : 'you', `${f.severity[0].toUpperCase()}${f.severity.slice(1)} risk, still open`, say(f.impact ?? f.text), 'p-found']),
    ...doubts.map((r) => ['you', `${ROLES[r.role]} has a concern`, say(r.note), 'p-roles']), ...(skipped.length ? [['you', `${plural(skipped.length, 'thing')} not checked`, say(skipped.join('. ')), 'p-not']] : []),
    ...(input.noDecision ? [['you', 'You were not asked anything in this step', say(input.noDecision), '']] : []),
  ];
}

function evidence(s, input) {
  const slice = input.slice && model('slices').find((x) => input.slice.includes(x.title) || new RegExp(`\\b${x.id}\\b`).test(input.slice));
  const covers = slice ? list(slice.covers).filter((c) => S.items.has(c)).map((c) => {
    const { raw } = S.items.get(c);
    const tests = model('tests').filter((t) => list(t.covers).includes(c));
    return [ref(c), say(raw.check ?? raw.after ?? raw.defence ?? raw.note ?? ''), tests.map((t) => `<div>${testMark(t)} ${ref(t.id)}</div>`).join('') || '<span class="missing">No test</span>'];
  }) : [];
  // A slice names use cases, or only their requirements.
  const flows = slice ? model('flows').filter((f) => [f.id, f.usecase, ...list(S.items.get(f.usecase)?.raw.reqs)].some((x) => list(slice.covers).includes(x))) : [];
  const failed = [...list(input.checks).filter((c) => !c.ok), ...(input.accepted?.ok === false ? [{ item: `Accepted when: ${s.accepted ?? ''}`, proof: input.accepted.proof }] : [])];
  const [open, solved] = [list(input.findings).filter((f) => f.status === 'open'), list(input.findings).filter((f) => f.status !== 'open')];
  const doubts = list(input.roles).filter((r) => !r.ok);
  const skipped = list(input.notTested);
  const total = list(input.checks).length + (input.accepted ? 1 : 0);
  const { gate } = S.view;
  const guarded = list(gate.guarded);
  const real = input.more ? gate.proof : undefined; // only a slice has a real check result
  const look = lookList(s, input, gate);
  const views = input.more ? [] : list(s.model).filter((x) => MODEL_VIEW[x] && MODEL_NAME[x] && model(x).length);
  const first = `${views.map((x, i) => fold(`p-${x}`, MODEL_NAME[x], plural(model(x).length, TYPES[x].label.toLowerCase(), TYPES[x].plural.toLowerCase()), MODEL_VIEW[x](), { open: i === 0 })).join('')}${covers.length ? fold('p-covers', 'What it must do', `${plural(covers.length, 'rule')} for this slice`, table(['Covers', 'It is right when', 'Tests'], covers, 'matrix')) : ''}${flows.length ? fold('p-flows', 'Sequences', plural(flows.length, 'diagram'), flows.map(sequenceDrawing).join('')) : ''}`;
  const last = `${input.more ? fold('p-real', 'Real check results', real ? `${list(real.checks).filter((c) => c.exit === 0).length} of ${list(real.checks).length} passed, commit ${esc(String(real.commit).slice(0, 8))}` : 'None', proofBlock(real, { guarded }), { warn: !real?.ok }) : ''}${logsBlock(real) ? fold('p-logs', 'Logs', logErrors(real) ? plural(logErrors(real), 'error') : 'No errors', logsBlock(real), { warn: logErrors(real) > 0 }) : ''}${fold('p-checks', 'Proof', failed.length ? `${failed.length} of ${total} not passed` : `All ${total} checks passed`, checkList({ ...input, acceptedText: s.accepted }), { warn: failed.length > 0 })}${Array.isArray(input.findings) ? fold('p-found', 'What the other reviewer found', input.findings.length ? `${solved.length} fixed, ${open.length} open` : 'Nothing', input.findings.length ? findingList([...open, ...solved]) : '<p class="quiet">It was checked by an agent that did not do the work.</p>', { warn: open.some((f) => f.severity === 'high') }) : ''}${skipped.length ? fold('p-not', 'Not checked', plural(skipped.length, 'thing'), `<ul class="plain">${skipped.map((t) => `<li>${say(t)}</li>`).join('')}</ul>`) : ''}${answersOf(s).length ? fold('p-mine', 'What you decided in this step', plural(answersOf(s).length, 'answer'), answerRows(s)) : ''}`;
  return `${input.slice ? `<p class="slice">Slice ${say(input.slice)}</p>` : ''}<div class="said lead">${md(input.summary)}</div>${list(input.links).length ? `<p class="page-acts">${input.links.map((l) => `<a class="button" href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${esc(l.label)}</a>`).join(' ')}</p>` : ''}
${look.length ? `<section class="look"><h2>Look at ${look.length === 1 ? 'this' : `these ${look.length}`} before you decide</h2><ul>${look.map(([m, what, text, to]) => `<li>${mark(m, '')}<div><b>${what}</b><p>${text}</p></div>${to ? `<button type="button" class="button small" data-jump="${to}" aria-label="Show details: ${esc(what)}">Show</button>` : ''}</li>`).join('')}</ul></section>` : `<section class="look calm">${mark('done', '')}<p><b>Nothing needs your attention.</b> All ${total} checks passed, and no role has a concern.</p></section>`}
${shotsBlock(input) && `<div id="p-shots">${shotsBlock(input)}</div>`}${asksBlock(gate) && `<div id="p-asks">${asksBlock(gate)}</div>`}
${changeView(null, { logic: input.logic, roles: input.roles, stepId: s.id, since: S.since, first, last, openCode: !views.length && !input.more })}`;
}

export function step(id, tab = 'talk') {
  const s = stepOf(id);
  if (!s) return page('Not found', '', empty(`There is no step "${esc(id)}" in this piece of work.`));
  const gate = S.view.gate?.step === id ? S.view.gate : null;
  const input = checksOf(s);
  const mine = [...files()].filter(([, x]) => x === s).map(([f]) => f);
  const bad = input ? list(input.checks).filter((c) => !c.ok).length : undefined;
  const events = runEvents().filter((e) => e.step === id);
  const head = `<header class="page-head step-head"><h1>${esc(s.title)}${s.phases.length ? ` <span class="id">phase ${s.phases.join(' and ')}</span>` : ''}</h1><p class="under"><span class="status s-${laneOf(s)}">${stepMark(s)} ${wordOf(s)}</span> <span>${role(s.lead, { name: true })} leads${list(s.helps).length ? `, ${helpers(s)} help` : ''}</span></p></header>${tabs([[stepHref(id), gate ? (gate.kind === 'review' ? 'Review' : 'Decide') : 'Result'], [stepHref(id, 'files'), 'Files', mine.length], [stepHref(id, 'checks'), 'Checks', input ? (bad ? `${bad} not passed` : list(input.checks).length) : undefined], [stepHref(id, 'guide'), 'How this step works']], tab === 'talk' ? stepHref(id) : stepHref(id, tab))}`;
  const shown = gate?.kind === 'review' && tab === 'talk' ? evidence(s, gate.input) : null;
  let body;
  if (tab === 'files') body = mine.map((f, i) => `<details class="file" ${i ? '' : 'open'}><summary class="path">${esc(f)}</summary><p class="quiet"><a href="${fileHref(f)}">Open on its own page</a></p><div class="viewer" data-file="${esc(f)}"></div></details>`).join('') || empty(`This step will make: ${esc(s.deliverable ?? '')}`);
  else if (tab === 'checks') body = checkList(input && { ...input, acceptedText: s.accepted }) + findings(input) + notTested(input) + stepCommands(id);
  else if (tab === 'guide') body = guide(s);
  else {
    const past = events.length ? block('History', feed(events, false)) : '';
    body = gate ? `${shown ?? '<div id="gate"></div>'}${past ? `<details class="past"><summary>Earlier in this step</summary>${s.answer ? block('What you decided', answerRows(s)) : ''}${past}</details>` : ''}`
      : `${s.status === 'todo' && s.id !== S.view.current ? `<p class="lead">${esc(`Not started. It will deliver: ${s.deliverable ?? ''}`)}</p>` : ''}${s.comment ? `<div class="notice"><b>You asked for this change</b><p>${say(s.comment)}</p></div>` : ''}${s.review ? block('Result', md(s.review.summary)) + shotsBlock(s.review) + asksDone(s) + (s.proof ? proofBlock(s.proof) : '') : ''}${answersOf(s).length ? block('What you decided', answerRows(s)) : ''}${s.answer?.sizes ? block('Sizes you chose', `<p>${plural(Object.values(s.answer.sizes).filter((x) => x === 'full').length, 'step')} full, ${Object.values(s.answer.sizes).filter((x) => x === 'light').length} light, ${Object.values(s.answer.sizes).filter((x) => x === 'skip').length} skipped</p>`) : ''}${S.view.chain.some((r) => r.run === S.view.run.id && r.step === id) ? block('Versions you reviewed', `<ul class="plain">${S.view.chain.filter((r) => r.run === S.view.run.id && r.step === id).map((r) => `<li><a class="hash" href="#/history/${r.hash}">${esc(r.hash.slice(0, 8))}</a> ${r.action === 'approve' ? 'Approved' : 'Sent back'} ${r.slice ? esc(r.slice) : ''} <span class="quiet">${time(r.at)}</span></li>`).join('')}</ul>`) : ''}${drawn(s)}${past}`;
    body += talk(id);
  }
  if (shown) return `${head}<div class="with-side judge"><div>${body}</div><aside id="p-decide"><h2>Your decision</h2><div id="gate"></div></aside></div>`;
  const side = `${s.size === 'light' ? `<h3>Size</h3><p>Light. ${esc(s.sizeReason ?? '')}</p>` : ''}<h3>It delivers</h3><p>${esc(s.deliverable ?? 'The size of each step')}</p>${s.accepted ? `<h3>Accepted when</h3><p>${esc(s.accepted)}</p>` : ''}${list(s.decides).length ? `<h3>In a team, who decides</h3><ul class="plain">${s.decides.map(([w, what]) => `<li>${esc(w)}: ${esc(what)}</li>`).join('')}</ul>` : ''}${s.never ? `<h3>Cannot be skipped</h3><p>${esc(s.never)}</p>` : ''}${neighbourSteps(s)}`;
  return `${head}<div class="with-side"><div>${body}</div><aside>${side}</aside></div>`;
}
function neighbourSteps(s) {
  const i = S.view.steps.indexOf(s);
  const [before, after] = [S.view.steps[i - 1], S.view.steps[i + 1]];
  return `<h3>Order</h3><ul class="plain">${before ? `<li>After ${stepLink(before)}</li>` : ''}${after ? `<li>Hands over to ${stepLink(after)} ${role(after.lead)}</li>` : ''}</ul>`;
}
function guide(s) {
  const names = (refs) => [...new Set(list(refs).map((g) => g.split('#')[0]))];
  const lines = (rows) => `<ul class="plain">${rows.map((r) => `<li>${Array.isArray(r) ? `${esc(r[0])} <span class="quiet">${esc(r[1])}</span>` : esc(r)}</li>`).join('')}</ul>`;
  const open = (g, on) => `<details class="guide" ${on ? 'open' : ''}><summary>${esc(S.process?.guides[g] ?? g)}</summary><div data-guide="${esc(g)}"></div></details>`;
  return block('Think about', list(s.think).length ? lines(s.think) : '') + block('What each role does', list(s.work).length ? lines(s.work) : '') + block('What it needs', list(s.inputs).length ? lines(s.inputs) : '')
    + block('Checklist', list(s.checklist).length ? lines(s.checklist) : '') + block('From your guide', names(s.guide).map((g, i) => open(g, i === 0)).join('') + names(s.more).filter((g) => !names(s.guide).includes(g)).map((g) => open(g)).join(''));
}

// ---------- bugs ----------
export function bugsPage() {
  const bugs = model('issues');
  const [open, closed] = [bugs.filter((b) => b.status !== 'closed'), bugs.filter((b) => b.status === 'closed')];
  const waiting = requests((e) => ['bug', 'fix'].includes(e.ask) && !e.answer);
  const n = (...k) => open.filter((b) => k.includes(b.severity)).length;
  return page('Bugs', 'What is wrong, who it hurts, and how far the fix is.', `<p class="page-acts">${prompt('bug', 'Report a bug')}</p>
${bugs.length ? counts([[n('SEV1', 'SEV2'), 'serious and open', 'high'], [n('SEV3', 'SEV4'), 'small and open', 'medium'], [closed.length, 'closed, with a test', 'ok']]) : ''}
${waiting.length ? block('Sent to Claude', requestList(waiting)) : ''}${open.length ? block('Open', product.bugRows()) : empty(bugs.length ? 'No bug is open.' : 'No bug is written down yet.')}${closed.length ? block('Closed', closed.map((b) => riskRow(b, 'issues')).join('')) : ''}
${fold('p-how', 'What happens to a bug', 'From your report to the closed bug', `<ol class="steps">${['Claude writes it down with steps, severity and a number (BUG-1).', 'If users are hurt now, Claude first gives you the command to go back to the last good version. You run it.', 'A test repeats the bug. It must fail for the right reason.', 'Claude finds the root cause and makes the smallest fix. Another role reviews it.', 'You review the change here. Then all old tests run again.', 'Wrong data is repaired, and for a serious bug the causes are written down.'].map((t) => `<li><p>${t}</p></li>`).join('')}</ol><p class="quiet">${S.view.current ? 'A new app or feature is being built now, so the fix becomes one slice of this work.' : 'No other work is open, so the fix gets its own steps and board.'} <a href="#/process">See the full flow chart</a></p>`)}`);
}

// ---------- the role book ----------
const partRows = (rows) => table(['Part', 'Leads', 'Helps', 'What the leader does'], rows.map((r) => [esc(r.name), role(r.lead, { name: true }), r.helps.map((h) => role(h)).join(''), esc(r.does)]));
export function roleBookPage() {
  const all = S.process?.roles;
  return page('Role book', 'Who leads, who helps, and who gets the result next. In every review, each of these roles says what it thinks about the change.',
    table(['Step', ...Object.keys(ROLES).map((r) => role(r)), 'It delivers', 'Goes to'], S.view.steps.map((s, i) => [`<span class="with-mark">${stepMark(s)}${stepLink(s)}</span>`, ...Object.keys(ROLES).map((r) => (s.lead === r ? `<b class="leads r-${r}">Leads</b>` : list(s.helps).includes(r) ? '<span class="quiet">Helps</span>' : '')), esc(s.deliverable ?? ''), S.view.steps[i + 1] ? `${esc(S.view.steps[i + 1].title)} ${role(S.view.steps[i + 1].lead)}` : 'New work starts again']), 'matrix book')
    + (all ? block('The 18 QA steps', partRows(all.qa)) + block('The 9 DevOps parts', partRows(all.devops)) + block('Sharing roles by team size', table(['People', 'How to share the roles'], all.teams.map((t) => t.map(esc)))) : ''));
}

// ---------- the home of each role ----------
const HOME = {
  PM: () => block('Requirements and what they lead to', product.coverage(), '<a href="#/board/requirements">As a board</a>') + block('Risks you accepted', accepted()) + block('Your last decisions', S.view.steps.filter((s) => answersOf(s).length).slice(-3).reverse().map((s) => `<h3>${stepLink(s)}</h3>${answerRows(s)}`).join(''), '<a href="#/decisions">All decisions</a>'),
  UX: () => (model('screens').length ? product.screenFlow() + block('What the user sees', product.screenStates()) + block('Use cases without a screen', without('usecases', 'screens', (u) => S.items.get(u.actor)?.raw.kind === 'person')) : notYet('screens')),
  TL: () => (S.view.problems.length ? block('Broken or missing links', `<ul class="plain">${S.view.problems.map((p) => `<li>${S.items.has(p.id) ? ref(p.id, { title: false }) : ''} ${esc(p.message)}</li>`).join('')}</ul>`) : '') + block('Must be checked again', S.view.steps.filter((s) => laneOf(s) === 'again').map((s) => `<p class="with-mark">${stepMark(s)}${stepLink(s)}</p>`).join('')) + (model('parts').length ? product.systemDrawing() : notYet('parts')) + product.erDrawing() + block('Open findings', openFindings()),
  DEV: () => block('Slices', model('slices').length ? table(['Slice', 'Status', 'Covers'], model('slices').map((s) => [ref(s.id), esc({ todo: 'To do', doing: 'Being built', review: 'In review', done: 'Merged' }[s.status] ?? ''), refs(s.covers, { title: false })])) : notYet('slices'), '<a href="#/board/slices">As a board</a>') + block('Tests that fail or are not written', model('tests').some((t) => t.status !== 'green') ? product.testTable(model('tests').filter((t) => t.status !== 'green')) : '') + (model('endpoints').length ? block('API', product.api()) : '') + block('Bugs', product.bugs()),
  QA: () => block('Tests', model('tests').length ? `<p>${['green', 'red', 'planned'].map((k) => `${testMark({ status: k })} ${model('tests').filter((t) => t.status === k).length}`).join(' &nbsp; ')}</p>` : notYet('tests'), '<a href="#/tests">All tests</a>') + block('What if?', model('usecases').length ? cases.whatIfs() : '') + block('Not checked, from every review', untested()) + block('Requirements and what they lead to', model('requirements').length ? product.coverage() : '') + block('Bugs', product.bugs()),
  OPS: () => block('When something is down', model('parts').length ? product.ifDown() : notYet('parts')) + block('Deliver and run', table(['Step', 'It delivers', 'Files'], S.view.steps.filter((s) => s.lead === 'OPS').map((s) => [`<span class="with-mark">${stepMark(s)}${stepLink(s)}</span>`, esc(s.deliverable ?? ''), list(s.files_approved).map(fileLink).join(' ')]))) + (model('settings').length ? product.settingTable() : ''),
  SEC: () => (model('threats').length ? block('Threats', riskMap() + byRisk(model('threats')).map((t) => riskRow(t, 'threats')).join('')) : notYet('threats')) + block('Personal data we keep', product.personal()) + block('Who may call what', model('endpoints').length ? product.api() : ''),
};
function without(type, need, only) {
  const gone = model(type).filter((x) => only(x) && ![...S.near.get(x.id)].some((n) => S.items.get(n).type === need));
  return gone.length ? refs(gone.map((x) => x.id)) : '<p class="quiet">None. Every use case of a person has a screen.</p>';
}
const accepted = () => {
  const rows = S.view.steps.filter((s) => s.approval?.comment && s.review && (list(s.review.checks).some((c) => !c.ok) || s.review.accepted?.ok === false || list(s.review.findings).some((f) => f.status === 'open')));
  return rows.length ? table(['Step', 'Why you accepted it'], rows.map((s) => [stepLink(s), say(s.approval.comment)])) : '<p class="quiet">None. Nothing was approved with a failed check.</p>';
};
const openFindings = () => { const rows = S.view.steps.flatMap((s) => list(s.review?.findings).filter((f) => f.status === 'open').map((f) => [stepLink(s), esc(f.severity), say(f.text)])); return rows.length ? table(['Step', 'Risk', 'Finding'], rows) : '<p class="quiet">None.</p>'; };
const untested = () => { const rows = S.view.steps.flatMap((s) => list(s.review?.notTested).map((t) => [stepLink(s), say(t)])); return rows.length ? table(['Step', 'Not checked'], rows) : '<p class="quiet">Nothing is listed.</p>'; };
export function rolePage(r) {
  if (!ROLES[r]) return page('Not found', '', empty('There is no such role.'));
  const leads = S.view.steps.filter((s) => s.lead === r);
  const helps = S.view.steps.filter((s) => list(s.helps).includes(r));
  const rows = (steps) => `<ul class="plain">${steps.map((s) => `<li class="with-mark">${stepMark(s)}${stepLink(s)}</li>`).join('')}</ul>`;
  const word = ROLES[r].toLowerCase();
  const decides = S.view.steps.flatMap((s) => list(s.decides).filter(([w]) => w.toLowerCase().startsWith(word)).map(([, what]) => `<li>${esc(what)} <span class="quiet">in ${stepLink(s)}</span></li>`));
  const parts = [['QA steps', 'qa'], ['DevOps parts', 'devops']].map(([t, k]) => [t, list(S.process?.roles[k]).filter((x) => x.lead === r)]).filter(([, x]) => x.length).map(([t, x]) => block(`${t} it leads`, table(['Part', 'What it does'], x.map((y) => [esc(y.name), esc(y.does)])))).join('');
  return page(`<span class="role r-${r}">${r}</span> ${ROLES[r]}`, '', HOME[r]() + parts, `<h3>Leads</h3>${leads.length ? rows(leads) : '<p class="quiet">No step alone. It works inside the steps of other roles.</p>'}${decides.length ? `<h3>In a team, decides</h3><ul class="plain">${decides.join('')}</ul>` : ''}${helps.length ? `<h3>Helps in</h3>${rows(helps)}` : ''}`);
}
