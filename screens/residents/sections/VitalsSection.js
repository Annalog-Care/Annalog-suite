// Record vitals + per-type trend chart with abnormal flagging.
import { useState } from 'react';
import { ScrollView, Pressable, Text, TextInput, View, StyleSheet } from 'react-native';
import { getVitals, recordVital, VITAL_TYPES, isAbnormal } from '../../../api/client';
import { useApi } from '../../../hooks/useApi';
import { LoadingView, ErrorView, SectionCard, Chip, PrimaryButton, TrendChart, fmtDateTime } from '../../../components/ui';
import { colors, spacing, radius, type } from '../../../theme';

export default function VitalsSection({ residentId }) {
  const [activeType, setActiveType] = useState(VITAL_TYPES[0]);
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const { data, loading, error, reload } = useApi(() => getVitals(residentId), [residentId]);
  if (loading) return <LoadingView />;
  if (error) return <ErrorView message={error} onRetry={reload} />;

  const ofType = data.filter((v) => v.code === activeType.code);
  const points = ofType.slice(-20).map((v) => ({ x: v.observed_at, y: v.value_numeric }));
  const latest = ofType[ofType.length - 1];

  const record = async () => {
    const num = parseFloat(value);
    if (Number.isNaN(num)) return;
    setBusy(true);
    try {
      await recordVital({ resident_id: residentId, code: activeType.code, value_numeric: num, unit: activeType.unit });
      setValue('');
      await reload();
    } finally { setBusy(false); }
  };

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: spacing.xl }}>
      <SectionCard title="Vital type">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {VITAL_TYPES.map((t) => (
            <Pressable key={t.code} onPress={() => setActiveType(t)}
              style={[styles.typeChip, activeType.code === t.code && styles.typeChipActive]}>
              <Text style={[styles.typeText, activeType.code === t.code && styles.typeTextActive]}>{t.label}</Text>
            </Pressable>
          ))}
        </View>
      </SectionCard>

      <SectionCard title={`Record ${activeType.label}`}>
        <View style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'center' }}>
          <TextInput
            style={styles.input} keyboardType="numeric" placeholder={activeType.unit || 'value'}
            placeholderTextColor={colors.textMuted} value={value} onChangeText={setValue}
          />
          <View style={{ flex: 1 }}>
            <PrimaryButton title={busy ? '…' : 'Save'} onPress={record} disabled={busy || !value} />
          </View>
        </View>
        {activeType.min != null && (
          <Text style={[type.caption, { marginTop: spacing.xs }]}>
            Normal range: {activeType.min}–{activeType.max} {activeType.unit}
          </Text>
        )}
        {value !== '' && !Number.isNaN(parseFloat(value)) && isAbnormal(activeType.code, parseFloat(value)) && (
          <Chip label="Out of range — will be flagged" tone="danger" />
        )}
      </SectionCard>

      <SectionCard title={`${activeType.label} trend`}>
        <TrendChart points={points} min={activeType.min} max={activeType.max} unit={activeType.unit} />
        {latest && (
          <Text style={[type.caption, { marginTop: spacing.xs }]}>
            Latest {fmtDateTime(latest.observed_at)}
            {isAbnormal(latest.code, latest.value_numeric) ? '  ⚠ out of range' : ''}
          </Text>
        )}
      </SectionCard>

      <SectionCard title="Recent readings">
        {ofType.slice(-10).reverse().map((v) => (
          <View key={v.id} style={styles.row}>
            <Text style={[type.body, { flex: 1 }]}>{fmtDateTime(v.observed_at)}</Text>
            <Chip label={`${v.value_numeric} ${v.unit}`} tone={isAbnormal(v.code, v.value_numeric) ? 'danger' : 'success'} />
          </View>
        ))}
      </SectionCard>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  typeChip: { paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.lg, backgroundColor: colors.bg, marginRight: spacing.xs, marginBottom: spacing.xs, borderWidth: 1, borderColor: colors.border },
  typeChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  typeText: { color: colors.textMuted, fontWeight: '600', fontSize: 13 },
  typeTextActive: { color: '#fff' },
  input: { flex: 1, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.md, backgroundColor: colors.bg, color: colors.text, fontSize: 18 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 5, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
});
