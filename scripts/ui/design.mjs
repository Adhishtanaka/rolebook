// The Design page: change the prototype by hand, like in a drawing program. The list of changes goes to Claude with the prompt bar.
import { esc } from '/ui/text.mjs';
import { S, empty, files, frameHref, list as arr, page, ref } from '/ui/store.mjs';
import { SIZES, chrome, kindOf, looksSection } from '/ui/screens.mjs';

export const designs = () => [...files().keys()].filter((f) => /\.html$/i.test(f));
const SIZE_ICON = { computer: 'desktop', tablet: 'tablet', phone: 'phone' }; // web only: elsewhere two sizes would get the same icon, so they are words
const WORDS = { color: 'Text color', 'background-color': 'Background', 'border-color': 'Border color', 'font-size': 'Text size', 'font-weight': 'Text weight', 'text-align': 'Align text', width: 'Width', height: 'Height', padding: 'Space inside', margin: 'Space outside', 'border-radius': 'Round corners', 'border-width': 'Border', gap: 'Space between', 'flex-direction': 'Direction', 'justify-content': 'Along', 'align-items': 'Across' };
const WEIGHTS = [['400', 'Regular'], ['500', 'Medium'], ['600', 'Semi bold'], ['700', 'Bold'], ['800', 'Extra bold']];
let ed = null; // the open editor: { path, version, node, edits, undone, info, tree, screens, palette, all }

// ---------- icons: 16 x 16, one line weight ----------
const ICON = {
  back: 'M10 3 5 8l5 5', select: 'M3.5 2.5 12.5 7l-4 1.4L7 12.5z', play: 'M5 3l8 5-8 5z', heading: 'M4 3v10M12 3v10M4 8h8', text: 'M3 4V3h10v1M8 3v10M6.5 13h3', button: 'M2 5h12v6H2zM6 8h4', field: 'M2 4.5h12v7H2zM4.5 6.5v3', box: 'M3 3h10v10H3z',
  phone: 'M5 2h6v12H5zM7.5 12h1', tablet: 'M3.5 2h9v12h-9zM7.5 12h1', desktop: 'M2 3h12v8H2zM6 13.5h4M8 11v2.5', undo: 'M6 3 3 6l3 3M3 6h6a4 4 0 0 1 0 8H7', redo: 'm10 3 3 3-3 3M13 6H7a4 4 0 0 0 0 8h2', minus: 'M4 8h8', plus: 'M4 8h8M8 4v8',
  earlier: 'M8 13V3M4 7l4-4 4 4', later: 'M8 3v10M4 9l4 4 4-4', copy: 'M6 6h7v7H6zM10 6V3H3v7h3', remove: 'M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5 5 13h6l.5-8.5', up: 'M3 3h10v10H3zM6 6h4v4H6z', image: 'M2.5 3h11v10h-11zM3 11l3-3 2.5 2.5L10.500 8l3 3', link: 'M7 9a2.500 2.500 0 0 0 3.500 0l2-2A2.500 2.500 0 0 0 9 3.500l-.7.7M9 7a2.500 2.500 0 0 0-3.500 0l-2 2A2.500 2.500 0 0 0 7 12.500l.7-.7',
  row: 'M2.500 4h4v8h-4zM9.500 4h4v8h-4z', column: 'M4 2.500h8v4H4zM4 9.500h8v4H4z', start: 'M3 2.500v11M6 5h7M6 8h4M6 11h7', center: 'M8 2.500v11M4 5h8M5.500 8h5M4 11h8', end: 'M13 2.500v11M3 5h7M6 8h4M3 11h7', between: 'M2.500 2.500v11M13.500 2.500v11M5.500 5h1v6h-1zM9.500 5h1v6h-1z', stretch: 'M2.500 2.500h11M2.500 13.500h11M6 5h4v6H6z',
  left: 'M3 4h10M3 8h6M3 12h8', middle: 'M3 4h10M5 8h6M4 12h8', right: 'M3 4h10M7 8h6M5 12h8',
};
const icon = (name) => `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${ICON[name]}"/></svg>`;
const tool = (name, text, attrs) => `<button type="button" class="t" title="${text}" aria-label="${text}" ${attrs}>${icon(name)}</button>`;
const KIND_ICON = { button: 'button', input: 'field', textarea: 'field', select: 'field', img: 'image', svg: 'image', a: 'link', p: 'text', span: 'text', strong: 'text', em: 'text', label: 'text' };
const iconOf = (tag) => KIND_ICON[tag] ?? (/^h[1-6]$/.test(tag) ? 'heading' : 'box');

