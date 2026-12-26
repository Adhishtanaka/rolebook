// The project model (.factory/model.json): every requirement, use case, table, state, API, screen, threat,
// test and slice, with links between them. Used by the engine to check it, and by the page to draw it.
export const TYPES = {
  requirements: { label: 'Requirement', plural: 'Requirements', role: 'PM' },
  actors: { label: 'Actor', plural: 'Actors', role: 'PM' },
  usecases: { label: 'Use case', plural: 'Use cases', role: 'PM' },
  tables: { label: 'Table', plural: 'Tables', role: 'TL' },
  states: { label: 'State diagram', plural: 'State diagrams', role: 'TL' },
  parts: { label: 'System part', plural: 'System parts', role: 'TL' },
  endpoints: { label: 'Endpoint', plural: 'Endpoints', role: 'DEV' },
  flows: { label: 'Sequence', plural: 'Sequences', role: 'TL' },
  screens: { label: 'Screen', plural: 'Screens', role: 'UX' },
  threats: { label: 'Threat', plural: 'Threats', role: 'SEC' },
  tests: { label: 'Test', plural: 'Tests', role: 'QA' },
  slices: { label: 'Slice', plural: 'Slices', role: 'DEV' },
  issues: { label: 'Bug', plural: 'Bugs', role: 'QA' },
  settings: { label: 'Setting', plural: 'Secrets and settings', role: 'OPS' },
  policies: { label: 'Policy', plural: 'Policies', role: 'SEC' },
};
export const KINDS = { web: 'Website or web app', desktop: 'Desktop app', mobile: 'Mobile app', cli: 'Command line tool', api: 'Only an API or a service' };
// For each use case, every one of these must have an answer.
export const WHAT_IFS = {
  empty: 'Input is empty', wrong: 'Input is wrong', late: 'Too late or slow', twice: 'Done twice', together: 'Two at the same time',
  notAllowed: 'Not allowed', halfway: 'Stops halfway', offline: 'Network drops', down: 'Other system is down',
};
// Whole use cases that are easy to forget. Each needs a use case, or "n/a: reason".
export const ACCOUNT = {
  create: 'Create an account', confirm: 'Confirm the email or phone', signIn: 'Sign in', signOut: 'Sign out', forgot: 'Forgot the password, or lost access', change: 'See and change my details', copy: 'Get a copy of my data', delete: 'Delete my account', block: 'Staff blocks an account',
};
export const LIFE = { create: 'Is made', see: 'Is seen', change: 'Is changed', delete: 'Is deleted' };
// What a bug or an attack can hurt. The page draws it, Claude only writes the level and one sentence.
export const HARM = { money: 'Money', data: 'Stored data', privacy: 'Private data', service: 'Service', trust: 'Trust' };
export const LEVELS = ['high', 'medium', 'low'];
// Kinds of data stores. A table, a collection, an index or a bucket is one item of "tables".
export const STORES = {
  sql: { name: 'SQL', one: 'Table', many: 'Tables' }, document: { name: 'Document', one: 'Collection', many: 'Collections' }, 'key-value': { name: 'Key-value', one: 'Key', many: 'Keys' },
  search: { name: 'Search', one: 'Index', many: 'Indexes' }, vector: { name: 'Vector', one: 'Index', many: 'Indexes' }, files: { name: 'Files', one: 'Folder', many: 'Folders' }, queue: { name: 'Queue', one: 'Queue', many: 'Queues' }, logs: { name: 'Logs', one: 'Log', many: 'Logs' },
};
// Kinds of calls. Each one has its own questions, and an endpoint of that kind must answer them.
export const STYLES = {
  rest: { name: 'REST', asks: {} },
  graphql: { name: 'GraphQL', asks: { limits: 'the highest depth, cost and page size of a query', batch: 'how a list does not ask the database once for each row' } },
  rpc: { name: 'RPC', asks: { timeout: 'how long the caller waits', retry: 'when the caller may try again' } },
  websocket: { name: 'WebSocket', asks: { signIn: 'who may connect, and which origins', lost: 'what happens to a message when the connection breaks', size: 'the largest message, and how many a minute' } },
  event: { name: 'Event', asks: { twice: 'what happens when the same event comes twice', failed: 'where an event goes that cannot be handled' } },
  webhook: { name: 'Webhook', asks: { proof: 'how the sender proves who it is', twice: 'what happens when the same message comes twice' } },
};
// The stops of a request inside a program, in order.
export const LAYERS = { middleware: 'Middleware', controller: 'Controller', service: 'Service', repository: 'Repository' };
// Where a program keeps things on the side of the user. A browser has its own places, a phone, desktop or command line app has others.
export const KEEPS = {
  cookie: { name: 'Cookies', browser: true }, local: { name: 'localStorage', browser: true }, session: { name: 'sessionStorage', browser: true }, indexeddb: { name: 'IndexedDB', browser: true }, cache: { name: 'Cache of the service worker', browser: true },
  keychain: { name: 'Keychain of the system' }, settings: { name: 'Settings of the app' }, database: { name: 'Database on the device' }, files: { name: 'Files' },
};
export const RUNS = { device: "On the user's device", computer: 'On one computer', docker: 'Docker', compose: 'Docker Compose', kubernetes: 'Kubernetes', serverless: 'Serverless', managed: 'Run by a provider' };
const list = (v) => (Array.isArray(v) ? v : []);
const text = (v) => typeof v === 'string' && v.trim() !== '';
const notNeeded = (v) => text(v) && /^n\/a: \S/.test(v);

