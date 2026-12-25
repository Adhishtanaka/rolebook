// Runs inside the prototype and shows one screen. The page outside only gets "found" or "not found".
(() => {
  const script = document.currentScript;
  const id = script.dataset.screen;
  script.remove();
  const css = document.createElement('style');
  document.head.append(css);
  let found = null;
  const all = () => [...document.querySelectorAll('[data-screen]')];
  const is = (el) => el.getAttribute('data-screen') === id;
  // Numbers on the buttons, asked for by the page outside. They sit outside <body>, so they do not wake show() again.
  let want = null;
  let layer = null;
  const words = (el) => String(el.tagName === 'INPUT' ? el.value : el.textContent).replace(/\s+/g, ' ').trim().toLowerCase();
  const flat = (s) => String(s ?? '').replace(/\s+/g, ' ').trim().toLowerCase();
  // The names of an input: its label (the first text in it), or what stands in it.
  const labels = (el) => [...[...(el.labels ?? [])].map((l) => { const t = document.createTreeWalker(l, 4); while (t.nextNode()) if (flat(t.currentNode.data)) return flat(t.currentNode.data); return ''; }), flat(el.getAttribute('aria-label')), flat(el.getAttribute('placeholder')), flat(el.name)];
  const visible = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth && getComputedStyle(el).visibility !== 'hidden'; };
  function mark() {
    if (!layer) { layer = document.createElement('div'); document.documentElement.append(layer); }
    layer.textContent = '';
    const inMenu = (b) => Boolean(b.closest('nav,header')); // "Search" may be a menu link and a button: the button does the work
    const buttons = [...document.querySelectorAll('button,a,[role=button],input[type=submit],input[type=button]')].sort((a, b) => inMenu(a) - inMenu(b));
    const inputs = [...document.querySelectorAll('input:not([type=submit]):not([type=button]):not([type=hidden]),select,textarea')];
    const used = new Set();
    const marks = [];
    const size = Math.round(20 * Math.min(4, Math.max(1, Number(want.zoom) || 1)));
    for (const { n, text, field } of want.marks) {
      const name = String(text).replace(/\s+/g, ' ').trim().toLowerCase();
      const el = (field ? inputs : buttons).find((b) => !used.has(b) && (field ? labels(b).includes(name) : words(b) === name) && visible(b));
      if (!el) continue;
      used.add(el); marks.push(n);
      const r = el.getBoundingClientRect();
      // A number stands before its button. A letter stands inside its input, at the end, so no label is covered.
      const x = !field ? r.left - size * 0.8 : r.width < size * 2 ? r.right + 2 : r.right - size * 1.1;
      const y = field ? r.top + Math.min(r.height, 60) / 2 - size / 2 : r.top - size * 0.65;
      const tag = document.createElement('div');
      tag.textContent = n;
      tag.style.cssText = `position:absolute;z-index:2147483647;left:${Math.max(0, x + scrollX)}px;top:${Math.max(0, y + scrollY)}px;width:${size}px;height:${size}px;border-radius:50%;background:${field ? '#1d4ed8' : '#c2185b'};color:#fff;box-shadow:0 0 0 ${size / 10}px #fff;font:700 ${size * 0.6}px/${size}px system-ui,sans-serif;text-align:center`;
      layer.append(tag);
    }
    parent.postMessage({ from: 'only', id, marks }, '*');
  }
  addEventListener('message', (e) => {
    if (e.source !== parent || !Array.isArray(e.data?.marks)) return;
    want = e.data;
    show(); mark();
    setTimeout(mark, 400); // fonts and pictures may move the buttons
  });
  function show() {
    const screens = all();
    const to = screens.find(is);
    if (found !== Boolean(to)) { found = Boolean(to); parent.postMessage({ from: 'only', id, found }, '*'); }
    if (!to) return;
    // The screen and every box around it must be open.
    for (let el = to; el && el !== document.body; el = el.parentElement) if (el.hidden) el.hidden = false;
    const others = screens.filter((x) => x !== to && !x.contains(to) && !to.contains(x));
    for (const x of others) if (!x.hidden) x.hidden = true;
    for (const x of screens) x.removeAttribute('data-rb-only');
    to.setAttribute('data-rb-only', '');
    // !important, because a style of the prototype may hide it by class or by address.
    const rules = [others.length ? '[data-screen]:not([data-rb-only]):not(:has([data-rb-only])):not([data-rb-only] *){display:none!important}' : ''];
    for (let el = to; el && el !== document.body; el = el.parentElement) if (getComputedStyle(el).display === 'none') { el.setAttribute('data-rb-open', ''); rules.push('[data-rb-open]{display:block!important;visibility:visible!important}'); }
    const text = css.textContent + rules.filter((r) => !css.textContent.includes(r)).join('');
    if (text !== css.textContent) css.textContent = text;
    if (want) mark();
  }
  function start() {
    // The prototype's own way first: many open a screen from the address.
    const to = all().find(is);
    if (to?.id && location.hash !== `#${to.id}`) location.hash = to.id;
    show();
  }
  start();
  addEventListener('load', start);
  addEventListener('hashchange', () => setTimeout(show));
  // Its scripts may hide or add screens later. show() changes nothing when all is right, so this stops by itself.
  new MutationObserver(show).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'class', 'style', 'data-screen'] });
})();
