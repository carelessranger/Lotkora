// The store's people: who's on it, and inviting someone by email (they join when they sign in with that email).
import React, { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack, useFocusEffect } from 'expo-router';
import { cancelInvite, invite, setGoalDays, signOut, team } from '../data/api';
import { useSession } from '../data/session';
import { Button, Card, Err, Field, H, Quiet } from '../ui/kit';
import { C, S } from '../ui/theme';

const ROLES = [
  { key: 'tech', label: 'Tech' },
  { key: 'manager', label: 'Manager' },
  { key: 'vendor', label: 'Vendor (PDR, glass…)' },
];

export default function Team() {
  const { store, email: me, reload } = useSession();
  const [data, setData] = useState(null);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('tech');
  const [goal, setGoal] = useState(String(store?.goal_days ?? 3));
  const [note, setNote] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    if (store) team(store.id).then(setData).catch((e) => setError(e.message));
  }, [store]);
  useFocusEffect(load);

  const mine = data?.members.find((m) => m.email === me)?.role;
  const canManage = mine === 'owner' || mine === 'manager';

  const add = async () => {
    setBusy(true);
    setError(null);
    try {
      await invite(store.id, email, role);
      setNote(`Invited ${email.trim()}. Tell them to download Lotkora and sign in with that email.`);
      setEmail('');
      load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  const saveGoal = async () => {
    try {
      await setGoalDays(store.id, goal);
      await reload();
      setNote(`Goal set to ${goal} days.`);
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: store?.name ?? 'Team' }} />
      <Card>
        <H>People</H>
        {(data?.members ?? []).map((m) => (
          <Text key={m.user_id} style={styles.line}>{`${m.email} · ${m.role}`}</Text>
        ))}
        {(data?.invites ?? []).map((i) => (
          <View key={i.id} style={styles.row}>
            <Text style={[styles.line, { flex: 1 }]}>{`${i.email} · ${i.role} · invited`}</Text>
            {canManage ? (
              <Pressable onPress={() => cancelInvite(i.id).then(load)} accessibilityRole="button" hitSlop={8}>
                <Text style={styles.cancel}>Cancel</Text>
              </Pressable>
            ) : null}
          </View>
        ))}
      </Card>
      {canManage ? (
        <Card>
          <H>Invite someone</H>
          <Field value={email} onChangeText={setEmail} placeholder="their email" autoCapitalize="none" keyboardType="email-address" />
          <View style={styles.chips}>
            {ROLES.map((r) => (
              <Pressable key={r.key} onPress={() => setRole(r.key)} style={[styles.chip, role === r.key && styles.chipOn]} accessibilityRole="radio" accessibilityState={{ selected: role === r.key }}>
                <Text style={[styles.chipText, role === r.key && { color: C.onAccent }]}>{r.label}</Text>
              </Pressable>
            ))}
          </View>
          <Button label="Invite" onPress={add} busy={busy} disabled={!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())} />
        </Card>
      ) : null}
      {canManage ? (
        <Card>
          <H>Store goal</H>
          <Quiet>Days from arrival to the front line. Cars past it turn red.</Quiet>
          <Field value={goal} onChangeText={(t) => setGoal(t.replace(/[^0-9.]/g, ''))} keyboardType="decimal-pad" />
          <Button label="Save goal" kind="secondary" onPress={saveGoal} disabled={!Number(goal)} />
        </Card>
      ) : null}
      {note ? <Text style={styles.note}>{note}</Text> : null}
      <Err>{error}</Err>
      <Button label="Sign out" kind="secondary" onPress={signOut} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  body: { padding: S.lg, gap: S.md, paddingBottom: 48 },
  line: { fontSize: 15, color: C.ink },
  row: { flexDirection: 'row', alignItems: 'center', gap: S.sm },
  cancel: { color: C.late, fontWeight: '700' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: S.sm },
  chip: { minHeight: 40, paddingHorizontal: S.md, borderRadius: 20, borderWidth: 1.5, borderColor: C.accent, justifyContent: 'center' },
  chipOn: { backgroundColor: C.accent },
  chipText: { color: C.accent, fontWeight: '700' },
  note: { color: C.good, fontWeight: '600' },
});
