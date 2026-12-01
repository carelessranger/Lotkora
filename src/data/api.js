// Reads and writes for the screens. Row-level security keeps each person to their own stores.
import { checkVin } from '../domain/vin.js';
import { costTable, estimateFrom } from '../domain/history.js';
import { supabase } from './supabase.js';

const must = ({ data, error }) => {
  if (error) throw new Error(error.message);
  return data;
};

export async function myStores() {
  return must(await supabase.from('stores').select('id, name, brand, goal_days, stages').order('name'));
}

// Open cars at a store with their stage history, for the board.
export async function openCars(storeId) {
  const cars = must(await supabase.from('cars').select('*').eq('store_id', storeId).is('frontline_at', null).order('arrived_at'));
  if (!cars.length) return { cars, eventsByCar: {} };
  const events = must(await supabase.from('stage_events').select('car_id, stage, done, at').in('car_id', cars.map((c) => c.id)).order('at'));
  const eventsByCar = {};
  for (const e of events) (eventsByCar[e.car_id] ??= []).push(e);
  return { cars, eventsByCar };
}

// How many cars reached the front line since a date (the dashboard's "this week").
export async function frontlineSince(storeId, since) {
  const { count, error } = await supabase.from('cars').select('id', { count: 'exact', head: true }).eq('store_id', storeId).gte('frontline_at', since);
  if (error) throw new Error(error.message);
  return count ?? 0;
}

export async function carDetail(id) {
  const car = must(await supabase.from('cars').select('*').eq('id', id).single());
  const events = must(await supabase.from('stage_events').select('*').eq('car_id', id).order('at'));
  const findings = must(await supabase.from('findings').select('*').eq('car_id', id).neq('status', 'dismissed').order('created_at'));
  return { car, events, findings };
}

// The factory build for a VIN (paid once, then kept): the vin-build function.
export async function vinBuild(vin) {
  const { data, error } = await supabase.functions.invoke('vin-build', { body: { vin } });
  if (error) throw new Error(error.message);
  return data;
}

// A new car: checked VIN, its build, the stages it needs; it starts at intake.
export async function addCar(storeId, { vin, stock, mileage, build, needs, listingText }) {
  const check = checkVin(vin);
  if (!check.ok && !check.warning) throw new Error(check.why);
  const { data: auth } = await supabase.auth.getUser();
  const car = must(
    await supabase
      .from('cars')
      .insert({
        store_id: storeId, vin: check.vin, stock: stock || null, mileage: mileage ? Number(mileage) : null,
        year: build?.year ?? null, make: build?.make ?? null, model: build?.model ?? null, trim: build?.trim ?? null,
        needs: needs ?? [], listing_text: listingText || null, created_by: auth?.user?.id ?? null,
      })
      .select()
      .single(),
  );
  must(await supabase.from('stage_events').insert({ car_id: car.id, stage: 'intake', by_user: auth?.user?.id ?? null }));
  return car;
}

// Move a car on: the stage it leaves is marked done, the new one starts now. The front line closes it out.
export async function moveCar(car, fromStage, toStage) {
  const { data: auth } = await supabase.auth.getUser();
  const by = auth?.user?.id ?? null;
  const at = new Date().toISOString();
  must(await supabase.from('stage_events').insert([{ car_id: car.id, stage: fromStage, done: true, at, by_user: by }, { car_id: car.id, stage: toStage, at, by_user: by }]));
  if (toStage === 'frontline') must(await supabase.from('cars').update({ frontline_at: at }).eq('id', car.id));
}

export async function saveListing(carId, listingText) {
  must(await supabase.from('cars').update({ listing_text: listingText }).eq('id', carId));
}

export async function addFinding(carId, f) {
  return must(await supabase.from('findings').insert({ car_id: carId, ...f }).select().single());
}

export async function setFinding(id, status) {
  must(await supabase.from('findings').update({ status }).eq('id', id));
}

// The kept factory build for a VIN (null until it was looked up with options).
export async function keptBuild(vin) {
  const { data } = await supabase.from('vin_builds').select('build').eq('vin', vin).maybeSingle();
  return data?.build ?? null;
}

// ─── Sign-in (a 6-digit code by email: no passwords, works in any app build) ─
export async function sendCode(email) {
  const { error } = await supabase.auth.signInWithOtp({ email: email.trim().toLowerCase(), options: { shouldCreateUser: true } });
  if (error) throw new Error(error.message);
}
export async function verifyCode(email, token) {
  const { data, error } = await supabase.auth.verifyOtp({ email: email.trim().toLowerCase(), token: token.trim(), type: 'email' });
  // Supabase says "Token has expired or is invalid" for both, so say both, and point at the usual cause.
  if (error) throw new Error('That code didn’t work. Use the code from the newest email (each new code cancels the last), or tap Send a new code.');
  return data.session;
}
export async function signOut() {
  await supabase.auth.signOut();
}

