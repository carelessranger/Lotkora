import test from 'node:test';
import assert from 'node:assert/strict';
import { featureListed, featureRows, parseFeatures, photoFeatureCheck } from '../src/domain/photoFeatures.js';
import { damagePrompt, replyJson } from '../src/domain/damage.js';
import { damageScan } from '../supabase/functions/damage-scan/core.js';

test('only known feature keys are kept, once each', () => {
  assert.deepEqual(parseFeatures({ features: ['navigation', 'Navigation', 'rocket_boosters', 'solar_roof'] }), ['navigation', 'solar_roof']);
  assert.deepEqual(parseFeatures(null), []);
  assert.match(damagePrompt('dash', {}), /navigation \(/);
});

test('features already on file are not added again', () => {
  const rows = featureRows(['navigation', 'sunroof'], { carId: 'c', photoId: 'p', onFile: ['navigation'] });
  assert.deepEqual(rows.map((r) => r.damage_type), ['sunroof']);
  assert.equal(rows[0].kind, 'missing_feature');
  assert.equal(rows[0].status, 'suggested');
});

test('listing check understands the words dealers use', () => {
  assert.equal(featureListed('navigation', 'Loaded! Nav, backup cam, JBL'), true);
  assert.equal(featureListed('premium_audio', 'Loaded! Nav, backup cam, JBL'), true);
  assert.equal(featureListed('sunroof', 'Power moonroof'), true);
  assert.equal(featureListed('solar_roof', 'Clean car, one owner'), false);
  const findings = [
    { kind: 'missing_feature', source: 'ai', status: 'confirmed', damage_type: 'solar_roof', label: 'Solar roof' },
    { kind: 'missing_feature', source: 'ai', status: 'confirmed', damage_type: 'navigation', label: 'Navigation' },
    { kind: 'missing_feature', source: 'ai', status: 'suggested', damage_type: 'leather_seats', label: 'Leather seats' },
  ];
  assert.deepEqual(photoFeatureCheck(findings, 'Has navigation'), { missing: ['Solar roof'], listed: ['Navigation'] });
});

test('a scan saves damage and features together, skipping repeats across photos', async () => {
  const saved = [];
  const reply = 'ok {"findings":[{"panel":"hood","type":"chip","severity":"minor","confidence":0.9,"cost":90}],"features":["navigation","sunroof"]}';
  const out = await damageScan('car1', {
    car: async () => ({ id: 'car1', store_id: 's1' }),
    photos: async () => [{ id: 'p1', angle: 'dash', path: 'a' }, { id: 'p2', angle: 'interior', path: 'b' }],
    tickets: async () => [],
    image: async () => ({ base64: 'x', mediaType: 'image/jpeg' }),
    ask: async () => reply,
    saveFindings: async (rows) => saved.push(...rows),
    markScanned: async () => {},
    featuresOnFile: async () => ['sunroof'],
  });
  assert.equal(out.features, 1); // navigation once; sunroof was already on file
  assert.equal(saved.filter((r) => r.kind === 'missing_feature').length, 1);
  assert.equal(out.found, 2);
  assert.deepEqual(replyJson('x {"a":1} y'), { a: 1 });
});
