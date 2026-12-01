// Past repair orders → real numbers. A store's old tickets (CSV from the dealer system or a spreadsheet) are read,
// their columns matched, each line sorted into a panel and a kind of repair, and turned into "what this store
// actually pays" per repair: the typical (median) cost and hours. Estimates use these before anything else. Pure.

// ─── CSV ────────────────────────────────────────────────────────────────────
// RFC-4180-ish: quoted fields, doubled quotes, commas and newlines inside quotes; comma, semicolon or tab separated.
export function parseCsv(text) {
  const src = String(text ?? '').replace(/^﻿/, '');
  const first = src.split(/\r?\n/, 1)[0] ?? '';
  const sep = [',', ';', '\t'].reduce((a, b) => (first.split(b).length > first.split(a).length ? b : a), ',');
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < src.length; i += 1) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === sep) {
      row.push(cell);
      cell = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i += 1;
      row.push(cell);
      if (row.some((v) => v.trim())) rows.push(row);
      row = [];
      cell = '';
    } else cell += c;
  }
  row.push(cell);
  if (row.some((v) => v.trim())) rows.push(row);
  return rows.map((r) => r.map((v) => v.trim()));
}

// ─── Columns ────────────────────────────────────────────────────────────────
const COLUMN_WORDS = {
  date: ['ro date', 'date', 'closed', 'close date', 'open date', 'invoice date'],
  vin: ['vin'],
  stock: ['stock', 'stock number', 'stock #', 'stk'],
  description: ['description', 'operation', 'op description', 'labor description', 'job', 'work', 'line', 'complaint', 'correction', 'notes'],
  panel: ['panel', 'location', 'area', 'part'],
  cost: ['cost', 'total', 'amount', 'price', 'total cost', 'line total', 'sale', 'labor + parts', 'ro total'],
  hours: ['hours', 'hrs', 'labor hours', 'flag hours', 'time'],
};

