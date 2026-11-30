import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dollars, mentioned, missedFeatures } from '../src/domain/features.js';

const build = {
  options: [
    { code: 'TECH', name: 'Technology Package', msrp: 2200 },
    { code: 'PANO', name: 'Panoramic Moonroof', msrp: 1450 },
    { name: 'Heated Steering Wheel', msrp: 300 },
    { name: 'Splash Guards', msrp: 100 },
  ],
};

test('options match the listing by code, name, or most of their words', () => {
  assert.ok(mentioned(build.options[0], 'Loaded with the Tech Pkg, TECH, and more'));
  assert.ok(mentioned(build.options[0], 'technology pkg'));
  assert.ok(mentioned(build.options[1], 'panoramic moon roof? no: Panoramic Moonroof'));
  assert.equal(mentioned(build.options[2], 'heated seats'), false);
});

test('what the listing left out, and what it was worth new', () => {
  const r = missedFeatures(build, 'Clean one owner, Technology Package, panoramic moonroof, splash guards');
  assert.deepEqual(r.missing.map((o) => o.name), ['Heated Steering Wheel']);
  assert.equal(r.missingMsrp, 300);
  assert.equal(r.total, 4);
  assert.equal(missedFeatures(build, '').missingMsrp, 4050);
  assert.equal(dollars(4050), '$4,050');
});
