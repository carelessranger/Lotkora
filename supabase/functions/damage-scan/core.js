// damage-scan: a car's walkaround photos → suggested damage findings, priced from the store's own past jobs.
// No Deno or network code here: deps carries the data and the model call, so Node tests run it with fakes.
import { damagePrompt, findingRow, parseFindings } from '../../../src/domain/damage.js';
import { costTable, estimateFrom } from '../../../src/domain/history.js';

export const VISION_MODEL = 'claude-sonnet-5-5';
export const MAX_PHOTOS = 12;

// The Messages API body for one photo.
export function visionRequest({ model, base64, mediaType, prompt }) {
  return {
    model,
    max_tokens: 800,
    messages: [{ role: 'user', content: [{ type: 'image', source: { type: 'base64', media_type: mediaType, data: base64 } }, { type: 'text', text: prompt }] }],
  };
}

// deps: { car(id) → car|null (as the person: null when not theirs), photos(carId) → [{id, angle, path, scanned_at}],
//   tickets(storeId) → [past ticket], image(path) → { base64, mediaType }, ask(body) → reply text,
//   saveFindings(rows), markScanned(photoIds), model? }
// → { status, scanned, found, why? }
export async function damageScan(carId, deps) {
  const car = await deps.car(carId);
  if (!car) return { status: 404, why: 'That car isn’t on your stores.' };
  const todo = (await deps.photos(carId)).filter((p) => !p.scanned_at).slice(0, MAX_PHOTOS);
  if (!todo.length) return { status: 200, scanned: 0, found: 0 };
  const table = costTable(await deps.tickets(car.store_id));
  let found = 0;
  const done = [];
  for (const photo of todo) {
    let reply;
    try {
      const img = await deps.image(photo.path);
      reply = await deps.ask(visionRequest({ model: deps.model ?? VISION_MODEL, base64: img.base64, mediaType: img.mediaType, prompt: damagePrompt(photo.angle, car) }));
    } catch {
      continue; // left unscanned; the next run tries it again
    }
    const rows = parseFindings(reply).map((f) => findingRow(f, { carId, photoId: photo.id, estimate: estimateFrom(table, f.type, f.panel) }));
    if (rows.length) await deps.saveFindings(rows);
    found += rows.length;
    done.push(photo.id);
  }
  if (done.length) await deps.markScanned(done);
  return { status: 200, scanned: done.length, found, left: todo.length - done.length };
}
