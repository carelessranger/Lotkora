// Signed out → sign in. Signed in with no store → set up the store. Otherwise the app.
import React from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { Stack } from 'expo-router';
import { SessionProvider, useSession } from '../data/session';
import SignIn from '../screens/SignIn';
import Setup from '../screens/Setup';
import { C } from '../ui/theme';

function Gate() {
  const { session, stores, error } = useSession();
  if (session === undefined || (session && stores === null && !error)) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: C.bg }}>
        <ActivityIndicator />
      </View>
    );
  }
  if (!session) return <SignIn />;
  if (!stores?.length) return <Setup />;
  return <Stack screenOptions={{ headerStyle: { backgroundColor: C.card }, headerTintColor: C.ink, contentStyle: { backgroundColor: C.bg } }} />;
}

export default function Layout() {
  return (
    <SessionProvider>
      <Gate />
    </SessionProvider>
  );
}
export const ErrorBoundary = ({ error }) => <Text style={{ margin: 24, color: C.late }}>{`Something went wrong: ${error?.message ?? ''}`}</Text>;
