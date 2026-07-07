// Quick-log ADLs + today's summary + history.
import { useState } from 'react';
import { ScrollView, Pressable, Text, View, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { getAdlEvents, getAdlSummary, recordAdl, ADL_KINDS } from '../../../api/client';
import { useApi } from '../../../hooks/useApi';
import { LoadingView, ErrorView, SectionCard, Chip, fmtDateTime } from '../../../components/ui';
import { colors, spacing, radius, type } from '../../../theme';

const ICONS = { toileting: 'water-outline', shower: 'rainy-outline', feeding: 'restaurant-outline', mobility: 'walk-outline', other: 'ellipsis-horizontal-circle-outline' };

export default function AdlsSection({ residentId }) {
  const [busyKind, setBusyKind] = useState(null);
  const { data, loading, error, reload } = useApi(async () => ({
    events: await getAdlEvents(residentId),
    summary: await getAdlSummary(residentId),
  }), [residentId]);
  if (loading) return <LoadingView />;
  if (error) return <ErrorView message={error} onRetry={reload} />;

  const log = async (kind) => {
    setBusyKind(kind);
    try { await recordAdl({ resident_id: residentId, kind }); await reload(); }
    finally { setBusyKind(null); }
  };

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: spacing.xl }}>
      <SectionCard title="Quick log">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          {ADL_KINDS.map((kind) => (
            <Pressable key={kind} onPress={() => log(kind)} disabled={busyKind !== null}
              style={[styles.tile, busyKind === kind && { opacity: 0.5 }]}>
              <Ionicons name={ICONS[kind]} size={26} color={colors.primary} />
              <Text style={styles.tileText}>{kind}</Text>
              <Chip label={`today: ${data.summary[kind] ?? 0}`} tone="primary" />
            </Pressable>
          ))}
        </View>
      </SectionCard>

      <SectionCard title="Last 7 days">
        {data.events.length === 0 && <Text style={type.caption}>No ADL events recorded.</Text>}
        {data.events.slice(0, 40).map((e) => (
          <View key={e.id} style={styles.row}>
            <Ionicons name={ICONS[e.kind]} size={18} color={colors.textMuted} style={{ marginRight: spacing.sm }} />
            <Text style={[type.body, { flex: 1, textTransform: 'capitalize' }]}>
              {e.kind}
              {e.props?.meal ? ` (${e.props.meal}, ${e.props.intake_pct}% intake)` : ''}
              {e.props?.assist ? ` (${e.props.assist})` : ''}
            </Text>
            <Text style={type.caption}>{fmtDateTime(e.occurred_at)}</Text>
          </View>
        ))}
      </SectionCard>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  tile: { width: '30%', alignItems: 'center', padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.bg },
  tileText: { ...type.caption, textTransform: 'capitalize', marginVertical: 4, fontWeight: '600' },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
});
