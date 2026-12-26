// Draws diagrams from data. Layered layout: labels are placed like nodes, so they never cover a line or a box.
import { esc } from '/ui/text.mjs';

const GAP_Y = 20;

// nodes: [{id, w, h}], edges: [{from, to, label?, fromY?, toY?}]. Returns boxes, routes and the size.
// down: from top to bottom. It is made from left to right and then turned.
export function layout(nodes, edges, { gapX = 46, gapY = GAP_Y, down, turned } = {}) {
  if (down) {
    const flip = (b) => ({ ...b, x: b.y, y: b.x, w: b.h, h: b.w });
    const g = layout(nodes.map((n) => ({ ...n, w: n.h, h: n.w })), edges.map((e) => ({ ...e, label: e.label && { ...e.label, w: e.label.h, h: e.label.w } })), { gapX, gapY, turned: true });
    return { width: g.height, height: g.width, boxes: g.boxes.map(flip), links: g.links.map((e) => ({ ...e, d: e.d.replace(/(-?[\d.]+) (-?[\d.]+)/g, '$2 $1'), labelBox: e.labelBox && flip(e.labelBox) })) };
  }
  // Boxes without a line stand in rows below the picture, so the connected ones are seen first.
  const all = new Set(nodes.map((n) => n.id));
  const linked = new Set(edges.filter((e) => e.from !== e.to && all.has(e.from) && all.has(e.to)).flatMap((e) => [e.from, e.to]));
  const alone = turned || !linked.size ? [] : nodes.filter((n) => !linked.has(n.id) && n.rank === undefined);
  if (alone.length) {
    const g = layout(nodes.filter((n) => !alone.includes(n)), edges, { gapX, gapY });
    let x = 14; let y = g.height + 14; let low = y; let { width } = g;
    for (const n of alone) {
      if (x > 14 && x + n.w > g.width) { x = 14; y = low + gapY; }
      g.boxes.push({ ...n, x, y });
      x += n.w + gapY; low = Math.max(low, y + n.h); width = Math.max(width, x);
    }
    return { ...g, width, height: low + 16 };
  }
  const byId = new Map(nodes.map((n) => [n.id, { ...n, out: [], in: [] }]));
  const links = edges.filter((e) => byId.has(e.from) && byId.has(e.to) && e.from !== e.to).map((e) => ({ ...e }));
  // 1. Turn around the edges that close a circle.
  const mark = new Map();
  const visit = (id) => {
    mark.set(id, 1);
    for (const e of links) if (e.from === id && !e.back) { if (mark.get(e.to) === 1) e.back = true; else if (!mark.has(e.to)) visit(e.to); }
    mark.set(id, 2);
  };
  for (const n of nodes) if (!mark.has(n.id)) visit(n.id);
  for (const e of links) { e.a = e.back ? e.to : e.from; e.b = e.back ? e.from : e.to; }
  // 2. Column of each node: the longest way from the left. Labels need a free column between.
  const span = links.some((e) => e.label) ? 2 : 1;
  const rank = new Map(nodes.map((n) => [n.id, n.rank !== undefined ? n.rank * span : 0]));
  for (let i = 0; i < nodes.length; i++) for (const e of links) if (rank.get(e.b) < rank.get(e.a) + span) rank.set(e.b, rank.get(e.a) + span);
  const cols = [];
  const put = (r, n) => { (cols[r] ??= []).push(n); };
  for (const n of byId.values()) { n.r = rank.get(n.id); put(n.r, n); }
  // 3. Each edge gets a small helper in every column that it crosses. One of them carries the label.
  for (const e of links) {
    const a = byId.get(e.a); const b = byId.get(e.b);
    const mid = a.r + Math.floor((b.r - a.r) / 2);
    let prev = a; e.path = [a];
    for (let r = a.r + 1; r < b.r; r++) {
      const label = e.label && r === mid ? e.label : null;
      const d = { helper: true, r, label, w: label ? label.w : 4, h: label ? label.h : 8, in: [prev], out: [] };
      prev.out.push(d); put(r, d); e.path.push(d); prev = d;
    }
    prev.out.push(b); b.in.push(prev); e.path.push(b);
  }
  for (let r = 0; r < cols.length; r++) cols[r] ??= [];
  // 4. Order in each column: near its neighbours, to avoid crossings.
  const number = (col) => col.forEach((n, i) => { n.i = i; });
  cols.forEach(number);
  for (let pass = 0; pass < 10; pass++) {
    for (const col of pass % 2 ? [...cols].reverse() : cols) {
      const key = pass % 2 ? 'out' : 'in';
      for (const n of col) n.key = n[key].length ? n[key].reduce((s, x) => s + x.i, 0) / n[key].length : n.i;
      col.sort((x, y) => x.key - y.key || x.i - y.i); number(col);
    }
  }
  // 5. Height: as close to the neighbours as the boxes above and below allow.
  const sep = (x, y) => (x.h + y.h) / 2 + (x.helper && y.helper ? 8 : gapY);
  for (const col of cols) col.forEach((n, i) => { n.c = i ? col[i - 1].c + sep(col[i - 1], n) : n.h / 2; });
  // A long chain drifts to one side, so its last round looks only at the box before.
  const last = cols.length > 10 ? 14 : -1;
  for (let pass = 0; pass < Math.max(14, last + 1); pass++) {
    for (const col of pass % 2 ? [...cols].reverse() : cols) {
      if (!col.length) continue;
      const want = col.map((n) => { const near = pass === last ? n.in : [...n.in, ...n.out]; return near.length ? near.reduce((s, x) => s + x.c, 0) / near.length : n.c; });
      const down = []; const up = [];
      col.forEach((n, i) => { down[i] = i ? Math.max(want[i], down[i - 1] + sep(col[i - 1], n)) : want[i]; });
      for (let i = col.length - 1; i >= 0; i--) up[i] = i < col.length - 1 ? Math.min(want[i], up[i + 1] - sep(col[i], col[i + 1])) : want[i];
      col.forEach((n, i) => { n.c = (down[i] + up[i]) / 2; });
    }
  }
  // Parts of the drawing that are not connected move close together.
  const groups = []; const done = new Set();
  for (const n of cols.flat()) {
    if (done.has(n)) continue;
    const group = [n]; done.add(n);
    for (const m of group) for (const x of [...m.in, ...m.out]) if (!done.has(x)) { done.add(x); group.push(x); }
    groups.push({ group, from: Math.min(...group.map((m) => m.c - m.h / 2)), to: Math.max(...group.map((m) => m.c + m.h / 2)) });
  }
  let end = null;
  for (const g of groups.sort((p, q) => p.from - q.from)) {
    const move = end === null ? 0 : Math.max(0, g.from - end - GAP_Y);
    for (const n of g.group) n.c -= move;
    end = Math.max(end ?? -Infinity, g.to - move);
  }
  const top = Math.min(...cols.flat().map((n) => n.c - n.h / 2)) - 14;
  let x = 14; let height = 0;
  for (const col of cols) {
    const w = Math.max(4, ...col.map((n) => n.w));
    for (const n of col) { n.left = x; n.right = x + w; n.x = x + (w - n.w) / 2; n.y = n.c - n.h / 2 - top; n.c -= top; height = Math.max(height, n.y + n.h); }
    x += w + (span === 2 ? gapX * 0.62 : gapX);
  }
  // 6. Lines leave a box at different heights, in the order of where they go.
  const ports = (n, side, list) => list.sort((p, q) => p.next.c - q.next.c).forEach((p, i) => { p.y = n.y + (n.h * (i + 1)) / (list.length + 1); });
  for (const n of byId.values()) {
    const right = []; const left = [];
    for (const e of links) {
      if (e.path[0] === n) right.push(e.start = { next: e.path[1], own: e.back ? e.toY : e.fromY });
      if (e.path.at(-1) === n) left.push(e.end = { next: e.path.at(-2), own: e.back ? e.fromY : e.toY });
    }
    ports(n, 'right', right); ports(n, 'left', left);
    for (const p of [...right, ...left]) if (p.own !== undefined) p.y = n.y + p.own;
  }
  for (const e of links) {
    const pts = [[e.path[0].x + e.path[0].w, e.start.y]];
    for (const d of e.path.slice(1, -1)) pts.push([d.left, d.c], [d.right, d.c]); // straight through the whole column, so never behind a box
    pts.push([e.path.at(-1).x, e.end.y]);
    if (e.back) pts.reverse();
    e.d = pts.map(([px, py], i) => {
      if (!i) return `M${px.toFixed(1)} ${py.toFixed(1)}`;
      const [ox, oy] = pts[i - 1]; const m = (px - ox) / 2;
      return `C${(ox + m).toFixed(1)} ${oy.toFixed(1)} ${(px - m).toFixed(1)} ${py.toFixed(1)} ${px.toFixed(1)} ${py.toFixed(1)}`;
    }).join('');
    e.labelBox = e.path.find((d) => d.label);
  }
  return { boxes: [...byId.values()], links, width: x + 4, height: height + 16 };
}

