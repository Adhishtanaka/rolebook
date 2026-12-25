// Small pictures: a face for each role, and the icons of the menu and the flow.
import { esc } from '/ui/text.mjs';
import { ROLES, S } from '/ui/store.mjs';

// Which model does the work of a role. The user chooses it on the Tools page.
export const modelOf = (r) => (S.view.team?.models[r] ?? '').replace(/^./, (c) => c.toUpperCase());

const HAIR = {
  PM: '<path class="hair" d="M10 17c-1-8 4-11 10-11s11 3 10 11c-2-5-5-6-10-6s-8 1-10 6z"/><path class="line" d="M17 33l3 4 3-4"/>',
  UX: '<circle class="hair" cx="20" cy="6" r="4"/><path class="hair" d="M9 22C7 11 13 8 20 8s13 3 11 14c-2-7-5-10-11-10S11 15 9 22z"/>',
  TL: '<path class="hair" d="M10 16c0-7 4-10 10-10s10 3 10 10c-3-4-6-4-10-4s-7 0-10 4z"/><path class="line" d="M12 19.500h6.500v4H12zM21.500 19.500H28v4h-6.500zM18.500 21h3"/>',
  DEV: '<path class="hair" d="M8 23c-1-13 4-17 12-17s13 4 12 17l-3-1c0-7-3-9-9-9s-9 2-9 9z"/><path class="line" d="M9 22v5M31 22v5"/>',
  QA: '<path class="hair" d="M9 28C6 12 12 7 20 7s14 5 11 21c-2-2-2-8-3-12-5 0-10-1-12-3-2 4-5 8-7 15z"/>',
  OPS: '<path class="hair" d="M8 16c0-7 5-11 12-11s12 4 12 11z"/><path class="line" d="M6.500 16.500h27"/>',
  SEC: '<path class="hair" d="M9 15c1-6 5-9 11-9s10 3 11 9c-7-2-15-2-22 0z"/><path class="hair" d="M12 26c2 8 14 8 16 0 0 9-4 11-8 11s-8-2-8-11z"/>',
};
export const face = (r, size = 28) => (ROLES[r] ? `<svg class="face r-${r}" width="${size}" height="${size}" viewBox="0 0 40 40" role="img" aria-label="${esc(ROLES[r])}"><title>${esc(ROLES[r])}</title><circle class="back" cx="20" cy="20" r="20"/><path class="coat" d="M7 40c0-8 6-10 13-10s13 2 13 10z"/><path class="skin" d="M11 20c0-7 4-10 9-10s9 3 9 10-4 12-9 12-9-5-9-12z"/><path class="eyes" d="M16 21.500v.1M24 21.500v.1"/><path class="line" d="M17.500 26.500c1.500 1.300 3.500 1.300 5 0"/>${HAIR[r]}</svg>` : '');

