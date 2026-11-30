// VINs: cleaning what was typed or scanned, and the check digit (position 9) that catches a mistyped or misread VIN
// before we pay for a decode. Pure.

const MAP = { A: 1, B: 2, C: 3, D: 4, E: 5, F: 6, G: 7, H: 8, J: 1, K: 2, L: 3, M: 4, N: 5, P: 7, R: 9, S: 2, T: 3, U: 4, V: 5, W: 6, X: 7, Y: 8, Z: 9 };
const WEIGHTS = [8, 7, 6, 5, 4, 3, 2, 10, 0, 9, 8, 7, 6, 5, 4, 3, 2];

// Upper case, no spaces or dashes; the letters a VIN never uses (I, O, Q) are read as the digits people meant.
export function cleanVin(raw) {
  return String(raw ?? '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .replace(/[IOQ]/g, (c) => (c === 'I' ? '1' : '0'));
}

const value = (c) => (/\d/.test(c) ? Number(c) : MAP[c]);

// The check digit a VIN should carry ('0'–'9' or 'X').
export function checkDigit(vin) {
  const v = cleanVin(vin);
  if (v.length !== 17) return null;
  let sum = 0;
  for (let i = 0; i < 17; i += 1) {
    const n = value(v[i]);
    if (n === undefined) return null;
    sum += n * WEIGHTS[i];
  }
  const r = sum % 11;
  return r === 10 ? 'X' : String(r);
}

// → { ok, vin, why }. North American VINs (1981 on) carry a check digit; a few imports don't, so a bad one is a
// warning the person can override, not a hard stop.
export function checkVin(raw) {
  const vin = cleanVin(raw);
  if (vin.length !== 17) return { ok: false, vin, why: `A VIN has 17 characters; this has ${vin.length}.` };
  const want = checkDigit(vin);
  if (want === null) return { ok: false, vin, why: 'That VIN has a character VINs never use.' };
  if (vin[8] !== want) return { ok: false, vin, why: 'The check digit doesn’t match: a character may be misread.', warning: true };
  return { ok: true, vin, why: null };
}

// Model year from position 10 (the 30-year cycle is settled by position 7: a letter there means 2010 or later).
export function modelYear(raw) {
  const vin = cleanVin(raw);
  if (vin.length !== 17) return null;
  const codes = 'ABCDEFGHJKLMNPRSTVWXY123456789';
  const i = codes.indexOf(vin[9]);
  if (i < 0) return null;
  const base = 1980 + i;
  return /[A-Z]/.test(vin[6]) ? base + 30 : base;
}
