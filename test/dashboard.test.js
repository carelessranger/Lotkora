import test from 'node:test';
import assert from 'node:assert/strict';
import { buildBoard } from '../src/domain/board.js';
import { carName, dashboard } from '../src/domain/dashboard.js';

const NOW = Date.parse('2026-11-30T12:00:00Z');
const hoursAgo = (h) => new Date(NOW - h * 3_600_000).toISOString();

test('empty store: zeros, a start-here headline, a tile per working stage', () => {
  const d = dashboard(buildBoard([], {}, { now: NOW }), { goalDays: 3 });
  assert.equal(d.inRecon, 0);
  assert.equal(d.pace, 'none');
  assert.match(d.headline, /No cars in recon/);
  assert.equal(d.tiles.length, 6); // every stage but the front line
  assert.ok(d.tiles.every((t) => t.tone === 'empty' && t.oldest === null));
});

test('tiles count cars, show the oldest, flag late, and size the bar to the busiest stage', () => {
  const cars = [
    { id: 'a', year: 2021, make: 'Ford', model: 'Escape', arrived_at: hoursAgo(30) },
    { id: 'b', year: 2020, make: 'Kia', model: 'Soul', arrived_at: hoursAgo(5) },
    { id: 'c', vin: '1FAKEVIN000000001', arrived_at: hoursAgo(100) },
  ];
  const events = {
    a: [{ stage: 'mechanical', at: hoursAgo(30) }],
    b: [{ stage: 'mechanical', at: hoursAgo(2) }],
    c: [{ stage: 'detail', at: hoursAgo(10) }],
  };
  const d = dashboard(buildBoard(cars, events, { now: NOW }), { goalDays: 3, frontlineWeek: 4 });
  const mech = d.tiles.find((t) => t.key === 'mechanical');
  assert.equal(mech.count, 2);
  assert.equal(mech.late, 1); // 30 h over the 24 h goal
  assert.equal(mech.tone, 'late');
  assert.equal(mech.load, 1);
  assert.equal(mech.oldest, '1.3 d');
  const detail = d.tiles.find((t) => t.key === 'detail');
  assert.equal(detail.load, 0.5);
  assert.equal(d.frontlineWeek, 4);
  // Needs attention: late cars, longest in recon first.
  assert.deepEqual(d.attention.map((c) => c.id), ['c', 'a']);
  assert.equal(d.attention[0].stageLabel, 'Detail');
  assert.match(d.headline, /2 cars are running late/);
});

test('pace compares the average with the goal', () => {
  const one = (h) => dashboard(buildBoard([{ id: 'x', arrived_at: hoursAgo(h) }], { x: [{ stage: 'photos', at: hoursAgo(1) }] }, { now: NOW }), { goalDays: 3 });
  assert.equal(one(24).pace, 'good');
  assert.equal(one(24 * 4).pace, 'warn');
  assert.equal(one(24 * 6).pace, 'late');
  assert.equal(one(24 * 6).paceFill, 1);
});

test('carName falls back to the VIN', () => {
  assert.equal(carName({ year: 2022, make: 'Honda', model: 'Civic' }), '2022 Honda Civic');
  assert.equal(carName({ vin: 'ABC' }), 'ABC');
});