// Fields inside fields, as rows with the full name: address.city
export const flatFields = (fields, before = '') => list(fields).flatMap((f) => [{ ...f, path: before + f.name }, ...flatFields(f.fields, `${before}${f.name}.`)]);
export const isList = (f) => /^(list|array)\b|\[\]$/i.test(f.type ?? '');
const fieldOf = (table, path) => flatFields(table?.fields).find((f) => f.path === path);
const pointsTo = (to) => { const at = String(to).indexOf('.'); return at < 0 ? [String(to), ''] : [to.slice(0, at), to.slice(at + 1)]; };
export const callsOf = (screen) => [...new Set([...list(screen?.endpoints), ...list(screen?.actions).map((a) => a.calls)].filter(text))];
// The items that a store holds: what it names, or everything of its type.
export const heldBy = (model, part) => list(model?.tables).filter((t) => (Array.isArray(part.holds) ? part.holds.includes(t.id) : (t.store ?? 'sql') === part.type));
// The stops of one call: all layers of its program, or only those that "through" names.
export function wayOf(model, endpoint) {
  const layers = list(list(model?.parts).find((p) => p.id === endpoint.part)?.layers);
  return endpoint.through ? layers.filter((l) => Object.hasOwn(endpoint.through, l.id)).map((l) => ({ ...l, does: endpoint.through[l.id] || l.does })) : layers;
}

export function itemsOf(model) {
  const items = new Map();
  for (const type of Object.keys(TYPES)) {
    for (const raw of list(model?.[type])) {
      if (!raw || !text(raw.id)) continue;
      items.set(raw.id, { id: raw.id, type, raw, title: raw.title ?? raw.name ?? (raw.path ? `${raw.method} ${raw.path}` : raw.id) });
    }
  }
  return items;
}
// What one item points to. Links the other way are found by reading this backwards.
export function linksOf({ type, raw }) {
  const out = [...list(raw.links)];
  if (type === 'usecases') out.push(raw.actor, ...list(raw.others), ...list(raw.reqs));
  if (type === 'tables') { out.push(...Object.values(raw.life ?? {}).filter((v) => !notNeeded(v)), ...list(raw.reqs), ...flatFields(raw.fields).flatMap((f) => [f.ref, f.copyOf]).filter(text).map((to) => pointsTo(to)[0])); }
  if (type === 'states') out.push(raw.table);
  if (type === 'parts') out.push(...list(raw.connects).map((c) => c.to), ...list(raw.holds));
  if (type === 'endpoints') out.push(...list(raw.usecases), ...list(raw.tables), raw.part, ...list(raw.usedBy));
  if (type === 'screens') out.push(...list(raw.usecases), ...callsOf(raw), raw.part, ...list(raw.goesTo).map((g) => g.to));
  if (type === 'threats') out.push(...list(raw.touches), ...list(raw.steps).flatMap((s) => [s?.from, s?.to]).filter((x) => x !== ATTACKER));
  if (type === 'settings') out.push(...list(raw.usedBy));
  if (type === 'policies') out.push(...list(raw.covers));
  if (type === 'flows') { out.push(raw.usecase); for (const s of [...list(raw.steps), ...list(raw.paths).flatMap((p) => list(p.steps))]) out.push(s.from, s.to, s.ref); }
  if (type === 'tests' || type === 'slices' || type === 'issues') out.push(...list(raw.covers));
  return [...new Set(out.filter(text))].filter((id) => id !== raw.id);
}
export const ATTACKER = 'attacker';
// All neighbours of an item, both directions.
export function neighbours(items) {
  const near = new Map([...items.keys()].map((id) => [id, new Set()]));
  for (const item of items.values()) for (const to of linksOf(item)) if (items.has(to)) { near.get(item.id).add(to); near.get(to).add(item.id); }
  return near;
}
// Shapes of real keys. Names and descriptions never look like this.
export const SECRET_VALUE = /sk_(live|test)_\w{8}|AKIA[0-9A-Z]{12}|gh[pousr]_\w{20}|xox[abp]-\w{8}|-----BEGIN|:\/\/[^\s:/"]+:[^\s@"]+@/;
const isMust = (r) => r.priority === 'must';

