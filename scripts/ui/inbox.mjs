// The inbox: what waits for you on the left, the open item on the right. And questions one at a time.
import { esc } from '/ui/text.mjs';
import { ROLES, S, fileLink, itemHref, list, md, plural, ref, role, say, stepHref, stepOf, time, wordOf } from '/ui/store.mjs';
import { face, icon } from '/ui/faces.mjs';
import { prompt, requests } from '/ui/ask.mjs';
import { facts, worst } from '/ui/risk.mjs';
import { queue, waited } from '/ui/queue.mjs';
import { lookList } from '/ui/work.mjs';

const GROUPS = { stop: 'Needs you', wait: 'Waiting', claude: 'Claude has it', done: 'Done' };
const ICON = { decide: 'decide', ask: 'requests', review: 'check', drift: 'file', chain: 'history', links: 'branch', secret: 'key', bug: 'bug', threat: 'shield', finding: 'shield', request: 'requests', fix: 'build', step: 'process', approved: 'check', decided: 'decide', reply: 'requests', ghcheck: 'test', ghissue: 'bug', cve: 'shield' };
const items = () => (S.view ? queue(S.view, requests()) : []);
const waits = (x) => x.group === 'stop' || x.group === 'wait';
export const waitingCount = () => items().filter(waits).length;

// Which groups are open. Kept here, because a refresh builds the page again.
const shown = { stop: true, wait: true, claude: true, done: false };
document.addEventListener('toggle', (e) => { const g = e.target.dataset?.ibGroup; if (g) shown[g] = e.target.open; }, true);

const avatar = (x, size) => `<span class="ib-who">${face(x.role, size) || '<span class="ib-blank"></span>'}<span class="ib-kind">${icon(ICON[x.kind])}</span></span>`;
const href = (x) => `#/inbox/${encodeURIComponent(x.id)}`;

function row(x, current) {
  const w = waits(x) ? waited(x.at) : { text: '', level: '' };
  return `<li><a class="ib-row" href="${href(x)}" ${x === current ? 'aria-current="true"' : ''}>${avatar(x, 34)}<span class="ib-text"><b>${esc(x.title)}</b><span>${esc(x.line)}</span></span>${w.text ? `<span class="ib-age ${w.level ? `ib-${w.level}` : ''}" title="Waiting ${w.text}">${w.text}</span>` : ''}</a></li>`;
}

const link = (to, text, main = false) => `<a class="button ${main ? 'main' : ''}" href="${to}">${text}</a>`;
const actions = (...all) => `<p class="ib-actions">${all.join('')}</p>`;