export function designPage(path, screen) {
  const all = designs();
  const looksOnly = (lead, body) => `<div class="sn-design">${page('Design', lead, body + looksSection())}</div>`;
  if (path === 'looks') return looksOnly('Choose how the app looks.', '<p class="sn-acts"><a class="button small" href="#/screens">Back to Screens</a></p>');
  if (!all.length) {
    if (arr(S.view.model.screens).length === 0 && arr(S.view.kinds).join() === 'api') return page('Design', '', empty('This app is only an API or a service. It has no screens to design.'));
    return looksOnly('Change the look of the app by hand, then send it to Claude.', empty('There is no prototype yet. The step <a href="#/step/ui">UI design</a> makes it. After that you can click on every part here and change it.'));
  }
  const open = all.includes(path) ? path : all[0];
  return `<div id="design" data-path="${esc(open)}" data-screen-start="${esc(screen ?? '')}"></div>`;
}
export const isOpen = () => Boolean(ed?.node.isConnected);

const KEY = () => `design:${S.view.run.id}:${ed.path}`;
const keep = () => { try { sessionStorage.setItem(KEY(), JSON.stringify({ version: ed.version, edits: ed.edits })); } catch { /* full or blocked */ } };
const $ = (sel) => ed.node.querySelector(sel);
const send = (type, data = {}) => $('iframe').contentWindow?.postMessage({ type, ...data }, '*');
const small = () => innerWidth < 1000;
const sizeNow = () => SIZES[ed.kind].find(([id]) => id === ed.size);
const kindNow = () => kindOf(S.items.get(ed.screens.find((x) => x.on)?.id ?? ed.start)?.raw, S.view.kinds);
// The sizes fit what is designed: a browser, a window, a phone or a terminal.
function sizeTools(kind) {
  ed.kind = kind;
  ed.size = SIZES[kind][kind === 'web' && innerWidth < 700 ? 2 : 0][0];
  ed.height = 0;
  $('.sn-sizes').innerHTML = SIZES[kind].map(([id, t, w]) => (kind === 'web' ? tool(SIZE_ICON[id], `${t}, ${w} wide`, `data-size="${id}" aria-pressed="${id === ed.size}"`) : `<button type="button" class="t sn-word" data-size="${id}" aria-pressed="${id === ed.size}">${t}</button>`)).join('');
}