// ready: the sections that must be complete now. Broken links are wrong at any time. v: the format of the run, older runs need less.
// repos: the child repos of the project. Not given (the page, tests): the repo of a slice is not checked.
// needRepo: the project folder is no repo itself, so a slice in review or done must say its repo.
export function checkModel(model, ready = Object.keys(TYPES), v = 4, repos, needRepo) {
  const errors = [];
  const on = (section) => ready.includes(section);
  const say = (id, message) => errors.push({ id, message });
  if (!model || typeof model !== 'object' || Array.isArray(model)) return [{ id: 'model', message: 'model.json must be an object' }];
  for (const key of Object.keys(model)) if (!TYPES[key] && key !== 'notes') say('model', `unknown section "${key}"`);
  const ids = new Set();
  for (const type of Object.keys(TYPES)) {
    if (model[type] !== undefined && !Array.isArray(model[type])) { say('model', `"${type}" must be a list`); continue; }
    for (const [i, raw] of list(model[type]).entries()) {
      if (!raw || !text(raw.id)) { say('model', `${type}[${i}] has no id`); continue; }
      if (ids.has(raw.id)) say(raw.id, 'this id is used twice');
      ids.add(raw.id);
      if (type !== 'endpoints' && !text(raw.title ?? raw.name)) say(raw.id, 'has no title');
    }
  }
  const items = itemsOf(model);
  const typeIs = (id, type) => items.get(id)?.type === type;
  for (const item of items.values()) for (const to of linksOf(item)) if (!items.has(to)) say(item.id, `links to "${to}", which does not exist`);
  const expect = (id, refs, type) => { for (const r of list(refs)) if (items.has(r) && !typeIs(r, type)) say(id, `"${r}" must be a ${TYPES[type].label.toLowerCase()}`); };
  // A service may have no screens, a command line tool may have no API: the reason is written in notes.
  const without = { screens: text(model.notes?.noScreens), endpoints: text(model.notes?.noEndpoints) };
  const need = (section) => { if (on(section) && !without[section] && !list(model[section]).length) say('model', `there is no ${TYPES[section].label.toLowerCase()} yet`); };
  if (v >= 3 && on('requirements') && (String(model.notes?.about ?? '').match(/[^.!?。！？।]{8,}(?:[.!?](?=\s|$)|[。！？।])/g) ?? []).length < 3) say('model', 'notes.about must say in 3 sentences or more what we build: what it is and for whom, what people do with it, and what we do not build');
  for (const s of ['requirements', 'actors', 'usecases', 'parts', 'endpoints', 'screens', 'threats', 'tests', 'slices', 'issues']) need(s);

  for (const r of list(model.requirements)) {
    if (!['must', 'should', 'later'].includes(r.priority)) say(r.id, 'priority must be must, should or later');
    if (!text(r.check)) say(r.id, 'has no check: how will we test it?');
    if (!['function', 'quality'].includes(r.kind)) say(r.id, 'kind must be function or quality');
  }
  for (const a of list(model.actors)) if (!['person', 'system'].includes(a.kind)) say(a.id, 'kind must be person or system');

  const cases = list(model.usecases);
  for (const u of cases) {
    if (!typeIs(u.actor, 'actors')) say(u.id, 'actor is missing or is not an actor');
    expect(u.id, u.others, 'actors'); expect(u.id, u.reqs, 'requirements');
    if (list(u.steps).length < 2) say(u.id, 'needs at least 2 main steps');
    if (!text(u.before) || !text(u.after)) say(u.id, 'needs "before" and "after"');
    const fails = new Set(list(u.failures).map((f) => f.id));
    for (const f of list(u.failures)) {
      if (!text(f.id) || !text(f.if) || !text(f.then)) say(u.id, 'each failure needs id, if and then');
      const step = parseInt(f.id, 10);
      if (!(step >= 1 && step <= list(u.steps).length)) say(u.id, `failure "${f.id}" does not start with the number of a main step`);
    }
    for (const [key, label] of Object.entries(WHAT_IFS)) {
      const v = u.whatIf?.[key];
      if (!fails.has(v) && !notNeeded(v)) say(u.id, `no answer for "${label}" (${key}): give a failure id, or "n/a: reason"`);
    }
  }
  const answered = (id, key, v, question) => { if (!typeIs(v, 'usecases') && !notNeeded(v)) say(id, `${question} (${key}): give a use case, or "n/a: reason"`); };
  if (on('usecases')) {
    if (!text(model.notes?.noAccounts)) for (const [key, label] of Object.entries(ACCOUNT)) answered('model', `notes.accounts.${key}`, model.notes?.accounts?.[key], `no use case for "${label}"`);
    for (const a of list(model.actors)) if (!cases.some((u) => u.actor === a.id || list(u.others).includes(a.id))) say(a.id, 'this actor has no use case');
    for (const r of list(model.requirements)) if (isMust(r) && r.kind === 'function' && !cases.some((u) => list(u.reqs).includes(r.id))) say(r.id, 'this must-have has no use case');
  }

  const tables = new Map(list(model.tables).map((t) => [t.id, t]));
  if (on('tables') && !tables.size && !text(model.notes?.noTables)) say('model', 'there is no table yet. If the app stores nothing, write the reason in notes.noTables');
  for (const t of tables.values()) {
    const fields = flatFields(t.fields);
    if (!list(t.fields).some((f) => f.pk)) say(t.id, 'has no primary key');
    if (new Set(fields.map((f) => f.path)).size !== fields.length) say(t.id, 'has the same field twice');
    if (!text(t.purpose)) say(t.id, 'has no purpose');
    if (on('tables') && cases.length) for (const [key, label] of Object.entries(LIFE)) answered(t.id, `life.${key}`, t.life?.[key], `no use case for "${label.toLowerCase()}"`);
    for (const f of fields) {
      if (!text(f.name) || !text(f.type)) { say(t.id, 'each field needs name and type'); continue; }
      if (/^(float|real|double)/i.test(f.type) && /(price|amount|total|cents|money|cost)/i.test(f.name)) say(t.id, `${f.name}: never store money as ${f.type}`);
      if (f.ref) {
        const [table, field] = pointsTo(f.ref);
        const target = fieldOf(tables.get(table), field);
        if (!target) say(t.id, `${f.name} points to ${f.ref}, which does not exist`);
        else {
          if (!target.pk && !target.unique) say(t.id, `${f.name} points to ${f.ref}, which is not a key`);
          if (target.type !== f.type) say(t.id, `${f.name} is ${f.type}, but ${f.ref} is ${target.type}`);
        }
      }
      if (Array.isArray(f.values) && on('states') && /status$/.test(f.name)) {
        const d = list(model.states).find((s) => s.table === t.id && (s.field ?? 'status') === f.name);
        if (!d) say(t.id, `${f.name} has no state diagram`);
        else {
          const names = list(d.states).map((s) => s.name);
          for (const v of f.values) if (!names.includes(v)) say(d.id, `state "${v}" is in ${t.id}.${f.name} but not in the diagram`);
          for (const n of names) if (!f.values.includes(n)) say(d.id, `state "${n}" is in the diagram but not in ${t.id}.${f.name}`);
        }
      }
    }
  }
  for (const d of list(model.states)) {
    if (!typeIs(d.table, 'tables')) say(d.id, 'table is missing or is not a table');
    const names = new Set(list(d.states).map((s) => s.name));
    const starts = [d.start].flat(); // one state, or a list
    for (const s of starts) if (!names.has(s)) say(d.id, `start state "${s}" does not exist`);
    for (const m of list(d.moves)) {
      if (!names.has(m.from) || !names.has(m.to)) say(d.id, `move ${m.from} to ${m.to} uses a state that does not exist`);
      if (!text(m.on) || !text(m.who)) say(d.id, `move ${m.from} to ${m.to} needs "on" (what happens) and "who"`);
    }
    const reached = new Set(starts);
    for (let size = 0; size !== reached.size;) { size = reached.size; for (const m of list(d.moves)) if (reached.has(m.from)) reached.add(m.to); }
    for (const s of list(d.states)) {
      const out = list(d.moves).some((m) => m.from === s.name && m.to !== s.name);
      if (!reached.has(s.name)) say(d.id, `state "${s.name}" can never be reached`);
      if (!out && !s.end) say(d.id, `state "${s.name}" has no way out. Add a move, or mark it as an end`);
      if (out && s.end) say(d.id, `state "${s.name}" is an end, but it has a way out`);
    }
  }
  const kinds = ['person', 'browser', 'app', 'store', 'job', 'outside'];
  for (const p of list(model.parts)) {
    if (!kinds.includes(p.kind)) say(p.id, `kind must be one of ${kinds.join(', ')}`);
    if (['app', 'job', 'store'].includes(p.kind) && !text(p.tech)) say(p.id, 'needs "tech": the language, framework or product, for example "TypeScript, Node 22"');
    for (const c of list(p.connects)) {
      expect(p.id, [c.to], 'parts');
      if (!text(c.how)) say(p.id, `the connection to "${c.to}" needs "how"`);
      if (!['person', 'browser'].includes(p.kind) && !text(c.ifDown)) say(p.id, `the connection to "${c.to}" needs "ifDown": what happens when it is down?`);
    }
  }
  for (const e of list(model.endpoints)) {
    if (!text(e.method) || !text(e.path) || !text(e.who)) say(e.id, 'needs method, path and who may call it');
    if (!list(e.errors).length || list(e.errors).some((x) => !x.code || !text(x.when))) say(e.id, 'needs its errors, each with code and when');
    expect(e.id, e.usecases, 'usecases'); expect(e.id, e.tables, 'tables');
  }
  if (on('endpoints') && !without.endpoints) for (const u of cases) if (!list(model.endpoints).some((e) => list(e.usecases).includes(u.id)) && !text(u.noEndpoint)) say(u.id, 'no endpoint serves this use case. Add one, or write noEndpoint with the reason');
  for (const s of list(model.screens)) {
    if (s.kind !== undefined && !Object.hasOwn(KINDS, s.kind)) say(s.id, `kind must be one of ${Object.keys(KINDS).join(', ')}`);
    for (const key of ['loading', 'empty', 'error']) if (!text(s.shows?.[key])) say(s.id, `what does the user see when the state is "${key}"? Write it in shows.${key}, or "n/a: reason"`);
    if (list(s.goesTo).some((g) => !text(g?.to))) say(s.id, 'each "goesTo" needs {"to": the id of the next screen, "on": what the user presses}');
    expect(s.id, s.usecases, 'usecases'); expect(s.id, s.endpoints, 'endpoints'); expect(s.id, list(s.goesTo).map((g) => g.to), 'screens');
  }
  if (on('screens') && !without.screens) for (const u of cases) if (items.get(u.actor)?.raw.kind === 'person' && !list(model.screens).some((s) => list(s.usecases).includes(u.id))) say(u.id, 'no screen shows this use case');
  checkInside(model, { items, typeIs, say, expect, on, tables, v });
  checkFlows(model, { items, typeIs, say, expect, on });
  checkPolicies(model, { say, on });
  const harmed = (x) => {
    if (!list(x.impact).length) say(x.id, `needs "impact": what does it hurt? One row for each of ${Object.keys(HARM).join(', ')} that is hurt`);
    for (const h of list(x.impact)) if (!Object.hasOwn(HARM, h?.area ?? '') || !LEVELS.includes(h.level) || !text(h.text)) say(x.id, `each row of impact needs area (${Object.keys(HARM).join(', ')}), level (high, medium, low) and text`);
  };
  for (const t of list(model.threats)) {
    if (!['high', 'medium', 'low'].includes(t.severity)) say(t.id, 'severity must be high, medium or low');
    if (!text(t.attack) || !text(t.defence)) say(t.id, 'needs attack and defence');
    if (!LEVELS.includes(t.likelihood)) say(t.id, 'likelihood must be high, medium or low: how easy is this attack?');
    harmed(t);
    if (!list(t.touches).length) say(t.id, 'needs "touches": which parts does it attack?');
  }
  for (const t of list(model.tests)) {
    if (!['planned', 'red', 'green'].includes(t.status)) say(t.id, 'status must be planned, red or green');
    if (!list(t.covers).length) say(t.id, 'covers nothing');
    if (t.status === 'green' && !text(t.file)) say(t.id, 'a green test needs its file');
  }
  for (const s of list(model.slices)) if (!['todo', 'doing', 'review', 'done'].includes(s.status)) say(s.id, 'status must be todo, doing, review or done');
  if (repos) for (const s of list(model.slices)) {
    if (s.repo !== undefined && !repos.includes(s.repo)) say(s.id, `repo "${s.repo}" is not a child repo of the project. ${repos.length ? `Repos: ${repos.join(', ')}` : 'Remove "repo"'}`);
    else if (s.repo === undefined && needRepo && ['review', 'done'].includes(s.status)) say(s.id, `needs "repo": one of ${repos.join(', ')}`);
  }
  const needs = new Map(list(model.slices).map((s) => [s.id, list(s.needs)]));
  for (const s of list(model.slices)) {
    if (s.needs !== undefined && !Array.isArray(s.needs)) say(s.id, 'needs must be a list of slice ids');
    for (const id of list(s.needs)) {
      if (id === s.id) say(s.id, 'a slice cannot need itself');
      else if (!needs.has(id)) say(s.id, `needs "${id}", which is not a slice`);
    }
  }
  const walked = new Set();
  const walk = (id, path) => {
    if (path.includes(id)) return say(id, `slices need each other in a circle: ${[...path.slice(path.indexOf(id)), id].join(' -> ')}`);
    if (walked.has(id)) return undefined;
    for (const next of needs.get(id)) if (next !== id && needs.has(next)) walk(next, [...path, id]);
    return walked.add(id);
  };
  for (const id of needs.keys()) walk(id, []);
  for (const b of list(model.issues)) {
    if (!['open', 'fixing', 'closed'].includes(b.status)) say(b.id, 'status must be open, fixing or closed');
    if (!/^SEV[1-4]$/.test(b.severity ?? '')) say(b.id, 'severity must be SEV1, SEV2, SEV3 or SEV4');
    if (!text(b.affected)) say(b.id, 'needs "affected": who and how many. Write "Not known yet" with how you will find out, if nobody counted');
    harmed(b);
    if (b.status === 'closed' && !list(model.tests).some((t) => t.status === 'green' && list(t.covers).includes(b.id)) && !text(b.noTest)) say(b.id, 'a closed bug needs a green test that covers it, or noTest with the reason');
  }
  if (on('settings') && !list(model.settings).some((s) => s.secret) && !text(model.notes?.noSecrets)) say('model', 'there is no secret in "settings". If the app has none, write the reason in notes.noSecrets');
  for (const s of list(model.settings)) {
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(s.name ?? '')) say(s.id, 'name must be the name that the code reads, for example DATABASE_URL');
    if (typeof s.secret !== 'boolean') say(s.id, 'secret must be true or false');
    if (!text(s.purpose)) say(s.id, 'has no purpose');
    if (!list(s.usedBy).length) say(s.id, 'needs "usedBy": which parts read it?');
    expect(s.id, s.usedBy, 'parts');
    if (s.secret) for (const [key, what] of [['owner', 'who looks after it'], ['where', 'where it is stored'], ['readers', 'who can read it'], ['rotate', 'how to change it with no downtime']]) if (!text(s[key])) say(s.id, `needs "${key}": ${what}`);
    if ('value' in s || SECRET_VALUE.test(JSON.stringify(s))) say(s.id, 'looks like it holds a secret value. Remove it, and change that secret now');
  }
  if (on('tests')) {
    const green = new Set(list(model.tests).filter((t) => t.status === 'green').flatMap((t) => list(t.covers)));
    for (const r of list(model.requirements)) if (isMust(r) && !green.has(r.id)) say(r.id, 'this must-have has no green test');
    for (const t of list(model.threats)) if (t.severity === 'high' && !green.has(t.id)) say(t.id, 'this high threat has no green test');
  }
  return errors;
}

