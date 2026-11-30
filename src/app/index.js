// The recon board: a column per stage, each car as a card with how long it has sat; late cars in red.
import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack, router, useFocusEffect } from 'expo-router';
import { myStores, openCars } from '../data/api';
import { configured } from '../data/supabase';
import { age, buildBoard } from '../domain/board';
import { C, S, TOUCH } from '../ui/theme';

export default function Board() {
  const [store, setStore] = useState(null);
  const [board, setBoard] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!configured) return setError('Not connected yet: add the dealer app’s Supabase settings to .env.');
    setBusy(true);
    try {
      const stores = await myStores();
      const s = stores[0];
      if (!s) throw new Error('You are not on a store yet. Ask your manager to add you.');
      setStore(s);
      const { cars, eventsByCar } = await openCars(s.id);
      setBoard(buildBoard(cars, eventsByCar, { goalDays: Number(s.goal_days) || 3 }));
      setError(null);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }, []);
  useFocusEffect(useCallback(() => void load(), [load]));

  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen options={{ title: store?.name ?? 'Recon board' }} />
      {board ? (
        <View style={styles.stats}>
          <Stat label="In recon" value={board.stats.inRecon} />
          <Stat label="Late" value={board.stats.late} bad={board.stats.late > 0} />
          <Stat label="Avg days" value={board.stats.avgDays} bad={board.stats.avgDays > (Number(store?.goal_days) || 3)} />
        </View>
      ) : null}
      {board?.stats.backedUp ? <Text style={styles.backed}>{`${board.stats.backedUp.label} is backed up: ${board.stats.backedUp.count} cars waiting.`}</Text> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {!board && !error ? <ActivityIndicator style={{ marginTop: S.xl }} /> : null}
      <ScrollView horizontal contentContainerStyle={styles.columns} refreshControl={<RefreshControl refreshing={busy} onRefresh={load} />}>
        {(board?.columns ?? []).filter((c) => !c.done).map((col) => (
          <View key={col.key} style={styles.column}>
            <Text style={styles.colTitle}>{`${col.label} · ${col.cars.length}`}</Text>
            <ScrollView>
              {col.cars.map((car) => (
                <Pressable key={car.id} onPress={() => router.push(`/car/${car.id}`)} style={[styles.card, car.late && styles.cardLate]} accessibilityRole="button">
                  <Text style={styles.carName}>{[car.year, car.make, car.model].filter(Boolean).join(' ') || car.vin}</Text>
                  <Text style={styles.carSub}>{`Stock ${car.stock ?? '—'} · ${age(car.hoursInStage)} here · ${Math.round(car.daysInRecon * 10) / 10} d total`}</Text>
                  {car.late ? <Text style={styles.lateText}>{car.reconLate ? 'Past the store goal' : 'Over this stage’s goal'}</Text> : null}
                </Pressable>
              ))}
            </ScrollView>
          </View>
        ))}
      </ScrollView>
      <Pressable onPress={() => router.push('/intake')} style={styles.add} accessibilityRole="button" accessibilityLabel="Add a car">
        <Text style={styles.addText}>+ Add a car</Text>
      </Pressable>
    </View>
  );
}

function Stat({ label, value, bad }) {
  return (
    <View style={styles.stat}>
      <Text style={[styles.statValue, bad && { color: C.late }]}>{String(value)}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  stats: { flexDirection: 'row', gap: S.sm, padding: S.lg, paddingBottom: S.sm },
  stat: { flex: 1, backgroundColor: C.card, borderRadius: 12, padding: S.md, alignItems: 'center' },
  statValue: { fontSize: 24, fontWeight: '800', color: C.ink },
  statLabel: { fontSize: 13, color: C.quiet },
  backed: { marginHorizontal: S.lg, color: C.warn, fontWeight: '700' },
  error: { margin: S.lg, color: C.late, fontSize: 15 },
  columns: { padding: S.lg, gap: S.md, paddingBottom: 96 },
  column: { width: 260, backgroundColor: '#EBEEF2', borderRadius: 12, padding: S.sm },
  colTitle: { fontSize: 15, fontWeight: '800', color: C.ink, padding: S.sm },
  card: { backgroundColor: C.card, borderRadius: 10, padding: S.md, marginBottom: S.sm, borderWidth: 1, borderColor: C.line },
  cardLate: { borderColor: C.late, backgroundColor: C.lateBg },
  carName: { fontSize: 16, fontWeight: '700', color: C.ink },
  carSub: { fontSize: 13, color: C.quiet, marginTop: 2 },
  lateText: { fontSize: 13, color: C.late, fontWeight: '700', marginTop: 4 },
  add: { position: 'absolute', right: S.lg, bottom: S.xl, minHeight: TOUCH, paddingHorizontal: S.xl, borderRadius: 24, backgroundColor: C.accent, justifyContent: 'center' },
  addText: { color: C.onAccent, fontSize: 16, fontWeight: '800' },
});
