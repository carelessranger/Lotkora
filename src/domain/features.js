// The missed-features check: the car's factory build (options and packages from its VIN) against what the listing
// says, so nothing the car left the factory with is missing from the price or the ad. Pure.

const norm = (s) =>
  String(s ?? '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/\b(pkg|pckg)\b/g, 'package')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

const STOP = new Set(['package', 'pkg', 'the', 'and', 'with', 'w', 'system', 'option', 'options', 'group']);
const words = (s) => norm(s).split(' ').filter((w) => w && !STOP.has(w));

// Is this factory option mentioned in the listing text? By its code, its full name, or (for longer names) most of its
// meaningful words, so "Technology Pkg" matches "Technology Package" and "Tech Pkg w/ Nav" doesn't need to be exact.
export function mentioned(option, listingText) {
  const text = norm(listingText);
  if (!text) return false;
  if (option.code && new RegExp(`\\b${norm(option.code)}\\b`).test(text)) return true;
  const name = norm(option.name);
  if (name && text.includes(name)) return true;
  const ws = words(option.name);
  if (ws.length < 2) return false;
  const hits = ws.filter((w) => new RegExp(`\\b${w}`).test(text)).length;
  return hits / ws.length >= 0.75;
}

// build: { options: [{ code, name, msrp }] } from the build-data provider; listing: the ad text, the window-sticker
// lines already entered, or both. → { missing: [...options], missingMsrp, listed: [...], total }
export function missedFeatures(build, listing) {
  const options = (build?.options ?? []).filter((o) => o?.name);
  const missing = options.filter((o) => !mentioned(o, listing));
  const listed = options.filter((o) => mentioned(o, listing));
  const sum = (xs) => xs.reduce((s, o) => s + (Number(o.msrp) || 0), 0);
  return { missing, listed, missingMsrp: sum(missing), total: options.length };
}

// "$4,050" for a card.
export const dollars = (n) => `$${Math.round(Number(n) || 0).toLocaleString('en-US')}`;
