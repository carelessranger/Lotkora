import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ANGLES, damagePrompt, damageReport, findingRow, parseFindings } from '../src/domain/damage.js';

test('the walkaround is ten shots, outside then in', () => {
  assert.equal(ANGLES.length, 10);
  assert.match(damagePrompt('front_driver', { year: 2021, make: 'Honda', model: 'CR-V' }), /Front driver corner of a 2021 Honda CR-V/);
});

test('only well-formed, confident findings are kept', () => {
  const reply = 'Here you go: {"findings":[{"panel":"Driver Front Door","type":"dent","severity":"moderate","note":"Fist-size dent below handle","confidence":0.86},{"panel":"hood","type":"dent","severity":"minor","note":"maybe","confidence":0.3},{"panel":"roof","type":"aliens","confidence":0.9}]}';
  const f = parseFindings(reply);
  assert.deepEqual(f, [{ panel: 'driver front door', type: 'dent', severity: 'moderate', note: 'Fist-size dent below handle', confidence: 0.86 }]);
  assert.deepEqual(parseFindings('not json'), []);
});

test('a finding is saved as a suggestion, priced from the store’s history when it has one', () => {
  const [f] = parseFindings({ findings: [{ panel: 'front bumper', type: 'curb_rash', severity: 'minor', confidence: 0.7 }] });
  const row = findingRow(f, { carId: 'c1', photoId: 'p1', estimate: { cost: 150 } });
  assert.equal(row.status, 'suggested');
  assert.equal(row.source, 'ai');
  assert.equal(row.label, 'Curb rash');
  assert.equal(row.est_cost, 150);
  assert.equal(row.cost_basis, 'history');
  assert.equal(findingRow(f, { carId: 'c1' }).est_cost, null);
});

test('the report counts only what a person confirmed', () => {
  const r = damageReport([
    { kind: 'damage', panel: 'hood', status: 'confirmed', est_cost: 400, stage: 'body' },
    { kind: 'damage', panel: 'hood', status: 'confirmed', est_cost: null, stage: 'body' },
    { kind: 'damage', panel: 'roof', status: 'suggested', est_cost: 900, stage: 'body' },
    { kind: 'damage', panel: 'rear bumper', status: 'dismissed', est_cost: 300 },
    { kind: 'missing_feature', status: 'suggested', msrp: 1000 },
  ]);
  assert.equal(r.total, 400);
  assert.equal(r.unpriced, 1);
  assert.equal(r.waiting.length, 1);
  assert.deepEqual(r.stages, ['body']);
  assert.equal(r.byPanel.hood.length, 2);
});
