import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pick } from '../scripts/ui/lists.mjs';

test('A long list shows the rows that have every word, in parts', () => {
  const texts = ['Book a room', 'Cancel a room', 'Room list', 'Pay'];
  assert.deepEqual(pick(texts, '', 2), { hits: [0, 1, 2, 3], seen: [0, 1] });
  assert.deepEqual(pick(texts, ' ROOM a ', 9).hits, [0, 1]);
  assert.deepEqual(pick(texts, 'zzz', 9), { hits: [], seen: [] });
});
