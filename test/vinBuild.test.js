import { test } from 'node:test';
import assert from 'node:assert/strict';
import { vinBuild } from '../supabase/functions/vin-build/core.js';
import { fromMarketCheck, title } from '../src/providers/buildData.js';

const VIN = '1HGCM82633A004352';
const mc = { year: 2021, make: 'Honda', model: 'CR-V', trim: 'EX-L', base_msrp: 30000, combined_msrp: 33450, installed_options_details: [{ code: 'TECH', name: 'Technology Package', msrp: '2,200' }, { name: 'Splash Guards', price: 100 }] };
const nhtsa = { Results: [{ ModelYear: '2021', Make: 'HONDA', Model: 'CR-V', Trim: 'EX-L' }] };

function deps({ key = 'k', mcFails = false } = {}) {
  const saved = [];
  const calls = [];
  return {
    saved, calls, marketcheckKey: key,
    cached: async () => null,
    save: async (vin, source, build) => saved.push({ vin, source, build }),
    fetchJson: async (url) => {
      calls.push(url);
      if (url.includes('marketcheck')) { if (mcFails) throw new Error('down'); return mc; }
      return nhtsa;
    },
  };
}

test('MarketCheck answers are shaped and kept so the VIN is never bought twice', async () => {
  const d = deps();
  const r = await vinBuild(VIN, d);
  assert.equal(r.status, 200);
  assert.equal(r.build.source, 'marketcheck');
  assert.deepEqual(r.build.options[0], { code: 'TECH', name: 'Technology Package', msrp: 2200 });
  assert.equal(d.saved.length, 1);
  assert.equal(title(r.build), '2021 Honda CR-V EX-L');
});

test('no key or MarketCheck down: the free decode, not kept', async () => {
  for (const d of [deps({ key: null }), deps({ mcFails: true })]) {
    const r = await vinBuild(VIN, d);
    assert.equal(r.build.source, 'nhtsa');
    assert.deepEqual(r.build.options, []);
    assert.equal(d.saved.length, 0);
  }
});

test('a cached VIN costs nothing; a bad one is refused', async () => {
  const d = { ...deps(), cached: async () => ({ build: fromMarketCheck(mc) }) };
  const r = await vinBuild(VIN, d);
  assert.equal(r.cached, true);
  assert.equal(d.calls.length, 0);
  assert.equal((await vinBuild('123', deps())).status, 400);
});

test('no options: the app is told why', async () => {
  const { vinBuild, optionsReason } = await import('../supabase/functions/vin-build/core.js');
  const nhtsa = { Results: [{ ModelYear: '2012', Make: 'TOYOTA', Model: 'Prius V', Series: 'ZVW41L', Trim: '' }] };
  const deps = (mc) => ({
    marketcheckKey: 'k', cached: async () => null, save: async () => {},
    fetchJson: async (u) => { if (u.includes('marketcheck')) return mc(); return nhtsa; },
  });
  const r404 = await vinBuild('JTDZN3EU9C3135938', deps(() => { throw new Error('HTTP 404'); }));
  assert.equal(r404.optionsWhy, 'no_data');
  assert.equal(r404.build.trim, null); // the factory code isn't a trim a person would read
  const r401 = await vinBuild('JTDZN3EU9C3135938', deps(() => { throw new Error('HTTP 401'); }));
  assert.equal(r401.optionsWhy, 'bad_key');
  assert.equal(optionsReason(new Error('HTTP 429')), 'limit');
  assert.equal(optionsReason(new Error('timeout')), 'error');
});

test('car titles read like people talk', async () => {
  const { title, looksLikeCode, optionsNote } = await import('../src/providers/buildData.js');
  assert.equal(title({ year: 2012, make: 'TOYOTA', model: 'Prius V', trim: 'ZVW41L' }), '2012 Toyota Prius V');
  assert.equal(title({ year: 2021, make: 'BMW', model: 'X3', trim: 'xDrive30i' }), '2021 BMW X3 xDrive30i');
  assert.equal(looksLikeCode('EX-L'), false);
  assert.equal(looksLikeCode('ZVW41L'), true);
  assert.match(optionsNote('no_data', 2012), /2015 and newer/);
  assert.match(optionsNote('bad_key', 2020), /key was refused/);
});
