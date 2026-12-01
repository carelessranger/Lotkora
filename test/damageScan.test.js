import { test } from 'node:test';
import assert from 'node:assert/strict';
import { damageScan } from '../supabase/functions/damage-scan/core.js';

const CAR = { id: 'c1', store_id: 's1', year: 2021, make: 'Honda', model: 'CR-V' };
const tickets = [1, 2, 3].map((i) => ({ panel: 'driver front door', repair: 'dent', cost: 400 + i * 10 }));

function deps(overrides = {}) {
  const saved = [];
  const marked = [];
  return {
    saved, marked,
    car: async (id) => (id === 'c1' ? CAR : null),
    photos: async () => [{ id: 'p1', angle: 'driver_side', path: 's1/c1/a.jpg' }, { id: 'p2', angle: 'front', path: 's1/c1/b.jpg', scanned_at: '2026-11-30' }, { id: 'p3', angle: 'rear', path: 's1/c1/c.jpg' }],
    tickets: async () => tickets,
    image: async () => ({ base64: 'AAAA', mediaType: 'image/jpeg' }),
    ask: async (body) => (body.messages[0].content[1].text.includes('Driver side')
      ? '{"findings":[{"panel":"driver front door","type":"dent","severity":"moderate","note":"Dent below handle","confidence":0.9}]}'
      : '{"findings":[]}'),
    saveFindings: async (rows) => saved.push(...rows),
    markScanned: async (ids) => marked.push(...ids),
    ...overrides,
  };
}

test('new photos are scanned once; damage is saved as a suggestion priced from past jobs', async () => {
  const d = deps();
  const r = await damageScan('c1', d);
  assert.deepEqual(r, { status: 200, scanned: 2, found: 1, features: 0, left: 0 });
  assert.deepEqual(d.marked, ['p1', 'p3']);
  assert.equal(d.saved[0].status, 'suggested');
  assert.equal(d.saved[0].est_cost, 420);
  assert.equal(d.saved[0].photo_id, 'p1');
});

test('someone else’s car is refused; a failed photo waits for the next run', async () => {
  assert.equal((await damageScan('other', deps())).status, 404);
  const d = deps({ image: async (p) => { if (p.endsWith('c.jpg')) throw new Error('missing'); return { base64: 'A', mediaType: 'image/jpeg' }; } });
  const r = await damageScan('c1', d);
  assert.equal(r.scanned, 1);
  assert.equal(r.left, 1);
  assert.deepEqual(d.marked, ['p1']);
});
