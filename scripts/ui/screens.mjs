// The Screens page: a map of small live pictures, a larger preview, and the small picture of a look in a question.
import { esc } from '/ui/text.mjs';
import { designs } from '/ui/design.mjs';
import { openDock, prompt } from '/ui/ask.mjs';
import { layout, label as makeLabel } from '/ui/diagram.mjs';
import { callsOf } from '/ui/model.mjs';
import { screenStates } from '/ui/product.mjs';
import { S, block, frameHref, list, notYet, page, ref, refs, say, token } from '/ui/store.mjs';

// ---------- kinds: what a screen is shown in ----------
// [id, name, width, height] for each kind. The first one is shown first.
export const SIZES = {
  web: [['computer', 'Computer', 1280, 800], ['tablet', 'Tablet', 768, 960], ['phone', 'Phone', 390, 780]],
  desktop: [['window', 'Window', 1100, 720], ['small', 'Small window', 800, 600], ['large', 'Large window', 1440, 900]],
  mobile: [['iphone', 'iPhone', 390, 844], ['android', 'Android', 412, 915], ['tablet', 'Tablet', 768, 1024]],
  cli: [['narrow', '80 columns', 720, 460], ['wide', 'Wide terminal', 1040, 600]],
};
const KIND_NAME = { web: 'Web page', desktop: 'Desktop window', mobile: 'Phone screen', cli: 'Terminal' };
export const kindOf = (screen, kinds) => [screen?.kind, ...list(kinds)].find((k) => k && Object.hasOwn(SIZES, k)) ?? 'web';
export const apiOnly = (screens, kinds) => !screens.length && list(kinds).length > 0 && list(kinds).every((k) => k === 'api');
// The bar above the picture: an address bar, a window title, a phone status line or a terminal title.
export const chrome = (kind, title = '') => `<div class="sn-chrome" aria-hidden="true">${kind === 'mobile' ? '<span>9:41</span><i class="sn-cam"></i><span class="sn-batt"></span>' : `<i></i><i></i><i></i><span class="sn-title">${esc(title)}</span>`}</div>`;
// The frame with a scaled picture inside. `attrs` go on the iframe.
export function frame(kind, { title = '', os = '', w, h, k, attrs = '' }) {
  return `<div class="sn-frame sn-f-${kind}${os ? ` sn-os-${os}` : ''}">${chrome(kind, title)}<div class="sn-screen" style="width:${Math.round(w * k)}px;height:${Math.round(h * k)}px"><iframe sandbox="allow-scripts" style="width:${w}px;height:${h}px;transform:scale(${k})" ${attrs}></iframe></div></div>`;
}

