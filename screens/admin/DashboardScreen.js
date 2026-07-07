// Admin dashboard: live facility pulse.
import { ScrollView, Text, View, StyleSheet, RefreshControl } from 'react-native';
import { getDashboardStats } from '../../api/client';
import { useApi } from '../../hooks/useApi';
import { Screen, LoadingView, ErrorView, SectionCard, Chip, Avatar, fmtTime } from '../../components/ui';
import { colors, spacing, radius, type } from '../../theme';

const LOC_TONE = { inside: 'success', outside: 'warning', outside_override: 'warning', unverified: 'default' };

function Stat({ value, label, tone }) {
  return (
    <View style={[styles.stat, tone === 'danger' && { borderColor: colors.danger }]}>
      <Text style={[styles.statValue, tone === 'danger' && { color: colors.danger }]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

export default function DashboardScreen() {
  const { data, loading, error, reload } = useApi(getDashboardStats, []);
  if (loading) return <LoadingView />;
  if (error) return <ErrorView message={error} onRetry={reload} />;
  return (
    <Screen>
      <ScrollView refreshControl={<RefreshControl refreshing={false} onRefresh={reload} />} contentContainerStyle={{ paddingBottom: spacing.xl }}>
        <View style={styles.grid}>
          <Stat value={`${data.census.occupied}/${data.census.capacity}`} label="Census" />
          <Stat value={data.overdueMeds} label="Overdue meds" tone={data.overdueMeds ? 'danger' : undefined} />
          <Stat value={data.unackedEscalations} label="Unacked escalations" tone={data.unackedEscalations ? 'danger' : undefined} />
          <Stat value={data.incidentsOpen} label="Incidents open" tone={data.incidentsOpen ? 'danger' : undefined} />
          <Stat value={data.workOrdersOpen} label="Work orders" />
          <Stat value={data.pipelineActive} label="Admissions pending" />
        </View>

        <SectionCard title="On shift now">
          {data.onShift.length === 0 && <Text style={type.caption}>Nobody scheduled right now.</Text>}
          {data.onShift.map(({ staff, shift, clockedIn, locationStatus }) => (
            <View key={shift.id} style={styles.staffRow}>
              <Avatar name={`${staff.given_name} ${staff.family_name}`} color={staff.photo_color} size={40} />
              <View style={{ flex: 1, marginLeft: spacing.sm }}>
                <Text style={[type.body, { fontWeight: '600' }]}>{staff.given_name} {staff.family_name}</Text>
                <Text style={type.caption}>until {fmtTime(shift.ends_at)}</Text>
              </View>
              <Chip label={clockedIn ? 'clocked in' : 'not clocked in'} tone={clockedIn ? 'success' : 'danger'} />
              <Chip label={locationStatus.replace('_', ' ')} tone={LOC_TONE[locationStatus] ?? 'default'} />
            </View>
          ))}
        </SectionCard>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: spacing.md, paddingTop: spacing.md, gap: spacing.sm },
  stat: { width: '31%', backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, alignItems: 'center', paddingVertical: spacing.md },
  statValue: { fontSize: 22, fontWeight: '800', color: colors.primary },
  statLabel: { ...type.caption, textAlign: 'center', marginTop: 2 },
  staffRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border, gap: 4 },
});
