// The recon board: every car in a column for its stage, oldest first, late ones flagged, and the numbers a manager
// watches (cars in recon, average days, which stage is backed up). Pure.
import { DEFAULT_GOAL_DAYS, DEFAULT_STAGES, lateness, timing } from './stages.js';

// cars: [{ id, stock, vin, year, make, model, arrived_at }], eventsByCar: { [carId]: [{ stage, at, done }] }
export function buildBoard(cars, eventsByCar, { stages = DEFAULT_STAGES, goalDays = DEFAULT_GOAL_DAYS, now = Date.now() } = {}) {
  const columns = stages.map((s) => ({ ...s, cars: [] }));
  const byKey = new Map(columns.map((c) => [c.key, c]));
  for (const car of cars ?? []) {
    const t = timing(car, eventsByCar?.[car.id], now);
    const col = byKey.get(t.stage) ?? byKey.get('intake');
    col.cars.push({ ...car, ...t, ...lateness(t, stages, goalDays) });
  }
  for (const c of columns) c.cars.sort((a, b) => b.hoursInStage - a.hoursInStage);
  const inRecon = columns.filter((c) => !c.done).flatMap((c) => c.cars);
  const avgDays = inRecon.length ? inRecon.reduce((s, c) => s + c.daysInRecon, 0) / inRecon.length : 0;
  const work = columns.filter((c) => !c.done && !c.fixed);
  const backedUp = work.reduce((a, b) => (b.cars.length > (a?.cars.length ?? 0) ? b : a), null);
  return {
    columns,
    stats: {
      inRecon: inRecon.length,
      late: inRecon.filter((c) => c.late).length,
      avgDays: Math.round(avgDays * 10) / 10,
      backedUp: backedUp && backedUp.cars.length >= 3 ? { key: backedUp.key, label: backedUp.label, count: backedUp.cars.length } : null,
    },
    queues: Object.fromEntries(columns.map((c) => [c.key, c.cars.length])),
  };
}

// "2.5 d" / "6 h" for a card.
export const age = (hours) => (hours >= 24 ? `${Math.round((hours / 24) * 10) / 10} d` : `${Math.round(hours)} h`);
