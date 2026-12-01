// Shared pieces for every screen: big touch targets, high contrast, readable on a sunny lot.
import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { C, S, TOUCH } from './theme';

export function Button({ label, onPress, disabled, busy, kind = 'primary', style }) {
  const primary = kind === 'primary';
  return (
    <Pressable onPress={onPress} disabled={disabled || busy} accessibilityRole="button" accessibilityLabel={label}
      style={[k.button, primary ? k.primary : k.secondary, (disabled || busy) && { opacity: 0.5 }, style]}>
      {busy ? <ActivityIndicator color={primary ? C.onAccent : C.accent} /> : <Text style={[k.buttonText, !primary && { color: C.accent }]}>{label}</Text>}
    </Pressable>
  );
}

export function Field({ label, ...props }) {
  return (
    <View style={{ gap: 4 }}>
      {label ? <Text style={k.label}>{label}</Text> : null}
      <TextInput placeholderTextColor="#8A93A0" style={k.input} {...props} />
    </View>
  );
}

export const Card = ({ children, style }) => <View style={[k.card, style]}>{children}</View>;
export const H = ({ children, style }) => <Text style={[k.h, style]}>{children}</Text>;
export const Quiet = ({ children, style }) => <Text style={[k.quiet, style]}>{children}</Text>;
export const Err = ({ children }) => (children ? <Text style={k.err}>{children}</Text> : null);

const k = StyleSheet.create({
  button: { minHeight: TOUCH, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: S.lg },
  primary: { backgroundColor: C.accent },
  secondary: { backgroundColor: C.card, borderWidth: 1.5, borderColor: C.accent },
  buttonText: { color: C.onAccent, fontSize: 16, fontWeight: '800' },
  label: { fontSize: 14, fontWeight: '700', color: C.quiet },
  input: { minHeight: TOUCH, backgroundColor: C.card, borderRadius: 10, borderWidth: 1, borderColor: C.line, paddingHorizontal: S.md, fontSize: 17, color: C.ink },
  card: { backgroundColor: C.card, borderRadius: 12, padding: S.lg, gap: S.sm },
  h: { fontSize: 17, fontWeight: '800', color: C.ink },
  quiet: { fontSize: 14, color: C.quiet },
  err: { color: C.late, fontSize: 15, fontWeight: '600' },
});
