// Past repair orders → real numbers. Pick a CSV export of old tickets (from the dealer system or a spreadsheet),
// check the columns Lotkora matched, import, and see what this store actually pays per repair.
import React, { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { Stack, useFocusEffect } from 'expo-router';
import { importTickets, repriceFromHistory, storeTickets } from '../data/api';
import { useSession } from '../data/session';
import { dollars } from '../domain/features';
import { costTable, guessColumns, parseCsv, readTickets } from '../domain/history';
import { Button, Card, Err, H, Quiet } from '../ui/kit';
import { C, S } from '../ui/theme';

const FIELDS = [
  { key: 'description', label: 'What was done', need: true },
  { key: 'cost', label: 'Cost', need: true },
  { key: 'date', label: 'Date' },
  { key: 'stock', label: 'Stock #' },
  { key: 'vin', label: 'VIN' },
  { key: 'panel', label: 'Panel / location' },
  { key: 'hours', label: 'Hours' },
];

export default function Import() {
  const { store } = useSession();
  const [file, setFile] = useState(null); // { name, text, header }
  const [cols, setCols] = useState(null);
  const [table, setTable] = useState(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState(null);
  const [error, setError] = useState(null);

  const loadTable = useCallback(() => {
    if (store) storeTickets(store.id).then((t) => setTable({ rows: costTable(t), count: t.length })).catch((e) => setError(e.message));
  }, [store]);
  useFocusEffect(loadTable);

  const pick = async () => {
    setError(null);
    setNote(null);
    const res = await DocumentPicker.getDocumentAsync({ type: ['text/csv', 'text/comma-separated-values', 'text/plain', 'application/vnd.ms-excel'], copyToCacheDirectory: true });
    if (res.canceled || !res.assets?.[0]) return;
    try {
      const text = await (await fetch(res.assets[0].uri)).text();
      const rows = parseCsv(text);
      if (rows.length < 2) throw new Error('That file has no rows. Export it as CSV (comma separated) and try again.');
      setFile({ name: res.assets[0].name, text, header: rows[0] });
      setCols(guessColumns(rows[0]));
    } catch (e) {
      setError(e.message);
    }
  };

  // Tap a field to step through the file's columns (or "none").
  const cycle = (field) =>
    setCols((c) => {
      const n = file.header.length;
      const cur = c[field];
      const next = cur === null ? 0 : cur + 1 >= n ? null : cur + 1;
      return { ...c, [field]: next };
    });

  const preview = file && cols ? readTickets(file.text, cols) : null;
  const ready = preview && cols.description !== null && cols.cost !== null && preview.tickets.length > 0;

  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      await importTickets(store.id, preview.tickets);
      const repriced = await repriceFromHistory(store.id).catch(() => 0);
      setNote(`Imported ${preview.tickets.length} repair lines${preview.skipped ? ` (${preview.skipped} skipped: no cost or no description)` : ''}.${repriced ? ` ${repriced} AI rough ${repriced === 1 ? 'price' : 'prices'} on your cars now use your real numbers.` : ''}`);
      setFile(null);
      setCols(null);
      loadTable();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const rows = table ? Object.values(table.rows).filter((r) => r.count >= 3).sort((a, b) => b.count - a.count) : [];

  return (
    <ScrollView contentContainerStyle={styles.body}>
      <Stack.Screen options={{ title: 'Past repair orders' }} />
      <Card>
        <H>Import old tickets</H>
        <Quiet>Export your past repair orders as a CSV file (from the dealer system, CCC, or a spreadsheet) and pick it here. Lotkora uses what you actually paid to price new damage.</Quiet>
        <Button label={file ? 'Pick a different file' : 'Pick a CSV file'} kind={file ? 'secondary' : 'primary'} onPress={pick} />
      </Card>

      {file ? (
        <Card>
          <H>{file.name}</H>
          <Quiet>Check each match. Tap one to pick another column.</Quiet>
          {FIELDS.map((f) => (
            <Pressable key={f.key} onPress={() => cycle(f.key)} style={styles.map} accessibilityRole="button">
              <Text style={styles.mapField}>{`${f.label}${f.need ? ' *' : ''}`}</Text>
              <Text style={[styles.mapCol, cols[f.key] === null && { color: f.need ? C.late : C.quiet }]}>{cols[f.key] === null ? 'not in file' : file.header[cols[f.key]]}</Text>
            </Pressable>
          ))}
          {preview ? <Quiet>{`${preview.tickets.length} lines ready${preview.skipped ? `, ${preview.skipped} will be skipped` : ''}.`}</Quiet> : null}
          {preview?.tickets.slice(0, 3).map((t, i) => (
            <Text key={i} style={styles.sample}>{`${t.ro_date ?? ''} ${t.panel ?? ''} · ${t.repair} · ${dollars(t.cost)} — ${t.description}`}</Text>
          ))}
          <Button label={`Import ${preview?.tickets.length ?? 0} lines`} onPress={run} busy={busy} disabled={!ready} />
        </Card>
      ) : null}

      {note ? <Text style={styles.note}>{note}</Text> : null}
      <Err>{error}</Err>

      <Card>
        <H>What your store pays</H>
        <Quiet>{table ? `From ${table.count} past repair lines. Repairs with 3 or more jobs are used for estimates.` : 'Loading…'}</Quiet>
        {rows.slice(0, 40).map((r) => (
          <View key={`${r.repair}|${r.panel ?? '*'}`} style={styles.rate}>
            <Text style={styles.rateName}>{`${r.repair}${r.panel ? ` · ${r.panel}` : ' · any panel'}`}</Text>
            <Text style={styles.rateCost}>{`${dollars(r.cost)}${r.hours ? ` · ${r.hours} h` : ''}`}</Text>
            <Text style={styles.rateCount}>{`${r.count} jobs`}</Text>
          </View>
        ))}
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  body: { padding: S.lg, gap: S.md, paddingBottom: 48 },
  map: { flexDirection: 'row', justifyContent: 'space-between', minHeight: 44, alignItems: 'center', borderBottomWidth: 1, borderBottomColor: C.line },
  mapField: { fontSize: 15, fontWeight: '700', color: C.ink },
  mapCol: { fontSize: 15, color: C.accent, fontWeight: '700', maxWidth: '55%', textAlign: 'right' },
  sample: { fontSize: 13, color: C.quiet },
  note: { color: C.good, fontWeight: '600' },
  rate: { flexDirection: 'row', alignItems: 'center', gap: S.sm, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: C.line },
  rateName: { flex: 1, fontSize: 15, color: C.ink },
  rateCost: { fontSize: 15, fontWeight: '800', color: C.ink },
  rateCount: { fontSize: 13, color: C.quiet, minWidth: 56, textAlign: 'right' },
});
