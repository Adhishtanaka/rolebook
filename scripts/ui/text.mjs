// Escaping and a small, safe markdown renderer. Everything is escaped before any tag is added.
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// link(id) returns an href for a known id (REQ-3, bookings), or nothing.
export function markdown(src, link = () => undefined) {
  const ids = (html) => html.replace(/\b[A-Z]{1,4}-\d+\b/g, (id) => (link(id) ? `<a class="ref" href="${link(id)}">${id}</a>` : id));
  const inline = (s) => esc(s).split(/(`[^`]+`|\[[^\]]+\]\(https?:\/\/[^\s)]+\))/).map((part) => {
    if (part.length > 2 && part.startsWith('`')) { const t = part.slice(1, -1); return link(t) ? `<a class="ref" href="${link(t)}">${t}</a>` : `<code>${t}</code>`; }
    const m = /^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/.exec(part);
    return m ? `<a href="${m[2]}" target="_blank" rel="noopener noreferrer">${m[1]}</a>` : ids(part.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>'));
  }).join('');
  const cells = (l) => l.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => inline(c.trim().replace(/\\\|/g, '|')));
  const lines = String(src ?? '').replace(/\r/g, '').split('\n');
  const out = [];
  const starts = /^(#{1,6} |```|\s*([-*]|\d+\.) |\||> )/;
  for (let i = 0; i < lines.length;) {
    const l = lines[i];
    let m;
    if (/^\s*```/.test(l)) {
      const body = [];
      for (i++; i < lines.length && !/^\s*```/.test(lines[i]); i++) body.push(lines[i]);
      i++; out.push(`<pre tabindex="0"><code>${esc(body.join('\n'))}</code></pre>`);
    } else if ((m = /^(#{1,6}) (.*)/.exec(l))) {
      const n = Math.min(m[1].length + 1, 5); out.push(`<h${n}>${inline(m[2])}</h${n}>`); i++;
    } else if (/^\|/.test(l) && /^\|?[\s:|-]+$/.test(lines[i + 1] ?? '')) {
      const head = cells(l); const rows = [];
      for (i += 2; i < lines.length && /^\|/.test(lines[i]); i++) rows.push(cells(lines[i]));
      out.push(`<div class="scroll" tabindex="0"><table><thead><tr>${head.map((c) => `<th>${c}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
    } else if ((m = /^\s*([-*]|\d+\.) /.exec(l))) {
      const tag = /\d/.test(m[1]) ? 'ol' : 'ul'; const items = [];
      while (i < lines.length && (m = /^(\s*)([-*]|\d+\.) (.*)/.exec(lines[i]))) {
        let item = m[3]; const pad = m[1].length;
        for (i++; i < lines.length && /^\s+\S/.test(lines[i]) && !/^\s*([-*]|\d+\.) /.test(lines[i]); i++) item += ' ' + lines[i].trim();
        const box = /^\[([ xX])\] /.exec(item);
        items.push(`<li${pad ? ` style="margin-left:${Math.min(pad, 12) * 8}px"` : ''}>${box ? (box[1] === ' ' ? '&#9744; ' : '&#9745; ') : ''}${inline(box ? item.slice(4) : item)}</li>`);
      }
      out.push(`<${tag}>${items.join('')}</${tag}>`);
    } else if (/^> /.test(l)) { out.push(`<blockquote>${inline(l.slice(2))}</blockquote>`); i++;
    } else if (/^(-{3,}|\*{3,})\s*$/.test(l)) { out.push('<hr>'); i++;
    } else if (!l.trim()) { i++;
    } else {
      const p = [l];
      for (i++; i < lines.length && lines[i].trim() && !starts.test(lines[i]); i++) p.push(lines[i]);
      out.push(`<p>${p.map(inline).join('<br>')}</p>`);
    }
  }
  return out.join('\n');
}
