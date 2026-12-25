// Tokens and money: the link in the top bar and the tab Usage on the page Tools.
// It asks the server on its own, less often than the page asks for the state.
import { esc } from '/ui/text.mjs';
import { ROLES, block, call, empty, plural, table, token } from '/ui/store.mjs';

let data = null;
let last = '';
let failed = '';
let typed = null; // the limit while it is not saved

const money = (n) => `$${n > 0 && n < 0.01 ? '0.01' : n.toFixed(2)}`;
const short = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${(n / 1e3).toFixed(1)}k` : String(n));
const all = (s) => s.input + s.write + s.read + s.output;
const price = (s) => (s.unknown && !s.usd ? 'price not known' : `${s.lower ? 'at least ' : ''}${money(s.usd)}${s.unknown ? ', part has no known price' : ''}`);
const kinds = (s) => `${short(s.input)} new input, ${short(s.write)} cache write, ${short(s.read)} cache read, ${short(s.output)} output`;
// 0: fine, 1: near (80%), 2: reached
const level = () => (!data.limit ? 0 : data.today.usd >= data.limit ? 2 : data.today.usd >= data.limit * 0.8 ? 1 : 0);

export function usageLink() {
  if (!data) return '';
  const s = data.today;
  const over = level();
  const words = ['', '<span class="us-more">,</span> near<span class="us-more"> limit</span>', '<span class="us-more">,</span> over<span class="us-more"> limit</span>'][over];
  const text = s.unknown && !s.usd ? `${short(all(s))}<span class="us-more"> tokens</span>` : money(s.usd);
  return `<a class="us-link us-${over}" href="#/tools/usage" title="${esc(`Today: ${kinds(s)}. ${price(s)}.`)}">${text}<span class="us-more"> today</span>${words}</a>`;
}

const bar = (part, cls = '') => `<span class="us-bar ${cls}" aria-hidden="true"><span style="width:${Math.min(100, Math.max(0, part * 100))}%"></span></span>`;

function limitBlock() {
  const over = level();
  const now = data.limit ? `<p class="us-${over}">${money(data.today.usd)} of ${money(data.limit)} today, ${Math.floor((data.today.usd / data.limit) * 100)}%.${['', ' You are near your limit.', ' You reached your limit.'][over]}</p>${bar(data.today.usd / data.limit, `us-${over}`)}` : '<p class="quiet">No limit yet.</p>';
  return `${now}<form class="us-form" data-us-form novalidate><label>Daily limit in dollars <input type="number" min="0" step="any" inputmode="decimal" data-us-limit value="${esc(typed ?? data.limit ?? '')}"></label><button class="button" type="submit">Save limit</button></form><p class="form-error" role="alert">${esc(failed)}</p><p class="quiet">It only warns. It stops nothing. Leave the field empty for no limit.</p>`;
}

// time() of the other pages only words the past, and a reset is ahead.
const clock = (ms) => esc(new Date(ms).toLocaleString('en', { weekday: 'short', hour: '2-digit', minute: '2-digit' }));

function planBlock() {
  const l = data.limits;
  if (!l) {
    const text = JSON.stringify({ statusLine: { type: 'command', command: `node "${data.statusline}"` } }, null, 2);
    return `<p>To see them here, add this to <code>~/.claude/settings.json</code>. If you have a status line already, put your command in quotes after the path, inside the same command.</p><pre class="us-pre" tabindex="0">${esc(text)}</pre><p class="quiet">Only Pro and Max plans send these numbers, after the first answer of a session.</p>`;
  }
  const one = (name, w) => {
    if (!w) return `<li><b>${name}</b><span class="quiet">No number yet</span></li>`;
    if (Date.now() >= w.resets) return `<li><b>${name}</b><span class="quiet">Unknown now. The window started again at ${clock(w.resets)}.</span></li>`;
    return `<li><b>${name}</b><span>${Math.round(w.used)}% used, resets ${clock(w.resets)}</span>${bar(w.used / 100, w.used >= 100 ? 'us-2' : w.used >= 80 ? 'us-1' : '')}</li>`;
  };
  const min = Math.max(0, Math.round((Date.now() - l.at) / 60_000));
  const age = min < 1 ? 'less than 1 minute' : min < 120 ? plural(min, 'minute') : min < 2880 ? plural(Math.round(min / 60), 'hour') : plural(Math.round(min / 1440), 'day');
  return `<ul class="us-plan">${one('5 hours', l.fiveHour)}${one('7 days', l.sevenDay)}</ul><p class="quiet">These numbers are ${age} old.</p>`;
}

export function usageTab() {
  if (!data) return empty(esc(failed) || 'Counting the tokens.');
  const top = Math.max(...data.days.map((d) => d.usd), 0.01);
  const day = (d) => `<li><span>${esc(new Date(`${d.day}T12:00`).toLocaleDateString('en', { month: 'short', day: 'numeric' }))}</span>${bar(d.usd / top)}<span class="quiet">${all(d) ? `${price(d)}, ${short(all(d))} tokens` : 'nothing'}</span></li>`;
  const rows = (list, name) => table([name, 'Cost', 'New input', 'Cache write', 'Cache read', 'Output'], list.map((s) => [esc(s.name === 'ROUTE' ? 'Router' : ROLES[s.name] ?? s.name), price(s), short(s.input), short(s.write), short(s.read), short(s.output)]));
  const none = data.counted ? '' : `<div class="notice" role="status">${data.files ? 'No token numbers of the last 14 days could be read. Claude Code may have changed its file format.' : 'No session files of this project were found.'}</div>`;
  return `${none}<p>This is what the tokens cost at API prices. With a Pro or Max plan you do not pay this per token.</p>
${block('Today', `<p class="us-big">${price(data.today)}</p><p class="quiet">${kinds(data.today)}</p>`)}
${block('Your daily limit', limitBlock())}${block('Plan limits', planBlock())}
${block('Last 14 days', `<ol class="us-days">${data.days.map(day).join('')}</ol>`)}
${data.roles.length ? block('By role, last 14 days', rows(data.roles, 'Role')) + block('By model, last 14 days', rows(data.models, 'Model')) : ''}
<p class="quiet">An estimate, with the prices of ${esc(data.prices.date)} from <a href="${esc(data.prices.source)}" target="_blank" rel="noreferrer">the price page</a>.</p>`;
}

export function startUsage(root, changed) {
  const load = async () => {
    const res = await fetch('/usage', { headers: { 'x-factory-token': token } }).catch(() => null);
    const next = await res?.json().catch(() => null);
    if (!res?.ok || !next?.today) return;
    // The minute is part of it, so the age of the plan limits stays right.
    const key = JSON.stringify(next) + Math.floor(Date.now() / 60_000);
    if (key === last) return;
    last = key; data = next; changed();
  };
  root.addEventListener('input', (e) => { if (e.target.matches('[data-us-limit]')) typed = e.target.value; });
  root.addEventListener('submit', async (e) => {
    if (!e.target.matches('[data-us-form]')) return;
    e.preventDefault();
    const field = e.target.querySelector('[data-us-limit]');
    const value = field.validity.badInput ? 'no' : field.value === '' ? '' : Number(field.value);
    failed = (await call('/limit', { limit: value })).error ?? '';
    if (!failed) typed = null;
    document.activeElement?.blur();
    last = '';
    await load();
  });
  const loop = async () => { if (!document.hidden || !data) await load(); setTimeout(loop, 10_000); };
  loop();
}
