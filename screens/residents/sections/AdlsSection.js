// Katz ADL charting: tap an activity, pick the assist level, done.
import { useState } from 'react';
import { ScrollView, Pressable, Text, View, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  getAdlEvents, getAdlSummary, recordAdl,
  ADL_KINDS, ASSIST_LEVELS, adlLabel, assistLabel,
} from '../../../api/client';
import { useApi } from '../../../hooks/useApi';
import { LoadingView, ErrorView, SectionCard, Chip, fmtDateTime } from '../../../components/ui';
import { colors, spacing, radius, type } from '../../../theme';

const ICONS = {
  bathing: 'water-outline', dressing: 'shirt-outline', grooming: 'cut-outline',
  oral_care: 'sparkles-outline', toileting: 'medical-outline',
  continence: 'shield-checkmark-outline', transferring: 'swap-horizontal-outline',
  ambulation: 'walk-outline', eating: 'restaurant-outline',
  other: 'ellipsis-horizontal-circle-outline',
};

const ASSIST_SHORT = {
  independent: 'Indep', supervision: 'Superv', limited_assist: 'Limited',
  extensive_assist: 'Extensive', total_dependence: 'Total',
};

export default function AdlsSection({ residentId }) {
  const [picking, setPicking] = useState(null); // kind awaiting an assist level
  const [busy, setBusy] = useState(false);
  const { data, loading, error, reload } = useApi(async () => ({
    events: await getAdlEvents(residentId),
    summary: await getAdlSummary(residentId),
  }), [residentId]);
  if (loading) return <LoadingView />;
  if (error) return <ErrorView message={error} onRetry={reload} />;

  const log = async (kind, assist_level) => {
    setBusy(true);
    try {
      await recordAdl({ resident_id: residentId, kind, assist_level });
      setPicking(null);
      await reload();
    } finally { setBusy(false); }
  };

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: spacing.xl }}>
      <SectionCard title="Chart an activity">
        <Text style={[type.caption, { marginBottom: spacing.sm }]}>
          Tap an activity, then how much help was needed.
        </Text>
        <View style={styles.grid}>
          {ADL_KINDS.map((kind) => {
            const active = picking === kind;
            return (
              <Pressable key={kind} disabled={busy}
                onPress={() => setPicking(active ? null : kind)}
                style={[styles.tile, active && styles.tileActive]}>
                <Ionicons name={ICONS[kind]} size={24} color={active ? '#fff' : colors.primary} />
                <Text style={[styles.tileText, active && { color: '#fff' }]}>{adlLabel(kind)}</Text>
                <Text style={[styles.tileCount, active && { color: '#D9EFEC' }]}>
                  today: {data.summary[kind] ?? 0}
                </Text>
              </Pressable>
            );
          })}
        </View>
        {picking && (
          <View style={styles.levels}>
            <Text style={styles.levelsLabel}>
              {adlLabel(picking).toUpperCase()} — ASSIST LEVEL
            </Text>
            <View style={styles.levelRow}>
              {ASSIST_LEVELS.map((lvl) => (
                <Pressable key={lvl} disabled={busy} onPress={() => log(picking, lvl)}
                  style={({ pressed }) => [styles.levelBtn, pressed && { opacity: 0.7 }]}>
                  <Text style={styles.levelText}>{ASSIST_SHORT[lvl]}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        )}
      </SectionCard>

      <SectionCard title="Last 7 days">
        {data.events.length === 0 && <Text style={type.caption}>No ADL events recorded.</Text>}
        {data.events.slice(0, 40).map((e) => (
          <View key={e.id} style={styles.row}>
            <Ionicons name={ICONS[adlLabel(e.kind).replace(/ /g, '_')] ?? ICONS.other}
              size={18} color={colors.textMuted} style={{ marginRight: spacing.sm }} />
            <Text style={[type.body, { flex: 1, textTransform: 'capitalize' }]}>
              {adlLabel(e.kind)}
              {e.props?.meal ? ` (${e.props.meal}, ${e.props.intake_pct}% intake)` : ''}
              {e.props?.assist ? ` (${e.props.assist})` : ''}
            </Text>
            {e.assist_level && <Chip label={assistLabel(e.assist_level)} tone="primary" />}
            <Text style={type.caption}>{fmtDateTime(e.occurred_at)}</Text>
          </View>
        ))}
      </SectionCard>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tile: {
    width: '18.4%', minWidth: 92, alignItems: 'center', padding: spacing.md,
    borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.bg,
  },
  tileActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  tileText: { ...type.caption, color: colors.text, textTransform: 'capitalize', marginTop: 4, fontWeight: '600', textAlign: 'center' },
  tileCount: { fontSize: 11, color: colors.textMuted, marginTop: 2 },
  levels: {
    marginTop: spacing.md, padding: spacing.md, borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
  },
  levelsLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 1, color: colors.primaryDark, marginBottom: spacing.sm },
  levelRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  levelBtn: {
    backgroundColor: colors.card, borderWidth: 1, borderColor: colors.primary,
    borderRadius: 999, paddingHorizontal: spacing.md, paddingVertical: spacing.sm,
  },
  levelText: { color: colors.primaryDark, fontWeight: '700', fontSize: 13 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
});
