// The dealer app's own Supabase project (EXPO_PUBLIC_SUPABASE_URL / _ANON_KEY in .env). Never Lintel's.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://grocscaostvlzktfwpcy.supabase.co';
// Publishable (public) key: safe in the app; row-level security protects the data.
const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || 'sb_publishable_KDD69nVDmk1fMg5Vh_9RoA_tVX6vQG6';

export const configured = Boolean(url && key);
export const supabase = configured
  ? createClient(url, key, { auth: { storage: AsyncStorage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } })
  : null;