const key = (h) => String(h ?? '').toLowerCase().replace(/[^a-z0-9#+ ]+/g, ' ').replace(/\s+/g, ' ').trim();

// Header row → { date, vin, stock, description, panel, cost, hours } column indexes (null when not found).
export function guessColumns(header) {
  const hs = (header ?? []).map(key);
  const out = {};
  for (const [field, words] of Object.entries(COLUMN_WORDS)) {
    let at = hs.findIndex((h) => words.includes(h));
    if (at < 0) at = hs.findIndex((h) => words.some((w) => h.includes(w)));
    out[field] = at >= 0 ? at : null;
  }
  // "cost" must not grab the same column as hours ("labor hours" vs "labor").
  if (out.cost !== null && out.cost === out.hours) out.cost = null;
  return out;
}

// ─── Panels and kinds of repair ─────────────────────────────────────────────
const PANELS = [
  ['front bumper', /\b(front|fr|frt)\.?\s*(bumper|bmp|fascia|cover)\b/],
  ['rear bumper', /\b(rear|rr)\.?\s*(bumper|bmp|fascia|cover)\b/],
  ['hood', /\bhood\b/],
  ['roof', /\broof\b/],
  ['trunk / liftgate', /\b(trunk|deck ?lid|liftgate|lift gate|tailgate|hatch)\b/],
  ['driver front door', /\b(lf|l\/f|driver|drv|left front)\s*(front\s*)?door\b|\bdriver door\b/],
  ['passenger front door', /\b(rf|r\/f|passenger|pass|right front)\s*(front\s*)?door\b|\bpassenger door\b/],
  ['driver rear door', /\b(lr|l\/r|left rear)\s*door\b|\bdriver rear door\b/],
  ['passenger rear door', /\b(rr|r\/r|right rear)\s*door\b|\bpassenger rear door\b/],
  ['driver front fender', /\b(lf|l\/f|left|driver)\s*(front\s*)?fender\b/],
  ['passenger front fender', /\b(rf|r\/f|right|passenger)\s*(front\s*)?fender\b/],
  ['driver quarter panel', /\b(lr|l\/r|left|driver)\s*(rear\s*)?(quarter|qtr)/],
  ['passenger quarter panel', /\b(rr|r\/r|right|passenger)\s*(rear\s*)?(quarter|qtr)/],
  ['windshield', /\b(windshield|w\/s|wind shield)\b/],
  ['wheels', /\b(wheel|rim)s?\b/],
  ['headlight', /\bhead ?lamp|head ?light\b/],
  ['taillight', /\btail ?lamp|tail ?light\b/],
  ['mirror', /\bmirror\b/],
  ['interior', /\b(seat|carpet|headliner|dash|interior|upholstery)\b/],
];

const REPAIRS = [
  ['pdr', /\b(pdr|paintless|dent ?wizard|ding)\b/],
  ['replace', /\b(replace|r&r|r & r|r\/r|new part)\b/],
  // A dent repaired and refinished is a dent job (the paint is part of it), so dent is checked first.
  ['dent', /\b(dent|body ?work|repair panel|bodywork)\b/],
  ['paint', /\b(paint|refinish|blend|clear ?coat|respray)\b/],
  ['scratch', /\b(scratch|scuff|touch ?up|buff)\b/],
  ['windshield', /\b(windshield|glass|chip|crack)\b/],
  ['wheel repair', /\b(wheel|rim)\s*(repair|refinish|curb)|\bcurb rash\b/],
  ['detail', /\b(detail|recon detail|shampoo|odor|ozone|clean)\b/],
  ['tires', /\b(tire|tyre)s?\b/],
  ['brakes', /\b(brake|pads|rotors)\b/],
  ['oil and service', /\b(oil|lof|service|inspection|state insp)\b/],
  ['mechanical', /\b(engine|transmission|suspension|ac\b|a\/c|battery|alignment)\b/],
];

export function classify(text, panelText = '') {
  const t = ` ${String(text ?? '').toLowerCase()} `;
  const p = ` ${String(panelText ?? '').toLowerCase()} ${t}`;
  const panel = PANELS.find(([, re]) => re.test(p))?.[0] ?? null;
  const repair = REPAIRS.find(([, re]) => re.test(t))?.[0] ?? 'other';
  return { panel, repair };
}

const money = (v) => {
  const n = Number(String(v ?? '').replace(/[$,\s]/g, '').replace(/^\((.*)\)$/, '-$1'));
  return Number.isFinite(n) ? n : null;
};
const isoDate = (v) => {
  const s = String(v ?? '').trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);
  if (m) return `${m[3].length === 2 ? `20${m[3]}` : m[3]}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}`;
  return null;
};

// CSV text → { tickets, skipped, columns }. Lines without a positive cost or a description are skipped (counted).
export function readTickets(csvText, columns = null) {
  const rows = parseCsv(csvText);
  if (rows.length < 2) return { tickets: [], skipped: 0, columns: columns ?? {} };
  const cols = columns ?? guessColumns(rows[0]);
  const at = (r, f) => (cols[f] === null || cols[f] === undefined ? '' : r[cols[f]] ?? '');
  const tickets = [];
  let skipped = 0;
  for (const r of rows.slice(1)) {
    const description = at(r, 'description');
    const cost = money(at(r, 'cost'));
    if (!description || cost === null || cost <= 0) {
      skipped += 1;
      continue;
    }
    const { panel, repair } = classify(description, at(r, 'panel'));
    tickets.push({
      ro_date: isoDate(at(r, 'date')),
      vin: at(r, 'vin').toUpperCase().replace(/[^A-Z0-9]/g, '') || null,
      stock: at(r, 'stock') || null,
      panel,
      repair,
      description: description.slice(0, 300),
      cost: Math.round(cost * 100) / 100,
      hours: money(at(r, 'hours')),
    });
  }
  return { tickets, skipped, columns: cols };
}

// ─── What this store really pays ────────────────────────────────────────────
const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  if (!s.length) return null;
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

// tickets → { 'dent|driver front door': { repair, panel, cost, hours, count }, 'dent|*': {...}, ... }
export function costTable(tickets) {
  const groups = new Map();
  const add = (k, repair, panel, t) => {
    const g = groups.get(k) ?? { repair, panel, costs: [], hours: [] };
    g.costs.push(t.cost);
    if (t.hours) g.hours.push(t.hours);
    groups.set(k, g);
  };
  for (const t of tickets ?? []) {
    if (t.panel) add(`${t.repair}|${t.panel}`, t.repair, t.panel, t);
    add(`${t.repair}|*`, t.repair, null, t);
  }
  const out = {};
  for (const [k, g] of groups) out[k] = { repair: g.repair, panel: g.panel, cost: Math.round(median(g.costs)), hours: g.hours.length ? Math.round(median(g.hours) * 10) / 10 : null, count: g.costs.length };
  return out;
}

// Damage the AI or a person found → the store's own typical cost. Same panel first (3+ past jobs), then the same kind
// of repair anywhere on the car. → { cost, hours, count, basis } or null when the store has no history for it.
const DAMAGE_TO_REPAIR = { dent: 'dent', ding: 'pdr', scratch: 'scratch', scuff: 'scratch', chip: 'paint', crack: 'replace', broken: 'replace', paint: 'paint', curb_rash: 'wheel repair', glass: 'windshield', stain: 'detail', tear: 'interior' };
export function estimateFrom(table, damageType, panel) {
  const repair = DAMAGE_TO_REPAIR[damageType] ?? damageType;
  const exact = table?.[`${repair}|${panel}`];
  if (exact && exact.count >= 3) return { ...exact, basis: `${exact.count} past ${repair} jobs on the ${panel}` };
  const any = table?.[`${repair}|*`];
  if (any && any.count >= 3) return { ...any, basis: `${any.count} past ${repair} jobs` };
  return null;
}
