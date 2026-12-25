// A long list on a page gets a search box, and shows its rows in parts. The page itself only draws the rows.
const SEARCH_FROM = 12; // fewer rows can be read at a glance
const STEP = 30;
const kept = new Map(); // page and place: what was typed, and how many rows are open. A page is drawn again at each change.

// Which rows are seen, for the words in the box.
export function pick(texts, query, most) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const hits = texts.flatMap((t, i) => (words.every((w) => t.toLowerCase().includes(w)) ? [i] : []));
  return { hits, seen: hits.slice(0, most) };
}

export function longLists(main, page) {
  [...main.querySelectorAll('tbody, [data-long]')].forEach((box, n) => {
    const rows = [...box.children];
    if (rows.length <= SEARCH_FROM || box.closest('.doc, .said')) return;
    const at = kept.get(`${page}|${n}`) ?? { q: '', most: STEP };
    kept.set(`${page}|${n}`, at);
    const frame = box.localName === 'tbody' ? box.closest('.scroll') ?? box.parentElement : box;
    const texts = rows.map((r) => r.textContent);
    const top = document.createElement('div');
    top.className = 'find-row';
    top.innerHTML = '<label><span class="sr">Search this list</span><input type="search" placeholder="Search this list" autocomplete="off"></label><span class="quiet" role="status"></span>';
    const more = document.createElement('button');
    more.type = 'button';
    more.className = 'button small';
    const [input, count] = [top.querySelector('input'), top.querySelector('[role=status]')];
    input.value = at.q;
    if (box.dataset.long !== 'more') frame.before(top); // the page has its own search
    frame.after(more);
    const draw = () => {
      const { hits, seen } = pick(texts, at.q, at.most);
      const on = new Set(seen);
      rows.forEach((r, i) => { r.hidden = !on.has(i); });
      count.textContent = at.q && !hits.length ? 'Nothing found. Try another word.' : at.q ? `${hits.length} of ${rows.length}` : `${rows.length} rows`;
      more.hidden = hits.length <= at.most;
      more.textContent = `Show ${Math.min(STEP, hits.length - at.most)} more`;
    };
    let wait;
    input.addEventListener('input', () => { clearTimeout(wait); wait = setTimeout(() => { at.q = input.value; at.most = STEP; draw(); }, 150); });
    more.addEventListener('click', () => { const next = pick(texts, at.q, at.most + STEP).seen[at.most]; at.most += STEP; draw(); if (more.hidden) { rows[next].tabIndex = -1; rows[next].focus(); } });
    draw();
  });
}
