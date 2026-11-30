import { Stack } from 'expo-router';
import { C } from '../ui/theme';

export default function Layout() {
  return <Stack screenOptions={{ headerStyle: { backgroundColor: C.card }, headerTintColor: C.ink, contentStyle: { backgroundColor: C.bg } }} />;
}
