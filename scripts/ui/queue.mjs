// What is in the inbox, from the state and the requests. No imports, so Node can test it.
const list = (v) => (Array.isArray(v) ? v : []);
const GROUPS = ['stop', 'wait', 'claude', 'done'];
const safe = (id) => String(id).replace(/[^\w.-]+/g, '-');
const sliceName = (s) => String(s).replace(/^\d+ of \d+:\s*/, '');

// The first sentence, with no markdown: a row has room for one quiet line.
const firstLine = (text) => {
  const plain = String(text ?? '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/^\s*(#+|[-*>])\s+/gm, '').replace(/\*\*|__|`/g, '').replace(/\s+/g, ' ').trim();
  return /^.*?[.!?](?=\s|$)/.exec(plain)?.[0] ?? plain;
};

// "12m", "30h", "3d", and how late that is. Empty when nobody wrote down the time.
export function waited(at, now = Date.now()) {
  const ms = now - Date.parse(at);
  if (!(ms >= 0)) return { text: '', level: '' };
  const h = Math.floor(ms / 3_600_000);
  return { text: h < 1 ? `${Math.max(1, Math.floor(ms / 60_000))}m` : h < 48 ? `${h}h` : `${Math.floor(h / 24)}d`, level: h >= 24 ? 'red' : h >= 8 ? 'amber' : '' };
}

// `now` is not needed to order the list: the oldest time is the longest wait.
export function queue(view, requests, now = Date.now()) {
  const out = [];
  const add = (group, rank, item) => out.push({ role: '', line: '', at: undefined, about: '', ...item, id: safe(item.id), group, rank });
  const steps = list(view.steps);
  const stepOf = (id) => steps.find((s) => s.id === id);
  const model = view.model ?? {};
  const green = new Set(list(model.tests).filter((t) => t.status === 'green').flatMap((t) => list(t.covers)));
  const { gate } = view;

  if (gate) {
    const s = stepOf(gate.step);
    const title = gate.input?.slice ? sliceName(gate.input.slice) : s?.title ?? gate.step;
    add('stop', 0, { id: `gate-${gate.step}-${gate.kind}`, kind: gate.kind, role: s?.lead, title: `${{ decide: 'Decide', ask: 'Answer', review: 'Review' }[gate.kind]}: ${title}`, line: firstLine(gate.input?.summary), why: 'Claude stopped here. It goes on after your answer.', at: gate.at, about: gate.step });
  }
  if (view.whole === false) add('stop', 1, { id: 'chain', kind: 'chain', role: 'SEC', title: 'Check the record: it was edited by hand', line: 'The chain of approvals does not fit together.', why: 'You cannot trust what it says you approved.' });
  const drift = list(view.drift);
  if (drift.length) add('stop', 2, { id: 'drift', kind: 'drift', role: steps.find((s) => list(s.files_approved).includes(drift[0]))?.lead, title: `Check ${drift.length === 1 ? 'a file' : `${drift.length} files`} changed after you approved ${drift.length === 1 ? 'it' : 'them'}`, line: drift.join(', '), why: 'What you approved is not what is there now.' });
  const broken = list(view.problems).length;
  if (broken) add('stop', 3, { id: 'links', kind: 'links', role: 'TL', title: `Look at ${broken} broken or missing ${broken === 1 ? 'link' : 'links'}`, line: firstLine(view.problems[0].message), why: 'The project model is not complete.' });

  for (const b of list(model.issues)) {
    if (b.status === 'fixing') add('claude', 1, { id: `bug-${b.id}`, kind: 'fix', role: 'DEV', title: `Claude fixes: ${b.title}`, line: firstLine(b.cause ?? b.affected), why: 'This bug is being fixed. You do not need to do anything.', about: b.id });
    else if (b.status !== 'closed' && ['SEV1', 'SEV2'].includes(b.severity)) add('wait', b.severity === 'SEV1' ? 0 : 2, { id: `bug-${b.id}`, kind: 'bug', role: 'QA', title: `Fix a ${b.severity} bug: ${b.title}`, line: firstLine(b.affected), why: 'A serious bug is open.', about: b.id });
  }
  // With child repos there is one answer for each repo, and each row says which one.
  const hubs = view.github?.repos ? Object.entries(view.github.repos).filter(([name]) => !name || list(view.repos).includes(name)) : [['', view.github]];
  for (const [repo, github] of hubs) {
    const [tag, of] = repo ? [`-${repo}`, ` (${repo})`] : ['', ''];
    const red = list(github?.checks).filter((c) => /fail|error|timed_out/.test(c.state));
    if (red.length) add('wait', 2, { id: `gh-checks${tag}`, kind: 'ghcheck', role: 'OPS', title: `Look at ${red.length} failed ${red.length === 1 ? 'check' : 'checks'} on GitHub${of}`, line: red.map((c) => `${c.name} on ${c.branch}`).join(', '), why: 'A check on GitHub did not pass.', at: github.at });
    for (const i of list(github?.issues)) add('wait', 4, { id: `gh-issue${tag}-${i.number}`, kind: 'ghissue', role: 'PM', title: `GitHub issue #${i.number}${of}: ${i.title}`, line: firstLine(i.body), why: 'This open issue has the label rolebook.', at: github.at });
    const said = list(github?.comments).length;
    if (said) add('wait', 3, { id: `gh-comments${tag}`, kind: 'ghissue', role: 'DEV', title: `Read ${said} review ${said === 1 ? 'comment' : 'comments'} on GitHub${of}`, line: firstLine(github.comments[0].body), why: 'Somebody wrote on an open pull request.', at: github.at });
  }
  const risky = [...list(view.cves?.bad), ...list(view.cves?.tools)].filter((x) => list(x.holes).some((h) => ['critical', 'high'].includes(h.level)));
  if (risky.length) add('wait', 1, { id: 'cves', kind: 'cve', role: 'SEC', title: `Update ${risky.length === 1 ? risky[0].name : `${risky.length} things`} with a serious known hole`, line: risky.map((x) => `${x.name} ${x.version}`).join(', '), why: 'Everybody can read about these holes, also attackers.', at: view.cves.at });
  for (const t of list(model.threats)) if (t.severity === 'high' && !green.has(t.id)) add('wait', 1, { id: `threat-${t.id}`, kind: 'threat', role: 'SEC', title: `Stop an attack: ${t.title}`, line: firstLine(t.attack), why: 'This high threat has no passing test.', about: t.id });
  for (const s of steps.filter((x) => x.status === 'approved')) {
    list(s.review?.findings).forEach((f, i) => {
      if (f.status === 'open' && f.severity === 'high') add('wait', 3, { id: `finding-${s.id}-${i}`, kind: 'finding', role: s.lead, title: `Fix a high risk in ${s.title}`, line: firstLine(f.impact ?? f.text), why: 'You approved this step while the risk was still open.', at: s.at, about: s.id });
    });
  }
  for (const s of list(model.settings)) if (s.secret && !list(view.inEnv).includes(s.name)) add('wait', 4, { id: `secret-${s.id}`, kind: 'secret', role: 'OPS', title: `Add the secret ${s.name}`, line: firstLine(s.purpose), why: 'It is not in .env on this computer.', about: s.id });

  const lead = stepOf(view.current)?.lead;
  for (const r of list(requests)) if (!r.answer) add('claude', 0, { id: `request-${r.id}`, kind: 'request', role: stepOf(r.ref)?.lead ?? lead, title: `Your request: ${firstLine(r.text)}`, line: 'Claude has it.', why: 'You sent this and Claude did not answer yet.', at: r.at, about: r.id });
  if (!gate && view.current && stepOf(view.current)) {
    const s = stepOf(view.current);
    add('claude', 2, { id: `step-${s.id}`, kind: 'step', role: s.lead, title: `${s.status === 'changes' ? 'Claude changes' : 'Claude works on'}: ${s.title}`, line: firstLine(s.comment ?? s.deliverable), why: 'This is the step of the work now.', about: s.id });
  }

  for (const e of list(view.events).filter((x) => ['approved', 'decided', 'reply'].includes(x.kind)).reverse().slice(0, 8)) {
    const s = stepOf(e.step);
    const name = e.slice ? sliceName(e.slice) : s?.title ?? e.step;
    add('done', 0, { id: `done-${e.at}-${e.kind}-${e.step ?? e.to}`, kind: e.kind, role: s?.lead ?? stepOf(e.ref)?.lead, title: e.kind === 'reply' ? 'Claude answered' : `${e.kind === 'approved' ? 'Approved' : 'Decided'}: ${name}`, line: firstLine(e.text), why: 'This is finished. It is here so you can look back.', at: e.at, about: e.kind === 'reply' ? e.to : e.step });
  }

  const age = (x) => Date.parse(x.at) || Infinity; // unknown time goes after known times
  return out.sort((a, b) => GROUPS.indexOf(a.group) - GROUPS.indexOf(b.group) || a.rank - b.rank || (a.group === 'done' ? 0 : age(a) - age(b) || 0)).map(({ rank, ...item }) => item);
}
