// Bugs and attacks: who is hurt, how badly, how far it reaches, and what stops it.
import { ATTACKER, HARM, LEVELS, TYPES } from '/ui/model.mjs';
import { sequenceDrawing } from '/ui/sequence.mjs';
import { esc } from '/ui/text.mjs';
import { S, chain, greenFor, itemHref, list, mark, ref, say } from '/ui/store.mjs';

const model = (section) => list(S.view.model[section]);
const NAME = { high: 'High', medium: 'Medium', low: 'Low' };
export const meter = (level) => `<span class="meter l-${LEVELS.includes(level) ? level : 'none'}" role="img" aria-label="${NAME[level] ?? 'Not hurt'}"><i></i><i></i><i></i></span>`;
export const SEV = { SEV1: ['high', 'Users cannot use the app, or data is lost'], SEV2: ['high', 'An important part is wrong'], SEV3: ['medium', 'A small part is wrong'], SEV4: ['low', 'It only looks wrong'] };
const levelOf = (x) => { const level = SEV[x.severity]?.[0] ?? x.severity; return LEVELS.includes(level) ? level : 'none'; };
const testsOf = (id) => model('tests').filter((t) => list(t.covers).includes(id));
const sorted = (rows) => [...rows].sort((a, b) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level));

// What it hurts. The areas that are not hurt are named too, so nobody has to wonder.
export function harm(x) {
  const rows = sorted(list(x.impact));
  const safe = Object.keys(HARM).filter((k) => !rows.some((r) => r.area === k));
  if (!rows.length) return '<p class="missing">Nobody wrote down what this hurts.</p>';
  return `<ul class="harm">${rows.map((r) => `<li>${meter(r.level)}<b>${HARM[r.area] ?? esc(r.area)}</b><span>${say(r.text)}</span></li>`).join('')}</ul>${safe.length ? `<p class="quiet">Not hurt: ${safe.map((k) => HARM[k].toLowerCase()).join(', ')}.</p>` : ''}`;
}
// How far it reaches: counted from the links in the project model.
const REACH = [['usecases', 'What people do'], ['screens', 'What they see'], ['endpoints', 'Calls to the server'], ['tables', 'What is stored']];
export function reach(id) {
  const near = chain(id);
  return `<div class="reach">${REACH.map(([type, text]) => `<div class="r-${TYPES[type].role}"><b>${near[type].length}</b><span>${text}</span><p class="ids">${near[type].slice(0, 5).map((i) => ref(i, { title: false })).join(' ')}${near[type].length > 5 ? ` <span class="quiet">and ${near[type].length - 5} more</span>` : ''}</p></div>`).join('')}</div>`;
}
const node = (cls, small, body) => `<li class="${cls}"><small>${small}</small><div>${body}</div></li>`;
const proof = (id) => { const all = testsOf(id); return all.length ? all.map((t) => ref(t.id)).join('') : 'No test yet'; };
// How the attacker does it, step by step: a picture, and the same steps as a list for a narrow place.
function attackRun(t) {
  const steps = list(t.steps).filter((s) => s?.from && s?.to);
  const nameOf = (id) => (id === ATTACKER ? 'Attacker' : S.items.get(id)?.title ?? id);
  const at = steps[t.stop?.step - 1];
  const part = at ? S.items.get(at.to) : undefined;
  const layer = t.stop?.layer ? list(part?.raw.layers).find((l) => l.id === t.stop.layer)?.title ?? t.stop.layer : '';
  const safe = greenFor(t.id);
  const tests = testsOf(t.id);
  const picture = sequenceDrawing({ id: `atk-${t.id}`, title: 'How the attack runs', steps, stop: at && { step: t.stop.step, name: layer } });
  const rows = steps.map((s) => `<li class="${s.from === ATTACKER ? 'th-bad' : ''}"><small>${esc(nameOf(s.from))} to ${esc(nameOf(s.to))}</small><div>${say(s.text ?? '')}</div>${s.sends ? `<code>${esc(s.sends)}</code>` : ''}${s === at ? `<p class="th-halt"><b>Stopped here</b> ${esc(layer)}</p>` : ''}</li>`).join('');
  return `<div class="th-attack"><div class="th-pic">${picture}</div><div class="th-list"><h3>How the attack runs</h3><ol>${rows}</ol></div>
<div class="th-two"><section class="th-box ${safe ? 'th-proven' : 'th-unproven'}"><h3>Our defence</h3><p>${say(t.defence)}</p>${at ? `<p class="quiet">Stops at ${esc(nameOf(at.to))}${layer ? `, layer "${esc(layer)}"` : ''}</p>` : ''}
<div class="th-proof">${mark(safe ? 'done' : 'you', '')}<b>${safe ? 'Proven by a test' : 'Not proven yet'}</b><span class="chips">${tests.length ? tests.map((x) => ref(x.id)).join('') : 'No test yet'}</span></div></section>
<section class="th-box th-without"><h3>Without it</h3><p>${t.without ? say(t.without) : '<span class="missing">Not written</span>'}</p>${list(t.touches).length ? `<p class="th-touch"><span class="quiet">It attacks</span> ${t.touches.map((i) => ref(i)).join(' ')}</p>` : ''}</section></div></div>`;
}
export function attackPath(t) {
  if (list(t.steps).some((s) => s?.from && s?.to)) return attackRun(t);
  const safe = greenFor(t.id);
  return `<div class="path-box"><ol class="path-row">${node('bad', 'The attack', say(t.attack))}${node('', 'It enters at', list(t.touches).map((i) => ref(i)).join(''))}${node(safe ? 'good' : 'open', 'What stops it', say(t.defence))}${node(safe ? 'good' : 'open', safe ? 'Proven by' : 'Not proven', proof(t.id))}</ol></div>`;
}
export function bugPath(b) {
  const safe = greenFor(b.id);
  return `<div class="path-box"><ol class="path-row">${node(b.cause ? '' : 'open', 'Why it happens', b.cause ? say(b.cause) : 'Not found yet')}${node('bad', 'Who is hit', say(b.affected ?? 'Not written'))}${node(b.fix ? 'good' : 'open', 'The fix', b.fix ? say(b.fix) : 'Not made yet')}${node(safe ? 'good' : 'open', safe ? 'Proven by' : 'Not proven', proof(b.id))}</ol></div>`;
}
const STAGES = ['Written down', 'A test repeats it', 'The test passes', 'Closed'];
export function track(b) {
  const at = b.status === 'closed' ? 3 : greenFor(b.id) ? 2 : testsOf(b.id).length ? 1 : 0;
  return `<ol class="track" aria-label="Progress">${STAGES.map((t, i) => `<li class="${i <= at ? 'on' : ''}" ${i === at ? 'aria-current="step"' : ''}>${t}</li>`).join('')}</ol>`;
}
const strip = (x) => `<span class="harm-strip">${sorted(list(x.impact)).map((r) => `<span title="${esc(r.text)}">${meter(r.level)} ${HARM[r.area] ?? ''}</span>`).join('')}</span>`;
export const worst = (x) => sorted(list(x.impact))[0]?.text ?? '';

