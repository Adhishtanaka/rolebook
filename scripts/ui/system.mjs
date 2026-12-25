// What is inside a part, a call or a screen. Their own pages (#/item/...) show it.
import { designs } from '/ui/design.mjs';
import { KEEPS, LAYERS, RUNS, STORES, STYLES, callsOf, flatFields, heldBy, isList, wayOf } from '/ui/model.mjs';
import { SIZES, fileFor, frame, kindOf, source } from '/ui/screens.mjs';
import { esc } from '/ui/text.mjs';
import { S, block, fold, itemHref, list, ref, refs, say } from '/ui/store.mjs';

const model = (section) => list(S.view.model[section]);
const na = (v) => typeof v === 'string' && v.startsWith('n/a: ');
const told = (v, no = 'Not needed') => (na(v) ? `<span class="quiet">${no}: ${esc(v.slice(5))}</span>` : say(String(v)));
const has = (v) => v !== undefined && v !== null && v !== '';
const facts = (rows) => { const all = rows.filter(([, v]) => v); return all.length ? `<dl class="sy-facts">${all.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>` : ''; };
const ul = (all, show = (x) => say(String(x))) => (list(all).length ? `<ul class="plain">${all.map((x) => `<li>${show(x)}</li>`).join('')}</ul>` : '');
const verb = (e) => `<b class="v-${esc(e.method)}">${esc(e.method)}</b> ${esc(e.path)}`;
const callLink = (id) => { const e = S.items.get(id)?.raw; return e ? `<a class="sy-call" href="${itemHref(id)}">${verb(e)}</a>` : ref(id); };

// ---------- which screens and calls belong to a part ----------
const answers = (p) => model('endpoints').filter((e) => e.part === p.id);
// Older projects do not say which program shows a screen: it is the one app that people use, if there is only one.
function screensOf(p) {
  const front = model('parts').filter((a) => a.kind === 'app' && model('parts').some((x) => ['person', 'browser'].includes(x.kind) && list(x.connects).some((c) => c.to === a.id)));
  return model('screens').filter((s) => s.part === p.id || (!s.part && front.length === 1 && front[0] === p));
}

// ---------- screens: a small picture, and what each button does ----------
function screenBlock(s) {
  const kind = kindOf(s, S.view.kinds);
  const [, , w, h] = SIZES[kind][0];
  let n = 0;
  const letters = new Map(); // one input can be used by two buttons: it keeps its letter
  const sends = (a) => {
    const fields = list(S.items.get(a.calls)?.raw.takes?.fields);
    const rows = Object.entries(a.sends ?? {}).map(([to, from]) => {
      const f = fields.find((x) => x.name === to);
      const about = f ? `<small>${esc([f.type, f.rule].filter(Boolean).join(', '))}</small>` : '';
      if (na(from)) return `<li><span class="sy-num sy-auto" aria-hidden="true"></span><span class="quiet">${say(from.slice(5))}</span><span><code>${esc(to)}</code>${about}</span></li>`;
      if (!letters.has(from)) letters.set(from, String.fromCharCode(97 + letters.size % 26));
      return `<li data-sy-n="${letters.get(from)}" data-sy-on="${esc(from)}" data-sy-field><span class="sy-num sy-let" aria-hidden="true">${letters.get(from)}</span><span><b>${esc(from)}</b><small class="sy-miss" hidden>Not in this picture</small></span><span><code>${esc(to)}</code>${about}</span></li>`;
    }).join('');
    return rows && `<div class="sy-sends"><p><span></span><span>On the screen</span><span>Sent as</span></p><ul>${rows}</ul></div>`;
  };
  const acts = list(s.actions).map((a) => {
    const at = a.load ? 0 : ++n;
    return `<li ${at ? `data-sy-n="${at}" data-sy-on="${esc(a.on)}"` : ''}><span class="sy-num ${at ? '' : 'sy-auto'}" aria-hidden="true">${at || ''}</span><div><p class="sy-on"><b>${esc(a.on ?? 'The page opens')}</b>${a.calls ? callLink(a.calls) : '<span class="quiet">no call</span>'}</p>${sends(a)}
${a.then ? `<p>Then: ${say(a.then)}</p>` : ''}${a.fails ? `<p class="sy-fail">If it fails: ${say(a.fails)}</p>` : ''}<small class="sy-miss" hidden>Not in this picture</small></div></li>`;
  }).join('');
  const calls = list(s.actions).length ? '' : callsOf(s).map((id) => `<li>${callLink(id)}</li>`).join('');
  return `<article class="sy-screen" id="sy-${esc(s.id)}"><h3><a href="${itemHref(s.id)}">${esc(s.title)}</a> <span class="id">${esc(s.id)}</span></h3>
<div class="sy-pair"><div class="sy-shot ${designs().length ? '' : 'sy-gone'}"><div class="sy-pic" inert>${designs().length ? frame(kind, { w, h, k: 240 / w, attrs: `data-sy="${esc(s.id)}" data-w="${w}" data-h="${h}" tabindex="-1" title="Picture of ${esc(s.title)}"` }) : ''}</div><p class="sy-none">Not drawn yet</p><a class="quiet" href="#/screens/${encodeURIComponent(s.id)}">See it larger</a></div>
<div>${acts ? `<ol class="sy-acts">${acts}</ol>` : calls ? `<h4>It calls</h4><ul class="plain">${calls}</ul>` : '<p class="quiet">No button is written down yet.</p>'}</div></div></article>`;
}
export const screenActions = screenBlock;

