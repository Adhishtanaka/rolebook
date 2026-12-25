// Sequence diagrams: who sends what to whom, from top to bottom. Failure paths are framed where they start.
import { prompt } from '/ui/ask.mjs';
import { ATTACKER } from '/ui/model.mjs';
import { label } from '/ui/diagram.mjs';
import { esc } from '/ui/text.mjs';
import { S, block, empty, fold, itemHref, list, notYet, page, ref, say, table } from '/ui/store.mjs';

const LINE = 16;
const ACTOR = { person: 'Person', system: 'Other system' };
// shortcut: text width is guessed per letter (wide letters count more), measure in the browser if text ever touches.
const width = (line, px = 1) => [...line].reduce((n, c) => n + (/[A-HJ-Zmw@%_—]/.test(c) ? 9.4 : /[ijlt.,:;'|! ]/.test(c) ? 4.6 : 7), 0) * px;
// Long words such as addresses are cut into pieces, so every line fits its place.
const lines = (text, max) => label(String(text).replace(new RegExp(`\\S{${max}}(?=\\S)`, 'g'), '$& '), max).lines;
const arrows = (v) => list(v).filter((s) => s?.from && s?.to);

// Places everything. Exported so that a test can check that no text or box covers another.
export function sequenceLayout(flow) {
  const main = arrows(flow.steps).map((s, i) => ({ ...s, n: `${i + 1}.` }));
  const paths = list(flow.paths).map((p) => ({ ...p, steps: arrows(p.steps).map((s, i) => ({ ...s, n: `${p.id}.${i + 1}` })) }));
  const all = [...main, ...paths.flatMap((p) => p.steps)];
  // The attacker of a threat is not in the model. It stands first.
  const ids = [...new Set(all.flatMap((s) => [s.from, s.to]))].sort((a, b) => (b === ATTACKER) - (a === ATTACKER));
  const heads = ids.map((id) => {
    const item = S.items.get(id);
    const actor = item?.type === 'actors';
    const title = id === ATTACKER ? 'Attacker' : item?.title ?? id;
    const sub = actor ? ACTOR[item.raw.kind] ?? '' : item?.raw.tech ?? '';
    const w = Math.round(Math.min(190, Math.max(120, width(title, 1.1) + 30)));
    const h = 16 + lines(title, Math.floor((w - 16) / 9)).length * 19 + (sub ? lines(sub, Math.floor((w - 16) / 8)).length * 17 : 0);
    return { id, title, sub, w, h, kind: id === ATTACKER ? ATTACKER : actor ? (item.raw.kind === 'person' ? 'person' : 'outside') : item?.raw.kind ?? 'app' };
  });
  const at = new Map(heads.map((h, i) => [h.id, i]));
  for (const s of all) {
    s.a = at.get(s.from); s.b = at.get(s.to);
    s.lines = lines(`${s.n} ${s.text ?? ''}`, 28);
    s.sent = s.sends ? lines(s.sends, 30) : [];
    s.w = Math.ceil(Math.max(...s.lines.map((l) => width(l, 1.08)), ...s.sent.map((l) => l.length * 7.7))) + 12;
  }
  const tall = Math.max(0, ...heads.map((h) => h.h));
  // Columns move apart until each text fits between its two lifelines.
  const gap = heads.slice(1).map((h, i) => (heads[i].w + h.w) / 2 + 20);
  let right = (heads.at(-1)?.w ?? 0) / 2;
  for (const s of [...all].sort((x, y) => Math.abs(x.a - x.b) - Math.abs(y.a - y.b))) {
    const [from, to] = [Math.min(s.a, s.b), Math.max(s.a, s.b)];
    const need = from === to ? s.w + 46 : s.w + 20;
    if (from === to && from === gap.length) { right = Math.max(right, need); continue; }
    const end = from === to ? from + 1 : to;
    const more = need - gap.slice(from, end).reduce((n, g) => n + g, 0);
    if (more > 0) for (let i = from; i < end; i++) gap[i] += more / (end - from);
  }
  const x = [10 + (heads[0]?.w ?? 0) / 2];
  for (const g of gap) x.push(x.at(-1) + g);
  heads.forEach((h, i) => { h.cx = x[i]; h.x = x[i] - h.w / 2; h.y = 10; h.h = tall; });
  const total = Math.ceil(Math.max(300, x.at(-1) + right + 12));
  const top = 20 + tall;

  let y = top + 14;
  const rows = []; const frames = []; let halt;
  const put = (s, inside) => {
    const self = s.a === s.b;
    const h = s.lines.length * LINE + (s.sent.length ? s.sent.length * LINE + 3 : 0);
    const [x1, x2] = [x[s.a], x[s.b]];
    const line = self ? y + 4 : y + h + 7;
    rows.push({ ...s, self, inside, x1, x2, line, box: { x: self ? x1 + 36 : (x1 + x2 - s.w) / 2, y, w: s.w, h: h + 2 } });
    y = self ? y + Math.max(h, 26) + 18 : line + 18;
  };
  const failure = (p) => {
    const text = lines(`If it fails, ${p.id}: ${p.title}`, Math.min(90, Math.floor((total - 40) / 9)));
    const frame = { id: p.id, ends: p.ends, x: 4, y, w: total - 8, title: { x: 14, y: y + 8, w: Math.ceil(Math.max(...text.map((l) => width(l, 1.1)))) + 12, h: text.length * 17 + 4, lines: text } };
    y += frame.title.h + 26;
    for (const s of p.steps) put(s, true);
    if (p.ends) { frame.stop = { x: 14, y: y - 4, w: 92, h: 18 }; y += 20; }
    frame.h = y - frame.y;
    frames.push(frame);
    y += 20;
  };
  const inPlace = (p) => Number.isInteger(p.after) && p.after >= 1 && p.after <= main.length;
  // Where a defence stops an attack: a sign on the lifeline of the target, in a band of its own.
  const stopAt = (s) => {
    const name = lines(flow.stop.name ?? '', 24).filter(Boolean);
    const w = Math.ceil(Math.max(width('Stopped here', 1.15), ...name.map((l) => width(l, 1.1)))) + 46;
    halt = { x: Math.max(4, Math.min(total - 4 - w, x[s.b] - w / 2)), y: y - 10, w, h: 24 + name.length * LINE, lines: name };
    y = halt.y + halt.h + 14;
  };
  main.forEach((s, i) => { put(s, false); if (flow.stop?.step === i + 1) stopAt(s); for (const p of paths.filter((q) => inPlace(q) && q.after === i + 1)) failure(p); });
  for (const p of paths.filter((q) => !inPlace(q))) failure(p); // a wrong "after" still shows
  return { heads, rows, frames, halt, width: total, height: y + 4, top };
}

const texts = (ls, x, y, step = LINE) => ls.map((l, i) => `<text x="${x}" y="${y + i * step}">${esc(l)}</text>`).join('');
const rect = (b, cls) => `<rect class="${cls}" x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="3"/>`;
const haltSign = (b) => `<g class="sq-halt">${rect(b, 'sq-halt-box')}<path class="sq-halt-sign" d="M${b.x + 14} ${b.y + 8}h8l6 6v8l-6 6h-8l-6-6v-8z"/><path class="sq-halt-bar" d="M${b.x + 13} ${b.y + 18}h10"/><text class="sq-halt-word" x="${b.x + 36}" y="${b.y + 17}">Stopped here</text>${texts(b.lines, b.x + 36, b.y + 33)}</g>`;

export function sequenceDrawing(flow) {
  const g = sequenceLayout(flow);
  if (!g.rows.length) return '';
  const name = flow.title ?? flow.id;
  const mark = `sq-${String(flow.id).replace(/[^\w-]/g, '-')}`;
  const frames = g.frames.map((f) => `${rect(f, 'sq-frame')}<path class="sq-side" d="M${f.x + 1.5} ${f.y}v${f.h}"/>`).join('');
  const life = g.heads.map((h) => `<path class="sq-life" d="M${h.cx} ${h.y + h.h}V${g.height - 4}"/>`).join('');
  const titles = g.frames.map((f) => `<g class="sq-title">${rect({ x: f.x + 3, y: f.y, w: f.w - 3, h: f.title.h + 14 }, 'sq-band')}${texts(f.title.lines, f.title.x + 6, f.title.y + 15, 17)}</g>${f.stop ? `<g class="sq-stop">${rect(f.stop, 'sq-in')}<text x="${f.stop.x + 6}" y="${f.stop.y + 13}">Stops here</text></g>` : ''}`).join('');
  const messages = g.rows.map((r) => {
    const d = r.self ? `M${r.x1} ${r.line}h28v20h-26` : `M${r.x1} ${r.line}H${r.x2 > r.x1 ? r.x2 - 1 : r.x2 + 1}`;
    const red = r.inside || r.from === ATTACKER;
    const at = r.self ? r.box.x + 6 : r.box.x + r.box.w / 2;
    const sent = r.sent.map((l, i) => `<text class="sq-sends" x="${at}" y="${r.box.y + 14 + (r.lines.length + i) * LINE}">${esc(l)}</text>`).join('');
    const inner = `${rect(r.box, r.inside ? 'sq-in' : 'sq-out')}<path class="sq-arrow${r.back ? ' sq-back' : ''}" d="${d}" marker-end="url(#${mark}${red ? 'bad' : ''})"/>${texts(r.lines, at, r.box.y + 12)}${sent}`;
    const item = r.ref ? S.items.get(r.ref) : undefined;
    const cls = `sq-msg${r.self ? ' sq-self' : ''}${red ? ' sq-bad' : ''}`;
    return `<g class="${cls}" data-a="${esc(r.from)}" data-b="${esc(r.to)}">${item ? `<a class="sq-link" href="${itemHref(r.ref)}" aria-label="${esc(`${r.n} ${r.text}. Opens ${r.ref}: ${item.title}`)}"><title>${esc(`${r.ref}: ${item.title}`)}</title>${inner}</a>` : inner}</g>`;
  }).join('');
  const head = (h) => (h.id === ATTACKER ? `<span class="part sq-head sq-attacker"><b>${h.title}</b></span>` : `<a class="part sq-head k-${esc(h.kind)}" href="${itemHref(h.id)}"><b>${esc(h.title)}</b>${h.sub ? `<small>${esc(h.sub)}</small>` : ''}</a>`);
  const heads = g.heads.map((h) => `<foreignObject x="${h.x}" y="${h.y}" width="${h.w}" height="${h.h}" data-node="${esc(h.id)}">${head(h)}</foreignObject>`).join('');
  // The same frame as drawing() in diagram.mjs, so that the zoom buttons work.
  return `<figure class="drawing"><div class="tools"><span>${esc(name)}</span><button type="button" data-zoom="-1" aria-label="Smaller">&minus;</button><button type="button" data-zoom="0">Fit</button><button type="button" data-zoom="1" aria-label="Larger">+</button></div>
<div class="sheet" tabindex="0" role="group" aria-label="${esc(name)}"><svg width="${g.width}" height="${g.height}" viewBox="0 0 ${g.width} ${g.height}" data-w="${g.width}" data-h="${g.height}"><defs>${['', 'bad'].map((c) => `<marker id="${mark}${c}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M1 1 9 5 1 9" class="sq-tip ${c}"/></marker>`).join('')}</defs>${frames}${life}${titles}${messages}${g.halt ? haltSign(g.halt) : ''}<g class="sq-heads"><rect class="sq-out" width="${g.width}" height="${g.top}"/>${heads}</g></svg></div></figure>`;
}

// The same steps as words, for a screen reader and for a small screen.
export function stepsTable(flow) {
  const name = (id) => esc(S.items.get(id)?.title ?? id);
  const row = (s, n) => [esc(n), name(s.from), name(s.to), `${s.back ? '<span class="quiet">Answer:</span> ' : ''}${say(s.text ?? '')}`, s.ref ? ref(s.ref, { title: false }) : ''];
  return table(['No.', 'From', 'To', 'What happens', 'Opens'], [
    ...arrows(flow.steps).map((s, i) => row(s, i + 1)),
    ...list(flow.paths).flatMap((p) => [[`<b>${esc(p.id)}</b>`, '', '', `<b>If it fails after step ${esc(p.after)}: ${esc(p.title)}</b>${p.ends ? ' It stops here.' : ''}`, ''], ...arrows(p.steps).map((s, i) => row(s, `${p.id}.${i + 1}`))]),
  ]);
}

const one = (f) => `${sequenceDrawing(f) || empty('This sequence has no steps yet.')}${fold(`sq-t-${esc(f.id)}`, 'Steps as a table', esc(f.title), stepsTable(f))}`;
const acts = (more = '') => `<p class="page-acts">${prompt('add', 'Add a sequence')}${more}</p>`;

function missing(cases, flows) {
  const must = new Set(list(S.view.model.requirements).filter((r) => r.priority === 'must').map((r) => r.id));
  const rows = cases.filter((u) => !flows.some((f) => f.usecase === u.id)).map((u) => [ref(u.id),
    u.noFlow ? say(u.noFlow) : list(u.reqs).some((r) => must.has(r)) ? '<span class="missing">Missing</span>' : '<span class="quiet">Not drawn. No must have needs it.</span>']);
  return rows.length ? block('Use cases with no sequence', table(['Use case', 'Why'], rows)) : '';
}

export function sequencesPage(id) {
  const flows = list(S.view.model.flows);
  if (id) {
    const f = flows.find((x) => x.id === id);
    const all = '<a class="button small" href="#/sequences">All sequences</a>';
    if (!f) return page('Not found', '', `${empty(`There is no sequence "${esc(id)}".`)}${acts(all)}`);
    return page(esc(f.title), `Use case ${ref(f.usecase)}`, acts(all) + one(f));
  }
  const cases = list(S.view.model.usecases);
  const group = (title, mine, extra = '') => (mine.length ? block(title, mine.map((f) => `${one(f)}<p><a href="#/sequences/${encodeURIComponent(f.id)}">Open ${esc(f.id)} alone</a></p>`).join(''), extra) : '');
  const body = flows.length
    ? cases.map((u) => group(esc(u.title), flows.filter((f) => f.usecase === u.id), `<span>${ref(u.id, { title: false })}</span>`)).join('') + group('Without a use case', flows.filter((f) => !cases.some((u) => u.id === f.usecase))) + missing(cases, flows)
    : notYet('flows') + (cases.some((u) => u.noFlow) ? missing(cases, flows) : '');
  return page('Sequences', 'Who sends what to whom, in order, and what happens when it fails. A dashed line is an answer.', acts() + body);
}