export function mount(slot) {
  const path = slot.dataset.path;
  const node = document.createElement('div');
  node.className = 'ed';
  ed = { path, node, edits: [], undone: [], info: null, tree: [], screens: [], palette: [], shut: new Set(), all: false, idea: ed?.idea ?? true, notes: new Map(), start: slot.dataset.screenStart, zoom: 0, tab: 'design', count: 0, height: 0 };
  node.classList.toggle('sn-idea', ed.idea);
  const all = designs();
  node.innerHTML = `<header class="ed-bar"><div class="ed-tools"><a class="sn-back" href="#/screens">${icon('back')}Back to Screens</a>${all.length > 1 ? `<select data-file-pick aria-label="File">${all.map((f) => `<option value="${esc(f)}" ${f === path ? 'selected' : ''}>${esc(f.split('/').at(-1))}</option>`).join('')}</select>` : `<b title="${esc(path)}">${esc(path.split('/').at(-1))}</b>`}<span class="sn-now"></span></div>
<div class="ed-tools"><span class="ed-set" role="group" aria-label="Mode">${tool('select', 'Select and change (V)', 'data-mode="select" aria-pressed="true"')}${tool('play', 'Try the prototype', 'data-mode="try" aria-pressed="false"')}</span><span class="ed-set" role="group" aria-label="Add">${[['heading', 'heading'], ['text', 'text (T)'], ['button', 'button'], ['field', 'field'], ['box', 'box']].map(([k, t]) => tool(k, `Add a ${t}`, `data-add="${k}"`)).join('')}</span></div>
<div class="ed-tools"><span class="sn-modes" role="group" aria-label="How exact">${[['idea', 'Idea'], ['exact', 'Exact']].map(([v, t]) => `<button type="button" data-how="${v}" aria-pressed="${(v === 'idea') === ed.idea}">${t}</button>`).join('')}</span><a href="#/design/looks">Looks</a><span class="ed-set sn-sizes" role="group" aria-label="Screen size"></span><span class="ed-set">${tool('undo', 'Undo', 'data-undo')}${tool('redo', 'Redo', 'data-redo')}</span><span class="ed-set">${tool('minus', 'Zoom out', 'data-zoom-by="-1"')}<button type="button" class="t zoom" data-fit title="Fit the picture in the window">100%</button>${tool('plus', 'Zoom in', 'data-zoom-by="1"')}</span></div></header>
<nav class="ed-left" aria-label="Screens and layers"><section class="ed-screens"></section><section class="ed-layers"></section></nav>
<div class="ed-canvas" tabindex="-1"><div class="d-note" role="status"></div><div class="ed-board"><p class="ed-name"></p><div class="sn-frame sn-ed-frame">${chrome('web')}<div class="ed-page"><iframe sandbox="allow-scripts" title="Prototype"></iframe></div></div></div></div>
<aside class="ed-right"><div class="ed-tabs" role="tablist"><button type="button" role="tab" data-tab="design" aria-selected="true">Design</button><button type="button" role="tab" data-tab="changes" aria-selected="false">Changes <span class="n"></span></button></div><section class="d-props" role="tabpanel" aria-label="Design"></section><section class="d-list" role="tabpanel" aria-label="Changes" hidden></section></aside>`;
  slot.replaceWith(node);
  sizeTools(kindNow());
  load();
  node.addEventListener('click', click); node.addEventListener('change', changed); node.addEventListener('input', typed); node.addEventListener('keydown', keys);
  node.addEventListener('mouseover', (e) => { const k = e.target.closest?.('[data-pick]'); if (k) send('over', { key: k.dataset.pick }); else if (e.target.closest?.('.ed-left')) send('over', {}); });
  $('.ed-canvas').addEventListener('wheel', (e) => { if (e.ctrlKey || e.metaKey) { e.preventDefault(); zoomTo(scale() * (e.deltaY > 0 ? 0.93 : 1.075)); } }, { passive: false });
  new ResizeObserver(fit).observe($('.ed-canvas'));
  list(); props();
}
function load() { ed.ready = false; ed.height = 0; $('iframe').src = frameHref(ed.path, '&edit'); fit(); }
const scale = () => ed.zoom || Math.min(1, ($('.ed-canvas').clientWidth - (small() ? 44 : 100)) / sizeNow()[2]);
function zoomTo(k) { ed.zoom = Math.min(3, Math.max(0.1, k)); fit(); }
function fit() {
  if (!ed?.node.isConnected) return;
  const [id, , w, min] = sizeNow(); const h = Math.max(min, ed.height); const k = scale();
  const kind = ed.kind === 'mobile' && id === 'tablet' ? 'web' : ed.kind;
  const box = $('.sn-ed-frame');
  const look = `sn-frame sn-ed-frame sn-f-${kind}${kind === 'mobile' ? ` sn-os-${id}` : ''}`;
  if (box.className !== look) { box.className = look; box.firstElementChild.outerHTML = chrome(kind, screenName(ed.screens.find((x) => x.on)?.id ?? ed.path.split('/').at(-1))); }
  Object.assign($('iframe').style, { width: `${w}px`, height: `${h}px`, transform: `scale(${k})` });
  Object.assign($('.ed-page').style, { width: `${w * k}px`, height: `${h * k}px` });
  $('.zoom').textContent = `${Math.round(k * 100)}%`;
  send('zoom', { zoom: k });
  heading();
}
const screenName = (id) => S.items.get(id)?.title ?? id;
function heading() {
  const on = ed.screens.find((x) => x.on); const name = on ? screenName(on.id) : ed.path.split('/').at(-1); const [, size, w] = sizeNow();
  $('.ed-name').textContent = `${name}, ${size} ${w}`;
  const title = $('.sn-title'); if (title) title.textContent = name;
  $('.sn-now').textContent = on ? name : '';
  $('.sn-back').href = on && S.items.has(on.id) ? `#/screens/${encodeURIComponent(on.id)}` : '#/screens';
}

