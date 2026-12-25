// Known holes (CVE) in the libraries, languages and tools, on the Threats page.
import { esc } from '/ui/text.mjs';
import { S, block, call, fold, list, plural, table, time } from '/ui/store.mjs';
import { give } from '/ui/tools.mjs';

let busy = false; let error = '';
const LEVEL = { critical: 'Very high', high: 'High', medium: 'Medium', low: 'Low', unknown: 'Not rated' };
const KIND = { library: 'Library', language: 'Language', tool: 'Tool' };
const pill = (l) => `<span class="pill ${['critical', 'high'].includes(l) ? 'risk-high' : l === 'medium' ? 'cv-medium' : 'risk-low'}">${LEVEL[l] ?? LEVEL.unknown}</span>`;
const link = (h) => `<a href="${/^CVE-[\d-]+$/.test(h.id) ? `https://nvd.nist.gov/vuln/detail/${h.id}` : `https://osv.dev/vulnerability/${encodeURIComponent(h.source)}`}" target="_blank" rel="noopener noreferrer">${esc(h.id)}</a>`;
// The version that closes all holes of one thing. Empty when one hole has no fix.
const newer = (a, b) => a.localeCompare(b, 'en', { numeric: true });
export const target = (holes) => (holes.every((h) => h.fixed) ? holes.map((h) => h.fixed).sort(newer).at(-1) : '');

const holes = (x) => { const row = (h) => `<li>${pill(h.level)} ${link(h)} <span>${esc(h.title)}</span></li>`; const all = list(x.holes); return `<ul class="cv-holes">${all.slice(0, 3).map(row).join('')}</ul>${all.length > 3 ? `<details><summary>${all.length - 3} more</summary><ul class="cv-holes">${all.slice(3).map(row).join('')}</ul></details>` : ''}`; };
function item(x) {
  const to = list(x.holes).length ? target(x.holes) : '';
  const end = x.ended ? `<p class="missing">Gets no security fixes${x.until ? ` since ${esc(x.until)}` : ''}.</p>` : '';
  const todo = x.ended ? 'Move to a version that still gets security fixes' : to ? `Update to <b>${esc(to)}</b> or newer` : list(x.holes).length ? `${x.holes.some((h) => h.fixed) ? 'Some holes have no known fix' : 'No fixed version is known'}` : '';
  return [`<b>${esc(x.name)}</b> ${esc(x.version)}<div class="quiet">${KIND[x.kind]}, ${esc(x.from)}</div>`, `${end}${holes(x)}`, `${todo}${todo || end ? `<div>${give(`Fix the known holes in ${x.name} ${x.version}${x.ended ? ': move to a version that still gets security fixes' : to ? `: update to ${to} or newer` : ''}. Run the tests, then run the CVE check again.`, 'Ask Claude to fix it')}</div>` : ''}`];
}

export const cveBlock = () => `<div id="cve">${inside()}</div>`;
function inside() {
  const data = S.view.cves;
  const button = `<button type="button" class="button" data-cve ${busy ? 'disabled' : ''}>${busy ? 'Checking. This can take a minute' : data ? 'Check again' : 'Check now'}</button>`;
  const sends = '<p class="quiet">The check sends only the names and versions of your public libraries, languages and tools to osv.dev, nvd.nist.gov and endoflife.date.</p>';
  let body = `<p>Not checked yet. Known holes have a public number (CVE), so attackers can read about them too.</p>${sends}`;
  if (data) {
    const tools = list(data.tools); const total = Number(data.libraries) || 0;
    const bad = [...tools.filter((t) => list(t.holes).length || t.ended), ...list(data.bad)];
    const open = tools.filter((t) => t.why);
    const good = tools.filter((t) => !t.why && !list(t.holes).length && !t.ended);
    const nothing = !total && !tools.length;
    const clean = [total ? `${plural(total - list(data.bad).length, 'library', 'libraries')} of ${total}` : '', ...good.map((t) => `${esc(t.name)} ${esc(t.version)}`)].filter(Boolean);
    body = `<p class="quiet">Checked ${time(data.at)}. New holes are found every day, so check again before each release.</p>
${bad.length ? table(['What', 'Known holes', 'What to do'], bad.map(item), 'matrix cv') : ''}
${nothing ? '<p>Nothing to check was found: no lock file, and no language or tool in the plan.</p>' : clean.length ? `<p class="cv-good"><b>No known holes in:</b> ${clean.join(', ')}</p>` : ''}
${open.length || list(data.notes).length ? fold('p-cve-open', 'Not checked, and why', String(open.length + list(data.notes).length), `<ul>${open.map((t) => `<li><b>${esc(t.name)} ${esc(t.version)}</b> <span class="quiet">${esc(t.from)}</span><br>${esc(t.why)}</li>`).join('')}${list(data.notes).map((n) => `<li>${esc(n)}</li>`).join('')}</ul>`, { warn: true }) : ''}${sends}`;
  }
  return block('Known holes in libraries, languages and tools (CVE)', `<p class="form-error" role="alert">${esc(error)}</p>${body}`, button);
}

const redraw = () => { const box = document.querySelector('#cve'); if (box) box.innerHTML = inside(); };
export function startCve(root, refresh) {
  root.addEventListener('click', async (e) => {
    if (busy || !e.target.closest('[data-cve]')) return;
    busy = true; error = '';
    redraw();
    const answer = await call('/cves', {});
    busy = false; error = answer.error ?? '';
    await refresh();
    redraw();
    root.querySelector('[data-cve]')?.focus({ preventScroll: true });
  });
}