const gate = () => '<div id="gate"></div>';
const risk = (x, type, extra = '') => { const item = S.items.get(x.about); return item ? `<p>${say(worst(item.raw))}</p>${facts(item.raw, type)}${extra}` : ''; };
const done = (x) => {
  const to = x.kind === 'reply' ? link('#/requests', 'See the answer') : stepOf(x.about) ? link(stepHref(x.about), 'Open the step') : '';
  return `${x.line ? `<div class="said">${say(x.line)}</div>` : ''}<p class="quiet">${x.at ? time(x.at) : ''}</p>${actions(to)}`;
};
const github = () => actions(link('#/tools/github', 'Open GitHub', true));
const BODY = {
  ghcheck: github,
  cve: (x) => `<p>${esc(x.line)}</p>${actions(link('#/threats', 'See the holes', true))}`,
  ghissue: github,
  decide: gate,
  ask: gate,
  review() {
    const { input, step } = S.view.gate;
    const look = lookList(stepOf(step), input, S.view.gate);
    return `<div class="said">${md(input.summary)}</div>${look.length ? `<p><b>${plural(look.length, 'thing')}</b> to look at:</p><ul class="ib-plain">${look.map(([, what]) => `<li>${what}</li>`).join('')}</ul>` : '<p>Nothing special to look at.</p>'}${actions(link(stepHref(step), 'Review the work', true))}`;
  },
  secret(x) {
    const s = S.items.get(x.about)?.raw ?? {};
    return `<p class="ib-name"><code>${esc(s.name)}</code></p><div class="said">${say(s.purpose)}</div><p>Put the value in ${s.where ? `the secret manager (${say(s.where)})` : 'the secret manager'}, or in the file <code>.env</code> on this computer. Never type it on this page or in the chat.</p>${actions(prompt('ask', 'Ask Claude about it', x.about))}`;
  },
  bug: (x) => risk(x, 'issues', actions(prompt('fix', 'Ask Claude to fix it', x.about), link(itemHref(x.about), `Open ${esc(x.about)}`))),
  fix: (x) => risk(x, 'issues', actions(link(itemHref(x.about), `Open ${esc(x.about)}`))),
  threat: (x) => risk(x, 'threats', actions(prompt('fix', 'Ask Claude to fix it', x.about), link(itemHref(x.about), `Open ${esc(x.about)}`))),
  finding(x) {
    const found = list(stepOf(x.about)?.review?.findings).filter((f) => f.status === 'open' && f.severity === 'high');
    return `<ul class="ib-plain">${found.map((f) => `<li>${f.impact ? `<b>${say(f.impact)}</b><br>` : ''}${say(f.text)}</li>`).join('')}</ul>${actions(prompt('fix', 'Ask Claude to fix it', x.about), link(stepHref(x.about), 'Open the step'))}`;
  },
  drift: () => `<ul class="ib-plain">${S.view.drift.map((f) => `<li>${fileLink(f)}</li>`).join('')}</ul><p>If you changed a file on purpose, ask Claude to open its step again. If you did not, find out who did.</p>${actions(prompt('ask', 'Ask Claude to check them'), link('#/history', 'See the changes'))}`,
  chain: () => `<p>Somebody changed the file of the record. Get the old version back from Git, or ask Claude what is different.</p>${actions(prompt('ask', 'Ask Claude to check it'), link('#/history', 'See the changes'))}`,
  links: () => `<ul class="ib-plain">${S.view.problems.map((p) => `<li>${S.items.has(p.id) ? ref(p.id, { title: false }) : ''} ${esc(p.message)}</li>`).join('')}</ul>${actions(prompt('ask', 'Ask Claude to repair them'))}`,
  request(x) {
    const r = requests((e) => e.id === x.about)[0];
    return `<div class="said">${md(r?.text ?? '')}</div><p>Claude has it. The answer comes here.</p>${actions(link('#/requests', 'See all requests'))}`;
  },
  step: (x) => actions(link(stepHref(x.about), 'Open the step')),
  approved: done,
  decided: done,
  reply(x) {
    const answer = S.view.events.find((e) => e.kind === 'reply' && e.to === x.about);
    return `<div class="said">${md(answer?.text ?? '')}</div>${x.at ? `<p class="quiet">${time(x.at)}</p>` : ''}${actions(link('#/requests', 'See all requests'))}`;
  },
};

function detail(x, all) {
  const open = all.filter(waits);
  const at = open.indexOf(x);
  const w = waits(x) ? waited(x.at) : { text: '' };
  return `<p class="ib-count">${at >= 0 ? `${at + 1} of ${open.length}` : GROUPS[x.group]}</p><div class="ib-body"><p class="ib-from">${x.role ? role(x.role, { name: true }) : ''} <span class="quiet">${w.text ? `waiting ${w.text}` : ''}</span></p><h1>${esc(x.title)}</h1>${BODY[x.kind](x)}<p class="ib-why"><b>Why it is here</b> ${esc(x.why)}</p></div>`;
}

function calm() {
  const s = stepOf(S.view.current);
  const doing = s ? `Claude now: ${esc(s.title)}. ${esc(wordOf(s))}.` : S.view.listening ? 'Claude waits for new work. Ask in the bar below.' : 'All steps are done. Ask for something new in the bar below.';
  return `<div class="ib-body"><h1>Nothing waits for you</h1><p>${doing}</p></div>`;
}

// What we build, in the words of the product manager. Always on top, so nobody starts work without it.
function about() {
  const text = S.view.model.notes?.about;
  return `<section class="ib-about" aria-label="What we are building"><h2>What we are building</h2>${text ? `<p>${say(text)}</p>` : `<p class="quiet">Nobody has described ${esc(S.view.app)} yet. ${prompt('ask', 'Ask Claude to describe it')}</p>`}</section>`;
}