// Version 3: what happens inside a part, a call, a button and an attack. What is written must be right, and new runs must write it.
function checkInside(model, { items, typeIs, say, expect, on, tables, v }) {
  const fresh = v >= 3;
  const oneOf = (id, key, value, all) => { if (value !== undefined && !Object.hasOwn(all, value)) say(id, `${key} must be one of ${Object.keys(all).join(', ')}`); };
  const isPart = (id, key, value, kinds) => { if (typeIs(value, 'parts') && !kinds.includes(items.get(value).raw.kind)) say(id, `${key} "${value}" must be a part of kind ${kinds.join(' or ')}`); else if (items.has(value) && !typeIs(value, 'parts')) say(id, `${key} "${value}" must be a system part`); };
  for (const t of tables.values()) {
    oneOf(t.id, 'store', t.store, STORES);
    if (fresh && !text(t.store)) say(t.id, `needs "store": ${Object.keys(STORES).join(', ')}`);
    if (t.onDelete !== undefined && !/^(soft|hard|anonymize|never)\b/.test(t.onDelete)) say(t.id, '"onDelete" starts with soft, hard, anonymize or never, then how long and why');
    const open = ['document', 'key-value'].includes(t.store);
    if (open && !list(t.reads).length) say(t.id, 'needs "reads": what the app reads from it in one go, and with which key or index');
    for (const f of flatFields(t.fields)) {
      if (open && isList(f) && !(Number.isInteger(f.max) && f.max > 0) && !notNeeded(f.max)) say(t.id, `${f.path} is a list without a limit. Write "max", or move it to its own ${STORES[t.store].one.toLowerCase()}`);
      if (f.copyOf) {
        const [table, field] = pointsTo(f.copyOf);
        if (!fieldOf(tables.get(table), field)) say(t.id, `${f.path} is a copy of ${f.copyOf}, which does not exist`);
        if (!text(f.note)) say(t.id, `${f.path} is a copy: write in "note" how it changes when ${f.copyOf} changes, or that it must not change`);
      }
    }
  }
  const serves = new Set(list(model.endpoints).map((e) => e.part));
  for (const p of list(model.parts)) {
    if (p.kind === 'store') {
      oneOf(p.id, 'type', p.type, STORES);
      if (fresh && !text(p.type)) say(p.id, `needs "type": ${Object.keys(STORES).join(', ')}`);
      if (fresh && !text(p.backup)) say(p.id, 'needs "backup": how often, how long it is kept, and when a restore was tried, or "n/a: reason"');
      expect(p.id, p.holds, 'tables');
    }
    // Version 4: what stays in the browser or on the device.
    const browser = p.kind === 'browser';
    if (v >= 4 && p.kind === 'app' && p.runs?.on === 'device' && !p.keeps && !list(model.parts).some((b) => b.kind === 'browser' && list(b.connects).some((c) => c.to === p.id))) say(p.id, 'runs on the device of the user. A web app needs a part of kind "browser" that connects to it. Any other app needs "keeps": what stays on the device, or "n/a: reason"');
    if (browser && !p.keeps) say(p.id, 'needs "keeps": what is stored in the browser, or "n/a: reason"');
    if (p.keeps !== undefined && !notNeeded(p.keeps)) {
      const places = Object.keys(KEEPS).filter((k) => Boolean(KEEPS[k].browser) === browser);
      if (!list(p.keeps).length) say(p.id, '"keeps" is a list, or "n/a: reason"');
      for (const k of list(p.keeps)) {
        if (!places.includes(k?.in)) say(p.id, `each thing in "keeps" needs "in": ${places.join(', ')}`);
        if (!text(k?.name) || !text(k?.what) || !text(k?.until)) say(p.id, 'each thing in "keeps" needs name, what it is for, and until when it stays');
        else if (k.in === 'cookie' && !text(k.rule)) say(p.id, `the cookie "${k.name}" needs "rule": for example "HttpOnly, Secure, SameSite=Lax"`);
      }
    }
    const seen = new Set();
    for (const l of list(p.layers)) {
      if (!text(l?.id) || !text(l?.title) || !text(l?.does) || !Object.hasOwn(LAYERS, l?.kind ?? '')) say(p.id, `each layer needs id, title, does, and kind (${Object.keys(LAYERS).join(', ')})`);
      else if (seen.has(l.id)) say(p.id, `layer "${l.id}" is there twice`);
      seen.add(l?.id);
    }
    if (serves.has(p.id)) {
      const gone = ['controller', 'service', 'repository'].filter((k) => !list(p.layers).some((l) => l.kind === k));
      if (gone.length && !text(p.fewerLayers)) say(p.id, `answers calls, but has no ${gone.join(', ')} in "layers". Add it, or write in "fewerLayers" why this app does not need it`);
    }
    const r = p.runs;
    if (fresh && ['app', 'job', 'store'].includes(p.kind) && !r) say(p.id, `needs "runs": {"on": ${Object.keys(RUNS).join(', ')}}`);
    if (!r) continue;
    if (!Object.hasOwn(RUNS, r.on ?? '')) say(p.id, `runs.on must be one of ${Object.keys(RUNS).join(', ')}`);
    const need = { docker: ['health'], compose: ['health'], kubernetes: ['copies', 'memory', 'cpu', 'health', 'update'], serverless: ['limits'] }[r.on] ?? [];
    for (const k of need) if (!text(r[k]) && !(Number.isInteger(r[k]) && r[k] > 0)) say(p.id, `runs on ${RUNS[r.on]} and needs runs.${k}: ${{ health: 'how we see that it works', copies: 'how many', memory: 'what it asks for, and its limit', cpu: 'what it asks for, and its limit', update: 'how a new version comes in, and how to go back', limits: 'the longest time and the memory of one call' }[k]}`);
  }
  const dto = (id, key, value) => {
    if (value === undefined || notNeeded(value)) return;
    if (!text(value?.name) || !list(value?.fields).length || flatFields(value.fields).some((f) => !text(f.name) || !text(f.type))) say(id, `"${key}" needs a name and fields, each with name and type, or "n/a: reason"`);
  };
  const pressed = new Set(list(model.screens).flatMap((s) => list(s.actions).map((a) => a.calls)));
  for (const e of list(model.endpoints)) {
    oneOf(e.id, 'style', e.style, STYLES);
    if (fresh) for (const [key, what] of [['part', 'the program that answers it'], ['takes', 'what comes in (the DTO), or "n/a: nothing"'], ['gives', 'what goes out (the DTO), or "n/a: nothing"']]) if (!e[key]) say(e.id, `needs "${key}": ${what}`);
    isPart(e.id, 'part', e.part, ['app', 'job', 'outside']);
    for (const u of list(e.usedBy)) if (items.has(u) && !typeIs(u, 'parts') && !typeIs(u, 'actors')) say(e.id, `usedBy "${u}" must be a system part or an actor`);
    dto(e.id, 'takes', e.takes); dto(e.id, 'gives', e.gives);
    for (const [key, what] of Object.entries(STYLES[e.style]?.asks ?? {})) if (!text(e[key])) say(e.id, `is ${STYLES[e.style].name} and needs "${key}": ${what}`);
    const layers = list(items.get(e.part)?.raw.layers).map((l) => l.id);
    for (const l of Object.keys(e.through ?? {})) if (!layers.includes(l)) say(e.id, `goes through "${l}", which is not a layer of ${e.part}`);
    if (fresh && on('screens') && !pressed.has(e.id) && !list(e.usedBy).length) say(e.id, 'nobody uses this call. Add it to the "actions" of a screen, or write in "usedBy" which job or other system calls it');
  }
  for (const s of list(model.screens)) {
    if (fresh && !text(s.part)) say(s.id, 'needs "part": the program that shows it');
    isPart(s.id, 'part', s.part, ['app']);
    if (fresh && !Array.isArray(s.actions)) say(s.id, 'needs "actions": what the user can press, and what each one calls');
    for (const a of list(s.actions)) {
      if (!text(a?.on) || !text(a?.then)) { say(s.id, 'each action needs "on" (the text of the button) and "then" (what the user sees next)'); continue; }
      if (!a.calls) continue;
      if (items.has(a.calls) && !typeIs(a.calls, 'endpoints')) say(s.id, `"${a.on}" calls "${a.calls}", which is not an endpoint`);
      const takes = list(items.get(a.calls)?.raw.takes?.fields).map((f) => f.name);
      const missing = takes.filter((f) => !text(a.sends?.[f]));
      if (fresh && !a.load && missing.length) say(s.id, `"${a.on}" needs "sends" for ${missing.join(', ')}: the label of the input on the screen, or "n/a: where the value comes from"`);
      for (const f of Object.keys(a.sends ?? {})) if (!takes.includes(f)) say(s.id, `"${a.on}" sends "${f}", which ${a.calls} does not take`);
      if (!text(a.fails)) say(s.id, `"${a.on}" makes a call and needs "fails": what the user sees when it fails`);
    }
  }
  for (const t of list(model.threats)) {
    const steps = list(t.steps);
    if (fresh && t.severity === 'high' && !steps.length) say(t.id, 'is a high threat and needs "steps": what the attacker does, one after the other');
    if (!steps.length) continue;
    for (const s of steps) {
      if (!text(s?.from) || !text(s?.to) || !text(s?.text)) { say(t.id, 'each step of an attack needs from, to and text'); continue; }
      for (const end of [s.from, s.to]) if (end !== ATTACKER && items.has(end) && !typeIs(end, 'actors') && !typeIs(end, 'parts')) say(t.id, `"${end}" must be "${ATTACKER}", an actor or a system part`);
    }
    if (!text(t.without)) say(t.id, 'needs "without": what happens if the defence is not there');
    const at = steps[(t.stop?.step ?? 0) - 1];
    if (!at) say(t.id, `needs "stop": {"step": 1 to ${steps.length}}, the step where the defence blocks it`);
    else if (t.stop.layer && !list(items.get(at.to)?.raw.layers).some((l) => l.id === t.stop.layer)) say(t.id, `is stopped in "${t.stop.layer}", which is not a layer of ${at.to}`);
    if (SECRET_VALUE.test(JSON.stringify(steps))) say(t.id, 'looks like it holds a secret value. Use an example value');
  }
}

