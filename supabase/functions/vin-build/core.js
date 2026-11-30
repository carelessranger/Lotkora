// vin-build: a VIN → its factory build (options and packages), bought once and kept. No Deno or network code here:
// deps carries the cache, the fetch and the key, so Node tests run it with fakes.
import { checkVin } from '../../../src/domain/vin.js';
import { fromMarketCheck, fromNhtsa } from '../../../src/providers/buildData.js';

export const MARKETCHECK_URL = (vin, key) => `https://api.marketcheck.com/v2/decode/car/neovin/${vin}/specs?api_key=${encodeURIComponent(key)}`;
export const NHTSA_URL = (vin) => `https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValuesExtended/${vin}?format=json`;

// deps: { cached(vin) → row|null, save(vin, source, build), fetchJson(url) → json, marketcheckKey? }
// → { status, build?, cached?, why? }
export async function vinBuild(rawVin, deps) {
  const check = checkVin(rawVin);
  if (!check.ok && !check.warning) return { status: 400, why: check.why };
  const vin = check.vin;
  const hit = await deps.cached(vin);
  if (hit) return { status: 200, build: hit.build, cached: true };
  let build = null;
  if (deps.marketcheckKey) {
    try {
      build = fromMarketCheck(await deps.fetchJson(MARKETCHECK_URL(vin, deps.marketcheckKey)));
    } catch {
      build = null; // fall back to the free decode below
    }
  }
  if (!build?.make) {
    try {
      const r = await deps.fetchJson(NHTSA_URL(vin));
      build = fromNhtsa(r?.Results?.[0]);
    } catch {
      build = null;
    }
  }
  if (!build?.make) return { status: 502, why: 'Couldn’t decode that VIN right now. Try again, or enter it by hand.' };
  // Only paid, option-level answers are kept for good; the free decode is cheap to ask again.
  if (build.source !== 'nhtsa') await deps.save(vin, build.source, build);
  return { status: 200, build, cached: false, warning: check.warning ? check.why : null };
}
