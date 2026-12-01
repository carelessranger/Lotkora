// Home: the store dashboard. A navy header with the pace against the store goal, then a tile per recon stage
// (tap one to open its cars), the cars that need attention now, and quick actions.
import React from 'react';
import { ActivityIndicator, Image, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBoard } from '../data/useBoard';
import { carName, dashboard } from '../domain/dashboard';
import { age } from '../domain/board';
import { stageColor } from '../ui/stageColors';
import { C, S } from '../ui/theme';

const PACE = { good: C.teal, warn: '#F2A93B', late: '#FF6B6B', none: 'rgba(255,255,255,0.25)' };

export default function Home() {
  const insets = useSafeAreaInsets();
  const { store, goalDays, board, frontlineWeek, error, busy, load } = useBoard();
  const d = board ? dashboard(board, { goalDays, frontlineWeek }) : null;

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Stack.Screen options={{ headerShown: false, title: 'Dashboard' }} />
      <ScrollView
        contentContainerStyle={{ paddingBottom: insets.bottom + S.xl }}
        refreshControl={<RefreshControl refreshing={busy && !!board} onRefresh={load} tintColor={C.teal} />}
      >
        {/* Header */}
        <View style={[st.hero, { paddingTop: insets.top + S.md }]}>
          <View style={st.brandRow}>
            <Image source={require('../../assets/splash.png')} style={st.shield} resizeMode="contain" accessibilityIgnoresInvertColors />
            <View style={{ flex: 1 }}>
              <Text style={st.brand}>LOTKORA</Text>
              <Text style={st.store} numberOfLines={1}>{store?.name ?? 'Your store'}</Text>
            </View>
            <Pressable onPress={() => router.push('/team')} style={st.pill} accessibilityRole="button" accessibilityLabel="Team and settings" hitSlop={6}>
              <Text style={st.pillText}>Team</Text>
            </Pressable>
          </View>

          <View style={st.paceRow}>
            <Text style={st.big}>{d ? String(d.avgDays) : '–'}</Text>
            <View style={{ flex: 1, paddingBottom: 8 }}>
              <Text style={st.bigLabel}>avg days in recon</Text>
              <Text style={st.goal}>{`Goal: ${goalDays} days to the front line`}</Text>
            </View>
          </View>
          <View style={st.track}>
            <View style={[st.fill, { width: `${Math.round((d?.paceFill ?? 0) * 100)}%`, backgroundColor: PACE[d?.pace ?? 'none'] }]} />
            <View style={st.goalTick} />
          </View>
          {d ? <Text style={st.headline}>{d.headline}</Text> : null}

          <View style={st.chips}>
            <Chip value={d?.inRecon ?? 0} label="In recon" />
            <Chip value={d?.late ?? 0} label="Late" tone={d?.late ? 'late' : null} />
            <Chip value={d?.frontlineWeek ?? 0} label="Front line, 7 days" tone={d?.frontlineWeek ? 'good' : null} />
          </View>

          <View style={st.ctaRow}>
            <Pressable onPress={() => router.push('/scan')} style={[st.cta, st.ctaMain]} accessibilityRole="button" accessibilityLabel="Scan a VIN or car tag">
              <Text style={[st.ctaText, { color: C.accent }]}>Scan a car</Text>
            </Pressable>
            <Pressable onPress={() => router.push('/intake')} style={[st.cta, st.ctaGhost]} accessibilityRole="button" accessibilityLabel="Add a car by VIN">
              <Text style={st.ctaText}>+ Add a car</Text>
            </Pressable>
          </View>
        </View>

        {error ? <Text style={st.error}>{error}</Text> : null}
        {!d && !error ? <ActivityIndicator style={{ marginTop: S.xl }} color={C.accent} /> : null}

        {d ? (
          <>
            <Section title="Recon stages" note="Tap a stage to see its cars" />
            <View style={st.grid}>
              {d.tiles.map((t) => <StageTile key={t.key} t={t} />)}
            </View>

            {d.attention.length ? (
              <>
                <Section title="Needs attention" note={`${d.late} running late`} />
                <View style={st.list}>
                  {d.attention.map((car) => (
                    <Pressable key={car.id} onPress={() => router.push(`/car/${car.id}`)} style={st.lateRow} accessibilityRole="button">
                      <View style={[st.dot, { backgroundColor: stageColor(car.stage) }]} />
                      <View style={{ flex: 1 }}>
                        <Text style={st.carName} numberOfLines={1}>{carName(car)}</Text>
                        <Text style={st.carSub} numberOfLines={1}>{`${car.stageLabel} · ${age(car.hoursInStage)} there · stock ${car.stock ?? '—'}`}</Text>
                      </View>
                      <Text style={st.lateDays}>{`${Math.round(car.daysInRecon * 10) / 10} d`}</Text>
                    </Pressable>
                  ))}
                </View>
              </>
            ) : null}

            <Section title="More" />
            <View style={st.grid}>
              <Action title="Import past jobs" sub="Real repair costs from your history" to="/import" />
              <Action title="Team" sub="Invite people, set the store goal" to="/team" />
            </View>
          </>
        ) : null}
      </ScrollView>
    </View>
  );
}

