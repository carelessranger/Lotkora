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
  let optionsWhy = deps.marketcheckKey ? null : 'no_key';
  if (deps.marketcheckKey) {
    try {
      build = fromMarketCheck(await deps.fetchJson(MARKETCHECK_URL(vin, deps.marketcheckKey)));
      if (!build?.make) optionsWhy = 'no_data';
      else if (!build.options.length) optionsWhy = 'no_options';
    } catch (e) {
      build = null; // fall back to the free decode below
      optionsWhy = optionsReason(e);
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
  return { status: 200, build, cached: false, warning: check.warning ? check.why : null, optionsWhy: build.options?.length ? null : optionsWhy };
}

// Why the paid lookup gave no options, from its error ("HTTP 404" etc.) -> a short code the app turns into words.
export function optionsReason(e) {
  const code = Number(String(e?.message ?? '').match(/HTTP (\d{3})/)?.[1]);
  if (code === 401 || code === 403) return 'bad_key';
  if (code === 429 || code === 402) return 'limit';
  if (code === 404 || code === 422 || code === 400) return 'no_data';
  return 'error';
}
