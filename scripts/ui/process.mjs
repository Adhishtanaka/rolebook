// The Process page: how the phases of the guide feed each other, and what happens after the launch.
import { drawing } from '/ui/diagram.mjs';
import { esc } from '/ui/text.mjs';
import { ROLES, S, block, empty, list, page, role, stepHref, stepMark, table } from '/ui/store.mjs';

const stepFor = (n) => S.view.steps.find((s) => s.phases.includes(n));
function phase(p) {
  const s = stepFor(p.n);
  return `<${s ? `a href="${stepHref(s.id)}"` : 'div'} class="phase r-${p.lead}"><i>${p.n}</i><span>${esc(p.title)}</span>${s ? stepMark(s) : ''}</${s ? 'a' : 'div'}>`;
}

const ROLE_OF = { Designer: 'UX', DevOps: 'OPS', QA: 'QA', ...Object.fromEntries(Object.entries(ROLES).map(([k, v]) => [v, k])) };
// A flow chart as a list: the order is the order of the nodes. "No" names the step that it goes back to.
export function flowSteps(f) {
  const out = (id) => f.edges.filter((e) => e.from === id);
  const rows = []; const at = new Map();
  for (const n of f.nodes) {
    const from = f.nodes.find((p) => !p.ask && out(p.id).length > 1 && out(p.id).some((e) => e.to === n.id));
    if (from && !out(n.id).length) { rows[at.get(from.id) - 1].also.push(n.text); continue; } // a way out, next to its step
    const [, who, what] = /^([^:]{2,16}): (.+)$/s.exec(n.text) ?? [];
    const known = ROLE_OF[who];
    rows.push({ id: n.id, role: known, text: known ? what : n.text, ask: n.ask, also: [], back: [] });
    at.set(n.id, rows.length);
  }
  for (const r of rows) for (const e of out(r.id)) if (at.get(e.to) < at.get(r.id)) r.back.push({ label: e.label ?? '', to: at.get(e.to) });
  return rows;
}
const flowList = (f) => `<section class="pr-flow"><h3>${esc(f.title)}</h3><ol>${flowSteps(f).map((r, i) => `<li class="${r.ask ? 'pr-ask' : `r-${r.role ?? ''}`}"><span class="pr-n">${i + 1}</span><div>${r.role ? `<small>${ROLES[r.role]}</small>` : ''}<p>${esc(r.text)}</p>${r.back.map((b) => `<p class="pr-back"><b>${esc(b.label || 'If not')}</b> back to step ${b.to}</p>`).join('')}${r.also.map((t) => `<p class="pr-also">${esc(t)}</p>`).join('')}</div></li>`).join('')}</ol></section>`;

export function processPage() {
  if (!S.process) return page('Process', '', empty('Loading the process.'));
  const { phases, feeds } = S.process;
  const inside = (p) => feeds.some((f) => f.from === p.n || f.to === p.n);
  const others = phases.filter((p) => !inside(p));
  return page('Process', `All ${phases.length} phases of your guide, what each one delivers, and which later phases need it.`,
    `<div class="pr-top">${drawing('How the results feed each other', phases.filter(inside).map((p) => ({ id: String(p.n), p, w: 196, h: 46 })), feeds.map((f) => ({ from: String(f.from), to: String(f.to), title: f.label })), ({ p }) => phase(p), { gapX: 30, down: true })}<section class="pr-rest"><h2>Support all the others</h2><p class="quiet">These phases do not wait for one result. They help the whole project.</p><ul>${others.map((p) => `<li>${phase(p)}</li>`).join('')}</ul></section></div>`
    + block('After the launch', `<div class="pr-flows">${Object.values(S.process.flows).map(flowList).join('')}</div>`)
    + block('Order in this project', table(['Step', 'Phase', 'Leads', 'Helps', 'It delivers', 'Accepted when'], S.view.steps.map((s) => [`<span class="with-mark">${stepMark(s)}<a href="${stepHref(s.id)}">${esc(s.title)}</a></span>`, s.phases.join(' and '), role(s.lead, { name: true }), list(s.helps).map((r) => role(r)).join(''), esc(s.deliverable ?? ''), esc(s.accepted ?? '')]), 'matrix')));
}
