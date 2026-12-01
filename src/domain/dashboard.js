// The home dashboard: turns the recon board into what a manager glances at first — how close the store is to its
// goal, one tile per stage (how many cars, the oldest, how many late), and the cars that need attention now. Pure.
import { age } from './board.js';
import { title } from '../providers/buildData.js';

// board: buildBoard() result. frontlineWeek: cars that reached the front line in the last 7 days.
export function dashboard(board, { goalDays = 3, frontlineWeek = 0 } = {}) {
  const work = (board?.columns ?? []).filter((c) => !c.done);
  const most = Math.max(1, ...work.map((c) => c.cars.length));
  const tiles = work.map((c) => {
    const oldest = c.cars[0]; // columns are sorted oldest first
    const late = c.cars.filter((x) => x.late).length;
    return {
      key: c.key,
      label: c.label,
      count: c.cars.length,
      late,
      load: c.cars.length / most, // 0..1, for the little bar under each tile
      oldest: oldest ? age(oldest.hoursInStage) : null,
      tone: late ? 'late' : c.cars.length ? 'busy' : 'empty',
    };
  });
  const stats = board?.stats ?? { inRecon: 0, late: 0, avgDays: 0, backedUp: null };
  const attention = work
    .flatMap((c) => c.cars.filter((x) => x.late).map((x) => ({ ...x, stageLabel: c.label })))
    .sort((a, b) => b.daysInRecon - a.daysInRecon)
    .slice(0, 5);
  // How the average compares with the goal: under goal is good, up to 1.5× is a warning, past that is late.
  const ratio = goalDays > 0 ? stats.avgDays / goalDays : 0;
  const pace = !stats.inRecon ? 'none' : ratio <= 1 ? 'good' : ratio <= 1.5 ? 'warn' : 'late';
  return {
    ...stats,
    goalDays,
    frontlineWeek,
    pace,
    paceFill: Math.min(1, ratio),
    tiles,
    attention,
    headline: headline(stats, pace, goalDays),
  };
}

function headline(stats, pace, goalDays) {
  if (!stats.inRecon) return 'No cars in recon. Scan a VIN or add a car to start.';
  if (stats.backedUp) return `${stats.backedUp.label} is backed up: ${stats.backedUp.count} cars waiting.`;
  if (stats.late) return `${stats.late} ${stats.late === 1 ? 'car is' : 'cars are'} running late.`;
  if (pace === 'good') return `On pace: averaging under the ${goalDays}-day goal.`;
  return `Averaging ${stats.avgDays} days against a ${goalDays}-day goal.`;
}

export const carName = (car) => title(car) || car.vin || 'Car';