// A person who uses the app through a browser is connected to the app.
const linked = (parts, a, b) => list(parts.get(a)?.connects).some((c) => c.to === b || (parts.get(c.to)?.kind === 'browser' && c.to !== a && list(parts.get(c.to).connects).some((d) => d.to === b)));
// Sequence diagrams: who sends what to whom, in order, and what happens when it fails.
function checkFlows(model, { items, typeIs, say, on }) {
  const parts = new Map(list(model.parts).map((p) => [p.id, p]));
  const cases = new Map(list(model.usecases).map((u) => [u.id, u]));
  const arrows = (flow, steps) => {
    for (const s of list(steps)) {
      if (!text(s?.from) || !text(s?.to) || !text(s?.text)) { say(flow, 'each step needs from, to and text'); continue; }
      for (const end of [s.from, s.to]) if (items.has(end) && !typeIs(end, 'actors') && !typeIs(end, 'parts')) say(flow, `"${end}" must be an actor or a system part`);
      if (s.from !== s.to && parts.has(s.from) && parts.has(s.to) && !linked(parts, s.from, s.to) && !linked(parts, s.to, s.from)) say(flow, `"${s.from}" and "${s.to}" are not connected in the system parts`);
    }
  };
  for (const f of list(model.flows)) {
    if (!typeIs(f.usecase, 'usecases')) say(f.id, 'usecase is missing or is not a use case');
    const main = list(f.steps).length;
    if (main < 2) say(f.id, 'needs at least 2 steps');
    arrows(f.id, f.steps);
    const fails = new Set(list(cases.get(f.usecase)?.failures).map((x) => x.id));
    const seen = new Set();
    for (const p of list(f.paths)) {
      if (!text(p?.id) || !text(p?.title) || !list(p?.steps).length) { say(f.id, 'each path needs id, title and steps'); continue; }
      if (seen.has(p.id)) say(f.id, `path "${p.id}" is there twice`);
      seen.add(p.id);
      if (/^\d+[a-z]$/.test(p.id) && cases.has(f.usecase) && !fails.has(p.id)) say(f.id, `path "${p.id}" is not a failure of ${f.usecase}`);
      if (!Number.isInteger(p.after) || p.after < 1 || p.after > main) say(f.id, `path "${p.id}" needs "after": the number of a step, 1 to ${main}`);
      arrows(f.id, p.steps);
    }
  }
  if (!on('flows')) return;
  const must = new Set(list(model.requirements).filter(isMust).map((r) => r.id));
  const drawn = new Set(list(model.flows).map((f) => f.usecase));
  for (const u of cases.values()) if (list(u.reqs).some((r) => must.has(r)) && !drawn.has(u.id) && !text(u.noFlow)) say(u.id, 'no sequence shows this use case. Add one, or write noFlow with the reason');
}
const APP_POLICIES = { privacy: 'Privacy policy', terms: 'Terms of use', cookies: 'Cookies', delete: 'Delete your account and data', support: 'Support and contact' };
const webUrl = (v) => text(v) && /^https?:\/\/\S+$/.test(v);
// Rules of the app (public pages), of the services it uses, and inside the project.
function checkPolicies(model, { say, on }) {
  for (const p of list(model.policies)) {
    if (!['app', 'service', 'rule'].includes(p.kind)) say(p.id, 'kind must be app, service or rule');
    if (p.url !== undefined && p.url !== '' && !webUrl(p.url)) say(p.id, 'url must start with http:// or https://');
    if (p.kind === 'app') {
      if (!Object.hasOwn(APP_POLICIES, p.topic ?? '')) say(p.id, `topic must be one of ${Object.keys(APP_POLICIES).join(', ')}`);
      if (!['missing', 'draft', 'ready'].includes(p.status)) say(p.id, 'status must be missing, draft or ready');
    }
    if (p.kind === 'rule' && (!list(p.covers).length || (!text(p.url) && !text(p.note)))) say(p.id, 'a rule needs "covers", and a url or a note');
  }
  if (!on('policies')) return;
  for (const [topic, title] of Object.entries(APP_POLICIES)) {
    const done = list(model.policies).some((p) => p.kind === 'app' && p.topic === topic && p.status === 'ready' && /^https:\/\//.test(p.url ?? ''));
    if (!done && !notNeeded(model.notes?.policies?.[topic])) say('model', `"${title}" is not ready (${topic}): add a policy with status ready and an https url, or write notes.policies.${topic} = "n/a: reason"`);
  }
}

// ---------- what changed between two versions of the model ----------
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
// Steps of a sequence have no id, and two may go from and to the same places: they are compared whole.
const keyOf = (v) => (!isObject(v) || (v.from && v.text !== undefined) ? undefined : v.id ?? v.name ?? v.code ?? (v.from && `${v.from} to ${v.to}`) ?? v.to);
function changesIn(path, a, b) {
  if (same(a, b)) return [];
  if (Array.isArray(a) && Array.isArray(b)) {
    const keys = [...a, ...b].map(keyOf);
    const unique = (l) => new Set(l.map(keyOf)).size === l.length;
    if (keys.every((k) => k !== undefined) && unique(a) && unique(b)) return [...new Set(keys)].flatMap((k) => changesIn(`${path}: ${k}`, a.find((x) => keyOf(x) === k), b.find((x) => keyOf(x) === k)));
    const [gone, extra] = [a.filter((x) => !b.some((y) => same(x, y))), b.filter((x) => !a.some((y) => same(x, y)))];
    return [{ path, before: gone.length + extra.length ? gone : a, after: gone.length + extra.length ? extra : b }];
  }
  if (isObject(a) && isObject(b)) return [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap((k) => changesIn(path ? `${path}, ${k}` : k, a[k], b[k]));
  return [{ path, before: a, after: b }];
}
// progress: only the status moved (a test got green, a slice was merged). The logic of the app is the same.
export function diffModels(before, after) {
  const [old, now] = [itemsOf(before), itemsOf(after)];
  return [...new Set([...old.keys(), ...now.keys()])].flatMap((id) => {
    const [a, b] = [old.get(id), now.get(id)];
    if (a && b && same(a.raw, b.raw)) return [];
    const { type, title } = b ?? a;
    const fields = a && b ? changesIn('', a.raw, b.raw) : [];
    const progress = Boolean(a && b) && ['tests', 'slices', 'issues'].includes(type) && fields.every((f) => ['status', 'file'].includes(f.path));
    return [{ id, type, title, state: !a ? 'added' : !b ? 'removed' : 'changed', fields, progress }];
  });
}

// What often makes data slow or hard to remove. Not an error: there can be a good reason, and then the review says it.
export function dataHints(model) {
  const out = [];
  for (const p of list(model.parts)) for (const k of list(p.keeps)) if (['local', 'session', 'indexeddb'].includes(k?.in) && /token|password|sign-?in|secret|jwt/i.test(`${k.name} ${k.what}`)) out.push(`${p.id} keeps "${k.name}" in ${KEEPS[k.in].name}: every script on the page can read it. Use an HttpOnly cookie for a sign-in`);
  for (const t of list(model.tables)) {
    const store = t.store ?? 'sql';
    if (!['sql', 'document'].includes(store)) continue;
    // The first field of each index: "name_idx (field, ...)", or in MongoDB "field_1_other_-1".
    const starts = (name) => list(t.indexes).some((i) => { const at = String(i).indexOf('('); return at < 0 ? String(i).toLowerCase().includes(name.toLowerCase()) : String(i).slice(at + 1).replace(/^\s*(lower\()?["`]?/i, '').toLowerCase().startsWith(name.toLowerCase()); });
    const keys = flatFields(t.fields).filter((f) => f.pk);
    for (const f of flatFields(t.fields)) if (f.ref && !f.unique && keys[0]?.path !== f.path && !starts(f.path)) out.push(`${t.id}.${f.path} points to ${f.ref}, but no index starts with it: joins and deletes read everything`);
    if (!text(t.onDelete)) out.push(`${t.id} has no "onDelete": soft, hard, anonymize or never, how long and why`);
    if (/^soft\b/.test(t.onDelete ?? '')) {
      if (!flatFields(t.fields).some((f) => /^deleted/i.test(f.name))) out.push(`${t.id} is soft deleted, but has no field "deleted_at"`);
      if (flatFields(t.fields).some((f) => f.unique && !f.pk) && !list(t.indexes).some((i) => /deleted/i.test(i))) out.push(`${t.id} is soft deleted and has a unique field: make it unique only for rows that are not deleted`);
    }
  }
  return out;
}
