// First time: name the dealer group and the first store. Someone who was invited never sees this (they join on sign-in).
import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { createStore, signOut } from '../data/api';
import { useSession } from '../data/session';
import { Button, Err, Field, Quiet } from '../ui/kit';
import { C, S } from '../ui/theme';

export default function Setup() {
  const { reload, email } = useSession();
  const [groupName, setGroupName] = useState('');
  const [storeName, setStoreName] = useState('');
  const [brand, setBrand] = useState('');
  const [goalDays, setGoalDays] = useState('3');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      await createStore({ groupName, storeName, brand, goalDays });
      await reload();
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };

  return (
    <ScrollView style={{ backgroundColor: C.bg }} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
      <Text style={styles.title}>Set up your store</Text>
      <Quiet>{`Signed in as ${email}. If your manager invited you, ask them to check the email they used.`}</Quiet>
      <Field label="Dealer group" value={groupName} onChangeText={setGroupName} placeholder="e.g. Smoky Mountain Auto Group" />
      <Field label="Store" value={storeName} onChangeText={setStoreName} placeholder="e.g. Smoky Mountain Honda" />
      <Field label="Brand (optional)" value={brand} onChangeText={setBrand} placeholder="Honda, Ford, mixed…" />
      <Field label="Goal: days from arrival to the front line" value={goalDays} onChangeText={(t) => setGoalDays(t.replace(/[^0-9.]/g, ''))} keyboardType="decimal-pad" />
      <Button label="Create the store" onPress={save} disabled={!storeName.trim()} busy={busy} />
      <Button label="Sign out" kind="secondary" onPress={signOut} />
      <Err>{error}</Err>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  body: { padding: S.xl, paddingTop: 72, gap: S.md },
  title: { fontSize: 28, fontWeight: '900', color: C.ink },
});
