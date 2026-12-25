// Draws a prototype from short JSON. Claude writes only what is on each screen; the HTML, styles and clicks come from here.
// The result is one normal HTML file, so previews and the design editor work as with a prototype written by hand.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const LOOKS = join(import.meta.dirname, '../data/looks.json');

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const TYPES = ['text', 'email', 'password', 'date', 'time', 'number', 'tel', 'search', 'textarea', 'check'];
const TONES = ['main', 'plain', 'danger', 'good', 'warn', 'soft'];

// name: [what its value is, its own settings, how it is drawn]. x: { v value, p settings, a attributes, kids() the parts inside }
const box = (tag) => (x) => `<${tag}${x.a}>${x.kids()}</${tag}>`;
const words = (tag) => (x) => `<${tag}${x.a}>${esc(x.v)}</${tag}>`;
export const PARTS = {
  Row: ['parts', [], box('div')], Stack: ['parts', [], box('div')], Grid: ['parts', [], box('div')], Split: ['parts', [], box('div')],
  Card: ['parts', [], box('article')], Form: ['parts', [], (x) => `<form${x.a}>${x.kids()}</form>`],
  List: ['parts', [], (x) => `<ul${x.a}>${x.kids((html) => `<li>${html}</li>`)}</ul>`],
  Dialog: ['parts', ['name', 'title'], (x) => `<dialog${x.a} data-dialog="${esc(x.p.name ?? '')}" aria-label="${esc(x.p.title ?? '')}"><h2>${esc(x.p.title ?? '')}</h2>${x.kids()}</dialog>`],
  Title: ['text', [], words('h1')], Heading: ['text', [], words('h2')], Text: ['text', ['tone'], words('p')], Badge: ['text', ['tone'], words('span')],
  Alert: ['text', ['tone'], (x) => `<p${x.a} role="${x.p.tone === 'good' ? 'status' : 'alert'}">${esc(x.v)}</p>`],
  Button: ['text', ['tone', 'go', 'open', 'close', 'off'], (x) => `<button type="button"${x.a}${x.p.off ? ' disabled' : ''}>${esc(x.v)}</button>`],
  Link: ['text', ['go', 'open'], (x) => `<a href="#"${x.a}>${esc(x.v)}</a>`],
  Field: ['text', ['type', 'value', 'hint', 'error', 'options'], (x) => {
    const { type = 'text', value = '', hint = '', error, options } = x.p;
    const bad = error ? ' aria-invalid="true"' : '';
    const input = options ? `<select${bad}>${options.map((o) => `<option${o === value ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>`
      : type === 'textarea' ? `<textarea rows="3" placeholder="${esc(hint)}"${bad}>${esc(value)}</textarea>`
        : type === 'check' ? `<input type="checkbox"${value ? ' checked' : ''}${bad}>` : `<input type="${type}" value="${esc(value)}" placeholder="${esc(hint)}"${bad}>`;
    return `<label${x.a}><span>${esc(x.v)}</span>${input}${error ? `<em>${esc(error)}</em>` : ''}</label>`;
  }],
  Table: ['columns', ['rows', 'each', 'cells'], (x) => `<div${x.a}><table><thead><tr>${x.v.map((c) => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>${x.rows().map((r) => `<tr${x.row}>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`],
  // Without shapes it says which picture belongs here, and does not pretend to be one.
  Picture: ['text', ['shapes', 'size'], (x) => (x.p.shapes === undefined ? `<div${x.a} role="img" aria-label="${esc(x.v)}"><span>${esc(x.v)}</span></div>` : `<div${x.a} role="img" aria-label="${esc(x.v)}">${x.svg()}</div>`)],
  Band: ['parts', ['tone'], box('div')],
  Choose: ['text', ['options', 'value', 'off'], (x) => `<fieldset${x.a}><legend>${esc(x.v)}</legend>${(x.p.options ?? []).map((o) => `<label><input type="radio" name="${esc(x.at)}"${o === x.p.value ? ' checked' : ''}${[x.p.off].flat().includes(o) ? ' disabled' : ''}><span>${esc(o)}</span></label>`).join('')}</fieldset>`],
  Search: ['text', ['of', 'hint'], (x) => `<div${x.a} data-find="${esc(x.p.of ?? '')}" role="search"><label><span>${esc(x.v)}</span><input type="search" placeholder="${esc(x.p.hint ?? '')}" autocomplete="off"></label><p role="status"></p><button type="button" data-clear hidden>Clear the search</button></div>`],
  Pages: ['count', ['of'], (x) => `<nav${x.a} data-pages="${esc(x.v)}" data-of="${esc(x.p.of ?? '')}" aria-label="Pages"><span role="status"></span><button type="button" data-step="-1">Previous</button><button type="button" data-step="1">Next</button></nav>`],
  Loading: ['count', [], (x) => `<div${x.a} role="status" aria-label="Loading">${'<i></i>'.repeat(x.v)}</div>`],
  Terminal: ['text', [], (x) => `<pre${x.a}>${esc(x.v)}</pre>`],
  Line: ['none', [], (x) => `<hr${x.a}>`],
};
const SPECIAL = { Each: ['show'], Same: [] }; // repeat over data; the normal screen inside another state
const TOP = ['title', 'kind', 'look', 'vars', 'style', 'data', 'parts', 'nav', 'screens'];
const VARS = ['ground', 'panel', 'ink', 'soft', 'line', 'accent', 'accentInk', 'radius', 'font', 'display', 'weight', 'title', 'shadow', 'gap'];
const PAINT = ['ground', 'panel', 'ink', 'soft', 'line', 'accent', 'accentInk'];
// name: how many numbers it needs. A path has its own text instead.
const SHAPES = { rect: ['x', 'y', 'width', 'height'], circle: ['cx', 'cy', 'r'], line: ['x1', 'y1', 'x2', 'y2'], path: ['d'] };

const CSS = `*{box-sizing:border-box}[hidden]{display:none!important}body{margin:0;background:var(--ground);color:var(--ink);font:16px/1.5 var(--font)}
h1,h2,p,ul,pre{margin:0}h1,h2{font-family:var(--display);font-weight:var(--weight);line-height:1.2;text-wrap:balance}h1{font-size:var(--title,34px);line-height:1.08}h2{font-size:20px}::selection{background:var(--accent);color:var(--accentInk)}input,textarea,select{caret-color:var(--accent);accent-color:var(--accent)}
:focus-visible{outline:3px solid var(--accent);outline-offset:2px}a{color:var(--accent);text-underline-offset:3px}a:hover{text-decoration-thickness:2px}
.Nav{display:flex;flex-wrap:wrap;align-items:center;gap:6px 22px;padding:14px max(20px,calc((100% - 1080px)/2));background:var(--panel);border-bottom:1px solid var(--line)}.Nav strong{margin-right:auto;font-family:var(--display);font-weight:var(--weight);font-size:18px}.Nav a{padding:6px 0;color:var(--ink);text-decoration:none}.Nav a[aria-current]{box-shadow:0 2px var(--accent)}
.Screen{max-width:1120px;margin:0 auto;padding:calc(var(--gap)*1.8) 20px calc(var(--gap)*4)}[data-state],.Stack,.Card,.Form,.Dialog[open]{display:grid;gap:var(--gap);align-content:start;justify-items:start}
[data-state]>*,.Stack>*,.Card>*,.Form>*{min-width:0;max-width:100%}.Grid,.Split,.Row,.Table,.List,.Loading,.Card,.Alert,.Picture,.Line,.Search,.Pages,.Choose,.Stack>.Stack{justify-self:stretch}
.Row{display:flex;flex-wrap:wrap;gap:calc(var(--gap)*.75);align-items:end}.Grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(250px,100%),1fr));gap:var(--gap)}.Grid>*{max-width:560px}.Grid:has(>:nth-child(4)){grid-template-columns:repeat(auto-fill,minmax(min(250px,100%),1fr))}.Split{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);gap:calc(var(--gap)*1.8);align-items:start}
.Card{padding:var(--gap);background:var(--panel);border:1px solid var(--line);border-radius:var(--radius);box-shadow:var(--shadow);gap:calc(var(--gap)*.5)}.Form{width:min(440px,100%)}.Form>.Field,.Card>.Field{justify-self:stretch}
.List{list-style:none;padding:0}.List>li{padding:calc(var(--gap)*.7) 0;border-bottom:1px solid var(--line)}.List>li:not(:has(>:not([hidden]))){display:none}.List .Row{align-items:center;justify-content:space-between}
.Button{min-height:44px;padding:0 18px;border:1px solid var(--line);border-radius:var(--radius);background:var(--panel);color:var(--ink);font:600 15px var(--font);cursor:pointer}.Button,.Choose span,.Nav a{transition:background .15s,box-shadow .15s}.Button:not(:disabled):hover{box-shadow:inset 0 0 0 99px color-mix(in srgb,currentColor 10%,transparent)}.Button:not(:disabled):active{box-shadow:inset 0 0 0 99px color-mix(in srgb,currentColor 20%,transparent)}.Button.main{background:var(--accent);border-color:var(--accent);color:var(--accentInk)}.Button.danger{background:#b3231b;border-color:#b3231b;color:#fff}.Button:disabled{opacity:.6;cursor:default}
.Field{display:grid;gap:4px}.Field span{font-size:14px;font-weight:600}.Field input,.Field select,.Field textarea{width:100%;min-height:44px;padding:8px 12px;border:1px solid var(--line);border-radius:var(--radius);background:var(--panel);color:var(--ink);font:inherit}.Field [type=checkbox]{width:22px;min-height:22px}.Field [aria-invalid]{border:2px solid #b3231b}.Field em{color:var(--ink);font-size:14px;font-style:normal;font-weight:600}
.Text{max-width:68ch}.soft{color:var(--soft)}.Badge{padding:2px 10px;border:1px solid var(--line);border-radius:99px;font-size:13px}.Badge.good,.Alert.good{background:#dcf1e0;border-color:#8cc49a;color:#12401f}.Badge.warn,.Alert.warn{background:#fdf0cf;border-color:#dfbb62;color:#4d3800}.Badge.danger,.Alert,.Alert.danger{background:#fde4e1;border-color:#e3a19a;color:#6b150f}.Alert{padding:12px 16px;border:1px solid;border-radius:var(--radius)}
.Table{overflow-x:auto}table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}th,td{padding:10px 14px 10px 0;border-bottom:1px solid var(--line);text-align:left}th{color:var(--soft);font-size:14px}
.Picture{aspect-ratio:16/9;border-radius:var(--radius);background:var(--line);overflow:hidden;display:grid;place-items:center;color:var(--ink);font-size:14px;text-align:center}.Picture svg{display:block;width:100%;height:100%}.Loading{display:grid;gap:var(--gap)}.Loading i{height:72px;border-radius:var(--radius);background:var(--line);opacity:.6;animation:wait 1.4s ease-in-out infinite alternate}@keyframes wait{to{opacity:.3}}.Line{width:100%;border:0;border-top:1px solid var(--line)}
.Terminal{width:100%;overflow-x:auto;white-space:pre-wrap;font:14px/1.6 ui-monospace,Menlo,Consolas,monospace}.Dialog{width:min(480px,calc(100% - 32px));padding:calc(var(--gap)*1.4);border:1px solid var(--line);border-radius:var(--radius);background:var(--panel);color:var(--ink)}.Dialog::backdrop{background:#0008}
.Band{display:grid;gap:var(--gap);justify-items:start;justify-self:stretch;padding:calc(var(--gap)*2) 0;background:var(--panel);box-shadow:0 0 0 100vmax var(--panel);clip-path:inset(0 -100vmax)}.Band>*{min-width:0;max-width:100%}.Band.main{background:var(--ink);color:var(--ground);box-shadow:0 0 0 100vmax var(--ink)}.Band.main .Text,.Band.main .Link,.Band.main .Field em{color:inherit}.Band.main :focus-visible{outline-color:var(--ground)}[data-state]>.Band:first-child{margin-top:calc(var(--gap)*-1.8)}
.Search{display:flex;flex-wrap:wrap;align-items:end;gap:6px 14px}.Search label{display:grid;gap:4px;flex:0 1 400px;font-size:14px;font-weight:600}.Search input{width:100%;min-height:44px;padding:8px 12px;border:1px solid var(--soft);border-radius:var(--radius);background:var(--panel);color:var(--ink);font:400 16px var(--font)}.Search p,.Pages span{padding:10px 0;color:var(--soft);font-variant-numeric:tabular-nums}.Search p:empty{position:absolute}.Search button,.Pages button{min-height:44px;padding:0 14px;border:1px solid var(--line);border-radius:var(--radius);background:var(--panel);color:var(--ink);font:600 15px var(--font);cursor:pointer}.Pages{display:flex;flex-wrap:wrap;align-items:center;gap:8px}.Pages span{margin-right:auto}.Pages button:disabled{opacity:.5;cursor:default}
.Choose{display:flex;flex-wrap:wrap;gap:8px;min-width:0;margin:0;padding:0;border:0}.Choose legend{padding:0 0 6px;font-size:14px;font-weight:600}.Choose label{position:relative}.Choose input{position:absolute;inset:0;opacity:0;margin:0;width:100%;height:100%;cursor:pointer}.Choose span{display:grid;place-items:center;min-width:64px;min-height:44px;padding:0 14px;border:1px solid var(--line);border-radius:var(--radius);background:var(--panel);color:var(--ink);font-variant-numeric:tabular-nums}.Choose :checked+span{background:var(--accent);border-color:var(--accent);color:var(--accentInk);font-weight:600}.Choose :disabled+span{color:var(--soft);background:none;text-decoration:line-through}.Choose :focus-visible+span{outline:3px solid var(--accent);outline-offset:2px}
.States{position:fixed;left:12px;bottom:12px;display:flex;gap:2px;padding:3px;border-radius:8px;background:#222;font:12px system-ui}.States button{padding:5px 9px;border:0;border-radius:6px;background:none;color:#fff;font:inherit;cursor:pointer}.States button[aria-pressed=true]{background:#fff;color:#222}
.mobile .Screen{padding-inline:16px}.mobile h1{font-size:min(var(--title,34px),30px)}@media(max-width:700px){.Nav strong{flex-basis:100%}.Split{grid-template-columns:minmax(0,1fr)}h1{font-size:min(var(--title,34px),36px)}}@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}`;

const SCRIPT = `(()=>{const all=[...document.querySelectorAll('[data-screen]')],past=[];let now=all[0]?.dataset.screen;
const show=(id,state='normal',back)=>{const to=all.find(s=>s.dataset.screen===id);if(!to)return;if(!back&&id!==now)past.push(now);now=id;document.querySelectorAll('dialog[open]').forEach(d=>d.close());all.forEach(s=>{s.hidden=s!==to});
to.querySelectorAll('[data-state]').forEach(s=>{s.hidden=s.dataset.state!==state});to.querySelectorAll('[data-to-state]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.toState===state));scrollTo(0,0)};
document.addEventListener('click',e=>{const b=e.target.closest('a,button');if(!b)return;const d=b.dataset;if(b.localName==='a')e.preventDefault();if('close' in d)b.closest('dialog')?.close();
if(d.open)b.closest('[data-state]').querySelector('[data-dialog="'+CSS.escape(d.open)+'"]')?.showModal();if(d.toState)show(now,d.toState);if(d.go==='back')show(past.pop()??now,'normal',true);else if(d.go)show(...d.go.split('/'))});
const lists=(s,to)=>{const t=s.closest('[data-state]'),of=s.dataset.find??s.dataset.of,q=t.querySelector('[data-find="'+CSS.escape(of)+'"]'),p=t.querySelector('[data-of="'+CSS.escape(of)+'"]'),rows=[...t.querySelectorAll('[data-row="'+CSS.escape(of)+'"]')],text=(q?.querySelector('input').value??'').trim(),words=text.toLowerCase().split(/\\s+/);
const hit=rows.filter(r=>words.every(w=>r.textContent.toLowerCase().includes(w))),n=p?+p.dataset.pages:hit.length,at=Math.max(0,Math.min(to??0,Math.ceil(hit.length/(n||1))-1)),seen=hit.slice(at*n,at*n+n);rows.forEach(r=>{r.hidden=!seen.includes(r)});
if(q){q.querySelector('p').textContent=!text?'':hit.length?hit.length+' found':'Nothing found for "'+text+'"';q.querySelector('[data-clear]').hidden=!text}
if(p){p.dataset.at=at;p.hidden=hit.length<=n;p.querySelector('span').textContent=hit.length?at*n+1+' to '+(at*n+seen.length)+' of '+hit.length:'';const[b,f]=p.querySelectorAll('button');b.disabled=!at;f.disabled=(at+1)*n>=hit.length}};
let wait;document.addEventListener('input',e=>{const s=e.target.closest('[data-find]');if(s){clearTimeout(wait);wait=setTimeout(lists,250,s)}});
document.addEventListener('click',e=>{const s=e.target.closest('[data-clear]')?.closest('[data-find]'),b=e.target.closest('[data-step]'),p=b?.closest('[data-of]');if(s){const i=s.querySelector('input');i.value='';lists(s);i.focus()}if(p)lists(p,+p.dataset.at+ +b.dataset.step)});
document.querySelectorAll('[data-find],[data-of]').forEach(s=>lists(s));
const byHash=()=>show(...decodeURIComponent(location.hash.slice(1)).split('/'));addEventListener('hashchange',byHash);if(location.hash)byHash()})()`;

// Returns { html, errors }. An error says where: "SCR-ROOM/2/0" is the first part inside the third part of SCR-ROOM.
export function draw(spec) {
  const errors = [];
  const bad = (at, text) => { errors.push(`${at}: ${text}`); return ''; };
  if (!isObject(spec) || !isObject(spec.screens) || !Object.keys(spec.screens).length) return { html: '', errors: ['screens is missing: {"screens": {"SCR-HOME": [{"Title": "Hello"}]}}'] };
  const looks = JSON.parse(readFileSync(LOOKS, 'utf8'));
  const look = looks.find((l) => l.id === (spec.look ?? 'clear-blue'));
  for (const k of Object.keys(spec)) if (!TOP.includes(k)) bad(k, `unknown. Use ${TOP.join(', ')}`);
  if (!look) bad('look', `unknown "${spec.look}". Use ${looks.map((l) => l.id).join(', ')}`);
  for (const k of Object.keys(spec.vars ?? {})) if (!VARS.includes(k)) bad(`vars.${k}`, `unknown. Use ${VARS.join(', ')}`);
  const own = isObject(spec.parts) ? spec.parts : {};
  for (const k of Object.keys(own)) if (PARTS[k] || SPECIAL[k]) bad(`parts.${k}`, 'this name is taken by a ready part');
  const css = (at, rules) => Object.entries(isObject(rules) ? rules : bad(at, 'must be {"css-name": "value"}') || {}).map(([k, v]) => (/^[a-z-]+$/i.test(k) && /^[^;{}<>\\]+$/.test(String(v)) ? `${k}:${v}` : bad(at, `not a plain CSS rule: ${k}`))).join(';');

  const screens = Object.fromEntries(Object.entries(spec.screens).map(([id, s]) => [id, Array.isArray(s) ? { parts: s } : isObject(s) ? s : {}]));
  const goes = (at, to) => {
    const [id, state = 'normal', more] = String(to).split('/');
    if (to !== 'back' && (!Object.hasOwn(screens, id) || more !== undefined || (state !== 'normal' && !screens[id].states?.[state]))) bad(at, `go leads to nothing: ${to}`);
    return ` data-go="${esc(to)}"`;
  };
  // "{name}" is filled from the data row or the settings of an own part. A value that is only "{name}" keeps its type.
  const fill = (v, scope, at) => {
    if (Array.isArray(v)) return v.map((x) => fill(x, scope, at));
    if (typeof v !== 'string' || !scope) return v;
    const get = (k) => (Object.hasOwn(scope, k) ? scope[k] : bad(at, `{${k}} has no value`));
    const whole = /^\{(\w+)\}$/.exec(v);
    return whole ? get(whole[1]) : v.replace(/\{(\w+)\}/g, (_, k) => get(k));
  };

  function part(node, at, scope, ctx, deep = 0, row = '') {
    if (deep > 15) return bad(at, 'parts are inside each other without end');
    if (typeof node === 'string') node = { Text: node };
    const [name, ...props] = isObject(node) ? Object.keys(node) : [];
    if (!name) return bad(at, 'a part must be text or {"Part": value}');
    const allowed = PARTS[name]?.[1] ?? SPECIAL[name];
    if (!allowed && !Object.hasOwn(own, name)) return bad(at, `unknown part "${name}". Use ${[...Object.keys(PARTS), ...Object.keys(SPECIAL), ...Object.keys(own)].join(', ')}`);
    const inside = (list, sc, wrap = (h) => h) => (Array.isArray(list) ? list.map((n, i) => (isObject(n) && 'Each' in n ? each(n, `${at}/${i}`, sc).map(wrap).join('') : wrap(part(n, `${at}/${i}`, sc, ctx, deep + 1)))).join('') : bad(at, `${name} needs a list of parts`));
    const rowOf = (from) => (typeof from === 'string' ? ` data-row="${esc(fill(from, scope, at))}"` : '');
    const rowsOf = (from, scp = scope, at_ = at) => { const found = fill(from, scp, at_); const rows = Array.isArray(found) ? found : spec.data?.[found]; return Array.isArray(rows) ? rows.map((r) => (isObject(r) ? r : { value: r })) : (bad(at_, `data has no list "${from}"`), []); };
    function each(n, where, sc) { return rowsOf(n.Each, sc, where).map((r, i) => part(n.show, `${where}:${i}`, { ...sc, ...r }, ctx, deep + 1, rowOf(n.Each))); }
    if (name === 'Same') return ctx.same ? inside(ctx.same, scope) : bad(at, 'Same is only for a state');
    if (name === 'Each') return each(node, at, scope).join('');
    if (!allowed) return part(own[name], at, { ...scope, value: fill(node[name], scope, at), ...Object.fromEntries(props.map((k) => [k, fill(node[k], scope, at)])) }, ctx, deep + 1, row);

    for (const k of props) if (k !== 'css' && !allowed.includes(k)) bad(at, `${name} has no "${k}". Use ${[...allowed, 'css'].join(', ')}`);
    const p = Object.fromEntries(props.filter((k) => !['cells', 'rows', 'css'].includes(k)).map((k) => [k, fill(node[k], scope, at)]));
    const [kind, , html] = PARTS[name];
    let v = kind === 'parts' ? node[name] : fill(node[name], scope, at);
    if (kind === 'text' && !['string', 'number'].includes(typeof v)) return bad(at, `${name} needs text`);
    if (kind === 'columns' && !Array.isArray(v)) return bad(at, 'Table needs a list of column names');
    if (kind === 'count' && !(Number.isInteger(v) && v > 0 && v <= 20)) return bad(at, `${name} needs a number from 1 to 20`);
    if (p.tone !== undefined && !TONES.includes(p.tone)) bad(at, `unknown tone "${p.tone}". Use ${TONES.join(', ')}`);
    if (p.type !== undefined && !TYPES.includes(p.type)) { bad(at, `unknown type "${p.type}". Use ${TYPES.join(', ')}`); p.type = 'text'; }
    if (p.options !== undefined && !Array.isArray(p.options)) { bad(at, 'options must be a list'); p.options = []; }
    if (['Search', 'Pages'].includes(name) && !Array.isArray(spec.data?.[p.of])) bad(at, `${name} needs "of": the name of a list in data`);
    if (p.open !== undefined) ctx.opens.push([at, p.open]);
    if (name === 'Dialog') ctx.dialogs.push(p.name);
    const a = ` id="${esc(at)}" class="${name}${p.tone ? ` ${esc(p.tone)}` : ''}"${node.css ? ` style="${esc(css(at, node.css))}"` : ''}${p.go !== undefined ? goes(at, p.go) : ''}${p.open !== undefined ? ` data-open="${esc(p.open)}"` : ''}${p.close ? ' data-close' : ''}${row}`;
    const cell = (c, where, sc) => (isObject(c) ? part(c, where, sc, ctx, deep + 1) : esc(fill(c, sc, at)));
    const rows = () => {
      const made = node.each !== undefined ? rowsOf(node.each).map((r, i) => [node.cells, { ...scope, ...r }, i]) : (Array.isArray(node.rows) ? node.rows : []).map((r, i) => [r, scope, i]);
      return made.map(([cells, sc, i]) => (Array.isArray(cells) && cells.length === v.length ? cells.map((c, n) => cell(c, `${at}:${i}/${n}`, sc)) : (bad(at, `row ${i} needs ${v.length} cells`), [])));
    };
    const svg = () => {
      const [w, h] = String(p.size ?? '320 180').split(' ').map(Number);
      if (!(w > 0 && h > 0)) return bad(at, 'size is "width height", for example "320 180"');
      return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${(Array.isArray(p.shapes) ? p.shapes : []).map((s) => {
        const [shape, ...rest] = Array.isArray(s) ? s : [];
        const names = Object.hasOwn(SHAPES, shape ?? '') ? SHAPES[shape] : null;
        const values = rest.slice(0, names?.length);
        const [color, wide] = rest.slice(names?.length);
        if (!names || !PAINT.includes(color) || (wide !== undefined && !(wide > 0)) || !values.every((x) => (shape === 'path' ? /^[MLHVCSQTAZ\d\s.,-]+$/i.test(x) : Number.isFinite(x)))) return bad(at, `shape ${JSON.stringify(s)} is not right. Use [${Object.entries(SHAPES).map(([k, n]) => `"${k}", ${n.join(', ')}`).join('] or [')}], then a color (${PAINT.join(', ')}), then a line width if it is not filled`);
        const paint = wide || shape === 'line' ? `fill="none" stroke="var(--${color})" stroke-width="${wide ?? 2}" stroke-linecap="round" stroke-linejoin="round"` : `fill="var(--${color})"`;
        return `<${shape} ${names.map((n, i) => `${n}="${esc(values[i])}"`).join(' ')} ${paint}/>`;
      }).join('')}</svg>`;
    };
    return html({ v, p, a, at, svg, row: node.each === undefined ? '' : rowOf(node.each), rows, kids: (wrap) => inside(v, scope, wrap) });
  }

  const drawn = Object.entries(screens).map(([id, s], i) => {
    for (const k of Object.keys(s)) if (!['parts', 'states', 'nav', 'kind'].includes(k)) bad(id, `unknown "${k}". Use parts, states, nav, kind`);
    if (!/^[\w.-]{1,80}$/.test(id)) bad(id, 'a screen id has only letters, numbers, - . and _');
    const states = [['normal', s.parts], ...Object.entries(s.states ?? {})];
    const nav = s.nav ?? spec.nav;
    const body = states.map(([state, parts]) => {
      const at = state === 'normal' ? id : `${id}@${state}`;
      const ctx = { same: state === 'normal' ? null : s.parts, opens: [], dialogs: [] };
      const html = Array.isArray(parts) ? parts.map((n, k) => part(n, `${at}/${k}`, null, ctx)).join('\n') : bad(at, 'needs a list of parts');
      for (const [where, name] of ctx.opens) if (!ctx.dialogs.includes(name)) bad(where, `open leads to no Dialog: ${name}`);
      return `<div data-state="${esc(state)}"${state === 'normal' ? '' : ' hidden'}>\n${html}\n</div>`;
    }).join('\n');
    const links = Array.isArray(nav) ? `<nav class="Nav"><strong>${esc(spec.title ?? 'Prototype')}</strong>${nav.map((n) => (Array.isArray(n) && n.length === 2 ? `<a href="#"${goes(`${id} nav`, n[1])}${n[1] === id ? ' aria-current="page"' : ''}>${esc(n[0])}</a>` : bad(`${id} nav`, 'use ["Text", "SCR-ID"]'))).join('')}</nav>` : '';
    return `<section id="${esc(id)}" data-screen="${esc(id)}" class="${esc(s.kind ?? spec.kind ?? 'web')}"${i ? ' hidden' : ''}>${links}<main class="Screen">${body}</main>${states.length > 1 ? `<div class="States" role="group" aria-label="State of the screen">${states.map(([n], k) => `<button type="button" data-to-state="${esc(n)}" aria-pressed="${!k}">${esc(n)}</button>`).join('')}</div>` : ''}</section>`;
  }).join('\n');

  const vars = { gap: look?.vars.density === 'compact' ? '12px' : '18px', ...look?.vars, ...spec.vars };
  const root = css('vars', Object.fromEntries(VARS.filter((k) => vars[k] !== undefined).map((k) => [`--${k}`, vars[k]])));
  const style = Object.entries(spec.style ?? {}).map(([k, rules]) => (PARTS[k] ? `.${k}{${css(`style.${k}`, rules)}}` : bad(`style.${k}`, 'is not a ready part'))).join('');
  return { errors: [...new Set(errors)], html: `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(spec.title ?? 'Prototype')}</title>
<style>:root{${root}}
${CSS}${style}</style></head><body>
${drawn}
<script>${SCRIPT}</script></body></html>
` };
}

// What the model asks for and the drawing does not have. Not an error: a draft may be half done.
export function notDrawn(spec, model) {
  return (model?.screens ?? []).flatMap((s) => {
    const it = spec.screens[s.id];
    if (!it) return [`${s.id} is not drawn`];
    return ['loading', 'empty', 'error'].filter((k) => s.shows?.[k] && !String(s.shows[k]).startsWith('n/a') && !it.states?.[k]).map((k) => `${s.id} has no "${k}" state`);
  });
}

// What often makes a drawing weak. Not an error either: sometimes there is a good reason, and then the review says it.
export function weak(spec) {
  const out = [];
  const walk = (v, see) => { if (Array.isArray(v)) v.forEach((x) => walk(x, see)); else if (isObject(v)) { see(v); Object.values(v).forEach((x) => walk(x, see)); } };
  if (!Object.keys(spec.vars ?? {}).length && !Object.keys(spec.style ?? {}).length) out.push('the look is not changed for this app: set vars or style');
  const vague = new Set();
  walk([spec.parts, spec.screens], (n) => { if (typeof n.Button === 'string' && /^(submit|ok|okay|yes|no|go|send|click here|continue)$/i.test(n.Button.trim())) vague.add(n.Button); });
  if (vague.size) out.push(`a button should say what happens, not only "${[...vague].join('", "')}"`);
  let bare = false;
  walk([spec.parts, spec.screens], (n) => { if ('Picture' in n && n.shapes === undefined) bare = true; });
  if (bare) out.push('a Picture has no shapes: draw the thing, or leave the picture out');
  for (const [id, s] of Object.entries(spec.screens)) {
    const [lists, helped] = [new Set(), new Set()];
    walk(Array.isArray(s) ? s : s.parts, (n) => { for (const l of [n.Each, n.each]) if (typeof l === 'string') lists.add(l); if (n.of) helped.add(n.of); });
    for (const l of lists) if (!helped.has(l) && spec.data?.[l]) out.push(`${id} shows "${l}" without Search or Pages: add them, or say in the review why this list stays short`);
  }
  return out;
}
