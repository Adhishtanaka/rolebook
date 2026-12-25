// Policies: what the app must publish, the rules of the services it uses, and the rules of the project.
import { prompt } from '/ui/ask.mjs';
import { esc } from '/ui/text.mjs';
import { S, block, fileLink, list, page, refs, say, time } from '/ui/store.mjs';
import { give } from '/ui/tools.mjs';

const TOPICS = { privacy: 'Privacy policy', terms: 'Terms of use', cookies: 'Cookie rules', delete: 'Delete my account and data', support: 'Support and contact' };
const WORD = { ready: 'Ready', draft: 'Draft', missing: 'Missing', none: 'Not needed' };

const web = (url) => /^https?:\/\//i.test(url ?? '');
function outside(url, title) {
  if (!web(url)) return '';
  let host = '';
  try { host = new URL(url).host; } catch { return ''; }
  return `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(title)}</a> <span class="quiet">${esc(host)}</span>`;
}
const note = (p) => (p.note ? `<p>${say(p.note)}</p>` : '');
const checked = (p) => (p.checked ? `<p class="quiet">Checked ${esc(p.checked)}</p>` : '');

function topic([id, title], rows) {
  const p = rows.find((x) => x.kind === 'app' && x.topic === id) ?? {};
  const none = String(S.view.model.notes?.policies?.[id] ?? '');
  const state = !p.id && none.startsWith('n/a') ? 'none' : p.status === 'ready' || p.status === 'draft' ? p.status : 'missing';
  const todo = state === 'none' ? '' : state === 'ready' && /^https:\/\//i.test(p.url ?? '') ? '' : state === 'ready' ? 'Add the public https link.' : state === 'draft' ? 'Read the draft, publish it on a public https page, and add the link.' : 'Write the text, publish it on a public https page, and add the link.';
  return `<li class="po-${state}"><div class="po-head"><h3>${title}</h3><span class="pill">${WORD[state]}</span></div>
${state === 'none' ? `<p class="quiet">${say(none.replace(/^n\/a:?\s*/, ''))}</p>` : ''}${p.url ? `<p>${outside(p.url, 'Open the page')}</p>` : ''}${p.file ? `<p>Draft: ${fileLink(p.file)}</p>` : ''}${note(p)}${todo ? `<p class="po-todo"><b>Before launch:</b> ${todo}</p>` : ''}${checked(p)}
${todo ? `<p>${give(`Write a draft for the page "${title}" of this app in docs/legal/${id}.md. Ask me what you do not know. Mark it as a draft in the model.`, 'Ask Claude to write a draft')}</p>` : ''}</li>`;
}

// Everything the project is made with: its parts, the command tools it ran, and what it is built for.
function used() {
  const { model, commands, kinds, github } = S.view;
  const personal = list(model.tables).some((t) => list(t.fields).some((f) => f.personal));
  return [...list(model.parts).flatMap((p) => [p.tech, p.title]), ...list(commands).flatMap((c) => list(c.tools)), ...list(kinds), github ? 'github' : '', personal ? 'personal-data' : ''].filter(Boolean).join(' | ').toLowerCase();
}
const hasWord = (text, word) => new RegExp(`(^|[^a-z0-9])${word.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^a-z0-9])`).test(text);

function services(rows) {
  const own = rows.filter((p) => p.kind === 'service').map((p) => `<li><h3>${esc(p.title)}</h3><p>${outside(p.url, 'Open the rules')}</p>${note(p)}${checked(p)}</li>`);
  if (!S.process) return `<p class="quiet">Loading.</p>`;
  const text = used();
  const known = list(S.process.services).filter((s) => list(s.match).some((w) => hasWord(text, w))).map((s) => `<li><h3>${esc(s.name)}</h3><ul>${list(s.links).map((l) => `<li>${outside(l.url, l.title)}</li>`).join('')}</ul></li>`);
  const all = [...known, ...own];
  return all.length ? `<p class="quiet">Official pages of the services that this project uses. Read them before launch: they change.</p><ul class="po-grid">${all.join('')}</ul>` : '<p class="quiet">No known service yet. They appear when the system parts are decided.</p>';
}

function projectRules(rows) {
  const all = rows.filter((p) => p.kind === 'rule');
  return all.length ? `<ul class="po-list">${all.map((p) => `<li><h3>${esc(p.title)}</h3>${note(p)}${p.url ? `<p>${outside(p.url, 'Open the rule')}</p>` : ''}${p.file ? `<p>${fileLink(p.file)}</p>` : ''}${refs(p.covers)}</li>`).join('')}</ul>` : '<p class="quiet">No project rule is written down yet.</p>';
}

export function policiesPage() {
  const rows = list(S.view.model.policies);
  return page('Policies', 'What your app must publish, the rules of the services you use, and the rules inside this project.',
    '<p class="notice">Drafts by Claude are not legal advice. Ask a lawyer before you launch.</p>'
    + block('My app', `<ul class="po-grid">${Object.entries(TOPICS).map((t) => topic(t, rows)).join('')}</ul>`)
    + block('Services', services(rows))
    + block('Project rules', projectRules(rows), prompt('any', 'Ask Claude to add a rule')));
}