// ---------- which file of the prototype holds a screen ----------
const texts = new Map();
const textOf = (file) => {
  const key = `${file} ${S.view.designs?.[file]}`;
  if (!texts.has(key)) texts.set(key, fetch(`/file?path=${encodeURIComponent(file)}&t=${token}`).then((r) => (r.ok ? r.text() : '')).catch(() => ''));
  return texts.get(key);
};
export async function fileFor(id) {
  const all = designs();
  if (all.length < 2) return all[0];
  const has = await Promise.all(all.map(async (f) => (await textOf(f)).match(/data-screen\s*=\s*["']?[\w.-]+/g)?.some((m) => m.split(/=\s*["']?/)[1] === id)));
  return all[has.indexOf(true)] ?? all[0];
}
export const source = (file, id) => frameHref(file, `&screen=${encodeURIComponent(id)}`);
const editHref = (file, id) => `#/design/${encodeURIComponent(file)}/${encodeURIComponent(id)}`;

// ---------- one app at a time ----------
// The parts that have screens, in the order of the model, then "-" for screens without one. Empty below 2 parts: no buttons.
export function appsOf(screens, parts) {
  const used = new Set(screens.map((s) => s.part));
  const own = list(parts).map((p) => p.id).filter((id) => used.has(id));
  return own.length < 2 ? [] : [...own, ...(screens.some((s) => !own.includes(s.part)) ? ['-'] : [])];
}
let chosen = ''; let linked = ''; // '' = all apps
const apps = () => appsOf(model(), S.view.model.parts);
const groupOf = (s) => (apps().includes(s?.part) ? s.part : '-');
const appName = (app) => (app === '-' ? 'Other' : S.items.get(app).title);
const shownScreens = () => (chosen ? model().filter((s) => groupOf(s) === chosen) : model());
function appRow() {
  const all = apps();
  const button = (app, name, n) => `<button type="button" data-sn-app="${esc(app)}" aria-pressed="${app === chosen}">${esc(name)} (${n})</button>`;
  return all.length ? `<div class="lens" role="group" aria-label="App">${button('', 'All', model().length)}${all.map((app) => button(app, appName(app), model().filter((s) => groupOf(s) === app).length)).join('')}</div>` : '';
}
// With one app chosen: where a screen leads to a screen of another app.
const awayOf = (s) => (chosen ? list(s.goesTo).filter((g) => S.items.has(g.to) && groupOf(S.items.get(g.to).raw) !== chosen) : []);
const awayText = (g) => `Goes to ${S.items.get(g.to).title} (${appName(groupOf(S.items.get(g.to).raw))})`;

// ---------- the map ----------
const CARD = { w: 250, h: 232 };
const tall = (s) => { const lines = awayOf(s).reduce((n, g) => n + Math.ceil(awayText(g).length / 34), 0); return CARD.h + (lines && lines * 16 + 4); };
function placeMap(screens) {
  const edges = screens.flatMap((s) => list(s.goesTo).map((g) => ({ from: s.id, to: g.to, label: g.on ? makeLabel(g.on, 20) : undefined })));
  const g = layout(screens.map((s) => ({ id: s.id, ...CARD, h: tall(s) })), edges, { gapX: 56, down: true });
  return {
    width: g.width, height: g.height,
    boxes: g.boxes.map((b) => ({ id: b.id, x: b.x, y: b.y, h: b.h })).sort((a, b) => a.y - b.y || a.x - b.x),
    wires: g.links.map((e) => e.d),
    tags: g.links.filter((e) => e.labelBox).map(({ labelBox: b }) => ({ x: b.x, y: b.y, w: b.w, h: b.h, lines: b.label.lines })),
  };
}
const askDraw = (id) => `<button type="button" class="button small sn-draw" data-sn-ask="draw" data-id="${esc(id)}">Ask Claude to draw it</button>`;
function card(s, box) {
  const kind = kindOf(s, S.view.kinds);
  const [, , w, h] = SIZES[kind][0];
  const k = Math.min(226 / w, 130 / h);
  const away = awayOf(s);
  const goes = list(s.goesTo).filter((g) => S.items.has(g.to) && !away.includes(g));
  return `<article class="sn-card" data-sn-card="${esc(s.id)}" style="--x:${box.x}px;--y:${box.y}px;--h:${box.h}px">
<div class="sn-shot ${designs().length ? '' : 'sn-missing'}" inert>${designs().length ? frame(kind, { w, h, k, attrs: `data-sn="${esc(s.id)}" tabindex="-1" title="Picture of ${esc(s.title)}"` }) : ''}</div>
<p class="sn-none">Not drawn yet</p>${askDraw(s.id)}
<h2>${esc(s.title)}</h2><p class="quiet">${esc(s.id)}, ${KIND_NAME[kind]}</p>
${away.map((g) => `<p class="sn-away">${esc(awayText(g))}</p>`).join('')}
${goes.length ? `<ul class="sn-goes">${goes.map((g) => `<li>Goes to <b>${esc(S.items.get(g.to).title)}</b>${g.on ? `: ${say(g.on)}` : ''}</li>`).join('')}</ul>` : ''}
<button type="button" class="sn-open" data-sn-open="${esc(s.id)}" aria-label="Open preview: ${esc(s.title)}"></button></article>`;
}
function map(screens, first) {
  const m = placeMap(screens);
  return `<div class="sn-map" data-w="${m.width}" data-h="${m.height}" ${first ? `data-first="${esc(first)}"` : ''}><div class="sn-canvas" style="width:${m.width}px;height:${m.height}px">
<svg width="${m.width}" height="${m.height}" viewBox="0 0 ${m.width} ${m.height}" aria-hidden="true"><defs><marker id="sn-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M1 1 9 5 1 9"/></marker></defs>${m.wires.map((d) => `<path class="sn-wire" d="${d}" marker-end="url(#sn-arrow)"/>`).join('')}</svg>
${m.tags.map((t) => `<span class="sn-tag" aria-hidden="true" style="left:${t.x}px;top:${t.y}px;width:${t.w}px;height:${t.h}px">${t.lines.map(esc).join('<br>')}</span>`).join('')}
${m.boxes.map((b) => card(screens.find((s) => s.id === b.id), b)).join('')}</div></div>`;
}

// ---------- the page ----------
const model = () => list(S.view.model.screens);
const mapSig = () => JSON.stringify([model().map((s) => [s.id, s.title, s.kind, s.goesTo, s.part]), chosen, apps().map((app) => [app, appName(app)]), S.view.kinds, designs().map((f) => [f, S.view.designs?.[f]])]);
let drawn = '';
const rest = () => block('What the user sees', screenStates(shownScreens()));
export function screensPage(id) {
  const screens = model();
  if (chosen && !apps().includes(chosen)) chosen = '';
  // A link to a screen of another app switches to that app, once.
  if (id && linked !== location.hash) {
    linked = location.hash;
    const to = screens.find((s) => s.id === id);
    if (to && chosen) chosen = groupOf(to);
  }
  drawn = mapSig();
  if (apiOnly(screens, S.view.kinds)) return page('Screens', '', '<p class="empty">This app is only an API or a service. It has no screens. See <a href="#/system">System and API</a>.</p>');
  return page('Screens', 'Each screen as it looks now, and how the user moves between them. Click a screen to see it larger.', `<p class="page-acts">${prompt('add', 'Add a screen')}</p>${screens.length ? `${appRow()}${map(shownScreens(), screens.some((s) => s.id === id) ? id : '')}<div class="sn-rest">${rest()}</div>` : notYet('screens')}`);
}
// Called when the project changed. Keeps the pictures alive (a new iframe would load again and flicker). False: draw the page again.
export function refreshScreens() {
  const box = document.querySelector('.sn-rest');
  if (!box || drawn !== mapSig()) return false;
  box.innerHTML = rest();
  return true;
}

function fitMap(el) {
  const k = Math.min(1, el.clientWidth / el.dataset.w);
  const grid = k < 0.6; // too small to read: a plain grid, with the arrows as text
  el.classList.toggle('sn-grid', grid);
  const canvas = el.firstElementChild;
  canvas.style.transform = grid ? '' : `translateX(${Math.max(0, (el.clientWidth - el.dataset.w * k) / 2)}px) scale(${k})`;
  el.style.height = grid ? '' : `${Math.ceil(el.dataset.h * k)}px`;
}
// Pictures are loaded only when they are visible.
let seen; let sizes; let opened; // #/screens/<id> opens the preview once, not again after each new drawing
function watch(el) {
  el.dataset.ready = '1';
  seen?.disconnect(); sizes?.disconnect(); // there is one map: forget the pictures of the one before
  seen ??= new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) if (isIntersecting) { seen.unobserve(target); fileFor(target.dataset.sn).then((file) => { target.src = source(file, target.dataset.sn); }); }
  }, { rootMargin: '200px' });
  sizes ??= new ResizeObserver((entries) => { for (const e of entries) fitMap(e.target); });
  fitMap(el); sizes.observe(el);
  for (const f of el.querySelectorAll('iframe[data-sn]')) seen.observe(f);
  if (el.dataset.first && opened !== location.hash) { opened = location.hash; openPreview(el.dataset.first); }
}

// ---------- the larger preview ----------
let dialog; let openId = '';
const shown = (v) => (v ? say(v) : '<span class="quiet">Not written</span>');
function openPreview(id) {
  const s = S.items.get(id)?.raw;
  if (!s) return;
  openId = id;
  const kind = kindOf(s, S.view.kinds);
  const [, , w, h] = SIZES[kind][0];
  const side = innerWidth > 900 ? 340 : 0;
  const k = Math.min(1, (Math.min(innerWidth, 1400) - side - 80) / (w + 20), Math.max(0.2, (innerHeight - (side ? 180 : 320)) / h));
  const goes = list(s.goesTo).filter((g) => S.items.has(g.to));
  const has = designs().length > 0;
  dialog.innerHTML = `<header class="sn-head"><div><h2 id="sn-name">${esc(s.title)}</h2><p class="quiet">${esc(id)}, ${KIND_NAME[kind]}</p></div><button type="button" class="button small" data-sn-close>Close</button></header>
<div class="sn-view"><div class="sn-shot ${has ? '' : 'sn-missing'}">${has ? frame(kind, { title: s.title, os: kind === 'mobile' ? 'iphone' : '', w, h, k, attrs: `data-sn="${esc(id)}" title="${esc(s.title)}"` }) : ''}<p class="sn-none">Not drawn yet</p>${askDraw(id)}</div>
<div class="sn-about"><dl><dt>While loading</dt><dd>${shown(s.shows?.loading)}</dd><dt>When empty</dt><dd>${shown(s.shows?.empty)}</dd><dt>On an error</dt><dd>${shown(s.shows?.error)}</dd>
<dt>Use cases</dt><dd>${refs(s.usecases) || 'None'}</dd><dt>Calls</dt><dd>${refs(callsOf(s)) || 'Nothing'}</dd>
<dt>Goes to</dt><dd>${goes.length ? goes.map((g) => `<button type="button" class="button small" data-sn-open="${esc(g.to)}">${esc(S.items.get(g.to).title)}</button>${g.on ? ` <span class="quiet">${say(g.on)}</span>` : ''}`).join('<br>') : 'Nowhere'}</dd></dl>
<p class="sn-acts">${has ? `<a class="button main" data-sn-edit href="${editHref(designs()[0], id)}">Edit this screen</a>` : ''}<button type="button" class="button" data-sn-ask="ask" data-id="${esc(id)}">Ask Claude</button>${ref(id, { title: false })}</p></div></div>`;
  if (!dialog.open) dialog.showModal();
  if (has) fileFor(id).then((file) => {
    const f = dialog.querySelector('iframe'); if (openId !== id || !f) return;
    f.src = source(file, id); dialog.querySelector('[data-sn-edit]').href = editHref(file, id);
  });
}
function ask(kind, id) {
  const title = S.items.get(id)?.title ?? id;
  if (dialog.open) dialog.close();
  openDock('any', id);
  if (kind === 'draw') document.querySelector('#dk-text').value = `Draw the screen "${title}" (${id}) in the prototype, with ${id} as its screen id.`;
}

// ---------- looks: the small picture beside an option in the question UI design ----------
let fetched; // the looks, when the app has not loaded its data yet
const looks = () => list(S.process?.looks ?? fetched);
const VARS = ['ground', 'panel', 'ink', 'soft', 'line', 'accent', 'accentInk', 'radius', 'font', 'display', 'weight', 'shadow'];
export function sample(look) {
  const v = look.vars;
  const style = VARS.map((k) => `--lk-${k}:${v[k]}`).join(';');
  const cli = list(look.kinds).join() === 'cli';
  // Words of this project, so the picture is about your app.
  const app = S.view?.app || 'Your app';
  const own = [...S.items.values()].filter((i) => ['screens', 'usecases'].includes(i.type)).map((i) => String(i.title)).filter((t, i, all) => all.indexOf(t) === i);
  const [one, two] = [...own, 'First thing', 'Second thing'].map((t) => esc(t.length > 24 ? `${t.slice(0, 23)}…` : t));
  const body = cli
    ? `<span class="sn-s-head">${esc(app)}</span><span class="sn-s-text">$ ${esc(app.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'app')} list</span><span class="sn-s-card"><span class="sn-s-row sn-s-on"><span>&gt; ${one}</span></span><span class="sn-s-row"><span>  ${two}</span></span></span><span class="sn-s-text sn-s-soft">Enter to open, q to quit.</span>`
    : `<span class="sn-s-head">${esc(app)}</span><span class="sn-s-text">This is how your text looks.</span><span class="sn-s-line"><span class="sn-s-field">Search</span><span class="sn-s-button">Find</span></span><span class="sn-s-card"><span class="sn-s-row"><span>${one}</span></span><span class="sn-s-row sn-s-soft"><span>${two}</span></span></span>`;
  return `<span class="sn-look sn-s-${v.density === 'compact' ? 'compact' : 'roomy'}" data-look="${esc(look.id)}" style="${esc(style)}" aria-hidden="true">${body}</span>`;
}
export function lookPicture(id) {
  const look = looks().find((l) => l.id === id);
  // Spans only: this sits inside a <label>. An empty one is filled when the looks arrive.
  return look ? sample(look) : `<span class="sn-look sn-s-wait" data-look="${esc(id)}"></span>`;
}
const paint = () => { for (const el of document.querySelectorAll('.sn-look')) el.outerHTML = lookPicture(el.dataset.look); };

export function startScreens(root) {
  dialog = document.createElement('dialog');
  dialog.className = 'sn-dialog';
  dialog.setAttribute('aria-labelledby', 'sn-name');
  document.body.append(dialog);
  dialog.addEventListener('close', () => {
    // The browser gives focus back itself. This is for a map that was drawn again meanwhile.
    if (document.activeElement === document.body) document.querySelector(`.sn-open[data-sn-open="${CSS.escape(openId)}"]`)?.focus();
    openId = ''; dialog.innerHTML = '';
  });
  addEventListener('hashchange', () => { opened = ''; linked = ''; if (dialog.open) dialog.close(); });
  root.addEventListener('click', (e) => {
    if (e.target === dialog) return dialog.close();
    const b = e.target.closest('button');
    if (!b) return undefined;
    const d = b.dataset;
    if ('snApp' in d) { // the row stays, so the focus stays
      chosen = d.snApp;
      for (const x of b.parentElement.children) x.setAttribute('aria-pressed', String(x === b));
      drawn = mapSig();
      document.querySelector('.sn-map').outerHTML = map(shownScreens(), '');
      document.querySelector('.sn-rest').innerHTML = rest();
    }
    if (d.snOpen) openPreview(d.snOpen);
    if ('snClose' in d) dialog.close();
    if (d.snAsk) ask(d.snAsk, d.id);
    return undefined;
  });
  // The prototype is not trusted: the screen id comes from our own frame, the message only says yes or no.
  addEventListener('message', (e) => {
    if (e.data?.from !== 'only') return;
    const f = [...document.querySelectorAll('iframe[data-sn]')].find((x) => x.contentWindow === e.source);
    f?.closest('.sn-shot').classList.toggle('sn-missing', e.data.found === false);
  });
  new MutationObserver(() => { for (const el of document.querySelectorAll('.sn-map:not([data-ready])')) watch(el); }).observe(root.body ?? root, { childList: true, subtree: true });
  fetch('/process', { headers: { 'x-factory-token': token } }).then((r) => (r.ok ? r.json() : null)).then((p) => {
    fetched = p?.looks;
    paint();
  }).catch(() => {});
}