// ---------- the way of a request ----------
const storeEnd = (stores) => (stores.length ? `<li class="sy-end"><small>${stores.length === 1 ? 'Store' : 'Stores'}</small>${stores.map(([p, names]) => `<p><a href="${itemHref(p.id)}"><b>${esc(p.title)}</b></a>${names ? `<span>${names}</span>` : ''}</p>`).join('')}</li>` : '');
const way = (layers, stores) => (layers.length ? `<ol class="sy-way">${layers.map((l) => `<li class="sy-l-${esc(l.kind)}"><small>${LAYERS[l.kind] ?? esc(l.kind)}</small><b>${esc(l.title)}</b><p>${say(l.does ?? '')}</p>${l.fails ? `<p class="sy-fail">Can stop here: ${say(String(l.fails))}</p>` : ''}</li>`).join('')}${storeEnd(stores)}</ol>` : '');
const storesOf = (p) => list(p.connects).map((c) => S.items.get(c.to)?.raw).filter((x) => x?.kind === 'store' && x.type !== 'logs');

// ---------- a part ----------
function calls(all) {
  const groups = [...new Set(all.map((e) => STYLES[e.style]?.name ?? ''))];
  return groups.map((g) => {
    const some = all.filter((e) => (STYLES[e.style]?.name ?? '') === g);
    return `${g ? `<h3 class="sy-group">${g} <span class="n">${some.length}</span></h3>` : ''}<ul class="sy-calls">${some.map((e) => `<li><a href="${itemHref(e.id)}"><span class="sy-call">${verb(e)}</span><span>${esc(e.title ?? '')}</span><small class="quiet">${esc(e.who ?? '')}</small></a></li>`).join('')}</ul>`;
  }).join('');
}
const READS = ['GET', 'QUERY'];
const WRITES = ['POST', 'PUT', 'PATCH', 'DELETE', 'MUTATION'];
function holds(p) {
  const stores = model('parts').filter((x) => x.kind === 'store');
  const held = !p.type && !p.holds && stores.length === 1 ? model('tables') : heldBy(S.view.model, p);
  return held.map((t) => {
    const by = model('endpoints').filter((e) => list(e.tables).includes(t.id));
    const who = (name, some) => (some.length ? [name, some.map((e) => callLink(e.id)).join(' ')] : ['', '']);
    return `<article class="sy-card"><h3><a href="${itemHref(t.id)}">${esc(t.title ?? t.id)}</a> <small class="quiet">${STORES[t.store ?? p.type]?.one ?? ''}</small></h3>${t.purpose ? `<p>${say(t.purpose)}</p>` : ''}
${facts([who('Read by', by.filter((e) => READS.includes(e.method))), who('Written by', by.filter((e) => WRITES.includes(e.method))), who('Used by', by.filter((e) => !READS.includes(e.method) && !WRITES.includes(e.method))), ['Read in one go', ul(t.reads)], ['Indexes', ul(t.indexes, (x) => `<code>${esc(x)}</code>`)]])}</article>`;
  }).join('');
}
// ---------- what stays in the browser or on the device ----------
export const placesOf = (p) => [...new Set(list(p.keeps).map((k) => KEEPS[k.in]?.name ?? String(k.in)))];
const keeps = (p) => (list(p.keeps).length ? `<div class="sy-cards">${placesOf(p).map((place) => `<article class="sy-card"><h3>${esc(place)}</h3><ul class="sy-keeps">${p.keeps.filter((k) => (KEEPS[k.in]?.name ?? String(k.in)) === place).map((k) => `<li><code>${esc(k.name)}</code><p>${say(String(k.what ?? ''))}</p><small>Until: ${say(String(k.until ?? ''))}</small>${k.rule ? `<small>Protected by: ${say(String(k.rule))}</small>` : ''}</li>`).join('')}</ul></article>`).join('')}</div>` : has(p.keeps) ? `<p>${told(p.keeps, 'Nothing')}</p>` : '');
const RUN = { copies: 'Copies', memory: 'Memory', cpu: 'CPU', limits: 'Limits', health: 'How we see it works', update: 'New version' };
function runs(p) {
  const rows = facts([['Where it runs', p.runs ? esc(RUNS[p.runs.on] ?? p.runs.on ?? '') : ''], ...Object.entries(RUN).map(([k, name]) => [name, has(p.runs?.[k]) ? told(p.runs[k]) : '']), ['Backup', p.backup ? told(p.backup, 'No backup') : '']]);
  return rows && `<div class="sy-runs">${rows}</div>`;
}
function talks(p, open) {
  const to = list(p.connects);
  const from = model('parts').flatMap((x) => list(x.connects).filter((c) => c.to === p.id).map((c) => [x, c]));
  const row = (id, c) => `<li>${ref(id)} <span class="quiet">${say(c.how ?? '')}</span>${c.ifDown ? `<p>If ${esc(S.items.get(c.to)?.title ?? c.to)} is down: ${say(c.ifDown)}</p>` : ''}</li>`;
  const list2 = (name, rows) => (rows.length ? `<div><h4>${name}</h4><ul class="sy-talk">${rows.join('')}</ul></div>` : '');
  return fold(`sy-talk-${p.id}`, 'Connections', `talks to ${to.length}, ${from.length} ${from.length === 1 ? 'talks' : 'talk'} to it`, to.length + from.length ? `<div class="sy-two">${list2('It talks to', to.map((c) => row(c.to, c)))}${list2('Talks to it', from.map(([x, c]) => row(x.id, c)))}</div>` : '', { open });
}
export function partBody(p) {
  const screens = screensOf(p);
  const own = answers(p);
  const layers = list(p.layers);
  const cards = p.kind === 'store' ? holds(p) : '';
  const main = `${screens.length ? block('Screens and buttons', `${screens.length > 1 ? `<p class="sy-jump">${screens.map((s) => `<button type="button" class="button small" data-jump="sy-${esc(s.id)}">${esc(s.title)}</button>`).join('')}</p>` : ''}${screens.map(screenBlock).join('')}`) : ''}
${block('The way of a request', way(layers, storesOf(p).map((x) => [x, ''])))}${p.fewerLayers ? `<p class="sy-why"><b>Why there are fewer layers</b> ${told(p.fewerLayers)}</p>` : ''}
${own.length ? block('Its calls', calls(own)) : ''}
${cards ? block('What it holds', `<div class="sy-cards">${cards}</div>`, '<a href="#/data">See the fields on the Data page</a>') : ''}`;
  const browsers = p.kind === 'app' ? model('parts').filter((b) => b.kind === 'browser' && list(b.connects).some((c) => c.to === p.id)) : [];
  const kept = keeps(p) + browsers.map((b) => `<p>It runs in ${ref(b.id)}</p>${keeps(b)}`).join('');
  return `${runs(p)}${kept ? block(p.kind === 'browser' || browsers.length ? 'Stored in the browser' : 'Stored on the device', kept) : ''}${main}${talks(p, true)}`;
}