// ---------- the list of changes ----------
const wordsOf = (e) => (e.op === 'style' ? `${WORDS[e.prop] ?? e.prop}: ${e.before || 'none'} to ${e.after}` : e.op === 'text' ? `Text: "${e.before}" to "${e.after}"` : e.op === 'move' ? `Moved. Before: ${e.before}. Now: ${e.after}` : e.op === 'remove' ? 'Removed' : e.op === 'note' ? e.after : `Added ${e.before || ''} ${e.after}`.replace(/ +/g, ' '));
// The prototype is not trusted: only the changes that canvas.mjs makes are taken, and only as text. A note comes from our own page.
const EDIT_FIELDS = ['key', 'label', 'tag', 'screen', 'prop', 'before', 'after', 'kind', 'copy', 'into', 'next', 'fromInto', 'fromNext'];
export function cleanEdit(m) {
  if (!['style', 'text', 'move', 'add', 'remove'].includes(m?.op) || (m.op === 'style' && !Object.hasOwn(WORDS, m.prop))) return null;
  const out = { op: m.op };
  for (const k of EDIT_FIELDS) if (m[k] !== undefined) { if (typeof m[k] !== 'string' || m[k].length > 5000) return null; out[k] = m[k]; }
  return out;
}
function add(edit) {
  const last = ed.edits.at(-1);
  if (edit.op === 'style') {
    if (ed.all && ed.info?.key === edit.key && ed.info.similar) { edit.similar = ed.info.similar.selector; edit.count = ed.info.similar.count; }
    // Dragging or choosing a color sends many values: they are one change.
    const same = ed.edits.find((e) => e.op === 'style' && e.key === edit.key && e.prop === edit.prop && e.similar === edit.similar);
    if (same) { same.after = edit.after; ed.undone = []; return sync(); }
    edit.before ??= ed.info?.style[edit.prop] ?? '';
  }
  if (edit.op === 'text' && last?.op === 'text' && last.key === edit.key) { edit.before = last.before; ed.edits.pop(); }
  if (edit.op === 'add') { edit.key = `new ${Date.now().toString(36)}${ed.count++}`; edit.label = edit.copy ? 'Copy' : `New ${edit.kind}`; edit.before ??= ''; }
  ed.edits.push(edit); ed.undone = [];
  return sync(['style', 'remove', 'note'].includes(edit.op) ? [] : [[edit, false]]);
}
function sync(run = [], clear = false) { keep(); send('edits', { edits: ed.edits, run, clear }); list(); }
function step(back) {
  const e = (back ? ed.edits : ed.undone).pop();
  if (!e) return;
  (back ? ed.undone : ed.edits).push(e);
  sync(['text', 'move', 'add'].includes(e.op) ? [[e, back]] : []);
}
function list() {
  const n = ed.edits.length;
  $('[data-undo]').disabled = !n; $('[data-redo]').disabled = !ed.undone.length;
  $('.ed-tabs .n').textContent = n || '';
  $('.d-list').innerHTML = n ? `<ol>${ed.edits.map((e, i) => `<li><button type="button" ${e.key && e.op !== 'remove' ? `data-pick="${esc(e.key)}"` : 'disabled'}><b>${esc(e.label)}</b>${e.similar ? ` <span class="pill">all ${esc(e.count)}</span>` : ''}<span>${esc(wordsOf(e))}</span></button>${e.op === 'style' ? `<button type="button" class="t" data-drop-edit="${i}" title="Take this change back" aria-label="Take this change back">&times;</button>` : ''}</li>`).join('')}</ol><p class="hint">Send them with the bar below. Your file stays the same until Claude makes the changes.</p>` : '<p class="hint">No changes yet. Click something in the picture. Drag it to move it, pull a corner to resize it, or double-click a text to write.</p>';
  dispatchEvent(new Event('edits'));
}
// For the prompt bar: what is selected and what was changed.
export function pending() {
  if (!isOpen()) return null;
  const seen = [...new Set(ed.edits.map((e) => e.screen))];
  const screen = seen.length === 1 ? seen[0] : seen.length ? '' : ed.screens.find((x) => x.on)?.id ?? '';
  const part = ed.info && !ed.info.root ? ed.info : null;
  // Numbers and keys that only this page needs stay here.
  const edits = ed.edits.map((e) => ({ what: wordsOf(e), op: e.op, label: e.label, target: e.similar || e.copy || e.key, screen: e.screen ?? '', prop: e.prop ?? '', before: e.before ?? '', after: e.after ?? '', all: e.similar ? String(e.count) : '' }));
  return { path: ed.path, idea: ed.idea, count: edits.length, edits, screen: S.items.has(screen) ? screen : '', part: part?.label ?? '', target: part?.key ?? '' };
}
export function sent() {
  ed.edits = []; ed.undone = []; keep(); list(); load();
  $('.d-note').innerHTML = '<p>Sent to Claude. The new design appears here when Claude has made it. <a href="#/requests">See your requests</a></p>';
}

