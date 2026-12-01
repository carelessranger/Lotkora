// Factory build data by VIN, shaped the same whichever provider answered, so the feature check never depends on one
// vendor. Pure: the network calls live in the vin-build function (the API key never ships in the app).
//
// Providers (Nov 2026 pricing, docs/DATA_PROVIDERS.md):
//   marketcheck  NeoVIN decode, installed options with codes and MSRP ($0.08 a call; free tier 500 calls a month)
//   nhtsa        free public decode: year, make, model, trim, engine; no options (the fallback)

const num = (v) => {
  const n = Number(String(v ?? '').replace(/[^0-9.]/g, ''));
  return Number.isFinite(n) && n > 0 ? n : null;
};
const str = (v) => {
  const t = String(v ?? '').trim();
  return t && !/^(n\/?a|null|not applicable)$/i.test(t) ? t : null;
};

// MarketCheck NeoVIN /v2/decode/car/neovin/{vin}/specs → our shape. Field names vary a little between plans, so this
// reads the known spellings and ignores the rest.
export function fromMarketCheck(d) {
  if (!d || typeof d !== 'object') return null;
  const raw = d.installed_options_details ?? d.installed_options ?? d.options ?? [];
  const options = (Array.isArray(raw) ? raw : [])
    .map((o) => (typeof o === 'string' ? { name: o } : o))
    .map((o) => ({ code: str(o.code ?? o.option_code), name: str(o.name ?? o.description ?? o.option_name), msrp: num(o.msrp ?? o.price ?? o.option_msrp) }))
    .filter((o) => o.name);
  return {
    source: 'marketcheck',
    year: num(d.year),
    make: str(d.make),
    model: str(d.model),
    trim: str(d.trim ?? d.version),
    exteriorColor: str(d.exterior_color?.name ?? d.exterior_color),
    interiorColor: str(d.interior_color?.name ?? d.interior_color),
    baseMsrp: num(d.base_msrp ?? d.msrp),
    totalMsrp: num(d.combined_msrp ?? d.total_msrp),
    options,
  };
}

// Factory model codes like "ZVW41L" mean nothing to a person: no spaces, letters and digits mixed.
export const looksLikeCode = (v) => /^(?=.*\d)(?=.*[A-Z])[A-Z0-9-]{4,10}$/.test(String(v ?? '').trim());

// NHTSA vPIC DecodeVinValuesExtended (Results[0]) → our shape, with no options.
export function fromNhtsa(r) {
  if (!r || typeof r !== 'object') return null;
  return {
    source: 'nhtsa',
    year: num(r.ModelYear),
    make: str(r.Make),
    model: str(r.Model),
    trim: str(r.Trim) ?? (looksLikeCode(r.Series) ? null : str(r.Series)),
    exteriorColor: null,
    interiorColor: null,
    baseMsrp: num(r.BasePrice),
    totalMsrp: null,
    options: [],
  };
}

// One line for the card: "2021 Honda CR-V EX-L".
export const title = (b) => [b?.year, nice(b?.make), b?.model, looksLikeCode(b?.trim) ? null : b?.trim].filter(Boolean).join(' ');
// "TOYOTA" -> "Toyota" (the free decode shouts); short brands like BMW or GMC stay as they are.
export const nice = (m) => (m && m.length > 3 && m === m.toUpperCase() ? m[0] + m.slice(1).toLowerCase() : m);

// The lookup's reason for no options -> one plain sentence for the person adding the car.
export function optionsNote(why, year) {
  if (why === 'bad_key') return 'The factory-options lookup isn’t set up right (its key was refused). Year, make and model still came through.';
  if (why === 'limit') return 'This month’s factory-option lookups are used up. Year, make and model still came through.';
  if (why === 'no_key') return 'The factory-options lookup isn’t turned on yet. Year, make and model came from the free decode.';
  if (why === 'error') return 'The factory-options lookup didn’t answer. Tap Look up the VIN again in a minute.';
  const old = Number(year) && Number(year) < 2015;
  return old ? 'No factory options on file for this VIN. The options data mostly covers 2015 and newer.' : 'No factory options on file for this VIN yet.';
}