// ─── Stores and the team ────────────────────────────────────────────────────
export async function acceptInvites() {
  const { data } = await supabase.rpc('accept_invites');
  return data ?? 0;
}
export async function createStore({ groupName, storeName, brand, goalDays }) {
  return must(await supabase.rpc('create_store', { group_name: groupName, store_name: storeName, brand: brand || null, goal_days: Number(goalDays) || 3 }));
}
export async function team(storeId) {
  const members = must(await supabase.rpc('store_team', { p_store: storeId }));
  const invites = must(await supabase.from('store_invites').select('id, email, role, accepted_at').eq('store_id', storeId).is('accepted_at', null).order('created_at'));
  return { members, invites };
}
export async function invite(storeId, email, role) {
  const { data: auth } = await supabase.auth.getUser();
  return must(await supabase.from('store_invites').upsert({ store_id: storeId, email: email.trim().toLowerCase(), role, invited_by: auth?.user?.id ?? null }, { onConflict: 'store_id,email' }).select().single());
}
export async function cancelInvite(id) {
  must(await supabase.from('store_invites').delete().eq('id', id));
}
export async function setGoalDays(storeId, goalDays) {
  must(await supabase.from('stores').update({ goal_days: Number(goalDays) }).eq('id', storeId));
}

// ─── Finding a car by scan ──────────────────────────────────────────────────
export async function findCar(storeId, { vin, stock }) {
  let q = supabase.from('cars').select('id, vin, stock, frontline_at').eq('store_id', storeId).limit(1);
  q = vin ? q.eq('vin', vin) : q.eq('stock', stock);
  return must(await q)[0] ?? null;
}

// ─── Walkaround photos and the AI damage scan ───────────────────────────────
export async function carPhotos(carId) {
  return must(await supabase.from('car_photos').select('id, angle, path, scanned_at, created_at').eq('car_id', carId).order('created_at'));
}
export async function uploadPhoto(car, angle, uri) {
  const { data: auth } = await supabase.auth.getUser();
  const path = `${car.store_id}/${car.id}/${angle}-${Date.now()}.jpg`;
  const body = await (await fetch(uri)).arrayBuffer();
  const { error } = await supabase.storage.from('car-photos').upload(path, body, { contentType: 'image/jpeg', upsert: false });
  if (error) throw new Error(error.message);
  return must(await supabase.from('car_photos').insert({ car_id: car.id, angle, path, created_by: auth?.user?.id ?? null }).select().single());
}
export async function photoUrls(paths) {
  if (!paths.length) return {};
  const { data } = await supabase.storage.from('car-photos').createSignedUrls(paths, 3600);
  return Object.fromEntries((data ?? []).filter((d) => d.signedUrl).map((d) => [d.path, d.signedUrl]));
}
export async function scanDamage(carId) {
  const { data, error } = await supabase.functions.invoke('damage-scan', { body: { car_id: carId } });
  if (error) {
    const msg = await error.context?.json?.().then((b) => b?.error).catch(() => null);
    throw new Error(msg ?? error.message);
  }
  return data;
}
export async function setFindingCost(id, cost) {
  must(await supabase.from('findings').update({ est_cost: cost === '' ? null : Number(cost), cost_basis: 'person' }).eq('id', id));
}

// ─── Past repair orders ─────────────────────────────────────────────────────
export async function importTickets(storeId, tickets) {
  const importId = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  for (let i = 0; i < tickets.length; i += 500) {
    must(await supabase.from('past_tickets').insert(tickets.slice(i, i + 500).map((t) => ({ ...t, store_id: storeId, import_id: importId }))));
  }
  return importId;
}
// After past jobs come in: swap AI rough prices on the store's cars for the store's own typical cost where it has one.
// → how many prices changed.
export async function repriceFromHistory(storeId) {
  const table = costTable(await storeTickets(storeId));
  const cars = must(await supabase.from('cars').select('id').eq('store_id', storeId));
  if (!cars.length) return 0;
  const rough = must(await supabase.from('findings').select('id, damage_type, panel').in('car_id', cars.map((c) => c.id)).eq('cost_basis', 'ai'));
  let changed = 0;
  for (const f of rough) {
    const est = estimateFrom(table, f.damage_type, f.panel);
    if (!est) continue;
    must(await supabase.from('findings').update({ est_cost: est.cost, cost_basis: 'history' }).eq('id', f.id));
    changed += 1;
  }
  return changed;
}

export async function storeTickets(storeId) {
  return must(await supabase.from('past_tickets').select('panel, repair, cost, hours, ro_date').eq('store_id', storeId).limit(20000));
}
