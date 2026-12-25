#!/usr/bin/env node
// Regenerates data/phases.json, data/roles.json, data/feeds.json, data/flows.json, guide/*.md, guide/figures/*.svg and the 29 phase skills from the HTML guides and flow.excalidraw.
// Use: node scripts/extract.mjs <folder with the html files>
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const src = process.argv[2];
if (!src) { console.error('Use: node scripts/extract.mjs <folder with the html files>'); process.exit(1); }
const root = join(import.meta.dirname, '..');
const read = (f) => readFileSync(join(src, f), 'utf8');

const decode = (s) => s
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ')
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&amp;/g, '&');
const plain = (s) => decode(s.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();

// The figures of the guides, as files with their own colors. In the text a FIGURE line stands for each of them.
const figures = join(root, 'guide/figures');
rmSync(figures, { recursive: true, force: true });
mkdirSync(figures, { recursive: true });
const styleOf = (page) => {
  const css = /<style>([\s\S]*?)<\/style>/.exec(page)[1];
  const keep = css.split('\n').filter((l) => /:root\{|^\.(dia|bx|ln|ah|dash)|\bsvg |^\.\w+(\.\w+)?\{[^}]*(fill|stroke)/.test(l) && !/^@media print/.test(l));
  return `<style>${keep.join('\n').replace(/\.dia svg\{[^}]*\}/g, '').replace(/(\.dia|\bsvg) (?=[.\w])/g, '')}</style>${/<marker id="ar"[\s\S]*?<\/marker>/.exec(page) ? `<defs>${/<marker id="ar"[\s\S]*?<\/marker>/.exec(page)[0]}</defs>` : ''}`;
};
let figureCount = 0;
function withFigures(html, name, style) {
  let n = 0;
  return html.replace(/<svg([^>]*)>([\s\S]*?)<\/svg>/g, (_, attrs, body) => {
    if (/aria-hidden="true"/.test(attrs)) return '';
    const file = `${name}-${++n}`;
    const caption = plain(/aria-label="([^"]*)"/.exec(attrs)?.[1] ?? /<title[^>]*>([\s\S]*?)<\/title>/.exec(body)?.[1] ?? '');
    const [, , w, h] = /viewBox="([^"]+)"/.exec(attrs)[1].split(' ');
    writeFileSync(join(figures, `${file}.svg`), `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"${attrs.replace(/ style="[^"]*"/, '')}>${style}${body}</svg>\n`);
    figureCount++;
    return `<p>FIGURE: ${file} | ${caption}</p>`;
  });
}

function markdown(html) {
  const code = [];
  const out = html
    .replace(/<svg[\s\S]*?<\/svg>/g, '')
    .replace(/<pre[^>]*>([\s\S]*?)<\/pre>/g, (_, c) => {
      code.push('\n```\n' + decode(c.replace(/<[^>]+>/g, '')).trimEnd() + '\n```\n');
      return `\u0000${code.length - 1}\u0000`;
    })
    .replace(/\s+/g, ' ')
    .replace(/<thead>([\s\S]*?)<\/thead>/g, (_, h) => h + '|' + '---|'.repeat((h.match(/<th[ >]/g) ?? []).length) + '\n')
    .replace(/<tr[^>]*>/g, '| ').replace(/<\/t[hd]>/g, ' | ').replace(/<\/tr>/g, '\n')
    .replace(/<\/?table[^>]*>/g, '\n')
    .replace(/<ol[^>]*>([\s\S]*?)<\/ol>/g, (_, l) => { let n = 0; return '\n' + l.replace(/<li[^>]*>/g, () => `${++n}. `); })
    .replace(/<li[^>]*>/g, '- ').replace(/<\/li>/g, '\n')
    .replace(/<h([1-4])[^>]*>([\s\S]*?)<\/h\1>/g, (_, n, t) => `\n\n${'#'.repeat(+n)} ${plain(t)}\n`)
    .replace(/<figcaption>([\s\S]*?)<\/figcaption>/g, (_, t) => `\n**${plain(t)}**\n`)
    .replace(/<br\s*\/?>|<\/(p|ul|ol|div|figure|dd|dt)>/g, '\n')
    .replace(/<\/?(strong|b)>/g, '**').replace(/<\/?code>/g, '`');
  return decode(out.replace(/<[^>]+>/g, '')).replace(/[ \t]+\n/g, '\n').replace(/\n /g, '\n')
    .replace(/\u0000(\d+)\u0000/g, (_, i) => code[+i]).replace(/\n{3,}/g, '\n\n').trim() + '\n';
}

