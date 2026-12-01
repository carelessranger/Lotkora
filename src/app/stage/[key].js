// One recon stage opened from the dashboard: its cars, oldest first, late ones flagged, each opening the car.
import React from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBoard } from '../../data/useBoard';
import { age } from '../../domain/board';
import { carName } from '../../domain/dashboard';
import { DEFAULT_STAGES } from '../../domain/stages';
import { stageColor } from '../../ui/stageColors';
import { C, S } from '../../ui/theme';

export default function StagePage() {
  const { key } = useLocalSearchParams();
  const insets = useSafeAreaInsets();
  const { board, error, busy, load } = useBoard();
  const stage = DEFAULT_STAGES.find((s) => s.key === key);
  const col = board?.columns.find((c) => c.key === key);
  const cars = col?.cars ?? [];
  const late = cars.filter((c) => c.late).length;
  const color = stageColor(key);

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Stack.Screen options={{ title: stage?.label ?? 'Stage', headerStyle: { backgroundColor: C.accent }, headerTintColor: '#FFFFFF', headerShadowVisible: false }} />
      <View style={st.head}>
        <View style={[st.bar, { backgroundColor: color }]} />
        <View style={st.headRow}>
          <Big value={cars.length} label={cars.length === 1 ? 'car here' : 'cars here'} />
          <Big value={late} label="late" bad={late > 0} />
          <Big value={stage?.goalHours ? `${stage.goalHours} h` : '—'} label="stage goal" />
        </View>
      </View>
      {error ? <Text style={st.error}>{error}</Text> : null}
      {!board && !error ? <ActivityIndicator style={{ marginTop: S.xl }} color={C.accent} /> : null}
      {board ? (
        <FlatList
          data={cars}
          keyExtractor={(c) => c.id}
          contentContainerStyle={{ padding: S.lg, gap: S.md, paddingBottom: insets.bottom + S.xl }}
          refreshControl={<RefreshControl refreshing={busy} onRefresh={load} />}
          ListEmptyComponent={
            <View style={st.empty}>
              <Text style={st.emptyTitle}>All clear</Text>
              <Text style={st.sub}>{`No cars in ${stage?.label?.toLowerCase() ?? 'this stage'} right now.`}</Text>
              {key === 'intake' ? (
                <Pressable onPress={() => router.push('/intake')} style={st.add} accessibilityRole="button">
                  <Text style={st.addText}>+ Add a car</Text>
                </Pressable>
              ) : null}
            </View>
          }
          renderItem={({ item: car }) => (
            <Pressable onPress={() => router.push(`/car/${car.id}`)} style={({ pressed }) => [st.card, car.late && st.cardLate, pressed && { opacity: 0.85 }]} accessibilityRole="button">
              <View style={[st.stripe, { backgroundColor: car.late ? C.late : color }]} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={st.name} numberOfLines={1}>{carName(car)}</Text>
                <Text style={st.sub} numberOfLines={1}>{`Stock ${car.stock ?? '—'}${car.vin ? ` · …${String(car.vin).slice(-6)}` : ''}`}</Text>
                {car.late ? <Text style={st.lateText}>{car.reconLate ? 'Past the store goal' : 'Over this stage’s goal'}</Text> : null}
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={[st.age, car.stageLate && { color: C.late }]}>{age(car.hoursInStage)}</Text>
                <Text style={st.ageLabel}>{`${Math.round(car.daysInRecon * 10) / 10} d total`}</Text>
              </View>
            </Pressable>
          )}
        />
      ) : null}
    </View>
  );
}

function Big({ value, label, bad }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={[st.bigValue, bad && { color: '#FF8A8A' }]}>{String(value)}</Text>
      <Text style={st.bigLabel}>{label}</Text>
    </View>
  );
}

const st = StyleSheet.create({
  head: { backgroundColor: C.accent, paddingHorizontal: S.lg, paddingBottom: S.lg, borderBottomLeftRadius: 24, borderBottomRightRadius: 24 },
  bar: { height: 4, width: 44, borderRadius: 2, marginBottom: S.md },
  headRow: { flexDirection: 'row', gap: S.md },
  bigValue: { color: '#FFFFFF', fontSize: 32, fontWeight: '900' },
  bigLabel: { color: 'rgba(255,255,255,0.65)', fontSize: 13, fontWeight: '600' },
  error: { margin: S.lg, color: C.late, fontSize: 15, fontWeight: '600' },
  card: {
    flexDirection: 'row', alignItems: 'center', gap: S.md, backgroundColor: C.card, borderRadius: 16, padding: S.lg, paddingLeft: S.lg + 4,
    borderWidth: 1, borderColor: '#E6E9EE', overflow: 'hidden',
  },
  cardLate: { borderColor: '#F3B4B4', backgroundColor: '#FFF7F7' },
  stripe: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 5 },
  name: { fontSize: 17, fontWeight: '800', color: C.ink },
  sub: { fontSize: 14, color: C.quiet },
  lateText: { fontSize: 13, color: C.late, fontWeight: '800', marginTop: 2 },
  age: { fontSize: 18, fontWeight: '900', color: C.ink },
  ageLabel: { fontSize: 12, color: C.quiet },
  empty: { alignItems: 'center', padding: S.xl, gap: S.sm },
  emptyTitle: { fontSize: 20, fontWeight: '900', color: C.ink },
  add: { marginTop: S.md, backgroundColor: C.accent, borderRadius: 14, paddingHorizontal: S.xl, minHeight: 50, justifyContent: 'center' },
  addText: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
});