const wrap = (text, max) => {
  const lines = [''];
  for (const w of String(text).split(/\s+/)) { if (lines.at(-1) && (lines.at(-1) + ' ' + w).length > max) lines.push(w); else lines[lines.length - 1] = (lines.at(-1) + ' ' + w).trim(); }
  return lines;
};
export const label = (text, max = 22) => { const lines = wrap(text, max); return { lines, w: Math.max(...lines.map((l) => l.length)) * 6.8 + 18, h: lines.length * 16 + 6 }; };

// content(box) returns HTML for a box. ends: 'arrow', 'crow' (one to many) or 'none'. frame: {title, ids} draws a border around some boxes.
export function drawing(name, nodes, edges, content, { ends = 'arrow', gapX, gapY, down, frame } = {}) {
  const g = layout(nodes, edges, { gapX, gapY, down });
  const lines = g.links.map((e) => `<path class="wire ${esc(e.cls ?? '')}" data-a="${esc(e.from)}" data-b="${esc(e.to)}" d="${e.d}" ${ends === 'none' ? '' : ends === 'arrow' ? 'marker-end="url(#arrow)"' : `marker-start="url(#${e.optional ? 'maybe' : 'one'})" marker-end="url(#${e.single ? 'single' : 'many'})"`}><title>${esc(e.title ?? '')}</title></path>`).join('');
  const labels = g.links.filter((e) => e.labelBox).map((e) => {
    const b = e.labelBox;
    return `<g class="tagline" data-a="${esc(e.from)}" data-b="${esc(e.to)}"><rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="8"/>${b.label.lines.map((l, i) => `<text x="${b.x + b.w / 2}" y="${b.y + 15 + i * 16}">${esc(l)}</text>`).join('')}</g>`;
  }).join('');
  const boxes = g.boxes.map((b) => `<foreignObject x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" data-node="${esc(b.id)}">${content(b)}</foreignObject>`).join('');
  let border = '';
  if (frame) {
    const inside = g.boxes.filter((b) => frame.ids.includes(b.id));
    const x = Math.min(...inside.map((b) => b.x)) - 16; const right = Math.max(...inside.map((b) => b.x + b.w)) + 16;
    border = `<rect class="frame" x="${x}" y="2" width="${right - x}" height="${g.height + 28}" rx="4"/><text class="frame-title" x="${x + 12}" y="22">${esc(frame.title)}</text>`;
  }
  const top = frame ? 30 : 0;
  const height = g.height + (frame ? 34 : 0);
  return `<figure class="drawing"><div class="tools"><span>${esc(name)}</span><button type="button" data-zoom="-1" aria-label="Smaller">&minus;</button><button type="button" data-zoom="0">Fit</button><button type="button" data-zoom="1" aria-label="Larger">+</button></div>
<div class="sheet" tabindex="0" role="group" aria-label="${esc(name)}"><svg width="${g.width}" height="${height}" viewBox="0 0 ${g.width} ${height}" data-w="${g.width}" data-h="${height}"><defs>
<marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M1 1 9 5 1 9" class="mk"/></marker>
<marker id="one" viewBox="0 0 16 16" refX="0" refY="8" markerWidth="16" markerHeight="16" markerUnits="userSpaceOnUse" orient="auto"><path d="M7 2v12" class="mk"/></marker>
<marker id="maybe" viewBox="0 0 20 16" refX="0" refY="8" markerWidth="20" markerHeight="16" markerUnits="userSpaceOnUse" orient="auto"><circle cx="13" cy="8" r="4" class="mk"/><path d="M5 2v12" class="mk"/></marker>
<marker id="single" viewBox="0 0 20 16" refX="20" refY="8" markerWidth="20" markerHeight="16" markerUnits="userSpaceOnUse" orient="auto"><circle cx="7" cy="8" r="4" class="mk"/><path d="M15 2v12" class="mk"/></marker>
<marker id="many" viewBox="0 0 16 16" refX="14" refY="8" markerWidth="16" markerHeight="16" markerUnits="userSpaceOnUse" orient="auto"><path d="M2 8 14 2M2 8 14 14M2 8H14" class="mk"/></marker></defs>${border}<g transform="translate(0 ${top})">${lines}${boxes}${labels}</g></svg></div></figure>`;
}
