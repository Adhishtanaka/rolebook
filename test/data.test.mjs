import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { checkModel, dataHints } from '../scripts/model.mjs';

const read = (name) => JSON.parse(readFileSync(new URL(`../examples/${name}.model.json`, import.meta.url), 'utf8'));

test('the examples have an index for each link and say how things are deleted', () => {
  for (const name of ['roombook', 'chat']) assert.deepEqual(dataHints(read(name)), [], name);
});

test('a missing index and a half soft delete are found', () => {
  const table = (o) => ({ tables: [{ id: 't', store: 'sql', onDelete: 'hard: at once', fields: [{ name: 'id', type: 'uuid', pk: true }, { name: 'room_id', type: 'uuid', ref: 'rooms.id' }], ...o }] });
  const says = (o) => dataHints(table(o)).join('\n');
  assert.match(says({}), /t\.room_id points to rooms\.id/);
  for (const good of ['t_room_idx (room_id, day)', 't_room_idx ("room_id") WHERE deleted_at IS NULL', 'room_id_1_day_-1']) assert.equal(says({ indexes: [good] }), '', good);
  assert.match(says({ indexes: ['t_day_idx (day, room_id)'] }), /no index starts/);
  assert.match(says({ onDelete: undefined }), /has no "onDelete"/);
  assert.match(says({ onDelete: 'soft: 30 days' }), /no field "deleted_at"/);
  assert.match(says({ onDelete: 'soft: 30 days', fields: [{ name: 'email', type: 'text', unique: true }, { name: 'deleted_at', type: 'timestamptz' }] }), /unique only for rows that are not deleted/);
  assert.match(checkModel(table({ onDelete: 'maybe' }), undefined, 2).map((e) => e.message).join(), /starts with soft, hard/);
});