// ---------- properties ----------
const color = (p, v, text) => `<div class="p-color"><label for="d-${p}">${text}</label><span class="p-in"><input type="color" id="d-${p}" data-prop="${p}" value="${esc(v || '#ffffff')}" class="${v ? '' : 'none'}"><input data-prop="${p}" data-hex aria-label="${WORDS[p]}, as a code" value="${esc(v || 'none')}" spellcheck="false"></span><button type="button" class="t" data-palette="${p}" aria-expanded="${ed.open === p}" title="Colors of this design" aria-label="${WORDS[p]}: colors of this design"><i class="p-dots"></i></button>${ed.open === p ? `<div class="p-palette">${ed.palette.map((c) => `<button type="button" data-prop="${p}" data-value="${esc(c.value)}" title="${esc(c.name)}" aria-label="${esc(c.name)}" style="background:${esc(c.color)}"></button>`).join('')}</div>` : ''}</div>`;
const num = (p, v, sign, wide) => `<label class="p-in ${wide ? 'wide' : ''}" title="${WORDS[p]}"><span aria-hidden="true">${sign}</span><input id="d-${p}" data-prop="${p}" value="${esc(v.replace(/^(-?[\d.]+)px$/, '$1'))}" aria-label="${WORDS[p]}" autocomplete="off" spellcheck="false"></label>`;
const set = (p, v, rows) => `<span class="ed-set" role="group" aria-label="${WORDS[p]}">${rows.map(([x, i, t]) => `<button type="button" class="t" data-prop="${p}" data-value="${x}" aria-pressed="${[x, x.replace('flex-', '')].includes(v)}" title="${t}" aria-label="${WORDS[p]}: ${t}">${icon(i)}</button>`).join('')}</span>`;
const part = (title, body) => `<section class="p-part"><h3>${title}</h3>${body}</section>`;
// Idea mode: a few big tools. The numbers are for Claude to decide.
function ideaProps() {
  const i = ed.info;
  const lead = '<p>Show roughly what you want. Claude draws it well.</p>';
  if (!i) return `<div class="sn-idea-panel">${lead}<p class="quiet">Click a part of the picture. Then you can move it, change it or write a note on it.</p></div>`;
  const big = (text, attrs, off) => `<button type="button" id="sn-b-${text.split(' ').join('-')}" ${attrs} ${off || i.root ? 'disabled' : ''}>${text}</button>`;
  return `<div class="sn-idea-panel">${lead}<b>${esc(i.label)}</b>
<div class="sn-big">${big('Move before', 'data-do="earlier"', i.first)}${big('Move after', 'data-do="later"', i.last)}${big('Make it bigger', 'data-grow="1.2"')}${big('Make it smaller', `data-grow="${1 / 1.2}"`)}${big('Other color', 'data-other')}${big('Remove', 'data-do="remove"')}</div>
${i.text === null ? '' : `<label>Change the words<textarea data-text rows="1">${esc(i.text)}</textarea></label>`}
<label>Note: what do you want here?<textarea data-note rows="3" maxlength="500">${esc(ed.notes.get(i.key) ?? '')}</textarea></label><button type="button" class="sn-note-add">Add note</button></div>`;
}
const WORDY = /^(a|button|label|p|li|span|strong|em|input|textarea|select|h[1-6])$/;
function grow(by) {
  const i = ed.info;
  for (const prop of i.text !== null || WORDY.test(i.tag) ? ['font-size'] : ['width', 'height']) style(prop, `${Math.round(parseFloat(i.style[prop]) * by)}px`);
}
// The next color of the design: the fill if the part has one, else the text.
function otherColor() {
  const i = ed.info; const prop = i.style['background-color'] ? 'background-color' : 'color';
  const at = ed.palette.findIndex((c) => c.color === i.style[prop]);
  const next = [...ed.palette.slice(at + 1), ...ed.palette.slice(0, at + 1)].find((c) => c.color !== i.style[prop]);
  if (next) { style(prop, next.value); i.style[prop] = next.color; }
}
function note() {
  const i = ed.info; const box = $('[data-note]');
  if (!box.value.trim()) return box.focus();
  ed.notes.delete(i.key);
  add({ op: 'note', key: i.key, label: i.label, tag: i.tag, screen: i.screen, after: box.value.trim() });
  box.value = '';
  $('.d-note').innerHTML = '<p>Note added. Send it with the bar below.</p>';
}
function props() {
  const i = ed.info;
  if (ed.idea) { $('.d-props').innerHTML = ideaProps(); return; }
  if (!i) { $('.d-props').innerHTML = `<p class="hint">Click something in the picture, or choose a layer.</p>${ed.palette.length ? part('Colors of this design', `<div class="p-palette">${ed.palette.map((c) => `<span title="${esc(c.name)} ${esc(c.color)}" style="background:${esc(c.color)}"></span>`).join('')}</div>`) : ''}${part('Keys', '<dl class="p-keys"><dt>Double-click</dt><dd>Write</dd><dt>Esc</dt><dd>Select the box around it</dd><dt>Arrows</dt><dd>Move before or after</dd><dt>⌘ D</dt><dd>Copy</dd><dt>⌘ Z</dt><dd>Undo</dd><dt>⌘ scroll</dt><dd>Zoom</dd></dl>')}`; return; }
  const s = i.style;
  $('.d-props').innerHTML = `<header class="p-head"><b>${icon(iconOf(i.tag))}<span>${esc(i.label)}</span></b>${S.items.has(i.screen) ? ref(i.screen, { title: false }) : ''}</header>
${i.root ? '' : `<div class="p-acts">${tool('earlier', 'Move before', `data-do="earlier" ${i.first ? 'disabled' : ''}`)}${tool('later', 'Move after', `data-do="later" ${i.last ? 'disabled' : ''}`)}${i.up ? tool('up', 'Select the box around it (Esc)', 'data-do="up"') : ''}${tool('copy', 'Make a copy', 'data-do="copy"')}${tool('remove', 'Remove', 'data-do="remove"')}</div>`}
${i.similar ? `<label class="p-all"><input type="checkbox" data-all ${ed.all ? 'checked' : ''}><span>Change all ${Number(i.similar.count)} on this screen that look like this</span></label>` : ''}
${part('Size', `<div class="p-grid">${num('width', s.width, 'W')}${num('height', s.height, 'H')}</div>`)}
${part('Layout', `${i.flex ? `<div class="p-row">${set('flex-direction', s['flex-direction'], [['row', 'row', 'Side by side'], ['column', 'column', 'Below each other']])}${num('gap', s.gap, '↔')}</div><div class="p-row">${set('justify-content', s['justify-content'], [['flex-start', 'start', 'Start'], ['center', 'center', 'Center'], ['flex-end', 'end', 'End'], ['space-between', 'between', 'Spread out']])}</div><div class="p-row">${set('align-items', s['align-items'], [['stretch', 'stretch', 'Fill'], ['flex-start', 'left', 'Start'], ['center', 'middle', 'Center'], ['flex-end', 'right', 'End']])}</div>` : ''}<div class="p-grid">${num('padding', s.padding, 'In')}${num('margin', s.margin, 'Out')}</div>`)}
${part('Text', `${i.text === null ? '' : `<textarea data-text rows="1" aria-label="${['input', 'textarea'].includes(i.tag) ? 'Hint in the field' : 'Text'}">${esc(i.text)}</textarea>`}<div class="p-grid">${num('font-size', s['font-size'], 'Aa')}<select id="d-font-weight" data-prop="font-weight" aria-label="Text weight">${WEIGHTS.some(([x]) => x === s['font-weight']) ? '' : `<option selected>${esc(s['font-weight'])}</option>`}${WEIGHTS.map(([x, t]) => `<option value="${x}" ${x === s['font-weight'] ? 'selected' : ''}>${t}</option>`).join('')}</select></div><div class="p-row">${set('text-align', s['text-align'], [['start', 'left', 'Start'], ['center', 'middle', 'Center'], ['end', 'right', 'End']])}</div>${color('color', s.color, 'Color')}${i.contrast === null ? '' : `<p class="p-contrast ${i.contrast < 4.5 ? 'bad' : ''}"><b>${i.contrast.toFixed(1)}</b> ${i.contrast < 4.5 ? 'Hard to read. Normal text needs 4.5' : 'Easy to read'}</p>`}`)}
${part('Fill', color('background-color', s['background-color'], 'Color'))}
${part('Border', `<div class="p-grid">${num('border-width', s['border-width'], 'B')}${num('border-radius', s['border-radius'], 'R')}</div>${color('border-color', s['border-color'], 'Color')}`)}`;
}
function tree() {
  const box = $('.ed-layers');
  const top = box.scrollTop; const had = box.contains(document.activeElement);
  $('.ed-screens').innerHTML = ed.screens.length ? `<h2>Screens</h2>${ed.screens.map((x) => `<button type="button" data-screen-to="${esc(x.id)}" ${x.on ? 'aria-current="true"' : ''}>${icon('desktop')}<span>${esc(screenName(x.id))}</span></button>`).join('')}` : '';
  const at = ed.tree.findIndex((t) => t.key === ed.info?.key);
  let need = at >= 0 ? ed.tree[at].depth : 0;
  for (let i = at; i > 0; i--) if (ed.tree[i].depth < need) { ed.shut.delete(ed.tree[i].key); need = ed.tree[i].depth; } // the selected layer is always visible
  let hide = Infinity;
  const rows = ed.tree.filter((t) => { if (t.depth > hide) return false; hide = ed.shut.has(t.key) ? t.depth : Infinity; return true; });
  box.innerHTML = `<h2>Layers</h2>${rows.map((t) => `<div class="layer" ${t.key === ed.info?.key ? 'data-on' : ''} style="--d:${Math.min(t.depth, 9)}">${t.kids ? `<button type="button" class="fold-layer" data-shut="${esc(t.key)}" aria-expanded="${!ed.shut.has(t.key)}" aria-label="Show what is inside ${esc(t.label)}"></button>` : '<i></i>'}<button type="button" data-pick="${esc(t.key)}" ${t.key === ed.info?.key ? 'aria-current="true"' : ''}>${icon(iconOf(t.tag))}<span>${esc(t.label.replace(/^\w[\w ]*? "(.+)"$/, '$1'))}</span></button></div>`).join('')}`;
  box.scrollTop = top;
  const now = box.querySelector('[aria-current]');
  if (had) now?.focus({ preventScroll: true });
  if (now && (now.offsetTop < box.scrollTop + 30 || now.offsetTop > box.scrollTop + box.clientHeight - 30)) box.scrollTop = Math.max(0, now.offsetTop - box.clientHeight / 2);
}

