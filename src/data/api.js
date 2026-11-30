// Reads and writes for the screens. Row-level security keeps each person to their own stores.
import { checkVin } from '../domain/vin.js';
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
