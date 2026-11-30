// Recon stages: the path a used car takes from arrival to the front line, how long it has sat in each, and which stage
// it should go to next when one is backed up. Pure; a store can rename, reorder or drop stages.

export const DEFAULT_STAGES = [
  { key: 'intake', label: 'Intake', goalHours: 4, order: 0, fixed: true },
  { key: 'mechanical', label: 'Mechanical', goalHours: 24, order: 1 },
  { key: 'body', label: 'Body shop', goalHours: 24, order: 2 },
  { key: 'pdr', label: 'Dent repair (PDR)', goalHours: 8, order: 3, vendor: true },
  { key: 'detail', label: 'Detail', goalHours: 8, order: 4 },
  { key: 'photos', label: 'Photos and listing', goalHours: 4, order: 5 },
  { key: 'frontline', label: 'Front line', goalHours: 0, order: 6, fixed: true, done: true },
];

// The store's goal from arrival to the front line (the manager said 3 days; real life is 5–6).
export const DEFAULT_GOAL_DAYS = 3;

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

// Stage history rows ({ stage, at }) → the stage now and when it started.
export function currentStage(events) {
  const sorted = [...(events ?? [])].sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  const last = sorted.at(-1);
  return last ? { stage: last.stage, since: last.at } : { stage: 'intake', since: null };
}

// Hours a car has sat in its current stage, and days since it arrived.
export function timing(car, events, now = Date.now()) {
  const { stage, since } = currentStage(events);
  const arrived = car.arrived_at ?? since;
  return {
    stage,
    hoursInStage: since ? Math.max(0, (now - Date.parse(since)) / HOUR) : 0,
    daysInRecon: arrived ? Math.max(0, (now - Date.parse(arrived)) / DAY) : 0,
  };
}

// Late when it has sat longer than its stage goal, or the whole recon is past the store goal.
export function lateness(t, stages = DEFAULT_STAGES, goalDays = DEFAULT_GOAL_DAYS) {
  const s = stages.find((x) => x.key === t.stage);
  if (s?.done) return { late: false, stageLate: false, reconLate: false };
  const stageLate = Boolean(s?.goalHours) && t.hoursInStage > s.goalHours;
  const reconLate = t.daysInRecon > goalDays;
  return { late: stageLate || reconLate, stageLate, reconLate };
}

// The work a car still needs (stage keys from its findings and the manager's plan), minus what's done.
export function remaining(needs, events) {
  const done = new Set((events ?? []).filter((e) => e.done).map((e) => e.stage));
  return (needs ?? []).filter((k) => !done.has(k));
}

// Where should this car go next? Of the stages it still needs, the one with the shortest queue, ties to the usual
// order. Mechanical usually goes before body and detail last, so those keep their place unless the queue difference
// is real (2 or more cars). → { next, why } or null when nothing is left but photos and the front line.
export function suggestNext(needs, queues, stages = DEFAULT_STAGES) {
  const order = (k) => stages.find((s) => s.key === k)?.order ?? 99;
  const open = (needs ?? []).filter((k) => !['intake', 'frontline'].includes(k)).sort((a, b) => order(a) - order(b));
  if (!open.length) return null;
  const usual = open[0];
  const q = (k) => queues?.[k] ?? 0;
  // Detail before body would be redone after body work, so detail only jumps ahead of nothing but photos.
  const candidates = open.filter((k) => k !== 'detail' || open.every((o) => o === 'detail' || o === 'photos'));
  const best = candidates.reduce((a, b) => (q(b) < q(a) ? b : a), usual);
  if (best !== usual && q(usual) - q(best) >= 2) {
    const label = (k) => stages.find((s) => s.key === k)?.label ?? k;
    return { next: best, why: `${label(usual)} has ${q(usual)} waiting; ${label(best)} has ${q(best)}.` };
  }
  return { next: usual, why: null };
}