// One line that says it all. Opens for the full picture.
// Without a choice, the worst threat that is not proven is open, so an attack is seen at once.
const openFirst = (x) => { const t = byRisk(model('threats'))[0]; return t?.id === x.id && t.severity === 'high' && !greenFor(t.id); };
export function riskRow(x, type, open = type === 'threats' && openFirst(x)) {
  const bug = type === 'issues';
  const safe = greenFor(x.id);
  const state = bug ? { open: 'Open', fixing: 'Being fixed', closed: 'Closed' }[x.status] ?? '' : safe ? 'Stopped, proven by a test' : 'Not proven yet';
  return `<details class="risk l-${levelOf(x)}" ${open ? 'open' : ''}><summary><span class="sev">${bug ? esc(x.severity) : NAME[x.severity] ?? ''}</span><span class="risk-text"><b>${esc(x.title)}</b><span class="quiet">${say(worst(x))}</span></span>${strip(x)}<span class="risk-state">${mark(x.status === 'closed' || (!bug && safe) ? 'done' : x.status === 'fixing' ? 'claude' : 'you', '')} ${state}</span></summary>
${facts(x, type)}
<p class="risk-foot"><a class="button small" href="${itemHref(x.id)}">Open ${esc(x.id)}</a>${bug && x.status !== 'closed' ? `<button type="button" class="button small" data-prompt="fix" data-about="${esc(x.id)}">Ask Claude to fix it</button>` : ''}${bug ? '' : `<button type="button" class="button small" data-prompt="change" data-about="${esc(x.id)}">Ask for a better defence</button>`}</p></details>`;
}
export const facts = (x, type) => `${type === 'issues' ? track(x) + bugPath(x) : attackPath(x)}<div class="risk-two"><section><h3>What it hurts</h3>${harm(x)}</section><section><h3>How far it reaches</h3>${reach(x.id)}</section></div>`;

// How easy against how bad: the top right corner is where to look first.
export function riskMap(rows = model('threats')) {
  const cell = (bad, easy) => {
    const here = rows.filter((t) => t.severity === bad && t.likelihood === easy);
    const heat = 4 - LEVELS.indexOf(bad) - LEVELS.indexOf(easy);
    return `<td class="heat h${heat}">${here.map((t) => `<a href="${itemHref(t.id)}" title="${esc(t.title)}">${mark(greenFor(t.id) ? 'done' : 'you', greenFor(t.id) ? 'Stopped' : 'Not proven')}<span>${esc(t.title)}</span></a>`).join('')}</td>`;
  };
  return `<div class="scroll" tabindex="0"><table class="risk-map th-map"><thead><tr><td></td>${['low', 'medium', 'high'].map((e) => `<th scope="col">${{ low: 'Hard to do', medium: 'Possible', high: 'Easy to do' }[e]}</th>`).join('')}</tr></thead><tbody>${LEVELS.map((bad) => `<tr><th scope="row">${{ high: 'Very bad', medium: 'Bad', low: 'Small' }[bad]}</th>${['low', 'medium', 'high'].map((easy) => cell(bad, easy)).join('')}</tr>`).join('')}</tbody></table></div>`;
}
export function counts(rows) {
  return `<ul class="counts">${rows.map(([n, text, level]) => `<li class="${n ? `l-${level}` : ''}"><b>${n}</b><span>${text}</span></li>`).join('')}</ul>`;
}
export const byRisk = (rows) => [...rows].sort((a, b) => LEVELS.indexOf(levelOf(a)) - LEVELS.indexOf(levelOf(b)) || greenFor(a.id) - greenFor(b.id));