export function inboxPage(id) {
  const all = items();
  const asked = id ? all.find((x) => x.id === id) : undefined;
  const current = asked ?? (id ? undefined : all.find(waits));
  const groups = Object.entries(GROUPS).map(([g, title]) => {
    const rows = all.filter((x) => x.group === g);
    return rows.length ? `<details class="ib-group" data-ib-group="${g}" ${shown[g] || current?.group === g ? 'open' : ''}><summary>${title} <span class="ib-n">${rows.length}</span></summary><ul>${rows.map((x) => row(x, current)).join('')}</ul></details>` : '';
  }).join('');
  const gone = id && !asked ? '<div class="ib-body"><h1>This is not waiting any more</h1><p><a href="#/">Go to the inbox</a></p></div>' : '';
  return `${about()}<div class="ib ${id ? 'ib-one' : ''} ${all.some(waits) ? '' : 'ib-none'}"><nav class="ib-list" aria-label="Inbox">${groups}</nav><section class="ib-item" aria-label="Open item">${id ? '<a class="ib-back" href="#/">Back to the list</a>' : ''}${current ? detail(current, all) : gone || calm()}</section></div>`;
}

const isTyping = (el) => Boolean(el?.closest?.('input, textarea, select, [contenteditable]'));
const busy = (e) => e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]');

export function inboxKeys(e) {
  if (busy(e) || isTyping(e.target)) return false;
  const rows = [...document.querySelectorAll('.ib-group[open] .ib-row')];
  const focused = rows.indexOf(document.activeElement);
  const step = { j: 1, arrowdown: 1, k: -1, arrowup: -1 }[e.key.toLowerCase()];
  if (step) {
    const from = focused >= 0 ? focused : rows.findIndex((r) => r.hasAttribute('aria-current'));
    const next = rows[from < 0 ? 0 : Math.min(rows.length - 1, Math.max(0, from + step))];
    if (!next?.offsetParent) return false; // the list is hidden on a narrow screen
    next.focus();
  } else if (e.key === 'Enter' && focused >= 0) {
    rows[focused].click();
  } else if (e.key === 'Escape' && document.querySelector('.ib-one')) {
    const open = document.querySelector('.ib-row[aria-current]')?.getAttribute('href');
    // app.mjs moves the focus to the page on every new address, so the row gets it after that.
    addEventListener('hashchange', () => [...document.querySelectorAll('.ib-row')].find((r) => r.getAttribute('href') === open)?.focus(), { once: true });
    location.hash = '#/';
  } else return false;
  e.preventDefault();
  return true;
}

// ---------- one question at a time ----------
const LETTERS = 'ABCDEFGH';
const make = (tag, cls, text) => { const el = document.createElement(tag); if (cls) el.className = cls; if (tag === 'button') el.type = 'button'; if (text !== undefined) el.textContent = text; return el; };

