// Add a car: VIN (typed or scanned), stock and miles; the factory build comes back from the VIN; pick the stages it
// needs; it starts at intake.
import React, { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { addCar, vinBuild } from '../data/api';
import { useSession } from '../data/session';
import { title } from '../providers/buildData';
import { DEFAULT_STAGES } from '../domain/stages';
import { checkVin } from '../domain/vin';
import { C, S, TOUCH } from '../ui/theme';

const WORK = DEFAULT_STAGES.filter((s) => !s.fixed);

export default function Intake() {
  const { store } = useSession();
  const params = useLocalSearchParams();
  const [vin, setVin] = useState(typeof params.vin === 'string' ? params.vin : '');
  const [stock, setStock] = useState('');
  const [miles, setMiles] = useState('');
  const [build, setBuild] = useState(null);
  const [needs, setNeeds] = useState(['mechanical', 'detail', 'photos']);
  const [note, setNote] = useState(null);
  const [busy, setBusy] = useState(false);

  const lookUp = async () => {
    const check = checkVin(vin);
    setNote(check.ok ? null : check.why);
    if (!check.ok && !check.warning) return;
    setBusy(true);
    try {
      const r = await vinBuild(check.vin);
      setBuild(r.build);
      if (!r.build.options?.length) setNote('Basic decode only: no factory options for this VIN yet.');
    } catch (e) {
      setNote(e.message);
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    setBusy(true);
    try {
      const car = await addCar(store.id, { vin, stock, mileage: miles, build, needs });
      router.replace(`/car/${car.id}`);
    } catch (e) {
      setNote(e.message);
      setBusy(false);
    }
  };

  // Came from the scanner with a VIN: look it up straight away.
  const looked = useRef(false);
  useEffect(() => {
    if (looked.current || !params.vin) return;
    looked.current = true;
    lookUp();
  });

  const toggle = (k) => setNeeds((n) => (n.includes(k) ? n.filter((x) => x !== k) : [...n, k]));

  return (
    <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: 'Add a car' }} />
      <Text style={styles.label}>VIN</Text>
      <TextInput value={vin} onChangeText={setVin} autoCapitalize="characters" autoCorrect={false} maxLength={20} placeholder="17 characters" style={styles.input} onSubmitEditing={lookUp} />
      <Button label={busy && !build ? 'Looking up…' : 'Look up the VIN'} onPress={lookUp} disabled={busy} />
      {build ? (
        <View style={styles.card}>
          <Text style={styles.carName}>{title(build)}</Text>
          <Text style={styles.quiet}>{build.options?.length ? `${build.options.length} factory options on file` : 'Factory options not on file'}</Text>
        </View>
      ) : null}
      {note ? <Text style={styles.note}>{note}</Text> : null}
      <Text style={styles.label}>Stock number</Text>
      <TextInput value={stock} onChangeText={setStock} autoCapitalize="characters" style={styles.input} />
      <Text style={styles.label}>Miles</Text>
      <TextInput value={miles} onChangeText={setMiles} keyboardType="number-pad" style={styles.input} />
      <Text style={styles.label}>What it needs</Text>
      <View style={styles.chips}>
        {WORK.map((s) => (
          <Pressable key={s.key} onPress={() => toggle(s.key)} style={[styles.chip, needs.includes(s.key) && styles.chipOn]} accessibilityRole="checkbox" accessibilityState={{ checked: needs.includes(s.key) }}>
            <Text style={[styles.chipText, needs.includes(s.key) && { color: C.onAccent }]}>{s.label}</Text>
          </Pressable>
        ))}
      </View>
      <Button label="Add to the board" onPress={save} disabled={busy || checkVin(vin).vin.length !== 17} />
    </ScrollView>
  );
}

function Button({ label, onPress, disabled }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} style={[styles.button, disabled && { opacity: 0.5 }]} accessibilityRole="button">
      <Text style={styles.buttonText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  body: { padding: S.lg, gap: S.sm },
  label: { fontSize: 14, fontWeight: '700', color: C.quiet, marginTop: S.md },
  input: { minHeight: TOUCH, backgroundColor: C.card, borderRadius: 10, borderWidth: 1, borderColor: C.line, paddingHorizontal: S.md, fontSize: 17, color: C.ink },
  card: { backgroundColor: C.card, borderRadius: 10, padding: S.md },
  carName: { fontSize: 17, fontWeight: '800', color: C.ink },
  quiet: { color: C.quiet, marginTop: 2 },
  note: { color: C.warn, fontWeight: '600' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: S.sm },
  chip: { minHeight: 40, paddingHorizontal: S.md, borderRadius: 20, borderWidth: 1.5, borderColor: C.accent, justifyContent: 'center' },
  chipOn: { backgroundColor: C.accent },
  chipText: { color: C.accent, fontWeight: '700' },
  button: { minHeight: TOUCH, borderRadius: 12, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center', marginTop: S.md },
  buttonText: { color: C.onAccent, fontSize: 16, fontWeight: '800' },
});
