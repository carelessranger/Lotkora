// Who is signed in and which store they're working in, for every screen.
import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { acceptInvites, myStores } from './api';
import { configured, supabase } from './supabase';

const Ctx = createContext(null);

export function SessionProvider({ children }) {
  const [session, setSession] = useState(undefined); // undefined = still checking
  const [stores, setStores] = useState(null);
  const [storeId, setStoreId] = useState(null);
  const [error, setError] = useState(configured ? null : 'Lotkora isn’t connected to its server.');

  useEffect(() => {
    if (!configured) return undefined;
    supabase.auth.getSession().then(({ data }) => setSession(data.session ?? null));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s ?? null));
    return () => sub.subscription.unsubscribe();
  }, []);

  const reload = useCallback(async () => {
    try {
      await acceptInvites(); // anyone who invited this email: join now
      const list = await myStores();
      setStores(list);
      setStoreId((cur) => (list.some((s) => s.id === cur) ? cur : list[0]?.id ?? null));
      setError(null);
    } catch (e) {
      setError(e.message);
    }
  }, []);

  useEffect(() => {
    if (session) reload();
    else {
      setStores(null);
      setStoreId(null);
    }
  }, [session, reload]);

  const store = stores?.find((s) => s.id === storeId) ?? null;
  return <Ctx.Provider value={{ session, stores, store, setStoreId, reload, error, email: session?.user?.email ?? null }}>{children}</Ctx.Provider>;
}

export const useSession = () => useContext(Ctx);