function Chip({ value, label, tone }) {
  return (
    <View style={st.chip}>
      <Text style={[st.chipValue, tone === 'late' && { color: '#FF8A8A' }, tone === 'good' && { color: C.teal }]}>{String(value)}</Text>
      <Text style={st.chipLabel} numberOfLines={1}>{label}</Text>
    </View>
  );
}

function Section({ title, note }) {
  return (
    <View style={st.section}>
      <Text style={st.sectionTitle}>{title}</Text>
      {note ? <Text style={st.sectionNote}>{note}</Text> : null}
    </View>
  );
}

function StageTile({ t }) {
  const color = stageColor(t.key);
  return (
    <Pressable
      onPress={() => router.push(`/stage/${t.key}`)}
      style={({ pressed }) => [st.tile, t.tone === 'late' && st.tileLate, pressed && { opacity: 0.85 }]}
      accessibilityRole="button"
      accessibilityLabel={`${t.label}: ${t.count} cars${t.late ? `, ${t.late} late` : ''}`}
    >
      <View style={st.tileTop}>
        <View style={[st.dot, { backgroundColor: color }]} />
        <Text style={st.tileLabel} numberOfLines={1}>{t.label}</Text>
      </View>
      <Text style={[st.tileCount, !t.count && { color: '#B4BBC6' }]}>{String(t.count)}</Text>
      <Text style={[st.tileSub, t.late ? { color: C.late, fontWeight: '800' } : null]} numberOfLines={1}>
        {t.late ? `${t.late} late · oldest ${t.oldest}` : t.count ? `Oldest ${t.oldest}` : 'Clear'}
      </Text>
      <View style={st.loadTrack}>
        <View style={[st.loadFill, { width: `${Math.round(t.load * 100)}%`, backgroundColor: t.late ? C.late : color }]} />
      </View>
    </Pressable>
  );
}

function Action({ title, sub, to }) {
  return (
    <Pressable onPress={() => router.push(to)} style={({ pressed }) => [st.tile, st.action, pressed && { opacity: 0.85 }]} accessibilityRole="button" accessibilityLabel={title}>
      <Text style={st.actionTitle}>{title}</Text>
      <Text style={st.tileSub}>{sub}</Text>
      <Text style={st.arrow}>›</Text>
    </Pressable>
  );
}