// Turns the form that app.mjs made into steps. The inputs stay: app.mjs keeps drafts and sends from them.
export function oneByOne(node) {
  const form = node.querySelector('form');
  const questions = [...(form?.querySelectorAll('fieldset.question') ?? [])];
  if (!questions.length || form.classList.contains('q-form')) return;
  form.classList.add('q-form');
  const end = questions.length;
  const comment = form.querySelector('[name=comment]').closest('label');
  const send = form.querySelector('[type=submit]');
  const actions = send.closest('.actions');
  const inputs = (i) => [...questions[i].querySelectorAll('.option input')];
  const answer = (i) => [...inputs(i).filter((x) => x.checked).map((x) => x.value), questions[i].querySelector('textarea').value.trim()].filter(Boolean).join(', ');
  let at = 0;

  questions.forEach((q, i) => {
    q.tabIndex = -1;
    q.querySelector('.options')?.classList.add('q-options');
    const who = S.view.gate?.input.questions?.[i]?.who ?? 'Claude';
    const name = Object.values(ROLES).find((r) => who.toLowerCase().startsWith(r.toLowerCase())) ?? who;
    inputs(i).forEach((input, n) => {
      const label = input.closest('label');
      label.classList.add('q-option');
      if (n < LETTERS.length) { const key = make('span', 'q-key', LETTERS[n]); key.setAttribute('aria-hidden', 'true'); input.after(key); }
      const rec = label.querySelector('.rec');
      if (rec) { label.classList.add('q-pick'); rec.textContent = `${name}'s pick`; }
    });
  });

  const head = make('div', 'q-head');
  const count = make('span', 'q-count');
  count.setAttribute('aria-live', 'polite');
  const dots = questions.map((_, i) => { const b = make('button', 'q-dot'); b.setAttribute('aria-label', `Question ${i + 1}`); b.addEventListener('click', () => go(i)); return b; });
  head.append(count, ...(end > 1 ? dots : []));
  form.prepend(head);

  const review = make('section', 'q-review');
  review.tabIndex = -1;
  comment.before(review);

  const foot = make('div', 'q-foot');
  const later = make('button', 'button', 'Later');
  const next = make('button', 'button main', 'Next');
  const openAfter = () => { for (let k = 1; k < end; k++) if (!answer((at + k) % end)) return (at + k) % end; return end; };
  later.addEventListener('click', () => go(openAfter()));
  next.addEventListener('click', () => go(at + 1));
  const hint = make('span', 'q-hint');
  foot.append(later, next, hint);
  actions.before(foot);

  function paint() {
    const last = at === end;
    questions.forEach((q, i) => { q.hidden = i !== at; });
    review.hidden = comment.hidden = send.hidden = !last;
    foot.hidden = last;
    if (!last) hint.textContent = inputs(at).length ? 'Letters pick. Enter goes on.' : 'Ctrl or Command with Enter goes on.';
    count.textContent = last ? 'Your answers' : `${at + 1} of ${end}`;
    dots.forEach((d, i) => { d.classList.toggle('q-done', Boolean(answer(i))); d.toggleAttribute('aria-current', i === at); });
    if (!last) return;
    review.replaceChildren(...questions.map((q, i) => {
      const row = make('button', 'q-row');
      const text = [...q.querySelector('legend').childNodes].slice(1).map((n) => n.textContent).join('').trim();
      row.append(make('span', '', text), make('b', answer(i) ? '' : 'q-missing', answer(i) || 'No answer yet'));
      row.addEventListener('click', () => go(i));
      return row;
    }));
  }
  function go(i) {
    at = i;
    paint();
    form.querySelector('.form-error').textContent = '';
    const to = at === end ? review : inputs(at).length ? questions[at] : questions[at].querySelector('textarea');
    to.focus({ preventScroll: true });
    head.scrollIntoView({ block: 'nearest' });
  }
  form.addEventListener('input', paint);
  // Capture runs before the send in app.mjs. It focuses the empty question, which must be visible then.
  form.addEventListener('submit', () => { const empty = questions.findIndex((_, i) => !answer(i)); if (empty >= 0) { at = empty; paint(); } }, true);
  form.qKey = (e) => {
    const t = e.target;
    const typing = isTyping(t) && !['radio', 'checkbox'].includes(t.type);
    if (e.key === 'Enter') {
      // A held key must not run through the questions.
      if (at === end || (typing && !(t.matches('textarea') && (e.metaKey || e.ctrlKey))) || t.closest('button, a, summary')) {
        // Enter on a radio or a text input would send the form by itself.
        if (t.matches('input')) e.preventDefault();
        return;
      }
      e.preventDefault();
      if (!e.repeat) go(at + 1);
      return;
    }
    if (typing || busy(e) || e.key.length !== 1 || at === end) return;
    const input = inputs(at)[LETTERS.indexOf(e.key.toUpperCase())];
    if (input) { e.preventDefault(); input.click(); input.focus({ preventScroll: true }); }
  };
  paint();
}

document.addEventListener('keydown', (e) => {
  const form = document.querySelector('form.q-form');
  // Keys in the prompt bar, the menu or a dialog belong there.
  if (form && (form.contains(e.target) || e.target === document.body || e.target.id === 'main') && !document.querySelector('dialog[open]')) form.qKey(e);
});