// --- phases.json: deliverable.html gives inputs, deciders and checklist; role.html gives the work per role
const articles = (html) => [...html.matchAll(/<article id="s(\d+)"[^>]*>([\s\S]*?)<\/article>/g)].map((m) => [+m[1], m[2]]);
const items = (html) => [...html.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/g)].map((m) => plain(m[1]));
const rows = (html) => [...html.matchAll(/<tr><td>([\s\S]*?)<\/td><td>([\s\S]*?)<\/td><\/tr>/g)].map((m) => [plain(m[1]), plain(m[2])]);
const label = (html, name) => plain(new RegExp(`<b>${name}:</b>([\\s\\S]*?)(?:<br>|</p>)`).exec(html)?.[1] ?? '');
const work = new Map(articles(read('role.html')).map(([n, h]) => [n, items(/<ul class="jobs">([\s\S]*?)<\/ul>/.exec(h)[1])
  .map((t) => t.replace(/^(PM|UX|TL|DEV|QA|OPS|SEC) /, ''))]));

// Who leads and helps, and the example plan in weeks, also come from role.html.
const ROLES = ['PM', 'UX', 'TL', 'DEV', 'QA', 'OPS', 'SEC'];
const roleTable = new Map([...read('role.html').matchAll(/<tr><td><a href="#s(\d+)">[^<]*<\/a><\/td>([\s\S]*?)<\/tr>/g)].slice(0, 29).map((m) => {
  const cells = [...m[2].matchAll(/<td>([\s\S]*?)<\/td>/g)].map((c) => plain(c[1]));
  return [+m[1], { lead: ROLES[cells.indexOf('Leads')], helps: ROLES.filter((_, i) => cells[i] === 'helps') }];
}));
const weeks = new Map([...read('role.html').matchAll(/<a href="#s(\d+)">[^<]*<\/a><\/div><div class="t"><i [^>]*title="Weeks (\d+) to (\d+)/g)].map((m) => [+m[1], [+m[2], +m[3]]]));

const phases = articles(read('deliverable.html')).map(([n, h]) => {
  const [, inputs, decides, think, produces] = h.split('<h4>');
  return {
    n, title: plain(/<h3>([\s\S]*?)<\/h3>/.exec(h)[1]).replace(/^Phase \d+\. /, ''),
    inputs: rows(inputs), decides: rows(decides), think: items(think),
    deliverable: plain(produces.split('</h4>')[0]).replace('Final deliverable: ', ''),
    checklist: items(produces), accepted: label(h, 'Accepted when'), example: label(h, 'Example'),
    work: work.get(n), ...roleTable.get(n), plan: weeks.get(n),
  };
});
// What the guides do not ask for, and Role Book does.
phases.find((p) => p.n === 4)?.checklist.push('soft, hard or no delete for each table');
phases.find((p) => p.n === 5)?.checklist.push('what is stored in the browser or on the device');
phases.find((p) => p.n === 7)?.checklist.push('a look made for this app', 'search and pages for lists that grow');
for (const p of phases) {
  for (const k of ['inputs', 'decides', 'think', 'checklist', 'accepted', 'deliverable', 'work', 'lead', 'helps', 'plan']) {
    if (!p[k]?.length) throw new Error(`phase ${p.n}: "${k}" is empty. Did the HTML layout change?`);
  }
}
if (phases.length !== 29) throw new Error(`expected 29 phases, found ${phases.length}`);
writeFileSync(join(root, 'data/phases.json'), JSON.stringify(phases, null, 1) + '\n');

// --- roles.json: the QA steps, the DevOps parts and the team sizes of role.html
const tableAfter = (title) => {
  const html = read('role.html').split(`${title}</h2>`)[1]?.split('</table>')[0] ?? '';
  return [...html.matchAll(/<tr>(<td[\s\S]*?)<\/tr>/g)].map((m) => [...m[1].matchAll(/<td>([\s\S]*?)<\/td>/g)].map((c) => plain(c[1])));
};
const partsOf = (title) => tableAfter(title).map(([, name, lead, helps, does]) => ({ name, lead, helps: helps.split(' ').filter((r) => ROLES.includes(r)), does }));
const roleBook = { qa: partsOf('The 18 QA steps'), devops: partsOf('The 9 DevOps parts'), teams: tableAfter('Sharing roles by team size') };
if (roleBook.qa.length !== 18 || roleBook.devops.length !== 9 || roleBook.teams.length !== 4) throw new Error('role.html: a role table changed');
writeFileSync(join(root, 'data/roles.json'), JSON.stringify(roleBook, null, 1) + '\n');

// --- guide/*.md
const guide = join(root, 'guide');
mkdirSync(guide, { recursive: true });
for (const f of readdirSync(guide)) if (f.endsWith('.md')) rmSync(join(guide, f));
const sections = (html) => [...html.matchAll(/<section id="([^"]+)"[^>]*>([\s\S]*?)<\/section>/g)].map((m) => [m[1], m[2]]);

const ai = read('ai-workflow-guide.html');
const aiStyle = styleOf(ai);
const companies = [];
const anchorFile = new Map();
for (const [id, html] of sections(ai)) {
  // Company case studies do not help Claude do the step, so they go into one file of their own, with their sources.
  const body = withFigures(html, `ai-${id}`, aiStyle).replace(/<h3>What companies do<\/h3>\s*<ul class="cos">([\s\S]*?)<\/ul>/g, (_, list) => {
    companies.push(`## ${plain(/<h2[^>]*>([\s\S]*?)<\/h2>/.exec(html)[1])}\n\n${markdown(list.replace(/<a href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g, '[$2]($1)'))}`);
    return '';
  });
  writeFileSync(join(guide, `ai-${id}.md`), markdown(body));
  // QA and DevOps hold one part per topic: give each its own file, so only that part is loaded.
  const parts = body.split(/(?=<h3 id=")/).slice(1);
  for (const part of parts) {
    const pid = /^<h3 id="([^"]+)"/.exec(part)[1];
    anchorFile.set(pid, `ai-${pid}`);
    writeFileSync(join(guide, `ai-${pid}.md`), markdown(part));
  }
  for (const m of body.matchAll(/ id="([^"]+)"/g)) if (!anchorFile.has(m[1])) anchorFile.set(m[1], `ai-${id}`);
  anchorFile.set(id, `ai-${id}`);
}
if (!companies.length) throw new Error('ai-workflow-guide.html: no "What companies do" lists');
writeFileSync(join(guide, 'companies.md'), `## What companies do with AI in each step\n\n${companies.join('\n').replace(/^## (?!What companies do with)/gm, '### ')}`);
let count = 0;
const app = read('app-build-guide.html');
const appStyle = styleOf(app);
for (const [id, page] of sections(app)) {
  const html = withFigures(page, id, appStyle);
  const anchor = /ai-workflow-guide\.html#([\w-]+)/.exec(html.slice(html.lastIndexOf('class="ai"')))?.[1];
  const file = anchor && anchorFile.get(anchor);
  if (anchor && !file) throw new Error(`${id}: AI guide has no #${anchor}`);
  const body = html.replace(/<p class="ai">[\s\S]*?<\/p>/g, '');
  writeFileSync(join(guide, `${id}.md`), markdown(body) + (file ? `\nAI-STEP: ${file}\n` : ''));
  count++;
}
// --- feeds.json: which deliverable feeds which, from the relationship frame of flow.excalidraw
const drawing = JSON.parse(read('flow.excalidraw')).elements.filter((e) => !e.isDeleted);
const frame = drawing.find((e) => e.type === 'frame' && e.name?.startsWith('Relationship diagram'));
if (!frame) throw new Error('flow.excalidraw: no frame "Relationship diagram"');
const inside = (id) => drawing.find((t) => t.type === 'text' && t.containerId === id)?.text.replace(/\s+/g, ' ').trim();
const feeds = drawing.filter((e) => e.type === 'arrow' && e.frameId === frame.id).map((a) => {
  const [from, to] = [a.startBinding, a.endBinding].map((b) => Number(/^(\d+)\. /.exec(inside(b?.elementId) ?? '')?.[1]));
  if (!from || !to) throw new Error(`flow.excalidraw: arrow ${a.id} is not bound to two numbered boxes`);
  return { from, to, ...(inside(a.id) && { label: inside(a.id) }) };
});
if (!feeds.length) throw new Error('flow.excalidraw: the relationship frame has no arrows');
writeFileSync(join(root, 'data/feeds.json'), JSON.stringify(feeds, null, 1) + '\n');

// --- flows.json: the flow charts for work after the launch
const flowOf = (name) => {
  const f = drawing.find((e) => e.type === 'frame' && e.name === name);
  const arrows = drawing.filter((e) => e.type === 'arrow' && e.frameId === f?.id);
  if (!arrows.length) throw new Error(`flow.excalidraw: no arrows in the frame "${name}"`);
  const ids = [...new Set(arrows.flatMap((a) => [a.startBinding?.elementId, a.endBinding?.elementId]))];
  const nodes = ids.map((id, i) => ({ id: `f${i}`, text: inside(id) ?? '', ask: drawing.find((e) => e.id === id)?.type === 'diamond' }));
  if (nodes.some((n) => !n.text)) throw new Error(`flow.excalidraw: an arrow in "${name}" is not bound to a box with text`);
  return { title: name, nodes, edges: arrows.map((a) => ({ from: `f${ids.indexOf(a.startBinding.elementId)}`, to: `f${ids.indexOf(a.endBinding.elementId)}`, label: inside(a.id) })) };
};
writeFileSync(join(root, 'data/flows.json'), JSON.stringify({ bug: flowOf('A bug is found'), feature: flowOf('A new feature'), migrate: flowOf('A migration') }, null, 1) + '\n');

// --- skills/<nn>-<slug>/SKILL.md: one skill for each phase
const AGENTS = { PM: 'product-manager', UX: 'ux-designer', TL: 'tech-lead', DEV: 'developer', QA: 'qa-engineer', OPS: 'devops-engineer', SEC: 'security' };
const slug = (p) => `${String(p.n).padStart(2, '0')}-${p.title.split(/[(:]/)[0].trim().toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
const track = JSON.parse(readFileSync(join(root, 'data/tracks.json'), 'utf8')).new.steps;
const byN = new Map(phases.map((p) => [p.n, p]));
const skills = join(root, 'skills');
mkdirSync(skills, { recursive: true });
for (const f of readdirSync(skills)) if (/^\d\d-/.test(f)) rmSync(join(skills, f), { recursive: true });

const bullets = (rows) => rows.map((r) => `- ${Array.isArray(r) ? `${r[0]}: ${r[1]}` : r}`).join('\n');
const names = (ns) => ns.map((n) => `${n}. ${byN.get(n).title}`).join(', ') || 'nothing';
for (const p of phases) {
  const at = track.findIndex((s) => s.phases?.includes(p.n));
  if (at < 0) throw new Error(`phase ${p.n} is in no step of the new app track`);
  const step = track[at];
  const own = step.phases.indexOf(p.n);
  const next = own < step.phases.length - 1 ? { ...step, phases: [step.phases[own + 1]] } : track[at + 1];
  const nextText = !next ? 'Nothing. This is the last step.' : next.phases
    ? `${byN.get(next.phases[0]).title} (step \`${next.id}\`, skill \`rolebook:${slug(byN.get(next.phases[0]))}\`)`
    : `${next.title} (step \`${next.id}\`)`;
  const refs = [...new Set([`s${p.n}`, ...step.guide, ...(step.more ?? [])].map((r) => r.split('#')[0]))];
  for (const r of [...refs]) {
    const ai = /^AI-STEP: (\S+)$/m.exec(readFileSync(join(guide, `${r}.md`), 'utf8'))?.[1];
    if (ai && !refs.includes(ai)) refs.push(ai);
  }
  const run = 'node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs"';
  const body = `---
name: ${slug(p)}
description: ${JSON.stringify(`Step ${p.n} of the Role Book, ${p.title}: delivers ${p.deliverable.replace(/\.$/, '')}.`)}
---

# ${p.n}. ${p.title}

## Who
- Leads: agent \`rolebook:${AGENTS[p.lead]}\`
- Helps: ${p.helps.map((h) => `\`rolebook:${AGENTS[h]}\``).join(', ') || 'nobody'}

${bullets(p.work)}

## Input, and who to ask
${bullets(p.inputs)}

In a factory run, you ask the user.
Fed by: ${names(feeds.filter((f) => f.to === p.n).map((f) => f.from))}
Feeds: ${names(feeds.filter((f) => f.from === p.n).map((f) => f.to))}

## Who decides what
${bullets(p.decides)}

## Think about
${bullets(p.think)}

## Deliverable: ${p.deliverable}
${p.checklist.map((c) => `- [ ] ${c}`).join('\n')}

Accepted when: ${p.accepted}

Example: ${p.example || 'see the guide'}
${step.files ? `\nUsual files: ${step.files.map((f) => `\`${f}\``).join(', ')}\n` : ''}${step.model ? `Add to \`.factory/model.json\`: ${step.model.join(', ')} (format: \`\${CLAUDE_PLUGIN_ROOT}/skills/factory/references/model.md\`)\n` : ''}
## Read
${(step.read ?? []).map((r) => `- \${CLAUDE_PLUGIN_ROOT}/skills/factory/references/${r}.md\n`).join('')}${refs.map((r) => `- \${CLAUDE_PLUGIN_ROOT}/guide/${r}.md`).join('\n')}

## In a factory run
The step id is \`${step.id}\`${step.phases.length > 1 ? ` (it covers phases ${step.phases.join(' and ')}; the checklist of the step is both lists together)` : ''}.

\`\`\`
${run} context ${step.id}
${run} gate ${step.id} decide
${run} gate ${step.id} review
\`\`\`

Only the main session runs gates. Only the user approves, in the web page.

## Without a factory run
1. Read the guide files above.
2. Ask the user the decisions, with options and one recommendation.
3. Make the deliverable.
4. Show each checklist line with proof, and what you did not check.
5. The user accepts it. You do not.

## Next
${nextText}
`;
  mkdirSync(join(skills, slug(p)));
  writeFileSync(join(skills, slug(p), 'SKILL.md'), body);
}
console.log(`${phases.length} phases, ${count} guide sections, ${anchorFile.size} AI anchors, ${feeds.length} feeds, 3 flows, ${figureCount} figures, ${phases.length} skills`);
