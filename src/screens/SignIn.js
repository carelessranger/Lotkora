// Email sign-in with a 6-digit code: no passwords to forget on the lot.
import React, { useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text } from 'react-native';
import { sendCode, verifyCode } from '../data/api';
import { Button, Err, Field, Quiet } from '../ui/kit';
import { C, S } from '../ui/theme';

export default function SignIn() {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const okEmail = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim());

  const send = async () => {
    setBusy(true);
    setError(null);
    try {
      await sendCode(email);
      setSent(true);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  const verify = async () => {
    setBusy(true);
    setError(null);
    try {
      await verifyCode(email, code); // the session change takes it from here
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <Image source={require('../../assets/splash.png')} style={styles.mark} resizeMode="contain" accessibilityIgnoresInvertColors />
        <Text style={styles.brand}>LOTKORA</Text>
        <Text style={styles.tag}>DAMAGE · VIN · VALUE</Text>
        {!sent ? (
          <>
            <Field label="Work email" value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" textContentType="emailAddress" onSubmitEditing={send} />
            <Button label="Send me a code" onPress={send} disabled={!okEmail} busy={busy} />
          </>
        ) : (
          <>
            <Quiet>{`We emailed a sign-in code to ${email.trim()}.`}</Quiet>
            <Field label="Code" value={code} onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, 8))} keyboardType="number-pad" textContentType="oneTimeCode" autoComplete="one-time-code" onSubmitEditing={verify} />
            <Button label="Sign in" onPress={verify} disabled={code.length < 6} busy={busy} />
            <Button label="Send a new code" kind="secondary" onPress={() => { setCode(''); send(); }} busy={busy} />
            <Button label="Use a different email" kind="secondary" onPress={() => { setSent(false); setCode(''); }} />
          </>
        )}
        <Err>{error}</Err>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  body: { padding: S.xl, paddingTop: 96, gap: S.md },
  mark: { width: 96, height: 96, alignSelf: 'flex-start' },
  brand: { fontSize: 36, fontWeight: '900', color: C.ink, letterSpacing: 0.5 },
  tag: { fontSize: 14, fontWeight: '800', color: C.tealInk, letterSpacing: 1.5, marginTop: -8 },
});
