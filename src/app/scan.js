// Point the camera at a VIN barcode (door jamb or windshield), a Lotkora car tag, or the store's stock sticker.
// A car already on the board opens; a new VIN starts intake.
import React, { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Stack, router } from 'expo-router';
import { findCar } from '../data/api';
import { useSession } from '../data/session';
import { readScan } from '../domain/scan';
import { Button, Quiet } from '../ui/kit';
import { C, S } from '../ui/theme';

const TYPES = ['code39', 'code128', 'datamatrix', 'qr', 'pdf417'];

export default function Scan() {
  const { store } = useSession();
  const [permission, requestPermission] = useCameraPermissions();
  const [note, setNote] = useState('Line up the VIN barcode, a Lotkora tag, or a stock sticker.');
  const busy = useRef(false);
  const [torch, setTorch] = useState(false);

  const onScan = async ({ data }) => {
    if (busy.current) return;
    const hit = readScan(data);
    if (!hit) return setNote('That code isn’t a VIN, a Lotkora tag or a stock number. Try again.');
    busy.current = true;
    try {
      if (hit.kind === 'car') return router.replace(`/car/${hit.id}`);
      const car = await findCar(store.id, hit.kind === 'vin' ? { vin: hit.vin } : { stock: hit.stock });
      if (car) return router.replace(`/car/${car.id}`);
      if (hit.kind === 'vin') return router.replace({ pathname: '/intake', params: { vin: hit.vin } });
      setNote(`No car with stock ${hit.stock} on the board. Scan its VIN to add it.`);
    } catch (e) {
      setNote(e.message);
    } finally {
      setTimeout(() => {
        busy.current = false;
      }, 1500);
    }
  };

  if (!permission) return <View style={{ flex: 1, backgroundColor: '#000' }} />;
  if (!permission.granted) {
    return (
      <View style={styles.ask}>
        <Stack.Screen options={{ title: 'Scan' }} />
        <Quiet>Lotkora needs the camera to read VIN barcodes and car tags.</Quiet>
        <Button label="Allow the camera" onPress={requestPermission} />
        <Button label="Type the VIN instead" kind="secondary" onPress={() => router.replace('/intake')} />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <Stack.Screen options={{ title: 'Scan' }} />
      <CameraView style={StyleSheet.absoluteFill} facing="back" enableTorch={torch} barcodeScannerSettings={{ barcodeTypes: TYPES }} onBarcodeScanned={onScan} />
      <View style={styles.frame} pointerEvents="none" />
      <View style={styles.bottom}>
        <Text style={styles.note}>{note}</Text>
        <View style={{ flexDirection: 'row', gap: S.sm }}>
          <Pressable onPress={() => setTorch((t) => !t)} style={styles.pill} accessibilityRole="button">
            <Text style={styles.pillText}>{torch ? 'Light off' : 'Light'}</Text>
          </Pressable>
          <Pressable onPress={() => router.replace('/intake')} style={styles.pill} accessibilityRole="button">
            <Text style={styles.pillText}>Type it</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  ask: { flex: 1, padding: S.xl, gap: S.md, justifyContent: 'center', backgroundColor: C.bg },
  frame: { position: 'absolute', left: '8%', right: '8%', top: '35%', height: 120, borderWidth: 3, borderColor: '#FFFFFF', borderRadius: 12 },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: S.xl, gap: S.md, backgroundColor: 'rgba(0,0,0,0.6)' },
  note: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
  pill: { minHeight: 44, paddingHorizontal: S.lg, borderRadius: 22, backgroundColor: '#FFFFFF', justifyContent: 'center' },
  pillText: { color: C.ink, fontWeight: '800' },
});