// ---------- one call ----------
function dto(name, v) {
  if (!v) return '';
  const body = typeof v === 'string' ? `<p>${told(v, 'Nothing')}</p>` : `<p class="sy-dto">${esc(v.name ?? '')}</p><ul class="sy-fields">${flatFields(v.fields).map((f) => `<li style="--d:${f.path.split('.').length - 1}"><code>${esc(f.name)}</code><span>${esc(f.type)}${isList(f) && has(f.max) ? `, max ${esc(f.max)}` : ''}</span>${f.rule ? `<small>${told(f.rule)}</small>` : ''}</li>`).join('')}</ul>`;
  return `<article class="sy-card"><h3>${name}</h3>${body}</article>`;
}
// Which buttons and which parts make this call.
function users(e) {
  const buttons = model('screens').flatMap((s) => {
    const on = list(s.actions).filter((a) => a.calls === e.id);
    const name = `<a href="${s.part ? itemHref(s.part) : itemHref(s.id)}">${esc(s.title)}</a>`;
    if (!on.length) return list(s.endpoints).includes(e.id) && !list(s.actions).length ? [name] : [];
    return on.map((a) => `${name}: ${a.load ? esc(a.on ?? 'The page opens') : `button <b>${esc(a.on)}</b>`}`);
  });
  const rows = [...buttons, ...list(e.usedBy).map((id) => ref(id))];
  return rows.length ? `<ul class="plain">${rows.map((r) => `<li>${r}</li>`).join('')}</ul>` : '';
}
export function endpointBody(e) {
  const part = S.items.get(e.part)?.raw;
  const tables = model('tables').filter((t) => list(e.tables).includes(t.id));
  const stores = model('parts').filter((p) => p.kind === 'store').map((p) => [p, heldBy(S.view.model, p).filter((t) => tables.includes(t)).map((t) => esc(t.title ?? t.id)).join(', ')]).filter(([, names]) => names);
  const layers = wayOf(S.view.model, e);
  const asks = Object.entries(STYLES[e.style]?.asks ?? {}).filter(([k]) => has(e[k]));
  return `${facts([['Who may call it', has(e.who) ? say(e.who) : ''], ['Kind of call', STYLES[e.style]?.name ?? ''], ['Answered by', part ? ref(part.id) : ''], ['Note', has(e.note) ? say(e.note) : '']])}
${block('The way of this call', way(layers, stores))}
<div class="sy-io">${dto('Comes in', e.takes)}${dto('Goes out', e.gives)}</div>
<div class="sy-cards">${[['Errors', ul(e.errors, (x) => `<code>${esc(x.code)}</code> ${say(String(x.when ?? ''))}`)], ['Who uses it', users(e)], ['Stored data', refs(e.tables)]].filter(([, v]) => v).map(([name, v]) => `<article class="sy-card"><h3>${name}</h3>${v}</article>`).join('')}</div>
${asks.length ? block(`Rules of a ${STYLES[e.style].name} call`, facts(asks.map(([k, q]) => [esc(q.charAt(0).toUpperCase() + q.slice(1)), told(e[k])]))) : ''}`;
}