// ---------- events ----------
const style = (prop, after) => { if (!ed.info) return; const { key, label, tag, screen } = ed.info; add({ op: 'style', key, label, tag, screen, prop, after }); };
function setStyle(el) {
  if (!ed.info) return;
  let v = el.value.trim();
  if (/^-?\d+(\.\d+)?( -?\d+(\.\d+)?)*$/.test(v) && el.dataset.prop !== 'font-weight') v = v.split(' ').map((x) => `${x}px`).join(' ');
  const same = v === ed.info.style[el.dataset.prop] || (v === 'none' && !ed.info.style[el.dataset.prop]);
  const ok = same || CSS.supports(el.dataset.prop, v);
  el.toggleAttribute('aria-invalid', !ok);
  el.title = ok ? '' : 'hex' in el.dataset ? 'Write a color, for example #0f6b63' : 'Write a size, for example 16';
  if (ok && !same) style(el.dataset.prop, v);
}
function show(tab) { ed.tab = tab; for (const b of ed.node.querySelectorAll('[data-tab]')) b.setAttribute('aria-selected', String(b.dataset.tab === tab)); $('.d-props').hidden = tab !== 'design'; $('.d-list').hidden = tab !== 'changes'; }
function mode(to) { for (const x of ed.node.querySelectorAll('[data-mode]')) x.setAttribute('aria-pressed', String(x.dataset.mode === to)); send('mode', { mode: to }); ed.node.classList.toggle('trying', to === 'try'); }
function click(e) {
  const b = e.target.closest('button');
  if (!b) return;
  const d = b.dataset;
  if (d.mode) mode(d.mode);
  if (d.add) { mode('select'); send('command', { what: 'add', kind: d.add }); }
  if (d.size) { for (const x of ed.node.querySelectorAll('[data-size]')) x.setAttribute('aria-pressed', String(x === b)); ed.size = d.size; ed.height = 0; fit(); setTimeout(() => send('measure'), 80); }
  if (d.how) { ed.idea = d.how === 'idea'; ed.node.classList.toggle('sn-idea', ed.idea); for (const x of ed.node.querySelectorAll('[data-how]')) x.setAttribute('aria-pressed', String(x === b)); props(); dispatchEvent(new Event('edits')); }
  if (d.grow) grow(Number(d.grow));
  if ('other' in d) otherColor();
  if (b.matches('.sn-note-add')) note();
  if (d.zoomBy) zoomTo(scale() * (d.zoomBy > 0 ? 1.2 : 1 / 1.2));
  if ('fit' in d) { ed.zoom = 0; fit(); }
  if ('undo' in d) step(true);
  if ('redo' in d) step(false);
  if (d.tab) show(d.tab);
  if (d.shut) { if (!ed.shut.delete(d.shut)) ed.shut.add(d.shut); tree(); }
  if (d.screenTo) send('screen', { id: d.screenTo });
  if (d.pick) { send('pick', { key: d.pick }); show('design'); }
  if (d.do) send('command', { what: d.do });
  if (d.palette) { ed.open = ed.open === d.palette ? '' : d.palette; props(); $(`[data-palette="${d.palette}"]`).focus(); }
  if (d.value) style(d.prop, d.value);
  if (d.dropEdit) { ed.edits.splice(Number(d.dropEdit), 1); sync(); }
  if ('reload' in d) { ed.edits = []; ed.undone = []; keep(); $('.d-note').innerHTML = ''; list(); load(); }
}
function changed(e) {
  const el = e.target;
  if (el.matches('[data-file-pick]')) { location.hash = `#/design/${encodeURIComponent(el.value)}`; return; }
  if (el.matches('[data-all]')) ed.all = el.checked;
  if (el.matches('[data-text]')) { const { key, label, tag, screen, text } = ed.info; if (el.value !== text && el.value.trim()) add({ op: 'text', key, label, tag, screen, before: text, after: el.value }); }
  if (el.matches('[data-prop]:not([type=color])')) setStyle(el);
}
function typed(e) { if (e.target.matches('[data-note]')) ed.notes.set(ed.info?.key, e.target.value); if (e.target.matches('[type=color]')) { e.target.nextElementSibling.value = e.target.value; style(e.target.dataset.prop, e.target.value); } }
function keys(e) {
  const el = e.target;
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !el.matches('textarea, input:not([type=color])')) { e.preventDefault(); step(!e.shiftKey); }
  if (!el.matches('input[data-prop]:not([type=color]):not([data-hex])')) { if (e.key === 'Enter' && el.matches('[data-hex]')) setStyle(el); return; }
  if (e.key === 'Enter') setStyle(el);
  const m = /^(-?\d+(?:\.\d+)?)(px|rem|em|%)?$/.exec(el.value.trim());
  if (m && ['ArrowUp', 'ArrowDown'].includes(e.key)) { e.preventDefault(); el.value = `${Number(m[1]) + (e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 10 : 1)}${m[2] ?? ''}`; setStyle(el); }
}
// Called when the project changed: a new file version is loaded, unless there are changes that were not sent.
export function refreshDesign() {
  const now = S.view.designs[ed.path];
  if (!ed.ready || !now || now === ed.version || now === ed.told) return;
  ed.told = now;
  if (!ed.edits.length) { load(); $('.d-note').innerHTML = '<p>Claude changed this design. You see the new version.</p>'; } else $('.d-note').innerHTML = '<p>Claude changed this design while you worked. Your changes that are not sent belong to the old version. <button type="button" class="button small" data-reload>Drop them and show the new version</button></p>';
}
addEventListener('message', (e) => {
  if (!isOpen() || e.source !== $('iframe').contentWindow || e.data?.from !== 'canvas') return;
  const m = e.data;
  if (m.type === 'ready') {
    Object.assign(ed, { version: m.version, palette: m.palette, ready: true });
    let saved = null;
    try { saved = JSON.parse(sessionStorage.getItem(KEY())); } catch { /* no draft */ }
    ed.edits = saved?.version === m.version ? saved.edits : [];
    send('edits', { edits: ed.edits, run: ed.edits.filter((x) => ['text', 'move', 'add'].includes(x.op)).map((x) => [x, false]), clear: true });
    if (ed.node.classList.contains('trying')) send('mode', { mode: 'try' });
    if (ed.start) send('screen', { id: ed.start });
    list(); fit(); props();
  }
  if (m.type === 'height') { ed.height = Math.min(Number(m.height) || 0, 8000); fit(); }
  if (m.type === 'zoom') zoomTo(scale() * (m.by > 0 ? 0.93 : 1.075));
  if (m.type === 'state') {
    const other = m.info?.key !== ed.info?.key;
    const active = document.activeElement;
    ed.info = m.info; ed.tree = m.tree; ed.screens = m.screens; tree();
    const on = m.screens.find((x) => x.on)?.id;
    if (on) ed.start = on;
    if (kindNow() !== ed.kind) { sizeTools(kindNow()); fit(); }
    heading();
    if (other) { ed.all = false; if (m.info) show('design'); dispatchEvent(new Event('edits')); }
    // Keep the field that is used now, for example an open color picker.
    if (other || !$('.d-props').contains(active) || !active.matches('input[type=color], textarea')) {
      const id = $('.d-props').contains(active) ? active.id : ''; props(); if (id) document.getElementById(id)?.focus();
    }
  }
  if (m.type === 'edit') { const edit = cleanEdit(m.edit); if (edit) add(edit); }
  if (m.type === 'undo') step(true);
  if (m.type === 'redo') step(false);
});
