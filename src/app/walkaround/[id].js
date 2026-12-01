// The damage walkaround: one photo per angle around the car, then the AI looks for damage. Every finding comes back
// as a suggestion for a person to confirm on the report.
import React, { useCallback, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Stack, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { carDetail, carPhotos, photoUrls, scanDamage, uploadPhoto } from '../../data/api';
import { ANGLES } from '../../domain/damage';
import { Button, Card, Err, H, Quiet } from '../../ui/kit';
import { C, S } from '../../ui/theme';

export default function Walkaround() {
  const { id } = useLocalSearchParams();
  const [car, setCar] = useState(null);
  const [photos, setPhotos] = useState([]);
  const [urls, setUrls] = useState({});
  const [busyAngle, setBusyAngle] = useState(null);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    try {
      const [{ car: c }, ps] = await Promise.all([carDetail(id), carPhotos(id)]);
      setCar(c);
      setPhotos(ps);
      setUrls(await photoUrls(ps.map((p) => p.path)));
    } catch (e) {
      setError(e.message);
    }
  }, [id]);
  useFocusEffect(useCallback(() => void load(), [load]));

  const take = async (angle) => {
    setError(null);
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return setError('Lotkora needs the camera for the walkaround.');
    const shot = await ImagePicker.launchCameraAsync({ quality: 0.6, exif: false });
    if (shot.canceled || !shot.assets?.[0]) return undefined;
    setBusyAngle(angle);
    try {
      await uploadPhoto(car, angle, shot.assets[0].uri);
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusyAngle(null);
    }
    return undefined;
  };

  const scan = async () => {
    setScanning(true);
    setError(null);
    try {
      await scanDamage(id);
      router.replace(`/report/${id}`);
    } catch (e) {
      setError(e.message);
      setScanning(false);
    }
  };

  const latest = (angle) => [...photos].reverse().find((p) => p.angle === angle);
  const done = ANGLES.filter((a) => latest(a.key)).length;
  const fresh = photos.filter((p) => !p.scanned_at).length;

  return (
    <ScrollView contentContainerStyle={styles.body}>
      <Stack.Screen options={{ title: 'Walkaround' }} />
      <Quiet>{`${done} of ${ANGLES.length} angles. Tap an angle to take or retake its photo.`}</Quiet>
      {ANGLES.map((a) => {
        const p = latest(a.key);
        return (
          <Pressable key={a.key} onPress={() => take(a.key)} style={styles.angle} accessibilityRole="button" accessibilityLabel={`Photo: ${a.label}`}>
            {p && urls[p.path] ? <Image source={{ uri: urls[p.path] }} style={styles.thumb} /> : <View style={[styles.thumb, styles.empty]}><Text style={styles.plus}>+</Text></View>}
            <View style={{ flex: 1 }}>
              <Text style={styles.angleName}>{a.label}</Text>
              <Quiet>{busyAngle === a.key ? 'Uploading…' : p ? (p.scanned_at ? 'Checked by AI' : 'Ready to check') : a.tip}</Quiet>
            </View>
          </Pressable>
        );
      })}
      <Card>
        <H>Check for damage</H>
        <Quiet>The AI marks possible damage on each new photo. Nothing counts until someone confirms it on the report.</Quiet>
        <Button label={fresh ? `Check ${fresh} new photo${fresh === 1 ? '' : 's'}` : 'See the report'} onPress={fresh ? scan : () => router.replace(`/report/${id}`)} busy={scanning} disabled={!photos.length} />
      </Card>
      <Err>{error}</Err>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  body: { padding: S.lg, gap: S.sm, paddingBottom: 48 },
  angle: { flexDirection: 'row', alignItems: 'center', gap: S.md, backgroundColor: C.card, borderRadius: 12, padding: S.sm },
  thumb: { width: 84, height: 64, borderRadius: 8, backgroundColor: C.bg },
  empty: { alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.line },
  plus: { fontSize: 28, color: C.quiet },
  angleName: { fontSize: 16, fontWeight: '700', color: C.ink },
});
