import { test } from 'node:test';
import assert from 'node:assert/strict';
import { currentStage, lateness, remaining, suggestNext, timing } from '../src/domain/stages.js';

const NOW = Date.parse('2026-11-30T17:00:00Z');
const ev = [
  { stage: 'intake', at: '2026-11-25T14:00:00Z', done: true },
  { stage: 'mechanical', at: '2026-11-26T14:00:00Z', done: true },
  { stage: 'body', at: '2026-11-28T17:00:00Z' },
];

test('where a car is and how long it has sat', () => {
  assert.deepEqual(currentStage(ev), { stage: 'body', since: '2026-11-28T17:00:00Z' });
  const t = timing({ arrived_at: '2026-11-25T14:00:00Z' }, ev, NOW);
  assert.equal(t.stage, 'body');
  assert.equal(Math.round(t.hoursInStage), 48);
  assert.equal(Math.round(t.daysInRecon * 10) / 10, 5.1);
});

test('late against the stage goal and the store goal', () => {
  const t = timing({ arrived_at: '2026-11-25T14:00:00Z' }, ev, NOW);
  assert.deepEqual(lateness(t), { late: true, stageLate: true, reconLate: true });
  assert.deepEqual(lateness({ stage: 'frontline', hoursInStage: 99, daysInRecon: 9 }), { late: false, stageLate: false, reconLate: false });
});

test('what is left, and where to send the car next', () => {
  assert.deepEqual(remaining(['mechanical', 'body', 'detail'], ev), ['body', 'detail']);
  assert.deepEqual(suggestNext(['body', 'pdr', 'detail'], { body: 5, pdr: 1, detail: 0 }), { next: 'pdr', why: 'Body shop has 5 waiting; Dent repair (PDR) has 1.' });
  assert.deepEqual(suggestNext(['body', 'detail'], { body: 6, detail: 0 }), { next: 'body', why: null }); // detail never before body
  assert.deepEqual(suggestNext(['mechanical', 'body'], { mechanical: 2, body: 1 }), { next: 'mechanical', why: null }); // not worth jumping
  assert.equal(suggestNext(['frontline'], {}), null);
});
