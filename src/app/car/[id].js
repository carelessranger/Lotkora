// One car: where it is, where it should go next, the missed-features check against its listing, and what was found.
import React, { useCallback, useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Stack, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { addFinding, carDetail, keptBuild, moveCar, openCars, saveListing, setFinding } from '../../data/api';
import { age } from '../../domain/board';
import { dollars, missedFeatures } from '../../domain/features';
import { DEFAULT_STAGES, remaining, suggestNext, timing } from '../../domain/stages';
import { C, S, TOUCH } from '../../ui/theme';

const label = (k) => DEFAULT_STAGES.find((s) => s.key === k)?.label ?? k;

export default function Car() {
  const { id } = useLocalSearchParams();
  const [data, setData] = useState(null);
  const [build, setBuild] = useState(null);
  const [queues, setQueues] = useState({});
  const [listing, setListing] = useState('');
  const [panel, setPanel] = useState('');
  const [what, setWhat] = useState('');
  const [cost, setCost] = useState('');
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    try {
      const d = await carDetail(id);
      setData(d);
      setListing(d.car.listing_text ?? '');
      setBuild(await keptBuild(d.car.vin));
      const open = await openCars(d.car.store_id);
      const q = {};
      for (const c of open.cars) {
        const t = timing(c, open.eventsByCar[c.id]);
        q[t.stage] = (q[t.stage] ?? 0) + 1;
      }
      setQueues(q);
    } catch (e) {
      setError(e.message);
    }
  }, [id]);
  useFocusEffect(useCallback(() => void load(), [load]));

  if (error) return <Text style={styles.error}>{error}</Text>;
  if (!data) return null;
  const { car, events, findings } = data;
  const t = timing(car, events);
  const left = remaining(car.needs, events).filter((k) => k !== t.stage);
  const next = suggestNext(left.length ? left : ['photos'], queues);
  const check = build?.options?.length ? missedFeatures(build, listing) : null;

  const move = (to) =>
    Alert.alert(`Move to ${label(to)}?`, null, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Move', onPress: () => moveCar(car, t.stage, to).then(load).catch((e) => setError(e.message)) },
    ]);
  const addDamage = async () => {
    if (!what.trim()) return;
    await addFinding(car.id, { kind: 'damage', panel: panel.trim() || null, label: what.trim(), est_cost: cost ? Number(cost) : null, status: 'confirmed', source: 'person', stage: 'body' });
    setPanel('');
    setWhat('');
    setCost('');
    load();
  };

  return (
    <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: car.stock ? `Stock ${car.stock}` : 'Car' }} />
      <Text style={styles.carName}>{[car.year, car.make, car.model, car.trim].filter(Boolean).join(' ')}</Text>
      <Text style={styles.quiet}>{`VIN ${car.vin}${car.mileage ? ` · ${car.mileage.toLocaleString('en-US')} mi` : ''}`}</Text>

      <View style={styles.row}>
        <Pressable onPress={() => router.push(`/walkaround/${car.id}`)} style={[styles.small, styles.big]} accessibilityRole="button"><Text style={styles.bigText}>Walkaround photos</Text></Pressable>
        <Pressable onPress={() => router.push(`/report/${car.id}`)} style={[styles.small, styles.big]} accessibilityRole="button"><Text style={styles.bigText}>Damage report</Text></Pressable>
        <Pressable onPress={() => Linking.openURL(`https://lotkora.com/tag?car=${car.id}&stock=${encodeURIComponent(car.stock ?? '')}&name=${encodeURIComponent([car.year, car.make, car.model].filter(Boolean).join(' '))}`)} style={[styles.small, styles.big]} accessibilityRole="button"><Text style={styles.bigText}>Print car tag</Text></Pressable>
      </View>

      <View style={styles.card}>
        <Text style={styles.h}>{`Now: ${label(t.stage)}`}</Text>
        <Text style={styles.quiet}>{`${age(t.hoursInStage)} in this stage · ${Math.round(t.daysInRecon * 10) / 10} days in recon`}</Text>
        {next ? (
          <>
            {next.why ? <Text style={styles.suggest}>{`Suggest ${label(next.next)} next: ${next.why}`}</Text> : null}
            <Button label={`Move to ${label(next.next)}`} onPress={() => move(next.next)} />
          </>
        ) : null}
        <View style={styles.row}>
          {DEFAULT_STAGES.filter((s) => s.key !== t.stage && s.key !== 'intake' && s.key !== next?.next).map((s) => (
            <Pressable key={s.key} onPress={() => move(s.key)} style={styles.small} accessibilityRole="button">
              <Text style={styles.smallText}>{s.label}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      {build ? (
        <View style={styles.card}>
          <Text style={styles.h}>Window sticker</Text>
          <Text style={styles.quiet}>{[build.year, build.make, build.model, build.trim].filter(Boolean).join(' ')}{build.exteriorColor ? ` · ${build.exteriorColor}` : ''}</Text>
          {build.baseMsrp ? <Text style={styles.line}>{`Base price ${dollars(build.baseMsrp)}`}</Text> : null}
          {(build.options ?? []).map((o) => (
            <Text key={`s-${o.code}-${o.name}`} style={styles.line}>{`• ${o.name}${o.msrp ? `  ${dollars(o.msrp)}` : ''}`}</Text>
          ))}
          {build.totalMsrp ? <Text style={styles.h}>{`Total MSRP ${dollars(build.totalMsrp)}`}</Text> : null}
          {!build.options?.length ? <Text style={styles.quiet}>No factory options on file for this VIN.</Text> : null}
        </View>
      ) : null}

      <View style={styles.card}>
        <Text style={styles.h}>Missed features</Text>
        {!build?.options?.length ? (
          <Text style={styles.quiet}>Factory options aren’t on file for this VIN yet: look it up again from Add a car.</Text>
        ) : (
          <>
            <Text style={styles.quiet}>Paste the listing or the window sticker lines; anything the car has that they leave out shows here.</Text>
            <TextInput value={listing} onChangeText={setListing} onEndEditing={() => saveListing(car.id, listing)} multiline style={[styles.input, { minHeight: 96 }]} placeholder="Listing text" />
            {check.missing.length ? (
              <>
                <Text style={styles.missTotal}>{`${check.missing.length} left out, worth ${dollars(check.missingMsrp)} new`}</Text>
                {check.missing.map((o) => (
                  <Text key={`${o.code}-${o.name}`} style={styles.line}>{`• ${o.name}${o.msrp ? ` (${dollars(o.msrp)})` : ''}`}</Text>
                ))}
              </>
            ) : (
              <Text style={styles.allGood}>{`All ${check.total} factory options are in the listing.`}</Text>
            )}
          </>
        )}
      </View>

      <View style={styles.card}>
        <Text style={styles.h}>Damage and findings</Text>
        {findings.map((f) => (
          <View key={f.id} style={styles.finding}>
            <Text style={styles.line}>{`${f.panel ? `${f.panel}: ` : ''}${f.label}${f.est_cost ? ` · ${dollars(f.est_cost)}` : ''}`}</Text>
            <Text style={styles.quiet}>{f.status === 'suggested' ? 'Suggested by AI: confirm or dismiss' : f.status}</Text>
            {f.status === 'suggested' ? (
              <View style={styles.row}>
                <Pressable onPress={() => setFinding(f.id, 'confirmed').then(load)} style={styles.small}><Text style={styles.smallText}>Confirm</Text></Pressable>
                <Pressable onPress={() => setFinding(f.id, 'dismissed').then(load)} style={styles.small}><Text style={styles.smallText}>Dismiss</Text></Pressable>
              </View>
            ) : null}
          </View>
        ))}
        <TextInput value={panel} onChangeText={setPanel} placeholder="Panel (e.g. front bumper)" style={styles.input} />
        <TextInput value={what} onChangeText={setWhat} placeholder="What’s wrong" style={styles.input} />
        <TextInput value={cost} onChangeText={setCost} placeholder="Estimated cost ($)" keyboardType="decimal-pad" style={styles.input} />
        <Button label="Add damage" onPress={addDamage} />
      </View>
    </ScrollView>
  );
}

function Button({ label: text, onPress }) {
  return (
    <Pressable onPress={onPress} style={styles.button} accessibilityRole="button">
      <Text style={styles.buttonText}>{text}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  body: { padding: S.lg, gap: S.md, paddingBottom: 48 },
  error: { margin: S.lg, color: C.late },
  carName: { fontSize: 22, fontWeight: '800', color: C.ink },
  quiet: { color: C.quiet, fontSize: 14 },
  card: { backgroundColor: C.card, borderRadius: 12, padding: S.lg, gap: S.sm },
  h: { fontSize: 17, fontWeight: '800', color: C.ink },
  suggest: { color: C.warn, fontWeight: '700' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: S.sm },
  small: { minHeight: 40, paddingHorizontal: S.md, borderRadius: 20, borderWidth: 1, borderColor: C.line, justifyContent: 'center' },
  smallText: { color: C.ink, fontWeight: '600' },
  big: { minHeight: 44, borderColor: C.accent, backgroundColor: C.card },
  bigText: { color: C.accent, fontWeight: '800' },
  input: { minHeight: TOUCH, backgroundColor: C.bg, borderRadius: 10, borderWidth: 1, borderColor: C.line, paddingHorizontal: S.md, fontSize: 16, color: C.ink },
  missTotal: { color: C.late, fontWeight: '800', fontSize: 16 },
  allGood: { color: C.good, fontWeight: '700' },
  line: { color: C.ink, fontSize: 15 },
  finding: { borderBottomWidth: 1, borderBottomColor: C.line, paddingBottom: S.sm, gap: 2 },
  button: { minHeight: TOUCH, borderRadius: 12, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' },
  buttonText: { color: C.onAccent, fontSize: 16, fontWeight: '800' },
});
