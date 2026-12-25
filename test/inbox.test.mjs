import test from 'node:test';
import assert from 'node:assert/strict';
import { queue, waited } from '../scripts/ui/queue.mjs';

const view = () => ({
  current: 'build', gate: { id: 'x', step: 'build', kind: 'review', at: '2026-01-02T00:00:00Z', input: { summary: 'A **row** is kept. More.', slice: '4 of 8: Cancel 1' } },
  steps: [{ id: 'build', title: 'Build', lead: 'DEV', status: 'decided' }, { id: 'data', title: 'Data', lead: 'TL', status: 'approved', at: '2026-01-01T00:00:00Z', review: { findings: [{ severity: 'high', status: 'open', text: 'Bad.' }] } }],
  drift: ['a.md'], whole: true, problems: [], inEnv: ['SET'],
  model: {
    issues: [{ id: 'B1', title: 'one', severity: 'SEV2', status: 'open' }, { id: 'B2', title: 'two', severity: 'SEV1', status: 'open' }, { id: 'B3', title: 'three', severity: 'SEV1', status: 'fixing' }, { id: 'B4', title: 'four', severity: 'SEV1', status: 'closed' }],
    threats: [{ id: 'T1', title: 'proven', severity: 'high' }, { id: 'T2', title: 'open', severity: 'high' }],
    tests: [{ id: 'X', status: 'green', covers: ['T1'] }],
    settings: [{ id: 'S1', name: 'SET', secret: true }, { id: 'S2', name: 'UNSET', secret: true }, { id: 'S3', name: 'PLAIN', secret: false }],
  },
  events: [{ at: '2026-01-01T01:00:00Z', kind: 'decided', step: 'data' }, { at: '2026-01-01T02:00:00Z', kind: 'approved', step: 'data' }],
});
const requests = [{ id: 'C2', text: 'later', at: '2026-01-03T00:00:00Z' }, { id: 'C1', text: 'sooner', at: '2026-01-02T00:00:00Z' }, { id: 'C0', text: 'done', answer: {} }];
const ids = (group, v = view()) => queue(v, requests).filter((x) => x.group === group).map((x) => x.id);

test('order: by group, then harm, then the longest wait', () => {
  assert.deepEqual(queue(view(), requests).map((x) => x.group).filter((g, i, a) => g !== a[i - 1]), ['stop', 'wait', 'claude', 'done']);
  assert.deepEqual(ids('stop'), ['gate-build-review', 'drift']);
  assert.deepEqual(ids('wait'), ['bug-B2', 'threat-T2', 'bug-B1', 'finding-data-0', 'secret-S2']);
  assert.deepEqual(ids('claude'), ['request-C1', 'request-C2', 'bug-B3']);
  assert.match(ids('done')[0], /approved/);
  const [gate] = queue(view(), requests);
  assert.equal(gate.title, 'Review: Cancel 1');
  assert.equal(gate.line, 'A row is kept.');
});

test('what must not be there, and times that nobody wrote down', () => {
  const all = queue(view(), requests);
  assert.ok(!all.some((x) => ['threat-T1', 'secret-S1', 'secret-S3', 'bug-B4'].includes(x.id)));
  assert.deepEqual(all.filter((x) => x.about === 'B3').map((x) => x.group), ['claude']);
  assert.equal(all.find((x) => x.id === 'bug-B1').at, undefined);
  assert.equal(waited(undefined).text, '');
});

test('the current step shows only without a gate, and an empty project stops nothing', () => {
  assert.ok(ids('claude', { ...view(), gate: null }).includes('step-build'));
  assert.deepEqual(queue({ steps: [], model: {}, events: [], drift: [], whole: true, problems: [], inEnv: [] }, []), []);
});

test('ids stay the same and fit in an address', () => {
  const all = queue(view(), requests).map((x) => x.id);
  assert.deepEqual(queue({ ...view(), gate: { ...view().gate, id: 'another' } }, requests).map((x) => x.id), all);
  assert.equal(new Set(all).size, all.length);
  for (const id of all) assert.match(id, /^[\w.-]+$/);
});

test('waiting age', () => {
  const now = Date.parse('2026-01-10T00:00:00Z');
  const ago = (h) => waited(new Date(now - h * 3_600_000).toISOString(), now);
  assert.deepEqual([ago(1), ago(8), ago(30), ago(72)], [{ text: '1h', level: '' }, { text: '8h', level: 'amber' }, { text: '30h', level: 'red' }, { text: '3d', level: 'red' }]);
});

test('GitHub: failed checks, labelled issues and comments wait for the user', () => {
  const github = { at: '2026-01-09T00:00:00Z', issues: [{ number: 7, title: 'Slow page', body: 'It takes 9 s. Often.' }], checks: [{ branch: 'slice/a', name: 'test', state: 'failure' }, { branch: 'slice/a', name: 'lint', state: 'success' }], comments: [{ pr: 1, body: 'Why?' }] };
  const rows = queue({ ...view(), github }, []).filter((x) => x.id.startsWith('gh-'));
  assert.deepEqual(rows.map((x) => [x.group, x.id, x.line]), [['wait', 'gh-checks', 'test on slice/a'], ['wait', 'gh-comments', 'Why?'], ['wait', 'gh-issue-7', 'It takes 9 s.']]);
});