const st = StyleSheet.create({
  hero: { backgroundColor: C.accent, paddingHorizontal: S.lg, paddingBottom: S.lg, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: S.md },
  shield: { width: 40, height: 40 },
  brand: { color: C.teal, fontSize: 12, fontWeight: '800', letterSpacing: 2.5 },
  store: { color: '#FFFFFF', fontSize: 22, fontWeight: '800' },
  pill: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.12)' },
  pillText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15 },
  paceRow: { flexDirection: 'row', alignItems: 'flex-end', gap: S.md, marginTop: S.xl },
  big: { color: '#FFFFFF', fontSize: 64, fontWeight: '900', lineHeight: 68, fontVariant: ['tabular-nums'] },
  bigLabel: { color: '#FFFFFF', fontSize: 17, fontWeight: '700' },
  goal: { color: 'rgba(255,255,255,0.6)', fontSize: 14, marginTop: 2 },
  track: { height: 10, borderRadius: 5, backgroundColor: 'rgba(255,255,255,0.12)', marginTop: S.md, overflow: 'hidden' },
  fill: { height: 10, borderRadius: 5 },
  goalTick: { position: 'absolute', right: 0, top: 0, bottom: 0, width: 2, backgroundColor: 'rgba(255,255,255,0.5)' },
  headline: { color: 'rgba(255,255,255,0.85)', fontSize: 15, marginTop: S.sm, fontWeight: '600' },
  chips: { flexDirection: 'row', gap: S.sm, marginTop: S.lg },
  chip: { flex: 1, backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 14, paddingVertical: S.md, paddingHorizontal: S.sm, alignItems: 'center' },
  chipValue: { color: '#FFFFFF', fontSize: 24, fontWeight: '900' },
  chipLabel: { color: 'rgba(255,255,255,0.65)', fontSize: 12, fontWeight: '600', marginTop: 2 },
  ctaRow: { flexDirection: 'row', gap: S.sm, marginTop: S.lg },
  cta: { flex: 1, minHeight: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  ctaMain: { backgroundColor: C.teal },
  ctaGhost: { borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.35)' },
  ctaText: { color: '#FFFFFF', fontSize: 17, fontWeight: '800' },
  error: { margin: S.lg, color: C.late, fontSize: 15, fontWeight: '600' },
  section: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingHorizontal: S.lg, marginTop: S.xl, marginBottom: S.sm },
  sectionTitle: { fontSize: 20, fontWeight: '900', color: C.ink },
  sectionNote: { fontSize: 13, color: C.quiet, fontWeight: '600' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: S.md, paddingHorizontal: S.lg },
  tile: {
    width: '47.8%', backgroundColor: C.card, borderRadius: 18, padding: S.lg, borderWidth: 1, borderColor: '#E6E9EE',
    shadowColor: '#111628', shadowOpacity: 0.06, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 2,
  },
  tileLate: { borderColor: '#F3B4B4', backgroundColor: '#FFF7F7' },
  tileTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  tileLabel: { flex: 1, fontSize: 14, fontWeight: '800', color: C.quiet },
  tileCount: { fontSize: 40, fontWeight: '900', color: C.ink, marginTop: S.sm, fontVariant: ['tabular-nums'] },
  tileSub: { fontSize: 13, color: C.quiet, fontWeight: '600' },
  loadTrack: { height: 6, borderRadius: 3, backgroundColor: '#EEF0F4', marginTop: S.md, overflow: 'hidden' },
  loadFill: { height: 6, borderRadius: 3 },
  list: { marginHorizontal: S.lg, backgroundColor: C.card, borderRadius: 18, borderWidth: 1, borderColor: '#E6E9EE', overflow: 'hidden' },
  lateRow: { flexDirection: 'row', alignItems: 'center', gap: S.md, padding: S.lg, borderBottomWidth: 1, borderBottomColor: '#F0F2F5' },
  carName: { fontSize: 16, fontWeight: '800', color: C.ink },
  carSub: { fontSize: 13, color: C.quiet, marginTop: 2 },
  lateDays: { fontSize: 16, fontWeight: '900', color: C.late },
  action: { minHeight: 110 },
  actionTitle: { fontSize: 16, fontWeight: '800', color: C.ink, marginBottom: 4, paddingRight: 20 },
  arrow: { position: 'absolute', right: S.lg, top: S.md, fontSize: 24, color: '#B4BBC6', fontWeight: '700' },
});
