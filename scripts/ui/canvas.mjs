// Runs inside the prototype on the Design page, in a sandbox without network. It selects and shows; the page outside keeps the list of changes.
(() => {
  const VERSION = document.currentScript.dataset.v;
  const tell = (type, data = {}) => parent.postMessage({ from: 'canvas', type, ...data }, '*');
  document.currentScript.remove();
  const host = document.createElement('div');
  const mine = (el) => el === host || el === sheet || el === forced;
  const sheet = document.createElement('style');
  let mode = 'select'; let picked = null; let edits = [];

  // ---------- names: each element keeps the selector it had in the file, also after it is moved ----------
  const keyOf = new WeakMap(); const byKey = new Map();
  const pathOf = (el) => {
    if (el.id && document.querySelectorAll(`#${CSS.escape(el.id)}`).length === 1) return `#${CSS.escape(el.id)}`;
    if (el === document.body) return 'body';
    const same = [...el.parentElement.children].filter((x) => x.localName === el.localName && !mine(x));
    return `${keyOf.get(el.parentElement) ?? pathOf(el.parentElement)} > ${CSS.escape(el.localName)}${same.length > 1 ? `:nth-of-type(${same.indexOf(el) + 1})` : ''}`;
  };
  const name = (el) => { if (!keyOf.has(el)) { const k = pathOf(el); keyOf.set(el, k); if (!byKey.get(k)?.isConnected) byKey.set(k, el); } return keyOf.get(el); };
  const SKIP = new Set(['script', 'style', 'link', 'meta', 'title', 'template', 'noscript', 'br', 'option']);
  const usable = (el) => el instanceof Element && !mine(el) && !SKIP.has(el.localName) && document.body.contains(el) && !(el.ownerSVGElement);
  function find(key) {
    let el = byKey.get(key);
    if (!el?.isConnected && !String(key).startsWith('new ')) { try { el = document.querySelector(key); } catch { el = null; } if (el) { byKey.set(key, el); keyOf.set(el, key); } }
    return el?.isConnected ? el : null;
  }
  const short = (s) => { const t = s.replace(/\s+/g, ' ').trim(); return t.length > 40 ? `${t.slice(0, 39)}…` : t; };
  const KIND = { a: 'Link', button: 'Button', input: 'Field', textarea: 'Field', select: 'List', img: 'Picture', svg: 'Icon', p: 'Text', span: 'Text', strong: 'Text', em: 'Text', article: 'Box', label: 'Label', ul: 'List', ol: 'List', li: 'List item', table: 'Table', nav: 'Navigation', header: 'Header', footer: 'Footer', main: 'Main part', form: 'Form', body: 'Page', section: 'Section' };
  // A box is named after its heading only when that sets it apart. Else a card, its inside and its list all got the same name.
  const heads = (el) => el.querySelectorAll('h1,h2,h3,h4');
  const titleOf = (el) => (el.parentElement !== document.body && heads(el).length === 1 && heads(el.parentElement).length > 1 ? heads(el)[0].textContent : '');
  const label = (el) => { const kind = KIND[el.localName] ?? (/^h[1-6]$/.test(el.localName) ? 'Heading' : 'Box'); const t = short(el.getAttribute('aria-label') || el.placeholder || el.alt || (el === document.body ? '' : el.childElementCount && !/^(a|button|label|p|li|h[1-6])$/.test(el.localName) ? titleOf(el) : [...el.childNodes].some((x) => x.nodeType === 3 && x.data.trim()) && el.localName === 'label' ? [...el.childNodes].filter((x) => x.nodeType === 3).map((x) => x.data).join(' ') : el.textContent) || ''); return t ? `${kind} "${t}"` : `${kind}${el.classList[0] ? ` ${el.classList[0]}` : ''}`; };

  // ---------- colors ----------
  const dot = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  // Read rgb() as text: a pixel can come back one step off. The canvas is only for other color forms, such as oklch().
  const rgba = (c) => { const m = /^rgba?\(([\d.]+), ([\d.]+), ([\d.]+)(?:, ([\d.]+))?\)$/.exec(c); if (m) return [m[1], m[2], m[3], (m[4] ?? 1) * 255].map((x) => Math.round(Number(x))); dot.clearRect(0, 0, 1, 1); dot.fillStyle = '#000'; dot.fillStyle = c; dot.fillRect(0, 0, 1, 1); return [...dot.getImageData(0, 0, 1, 1).data]; };
  const hex = (c) => { const [r, g, b, a] = rgba(c); return a ? `#${[r, g, b].map((x) => x.toString(16).padStart(2, '0')).join('')}` : ''; };
  const light = (c) => { const [r, g, b] = rgba(c).map((x) => { const v = x / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const ground = (el) => { for (let x = el; x; x = x.parentElement) { const s = getComputedStyle(x); if (s.backgroundImage !== 'none') return null; if (rgba(s.backgroundColor)[3] > 250) return s.backgroundColor; } return '#fff'; };
  const contrast = (el) => { const b = ground(el); if (!b || !el.textContent.trim()) return null; const [x, y] = [light(getComputedStyle(el).color), light(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  function palette() {
    const out = new Map();
    for (const s of document.styleSheets) { let rules = []; try { rules = [...s.cssRules]; } catch { /* another origin */ }
      for (const r of rules) if (r.selectorText?.includes(':root') || r.selectorText === 'html') for (const p of r.style) if (p.startsWith('--')) { const v = getComputedStyle(document.documentElement).getPropertyValue(p).trim(); if (CSS.supports('color', v) && !out.has(p)) { host.style.color = v; out.set(p, { value: `var(${p})`, name: p, color: hex(getComputedStyle(host).color) }); } } }
    const used = new Map();
    for (const el of [...document.body.querySelectorAll('*')].slice(0, 800)) { const s = getComputedStyle(el); for (const c of [s.color, s.backgroundColor]) { const h = hex(c); if (h) used.set(h, (used.get(h) ?? 0) + 1); } }
    const known = new Set([...out.values()].map((c) => c.color));
    return [...out.values(), ...[...used].sort((a, b) => b[1] - a[1]).map(([h]) => h).filter((h) => !known.has(h)).slice(0, 8).map((h) => ({ value: h, name: h, color: h }))].slice(0, 24);
  }

  // ---------- what the page outside shows ----------
  const near = (el, dir) => { let x = el[dir]; while (x && !usable(x)) x = x[dir]; return x; };
  const onlyText = (el) => ['input', 'textarea'].includes(el.localName) || (el.childElementCount === 0 && !['img', 'select', 'svg', 'body', 'hr'].includes(el.localName) && el.textContent.trim() !== '');
  const textOf = (el) => (['input', 'textarea'].includes(el.localName) ? el.placeholder : el.textContent);
  const setText = (el, t) => { if (['input', 'textarea'].includes(el.localName)) el.placeholder = t; else el.textContent = t; };
  function like(el) {
    if (!el.classList.length) return null;
    // Only on the screen that the user sees: nobody expects a change on a screen that is hidden.
    const screen = el.closest('[data-screen]')?.dataset.screen;
    const selector = (screen ? `[data-screen="${CSS.escape(screen)}"] ` : '') + el.localName + [...el.classList].map((c) => `.${CSS.escape(c)}`).join('');
    const all = [...document.querySelectorAll(selector)];
    return all.length > 1 ? { selector, count: all.length, here: all.filter((x) => x.getClientRects().length).length } : null;
  }
  const facts = (el) => ({ key: name(el), label: label(el), tag: el.localName, screen: el.closest('[data-screen]')?.dataset.screen ?? '' });
  function info(el) {
    const s = getComputedStyle(el);
    const flex = /flex|grid/.test(s.display);
    const up = el.parentElement;
    return { ...facts(el), text: onlyText(el) ? textOf(el) : null, similar: like(el), contrast: contrast(el), flex, root: el === document.body, first: !near(el, 'previousElementSibling'), last: !near(el, 'nextElementSibling'), up: up && usable(up) ? name(up) : null,
      style: { color: hex(s.color), 'background-color': hex(s.backgroundColor), 'border-color': hex(s.borderTopColor), 'font-size': s.fontSize, 'font-weight': s.fontWeight, 'text-align': s.textAlign, width: `${Math.round(el.getBoundingClientRect().width)}px`, height: `${Math.round(el.getBoundingClientRect().height)}px`, padding: s.padding, margin: s.margin, 'border-radius': s.borderRadius, 'border-width': s.borderWidth, ...(flex && { gap: s.gap === 'normal' ? '0px' : s.gap, 'flex-direction': s.flexDirection, 'justify-content': s.justifyContent, 'align-items': s.alignItems }) } };
  }
  function tree(el, depth = 0, out = []) {
    if (!usable(el) || out.length > 600) return out;
    if (el !== document.body && getComputedStyle(el).display === 'none') return out;
    out.push({ key: name(el), label: label(el), tag: el.localName, depth, kids: [...el.children].some(usable) });
    for (const c of el.children) tree(c, depth + 1, out);
    return out;
  }
  // Screens: the parts with data-screen. Showing one hides the others, the way the prototype itself does it when it can.
  const screens = () => [...document.querySelectorAll('[data-screen]')].filter(usable);
  const visible = (el) => getComputedStyle(el).display !== 'none';
  const forced = document.createElement('style');
  function goTo(id) {
    const all = screens(); const to = all.find((x) => x.dataset.screen === id);
    if (!to) return;
    const others = all.filter((x) => x !== to && !x.contains(to) && !to.contains(x));
    forced.textContent = '';
    if (all.some((x) => x.hidden)) { to.hidden = false; for (const x of others) x.hidden = true; }
    if (!visible(to) || others.some(visible)) forced.textContent = `${others.map((x) => `[data-screen="${CSS.escape(x.dataset.screen)}"]`).join(',') || '#none'}{display:none!important}${visible(to) ? '' : `[data-screen="${CSS.escape(id)}"]{display:block!important}`}`;
    picked = null; scrollTo(0, 0); report(); tall();
  }
  // The page outside shows the whole screen, so it needs the real height.
  const tall = () => tell('height', { height: Math.ceil(Math.max(document.body.getBoundingClientRect().bottom + scrollY, ...[...document.body.children].map((x) => x.getBoundingClientRect().bottom + scrollY))) });
  const report = () => { if (picked && !picked.isConnected) picked = null; tell('state', { info: picked && info(picked), tree: tree(document.body), screens: [...new Map(screens().map((x) => [x.dataset.screen, visible(x)]))].map(([id, on]) => ({ id, on })) }); place(); };

  // ---------- changes ----------
  let busy = false;
  function paint() {
    busy = true;
    for (const el of document.querySelectorAll('[data-rb]')) el.removeAttribute('data-rb');
    while (sheet.sheet.cssRules.length) sheet.sheet.deleteRule(0); // an empty text does not remove rules that were inserted
    const rule = (selector, list) => { try { const r = sheet.sheet.cssRules[sheet.sheet.insertRule(`${selector}{}`, sheet.sheet.cssRules.length)]; for (const [p, v] of list) r.style.setProperty(p, v, 'important'); } catch { /* the value is not valid CSS */ } };
    edits.forEach((e, i) => {
      if (!['style', 'remove'].includes(e.op)) return;
      const list = e.op === 'remove' ? [['display', 'none']] : [[e.prop, e.after], ...(e.prop === 'border-width' ? [['border-style', 'solid']] : [])];
      if (e.similar) return rule(e.similar, list);
      const el = find(e.key);
      if (!el) return;
      el.dataset.rb = `${el.dataset.rb ?? ''} ${i}`.trim();
      rule(`[data-rb~="${i}"]`.repeat(3), list);
    });
    queueMicrotask(() => { busy = false; });
  }
  const put = (el, into, before) => { const p = find(into); if (p && el && !el.contains(p)) p.insertBefore(el, (before && find(before)) || null); };
  function make(e) {
    const from = e.copy && find(e.copy);
    let el;
    if (from) { el = from.cloneNode(true); for (const x of [el, ...el.querySelectorAll('[id]')]) x.removeAttribute('id'); } else {
      const [tag, text] = { heading: ['h2', 'New heading'], text: ['p', 'New text'], button: ['button', 'New button'], field: ['input', 'New field'], box: ['div', ''] }[e.kind] ?? ['p', 'New text'];
      el = document.createElement(tag);
      const sample = [...document.querySelectorAll(tag)].find((x) => usable(x));
      if (sample && tag !== 'div') el.className = sample.className;
      if (text) setText(el, text); else el.style.cssText = 'min-height:80px;border:1px dashed currentColor;border-radius:8px;padding:16px';
    }
    byKey.set(e.key, el); keyOf.set(el, e.key);
    [...el.querySelectorAll('*')].forEach((x, i) => { const k = `${e.key}, part ${i + 1}`; byKey.set(k, x); keyOf.set(x, k); });
    return el;
  }
  function run(e, back) {
    if (e.op === 'text') { const el = find(e.key); if (el) setText(el, back ? e.before : e.after); }
    if (e.op === 'move') { const el = find(e.key); if (el) put(el, back ? e.fromInto : e.into, back ? e.fromNext : e.next); }
    if (e.op === 'add') { if (back) find(e.key)?.remove(); else { const el = make(e); put(el, e.into, e.next); pick(el); } }
  }
  const spot = (el, into, next) => ({ op: 'move', ...facts(el), into: name(into), next: next ? name(next) : '', fromInto: name(el.parentElement), fromNext: near(el, 'nextElementSibling') ? name(near(el, 'nextElementSibling')) : '', before: `in ${label(el.parentElement)}${near(el, 'previousElementSibling') ? `, after ${label(near(el, 'previousElementSibling'))}` : ', first'}`, after: `in ${label(into)}${next ? `, before ${label(next)}` : ', last'}` });

  // ---------- frame around the selected thing ----------
  const root = host.attachShadow({ mode: 'closed' });
  host.style.cssText = 'all:initial;position:fixed;inset:0;z-index:2147483647;pointer-events:none';
  root.innerHTML = '<style>:host{--z:1}div{position:fixed;box-sizing:border-box;pointer-events:none}.over{outline:calc(1px*var(--z)) solid #0d99ff}.on{outline:calc(1.5px*var(--z)) solid #0d99ff}.on b{position:absolute;left:50%;top:calc(100% + 6px*var(--z));transform:translateX(-50%);background:#0d99ff;color:#fff;font:500 calc(11px*var(--z))/calc(17px*var(--z)) system-ui;padding:0 calc(5px*var(--z));white-space:nowrap;border-radius:calc(3px*var(--z))}.on b.in{top:auto;bottom:calc(6px*var(--z))}.on i{position:absolute;width:calc(8px*var(--z));height:calc(8px*var(--z));background:#fff;border:calc(1px*var(--z)) solid #0d99ff;box-sizing:border-box;pointer-events:auto;touch-action:none}.on i::after{content:"";position:absolute;inset:calc(-6px*var(--z))}.e{right:calc(-4px*var(--z));top:calc(50% - 4px*var(--z));cursor:ew-resize}.s{bottom:calc(-4px*var(--z));left:calc(50% - 4px*var(--z));cursor:ns-resize}.c{right:calc(-4px*var(--z));bottom:calc(-4px*var(--z));cursor:nwse-resize}.line{background:#0d99ff}[hidden]{display:none}</style><div class="over" hidden></div><div class="on" hidden><b></b><i class="e"></i><i class="s"></i><i class="c"></i></div><div class="line" hidden></div>';
  const [over, on, line] = ['.over', '.on', '.line'].map((x) => root.querySelector(x));
  // No frame on the selected part twice, and none on the page itself: that is a line across the whole picture.
  const hover = (el) => around(over, el === picked || el === document.body ? null : el);
  document.documentElement.addEventListener('pointerleave', () => { over.hidden = true; });
  const around = (box, el) => { box.hidden = !el || mode !== 'select'; if (!el) return; const r = el.getBoundingClientRect(); Object.assign(box.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` }); };
  function place() { around(on, picked); if (picked) { const b = on.querySelector('b'); const r = picked.getBoundingClientRect(); b.textContent = `${Math.round(r.width)} × ${Math.round(r.height)}`; b.className = r.bottom > innerHeight - 30 ? 'in' : ''; } }
  function pick(el) { picked = el; over.hidden = true; }

  // ---------- mouse and keys ----------
  const at = (e) => { let el = document.elementFromPoint(e.clientX, e.clientY); while (el && !usable(el)) el = el.parentElement; return el; };
  let drag = null; let writing = null;
  const stop = (e) => { e.preventDefault(); e.stopImmediatePropagation(); };
  const capture = (type, fn) => addEventListener(type, (e) => { if (mode !== 'select' || (writing && writing.contains(e.target))) return; fn(e); }, { capture: true, passive: false });
  capture('pointerdown', (e) => {
    if (writing) writing.blur();
    const handle = e.composedPath()[0]?.className;
    if (e.target === host) return;
    stop(e);
    const el = at(e);
    if (!el) return;
    // Dragging inside the selected box moves that box. A click without a drag selects the part under the mouse.
    const whole = picked && picked !== document.body && picked !== el && picked.contains(el);
    if (!whole) { pick(el); report(); }
    drag = { el: whole ? picked : el, under: whole && el, x: e.clientX, y: e.clientY, handle: '' };
  });
  root.addEventListener('pointerdown', (e) => {
    if (e.target.localName !== 'i' || !picked) return;
    e.preventDefault(); e.stopPropagation();
    const r = picked.getBoundingClientRect();
    drag = { el: picked, x: e.clientX, y: e.clientY, handle: e.target.className, w: r.width, h: r.height };
    e.target.setPointerCapture(e.pointerId);
  });
  const slide = (e) => {
    const [dx, dy] = [e.clientX - drag.x, e.clientY - drag.y];
    if (drag.handle) {
      const size = (prop, v) => tell('edit', { edit: { op: 'style', ...facts(drag.el), prop, after: `${Math.max(8, Math.round(v))}px` } });
      if (drag.handle !== 's') size('width', drag.w + dx);
      if (drag.handle !== 'e') size('height', drag.h + dy);
      return;
    }
    if (drag.el === document.body || (!drag.go && Math.hypot(dx, dy) < 6)) return;
    // The only thing in a list item moves with its item, so no empty item stays behind.
    const item = drag.el.parentElement;
    if (!drag.go && item.localName === 'li' && item.childElementCount === 1) drag.el = item;
    drag.go = true;
    // Drop between things: before or after the one under the pointer, or into an empty box.
    let to = at(e);
    if (!to || to === drag.el || drag.el.contains(to)) { line.hidden = true; drag.drop = null; return; }
    // A card goes next to another card, not into it.
    const same = (x) => x && x !== document.body && (x.localName === drag.el.localName && x.className === drag.el.className ? x : same(x.parentElement));
    const twin = (drag.el.className || drag.el.localName === 'li') && same(to);
    if (drag.el.localName === 'li' && !twin) { line.hidden = true; drag.drop = null; return; } // an item stays in a list
    if (twin) to = twin;
    const r = to.getBoundingClientRect();
    if (to === document.body || (!twin && to.localName === 'div' && !to.childElementCount && !to.textContent.trim())) { drag.drop = [to, null]; around(line, to); line.style.opacity = '.3'; line.hidden = false; return; }
    const s = getComputedStyle(to.parentElement);
    const row = (/flex/.test(s.display) && s.flexDirection.startsWith('row')) || (/grid/.test(s.display) && s.gridTemplateColumns.split(' ').length > 1) || /^inline/.test(getComputedStyle(to).display);
    const after = row ? e.clientX > r.left + r.width / 2 : e.clientY > r.top + r.height / 2;
    let next = after ? near(to, 'nextElementSibling') : to;
    if (next === drag.el) next = near(next, 'nextElementSibling');
    drag.drop = [to.parentElement, next];
    Object.assign(line.style, { opacity: '1' }, row ? { left: `${(after ? r.right : r.left) - 1.5}px`, top: `${r.top}px`, width: '3px', height: `${r.height}px` } : { left: `${r.left}px`, top: `${(after ? r.bottom : r.top) - 1.5}px`, width: `${r.width}px`, height: '3px' });
    line.hidden = false;
  };
  addEventListener('pointermove', (e) => { if (mode !== 'select' || writing) return; if (drag) { e.preventDefault(); slide(e); } else { hover(at(e)); } }, true);
  addEventListener('pointerup', () => {
    if (drag?.drop && drag.drop[0] !== undefined) { const [into, next] = drag.drop; if (into !== drag.el.parentElement || next !== near(drag.el, 'nextElementSibling')) tell('edit', { edit: spot(drag.el, into, next) }); } else if (drag?.under && !drag.go) { pick(drag.under); report(); }
    drag = null; line.hidden = true;
  }, true);
  for (const type of ['mousedown', 'mouseup', 'click', 'submit', 'touchstart', 'dragstart', 'focusin']) capture(type, (e) => { if (type === 'focusin') return; if (e.target !== host) stop(e); });
  capture('dblclick', (e) => {
    stop(e);
    const el = at(e);
    if (!el || !onlyText(el) || ['input', 'textarea'].includes(el.localName)) return;
    pick(el); writing = el;
    const before = el.textContent;
    el.contentEditable = 'plaintext-only'; el.focus();
    getSelection().selectAllChildren(el);
    el.addEventListener('blur', () => { const after = el.textContent; el.removeAttribute('contenteditable'); writing = null; el.textContent = before; if (after !== before && after.trim()) tell('edit', { edit: { op: 'text', ...facts(el), before, after } }); }, { once: true });
  });
  addEventListener('keydown', (e) => {
    if (mode !== 'select') return;
    if (writing) { if (e.key === 'Enter' && !e.shiftKey || e.key === 'Escape') { e.preventDefault(); writing.blur(); } return; }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { stop(e); tell(e.shiftKey ? 'redo' : 'undo'); } else if (['v', 't'].includes(e.key) && !e.metaKey && !e.ctrlKey) { stop(e); if (e.key === 't') command('add', { kind: 'text' }); } else if (picked && (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'd') { stop(e); command('copy'); } else if (picked && ['Delete', 'Backspace'].includes(e.key)) { stop(e); command('remove'); } else if (picked && e.key === 'Escape') { stop(e); command('up'); } else if (picked && ['ArrowUp', 'ArrowLeft'].includes(e.key)) { stop(e); command('earlier'); } else if (picked && ['ArrowDown', 'ArrowRight'].includes(e.key)) { stop(e); command('later'); }
  }, true);
  function command(what, more = {}) {
    const el = picked;
    if (what === 'add') { const target = el && el !== document.body ? el : null; const into = target ? target.parentElement : document.body; const next = target && near(target, 'nextElementSibling'); return tell('edit', { edit: { op: 'add', kind: more.kind, into: name(into), next: next ? name(next) : '', screen: into.closest('[data-screen]')?.dataset.screen ?? '', after: `in ${label(into)}${target ? `, after ${label(target)}` : ', last'}` } }); }
    if (!el || el === document.body) return undefined;
    if (what === 'up') { if (usable(el.parentElement)) { pick(el.parentElement); report(); } return undefined; }
    if (what === 'copy') { const next = near(el, 'nextElementSibling'); return tell('edit', { edit: { op: 'add', copy: name(el), into: name(el.parentElement), next: next ? name(next) : '', screen: facts(el).screen, before: `a copy of ${label(el)}`, after: `after ${label(el)}` } }); }
    if (what === 'remove') return tell('edit', { edit: { op: 'remove', ...facts(el) } });
    const [prev, next] = [near(el, 'previousElementSibling'), near(el, 'nextElementSibling')];
    if (what === 'earlier' && prev) return tell('edit', { edit: spot(el, el.parentElement, prev) });
    if (what === 'later' && next) return tell('edit', { edit: spot(el, el.parentElement, near(next, 'nextElementSibling')) });
    return undefined;
  }
  addEventListener('message', (e) => {
    if (e.source !== parent) return;
    const m = e.data;
    if (m.type === 'edits') { edits = m.edits; if (m.run) { busy = true; for (const [x, back] of m.run) run(x, back); } if (m.clear) picked = null; paint(); report(); }
    if (m.type === 'mode') { mode = m.mode; place(); over.hidden = true; }
    if (m.type === 'pick') { const el = find(m.key); if (el) { pick(el); el.scrollIntoView({ block: 'nearest' }); report(); } }
    if (m.type === 'command') command(m.what, m);
    if (m.type === 'screen') goTo(m.id);
    if (m.type === 'zoom') host.style.setProperty('--z', 1 / m.zoom);
    if (m.type === 'measure') tall();
    if (m.type === 'over') hover(m.key && find(m.key));
  });
  addEventListener('wheel', (e) => { if (e.ctrlKey || e.metaKey) { e.preventDefault(); tell('zoom', { by: e.deltaY }); } }, { passive: false });
  addEventListener('scroll', place, true); addEventListener('resize', place);
  let timer;
  new MutationObserver(() => { if (busy) return; clearTimeout(timer); timer = setTimeout(() => { for (const e of edits) if (e.op === 'text') { const el = find(e.key); if (el && textOf(el) === e.before) run(e); } paint(); report(); }, 120); }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden', 'open', 'style'] });
  document.head.append(forced, sheet); document.documentElement.append(host);
  for (const el of [...document.body.querySelectorAll('*')].slice(0, 5000)) if (usable(el)) name(el);
  tell('ready', { version: VERSION, palette: palette() });
  report(); tall();
})();
