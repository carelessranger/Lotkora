import { test } from 'node:test';
import assert from 'node:assert/strict';
import { age, buildBoard } from '../src/domain/board.js';

const NOW = Date.parse('2026-11-30T17:00:00Z');
const cars = [
  { id: 'a', stock: 'T101', arrived_at: '2026-11-25T14:00:00Z' },
  { id: 'b', stock: 'T102', arrived_at: '2026-11-29T14:00:00Z' },
  { id: 'c', stock: 'T103', arrived_at: '2026-11-30T15:00:00Z' },
  { id: 'd', stock: 'T104', arrived_at: '2026-11-20T15:00:00Z' },
];
const events = {
  a: [{ stage: 'body', at: '2026-11-28T17:00:00Z' }],
  b: [{ stage: 'body', at: '2026-11-30T09:00:00Z' }],
  d: [{ stage: 'frontline', at: '2026-11-24T15:00:00Z', done: true }],
};

test('cars land in their stage column, longest-waiting first, late ones flagged', () => {
  const { columns, stats, queues } = buildBoard(cars, events, { now: NOW });
  const body = columns.find((c) => c.key === 'body');
  assert.deepEqual(body.cars.map((c) => c.stock), ['T101', 'T102']);
  assert.equal(body.cars[0].late, true);
  assert.equal(columns.find((c) => c.key === 'intake').cars[0].stock, 'T103');
  assert.equal(stats.inRecon, 3); // the front-line car doesn't count
  assert.equal(stats.late, 1);
  assert.equal(queues.body, 2);
  assert.equal(stats.backedUp, null); // under 3 cars isn't a backup
});

test('ages read in hours or days', () => {
  assert.equal(age(6.2), '6 h');
  assert.equal(age(60), '2.5 d');
});