// ---------- the pictures: loaded when visible, numbered by the script inside the prototype ----------
const scale = (f) => Number(f.parentElement.style.width.replace('px', '')) / f.dataset.w;
function number(f) {
  const marks = [...f.closest('.sy-screen').querySelectorAll('li[data-sy-n]')].map((li) => ({ n: li.dataset.syN, text: li.dataset.syOn, field: li.dataset.syField !== undefined })).filter((m, i, all) => all.findIndex((x) => x.n === m.n) === i);
  if (marks.length && f.src) f.contentWindow.postMessage({ marks, zoom: 1 / scale(f) }, '*');
}
function fit(shot) {
  const f = shot.querySelector('iframe');
  if (!f || !shot.clientWidth) return;
  const [w, h] = [f.dataset.w, f.dataset.h];
  const k = Math.min(1, (shot.clientWidth - 4) / w, 420 / h);
  if (Math.abs(k - scale(f)) < 0.01) return;
  Object.assign(f.parentElement.style, { width: `${Math.round(w * k)}px`, height: `${Math.round(h * k)}px` });
  f.style.transform = `scale(${k})`;
  number(f);
}
if (globalThis.document) {
  const seen = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) if (isIntersecting) { seen.unobserve(target); fileFor(target.dataset.sy).then((file) => { target.src = source(file, target.dataset.sy); }); }
  }, { rootMargin: '200px' });
  const sizes = new ResizeObserver((entries) => { for (const e of entries) fit(e.target); });
  new MutationObserver(() => {
    for (const f of document.querySelectorAll('iframe[data-sy]:not([data-ready])')) {
      f.dataset.ready = '1';
      f.addEventListener('load', () => number(f));
      const shot = f.closest('.sy-shot');
      fit(shot); sizes.observe(shot); seen.observe(f);
    }
  }).observe(document.body, { childList: true, subtree: true });
  // The prototype is not trusted: the frame must be ours, and only true, false and our own marks are read.
  addEventListener('message', (e) => {
    if (e.data?.from !== 'only') return;
    const f = [...document.querySelectorAll('iframe[data-sy]')].find((x) => x.contentWindow === e.source);
    if (!f) return;
    if (typeof e.data.found === 'boolean') f.closest('.sy-shot').classList.toggle('sy-gone', !e.data.found);
    if (Array.isArray(e.data.marks)) for (const li of f.closest('.sy-screen').querySelectorAll('li[data-sy-n]')) li.querySelector(':scope > .sy-miss, :scope > :not(.sy-num) > .sy-miss').hidden = e.data.marks.includes(li.dataset.syN);
  });
}
