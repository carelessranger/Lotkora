// Supabase Edge Function: POST { car_id } → AI looks at the car's new walkaround photos and saves suggested damage.
// Secrets: ANTHROPIC_API_KEY (Lotkora's own key, never Lintel's); LOTKORA_VISION_MODEL optional.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { encodeBase64 } from 'jsr:@std/encoding@1/base64';
import { damageScan } from './core.js';

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, content-type' };
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json(405, { error: 'POST only' });
  const key = Deno.env.get('ANTHROPIC_API_KEY');
  if (!key) return json(503, { error: 'Damage scanning isn’t switched on yet (no AI key on the server).' });
  const url = Deno.env.get('SUPABASE_URL')!;
  const asUser = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } });
  const { data: who } = await asUser.auth.getUser();
  if (!who?.user) return json(401, { error: 'Sign in first.' });
  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const body = await req.json().catch(() => ({}));

  const out = await damageScan(String(body?.car_id ?? ''), {
    model: Deno.env.get('LOTKORA_VISION_MODEL') ?? undefined,
    // Read as the person: row-level security decides whether this car is theirs.
    car: async (id: string) => (await asUser.from('cars').select('id, store_id, year, make, model').eq('id', id).maybeSingle()).data,
    photos: async (id: string) => (await asUser.from('car_photos').select('id, angle, path, scanned_at').eq('car_id', id).order('created_at')).data ?? [],
    tickets: async (storeId: string) => (await asUser.from('past_tickets').select('panel, repair, cost, hours').eq('store_id', storeId).limit(20000)).data ?? [],
    image: async (path: string) => {
      const { data, error } = await admin.storage.from('car-photos').download(path);
      if (error || !data) throw new Error('photo missing');
      return { base64: encodeBase64(new Uint8Array(await data.arrayBuffer())), mediaType: data.type || 'image/jpeg' };
    },
    ask: async (payload: unknown) => {
      const r = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(60_000),
      });
      if (!r.ok) throw new Error(`AI ${r.status}`);
      const d = await r.json();
      return (d.content ?? []).filter((c: { type: string }) => c.type === 'text').map((c: { text: string }) => c.text).join('\n');
    },
    saveFindings: async (rows: unknown[]) => {
      const { error } = await asUser.from('findings').insert(rows);
      if (error) throw new Error(error.message);
    },
    featuresOnFile: async (id: string) =>
      ((await asUser.from('findings').select('damage_type').eq('car_id', id).eq('kind', 'missing_feature').eq('source', 'ai')).data ?? []).map((f: { damage_type: string }) => f.damage_type),
    markScanned: async (ids: string[]) => {
      await asUser.from('car_photos').update({ scanned_at: new Date().toISOString() }).in('id', ids);
    },
  });
  return out.status === 200 ? json(200, out) : json(out.status, { error: out.why });
});
