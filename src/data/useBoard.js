// Loads the store's recon board (and the week's front-line count) whenever a screen comes into view.
import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { frontlineSince, openCars } from './api';
import { useSession } from './session';
import { buildBoard } from '../domain/board';

export function useBoard() {
  const { store } = useSession();
  const goalDays = Number(store?.goal_days) || 3;
  const [board, setBoard] = useState(null);
  const [frontlineWeek, setFrontlineWeek] = useState(0);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!store) return;
    setBusy(true);
    try {
      const weekAgo = new Date(Date.now() - 7 * 86_400_000).toISOString();
      const [{ cars, eventsByCar }, week] = await Promise.all([openCars(store.id), frontlineSince(store.id, weekAgo).catch(() => 0)]);
      setBoard(buildBoard(cars, eventsByCar, { goalDays }));
      setFrontlineWeek(week);
      setError(null);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }, [store, goalDays]);
  useFocusEffect(useCallback(() => void load(), [load]));

  return { store, goalDays, board, frontlineWeek, error, busy, load };
}
