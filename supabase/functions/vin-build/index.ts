// Supabase Edge Function: POST { vin } → { build } for a signed-in store member. The MarketCheck key is a function
// secret (MARKETCHECK_API_KEY) and never reaches the app. Logic in core.js (tested on Node).
import { createClient } from 'npm:@supabase/supabase-js@2';
import { vinBuild } from './core.js';

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, content-type' };
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json(405, { error: 'POST only' });
  const url = Deno.env.get('SUPABASE_URL')!;
  const asUser = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } });
  const { data: who } = await asUser.auth.getUser();
  if (!who?.user) return json(401, { error: 'Sign in first.' });
  const { data: member } = await asUser.from('store_members').select('store_id').limit(1);
  if (!member?.length) return json(403, { error: 'You are not on a store yet.' });

  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const body = await req.json().catch(() => ({}));
  const out = await vinBuild(String(body?.vin ?? ''), {
    marketcheckKey: Deno.env.get('MARKETCHECK_API_KEY') ?? null,
    cached: async (vin: string) => (await admin.from('vin_builds').select('build').eq('vin', vin).maybeSingle()).data,
    save: async (vin: string, source: string, build: unknown) => {
      await admin.from('vin_builds').upsert({ vin, source, build, fetched_at: new Date().toISOString() });
    },
    fetchJson: async (u: string) => {
      const r = await fetch(u, { signal: AbortSignal.timeout(12_000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json();
    },
  });
  return out.status === 200 ? json(200, { build: out.build, cached: out.cached, warning: out.warning ?? null, optionsWhy: out.optionsWhy ?? null }) : json(out.status, { error: out.why });
});
