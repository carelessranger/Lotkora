import { featurePromptLines } from './photoFeatures.js';

// The damage walkaround: the photos to take, what the AI is allowed to say back, and the report. Pure.
// The AI only suggests: every finding starts as 'suggested' and counts once a person confirms it.

// The lap, in order. Eight outside angles plus interior and the dash (mileage and warning lights).
export const ANGLES = [
  { key: 'front', label: 'Front', tip: 'Straight on, whole bumper and hood in frame' },
  { key: 'front_driver', label: 'Front driver corner', tip: 'Fender, headlight and wheel' },
  { key: 'driver_side', label: 'Driver side', tip: 'Both doors, step back to get it all' },
  { key: 'rear_driver', label: 'Rear driver corner', tip: 'Quarter panel and taillight' },
  { key: 'rear', label: 'Rear', tip: 'Bumper, trunk or liftgate' },
  { key: 'rear_passenger', label: 'Rear passenger corner', tip: 'Quarter panel and taillight' },
  { key: 'passenger_side', label: 'Passenger side', tip: 'Both doors' },
  { key: 'front_passenger', label: 'Front passenger corner', tip: 'Fender, headlight and wheel' },
  { key: 'interior', label: 'Interior', tip: 'Seats and carpet from the open driver door' },
  { key: 'dash', label: 'Dash', tip: 'Car on: mileage and any warning lights' },
];

export const DAMAGE_TYPES = ['dent', 'ding', 'scratch', 'scuff', 'chip', 'crack', 'broken', 'paint', 'curb_rash', 'glass', 'stain', 'tear', 'rust', 'warning_light'];
const SEVERITY = ['minor', 'moderate', 'major'];
// Which recon stage fixes it.
const STAGE_FOR = { dent: 'body', ding: 'pdr', scratch: 'body', scuff: 'detail', chip: 'body', crack: 'body', broken: 'body', paint: 'body', curb_rash: 'body', glass: 'body', stain: 'detail', tear: 'detail', rust: 'body', warning_light: 'mechanical' };

// The instructions the vision model gets with each photo.
export function damagePrompt(angle, car) {
  const a = ANGLES.find((x) => x.key === angle);
  return [
    `You inspect used cars for a dealership's reconditioning team. This photo is the ${a?.label ?? angle} of a ${[car?.year, car?.make, car?.model].filter(Boolean).join(' ') || 'car'}.`,
    'List visible damage only: things a recon tech would fix before the car is sold. Do not guess about what you cannot see; reflections, dirt, water spots and shadows are not damage.',
    'For each one also give a rough repair cost in US dollars: what a dealership typically pays its own shop or a recon vendor (PDR, smart repair, wheel repair, body shop), not a retail insurance estimate.',
    ...featurePromptLines(),
    `Answer with JSON only: {"findings":[{"panel":"<e.g. front bumper, driver front door, hood, windshield, driver front wheel>","type":"<one of ${DAMAGE_TYPES.join(', ')}>","severity":"<minor|moderate|major>","note":"<under 12 words>","confidence":<0 to 1>,"cost":<whole dollars>}],"features":["<key>"]}. Empty lists are fine answers.`,
  ].join('\n');
}

const clean = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

// The model's reply (text with JSON in it) → the JSON, or null.
export function replyJson(reply) {
  if (typeof reply !== 'string') return reply ?? null;
  const m = reply.match(/\{[\s\S]*\}/);
  try {
    return m ? JSON.parse(m[0]) : null;
  } catch {
    return null;
  }
}

// The model's reply → findings we accept: known type, a panel, a confidence of 0.5 or more (lower is noise), at most 12.
export function parseFindings(reply) {
  let data = reply;
  if (typeof reply === 'string') {
    const m = reply.match(/\{[\s\S]*\}/);
    try {
      data = m ? JSON.parse(m[0]) : null;
    } catch {
      data = null;
    }
  }
  const list = Array.isArray(data?.findings) ? data.findings : [];
  return list
    .map((f) => ({
      panel: clean(f?.panel, 60).toLowerCase(),
      type: DAMAGE_TYPES.includes(f?.type) ? f.type : null,
      severity: SEVERITY.includes(f?.severity) ? f.severity : 'minor',
      note: clean(f?.note, 120),
      confidence: Math.max(0, Math.min(1, Number(f?.confidence) || 0)),
      aiCost: roughCost(f?.cost),
    }))
    .filter((f) => f.type && f.panel && f.confidence >= 0.5)
    .slice(0, 12);
}

// The AI's rough price: a positive number up to $15,000, rounded to $5. Anything else → no price.
export function roughCost(v) {
  const n = Number(typeof v === 'string' ? v.replace(/[$,\s]/g, '') : v);
  if (!Number.isFinite(n) || n <= 0 || n > 15000) return null;
  return Math.max(5, Math.round(n / 5) * 5);
}

// A finding → the row to save (still 'suggested'). Price: the store's own past jobs when it has them (real numbers),
// otherwise the AI's rough price (marked 'ai' so the report says it's a rough estimate).
export function findingRow(f, { carId, photoId, estimate }) {
  const words = f.type.replace('_', ' ');
  return {
    car_id: carId,
    kind: f.type === 'warning_light' ? 'mechanical' : 'damage',
    panel: f.panel,
    label: f.note ? `${words[0].toUpperCase()}${words.slice(1)}: ${f.note}` : `${words[0].toUpperCase()}${words.slice(1)}`,
    damage_type: f.type,
    severity: f.severity,
    confidence: Math.round(f.confidence * 100) / 100,
    stage: STAGE_FOR[f.type] ?? 'body',
    status: 'suggested',
    source: 'ai',
    photo_id: photoId ?? null,
    est_cost: estimate?.cost ?? f.aiCost ?? null,
    cost_basis: estimate ? 'history' : f.aiCost ? 'ai' : null,
  };
}

// The report: confirmed damage, what's still waiting for a person, total estimated cost, and the stages it needs.
export function damageReport(findings) {
  const live = (findings ?? []).filter((f) => f.kind !== 'missing_feature' && f.status !== 'dismissed');
  const confirmed = live.filter((f) => f.status === 'confirmed' || f.status === 'fixed');
  const waiting = live.filter((f) => f.status === 'suggested');
  const total = confirmed.reduce((s, f) => s + (Number(f.est_cost) || 0), 0);
  const unpriced = confirmed.filter((f) => !f.est_cost).length;
  const rough = confirmed.filter((f) => f.cost_basis === 'ai' && f.est_cost).length;
  const stages = [...new Set(confirmed.map((f) => f.stage).filter(Boolean))];
  const byPanel = {};
  for (const f of confirmed) (byPanel[f.panel || 'other'] ??= []).push(f);
  return { confirmed, waiting, total: Math.round(total), unpriced, rough, stages, byPanel };
}