const ICONS = {
  inbox: 'M3 11l2.500-7h9L17 11v5H3zM3 11h4l1 2h4l1-2h4', flow: 'M7 3h6v4H7zM3 13h5v4H3zM12 13h5v4h-5zM10 7v3M5.500 13v-3h9v3', board: 'M3 4h4v12H3zM8.500 4h4v8h-4zM14 4h3v10h-3z', requests: 'M4 4h12v9H9l-4 3v-3H4z',
  timeline: 'M3 5h8M6 10h9M9 15h8', process: 'M10 3l7 4-7 4-7-4zM3 11l7 4 7-4', check: 'M4 10.500l4 4 8-9', build: 'M12 3l5 5-3 3-5-5zM9 8l-6 6 3 3 6-6',
  idea: 'M7 14a5 5 0 1 1 6 0v2H7zM8 18h4', list: 'M7 5h10M7 10h10M7 15h10M3 5h.1M3 10h.1M3 15h.1', people: 'M7 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM2 16c0-3 2-5 5-5s5 2 5 5M13 9a2.500 2.500 0 1 0 0-5M14 11c2.500 0 4 2 4 5',
  data: 'M4 5c0-3 12-3 12 0v10c0 3-12 3-12 0zM4 5c0 3 12 3 12 0M4 10c0 3 12 3 12 0', system: 'M3 4h14v5H3zM3 11h14v5H3zM6 6.500h.1M6 13.500h.1', screen: 'M3 4h14v9H3zM7 17h6M10 13v4', design: 'M4 16l1-4 8-8 3 3-8 8zM11 6l3 3',
  shield: 'M10 2l7 3v5c0 4-3 7-7 8-4-1-7-4-7-8V5z', test: 'M8 3h4M9 3v5l-5 9h12l-5-9V3M6 13h8', bug: 'M6 9a4 4 0 0 1 8 0v4a4 4 0 0 1-8 0zM3 6l3 2M17 6l-3 2M2 11h4M14 11h4M3 17l3-2M17 17l-3-2M8 5l-1-2M12 5l1-2', key: 'M7 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM10 9l6-6M13 6l2.500 2.500M7 12h.1', 
  history: 'M4 10a6 6 0 1 0 2-4.500L4 7M4 3v4h4M10 7v3.500l2.500 1.500', decide: 'M10 17v-6M10 11L5 6M10 11l5-5M5 9V6h3M12 6h3v3', file: 'M5 2h7l4 4v12H5zM12 2v4h4', ship: 'M10 2c4 3 4 8 2 12H8C6 10 6 5 10 2zM8 11l-3 3v2l3-2M12 11l3 3v2l-3-2M10 7h.1', branch: 'M6 5a2 2 0 1 0 0-.1M6 7v6M6 15a2 2 0 1 0 0-.1M14 7a2 2 0 1 0 0-.1M14 9c0 3-4 2-8 4',
  bell: 'M5 14V9a5 5 0 0 1 10 0v5l1 1H4zM8 17h4', states: 'M5 10a2 2 0 1 0 0-.1M15 5a2 2 0 1 0 0-.1M15 15a2 2 0 1 0 0-.1M7 9l5-3M7 11l5 3', book: 'M4 3h9a3 3 0 0 1 3 3v11H7a3 3 0 0 1-3-3zM4 14a3 3 0 0 1 3-3h9', arrow: 'M4 10h12M11 5l5 5-5 5', full: 'M12 3h5v5M17 3l-6 6M8 17H3v-5M3 17l6-6',
  theme: 'M10 3a7 7 0 1 0 0 14zM10 3a7 7 0 0 1 0 14', tools: 'M3 4h14v12H3zM6 8l2.500 2L6 12M10.500 12h3', sequence: 'M5 3v14M15 3v14M5 7h10M12.500 5L15 7l-2.500 2M15 13H5M7.500 11L5 13l2.500 2', policy: 'M5 2h7l4 4v12H5zM12 2v4h4M8 11l1.500 1.500L13 9.500', issue: 'M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14M10 7v4M10 13.500h.1',
};
export const icon = (name) => `<svg class="ico" viewBox="0 0 20 20" aria-hidden="true"><path d="${ICONS[name] ?? ICONS.list}"/></svg>`;
// The icon of a step, by what it is about.
const STEP = { size: 'decide', problem: 'idea', requirements: 'list', requirement: 'list', 'use-cases': 'people', data: 'data', design: 'system', api: 'system', ui: 'screen', screens: 'screen', threats: 'shield', 'design-review': 'check', setup: 'branch', standards: 'book', branching: 'branch', ci: 'test', build: 'build', qa: 'test', container: 'process', artifact: 'process', environments: 'system', iac: 'system', secrets: 'key', migrations: 'data', release: 'ship', rollout: 'ship', rollback: 'history', monitoring: 'timeline', alerts: 'bell', backups: 'data', incident: 'bell', postmortem: 'book', launch: 'check', 'go-live': 'ship', maintenance: 'build', report: 'bug', reproduce: 'bug', fix: 'build', check: 'test', 'stop-damage': 'shield' };
export const stepIcon = (id) => icon(STEP[id] ?? 'list');
