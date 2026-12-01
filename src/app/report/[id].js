// The damage report: what the AI suggested (confirm or dismiss each one), what's confirmed by panel with its photo and
// cost (the store's own past jobs when it has them; anyone can type a cost), and the total. Shareable as text.
import React, { useCallback, useState } from 'react';
import { Image, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { Stack, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { carName } from '../../domain/dashboard';
import { carDetail, carPhotos, photoUrls, setFinding, setFindingCost } from '../../data/api';
import { damageReport } from '../../domain/damage';
import { dollars } from '../../domain/features';
import { Button, Card, Err, H, Quiet } from '../../ui/kit';
import { C, S } from '../../ui/theme';

export default function Report() {
  const { id } = useLocalSearchParams();
  const [data, setData] = useState(null);
  const [urls, setUrls] = useState({});
  const [photoPath, setPhotoPath] = useState({});
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    try {
      const [d, ps] = await Promise.all([carDetail(id), carPhotos(id)]);
      setData(d);
      setPhotoPath(Object.fromEntries(ps.map((p) => [p.id, p.path])));
      setUrls(await photoUrls(ps.map((p) => p.path)));
    } catch (e) {
      setError(e.message);
    }
  }, [id]);
  useFocusEffect(useCallback(() => void load(), [load]));

  if (error) return <Err>{error}</Err>;
  if (!data) return null;
  const { car, findings } = data;
  const r = damageReport(findings);
  const spotted = findings.filter((f) => f.kind === 'missing_feature' && f.source === 'ai' && f.status === 'suggested');
  const name = carName(car);
  const img = (f) => (f.photo_id && urls[photoPath[f.photo_id]] ? urls[photoPath[f.photo_id]] : null);

  const share = () => {
    const lines = [`Damage report: ${name}`, `Stock ${car.stock ?? '—'} · VIN ${car.vin}`, ''];
    for (const [panel, list] of Object.entries(r.byPanel)) {
      for (const f of list) lines.push(`• ${panel}: ${f.label}${f.est_cost ? ` (${dollars(f.est_cost)})` : ''}`);
    }
    lines.push('', `Estimated total: ${dollars(r.total)}${r.unpriced ? ` + ${r.unpriced} not priced` : ''}${r.rough ? ' (includes AI rough estimates)' : ''}`);
    Share.share({ message: lines.join('\n') });
  };

  return (
    <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: 'Damage report' }} />
      <Text style={styles.name}>{name || car.vin}</Text>
      <Quiet>{`Stock ${car.stock ?? '—'} · VIN ${car.vin}`}</Quiet>

      {r.waiting.length ? (
        <Card>
          <H>{`AI found ${r.waiting.length} to check`}</H>
          <Quiet>Look at each one. Confirm real damage; dismiss anything that isn’t.</Quiet>
          {r.waiting.map((f) => (
            <View key={f.id} style={styles.item}>
              {img(f) ? <Image source={{ uri: img(f) }} style={styles.photo} /> : null}
              <Text style={styles.line}>{`${f.panel}: ${f.label}`}</Text>
              <Quiet>{`${f.severity ?? 'minor'}${f.confidence ? ` · ${Math.round(f.confidence * 100)}% sure` : ''}${f.est_cost ? ` · about ${dollars(f.est_cost)} (${basisWord(f)})` : ''}`}</Quiet>
              <View style={styles.row}>
                <Pressable onPress={() => setFinding(f.id, 'confirmed').then(load)} style={[styles.pill, styles.yes]} accessibilityRole="button"><Text style={styles.yesText}>Confirm</Text></Pressable>
                <Pressable onPress={() => setFinding(f.id, 'dismissed').then(load)} style={styles.pill} accessibilityRole="button"><Text style={styles.pillText}>Dismiss</Text></Pressable>
              </View>
            </View>
          ))}
        </Card>
      ) : null}

      <Card>
        <H>{`Confirmed damage · ${dollars(r.total)}`}</H>
        {r.rough ? <Quiet>{`${r.rough} ${r.rough === 1 ? 'price is an AI rough estimate' : 'prices are AI rough estimates'}. Type the real cost to replace one; import past jobs to price from your store’s own numbers.`}</Quiet> : null}
        {r.unpriced ? <Quiet>{`${r.unpriced} not priced yet: type a cost below.`}</Quiet> : null}
        {!r.confirmed.length ? <Quiet>Nothing confirmed yet.</Quiet> : null}
        {Object.entries(r.byPanel).map(([panel, list]) => (
          <View key={panel} style={{ gap: S.xs }}>
            <Text style={styles.panel}>{panel}</Text>
            {list.map((f) => (
              <View key={f.id} style={styles.item}>
                {img(f) ? <Image source={{ uri: img(f) }} style={styles.photo} /> : null}
                <Text style={styles.line}>{f.label}</Text>
                <View style={styles.row}>
                  <TextInput defaultValue={f.est_cost ? String(f.est_cost) : ''} placeholder="Cost $" keyboardType="decimal-pad" style={styles.cost}
                    onEndEditing={(e) => setFindingCost(f.id, e.nativeEvent.text.replace(/[^0-9.]/g, '')).then(load)} />
                  <Quiet>{f.est_cost ? basisWord(f) : ''}</Quiet>
                </View>
              </View>
            ))}
          </View>
        ))}
        {r.stages.length ? <Quiet>{`Needs: ${r.stages.join(', ')}`}</Quiet> : null}
      </Card>

      {spotted.length ? (
        <Card>
          <H>{`AI also spotted ${spotted.length} ${spotted.length === 1 ? 'feature' : 'features'}`}</H>
          <Quiet>{spotted.map((f) => f.label).join(' · ')}</Quiet>
          <Button label="Check them against the listing" kind="secondary" onPress={() => router.push(`/car/${id}`)} />
        </Card>
      ) : null}

      <Button label="Share the report" kind="secondary" onPress={share} disabled={!r.confirmed.length} />
      <Button label="Take more photos" kind="secondary" onPress={() => router.push(`/walkaround/${id}`)} />
    </ScrollView>
  );
}

// Where a price came from, in plain words.
const basisWord = (f) => (f.cost_basis === 'history' ? 'your past jobs' : f.cost_basis === 'ai' ? 'AI rough estimate' : 'entered');

const styles = StyleSheet.create({
  body: { padding: S.lg, gap: S.md, paddingBottom: 48 },
  name: { fontSize: 22, fontWeight: '800', color: C.ink },
  item: { gap: 4, paddingVertical: S.sm, borderBottomWidth: 1, borderBottomColor: C.line },
  photo: { width: '100%', height: 180, borderRadius: 8, backgroundColor: C.bg },
  line: { fontSize: 16, color: C.ink, fontWeight: '600' },
  panel: { fontSize: 14, fontWeight: '800', color: C.quiet, textTransform: 'uppercase', marginTop: S.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: S.sm },
  pill: { minHeight: 40, paddingHorizontal: S.lg, borderRadius: 20, borderWidth: 1, borderColor: C.line, justifyContent: 'center' },
  pillText: { color: C.ink, fontWeight: '700' },
  yes: { backgroundColor: C.goodBg, borderColor: C.good },
  yesText: { color: C.good, fontWeight: '800' },
  cost: { minHeight: 40, minWidth: 110, borderRadius: 8, borderWidth: 1, borderColor: C.line, paddingHorizontal: S.sm, fontSize: 16, color: C.ink, backgroundColor: C.bg },
});
