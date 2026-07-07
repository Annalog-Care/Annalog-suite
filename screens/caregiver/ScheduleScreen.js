// My shifts, the facility calendar for my residents, and clock history.
import { ScrollView, Text, View, StyleSheet, RefreshControl } from 'react-native';
import { getMyShifts, getCalendarEvents, getClockEvents } from '../../api/client';
import { useApi } from '../../hooks/useApi';
import { Screen, LoadingView, ErrorView, SectionCard, Chip, fmtDateTime, fmtTime } from '../../components/ui';
import { colors, spacing, type } from '../../theme';

const SHIFT_TONE = { scheduled: 'info', started: 'primary', completed: 'success', no_show: 'danger', cancelled: 'default' };
const EVENT_TONE = { care_task: 'primary', activity: 'success', visit: 'info', appointment: 'warning' };

async function load() {
  const [shifts, events, clock] = await Promise.all([
    getMyShifts(), getCalendarEvents(), getClockEvents(),
  ]);
  return { shifts, events, clock };
}

export default function ScheduleScreen() {
  const { data, loading, error, reload } = useApi(load, []);
  if (loading) return <LoadingView />;
  if (error) return <ErrorView message={error} onRetry={reload} />;
  const { shifts, events, clock } = data;
  return (
    <Screen>
      <ScrollView refreshControl={<RefreshControl refreshing={false} onRefresh={reload} />} contentContainerStyle={{ paddingBottom: spacing.xl }}>
        <SectionCard title="Upcoming shifts">
          {shifts.upcoming.length === 0 && <Text style={type.caption}>No upcoming shifts.</Text>}
          {shifts.upcoming.slice(0, 10).map((s) => (
            <View key={s.id} style={styles.row}>
              <Text style={[type.body, { flex: 1 }]}>{fmtDateTime(s.starts_at)} – {fmtTime(s.ends_at)}</Text>
              <Chip label={s.status.replace('_', ' ')} tone={SHIFT_TONE[s.status]} />
            </View>
          ))}
        </SectionCard>

        <SectionCard title="Facility calendar (my residents)">
          {events.map((e) => (
            <View key={e.id} style={styles.row}>
              <View style={{ flex: 1 }}>
                <Text style={type.body}>{e.title}</Text>
                <Text style={type.caption}>
                  {fmtDateTime(e.starts_at)}{e.rrule ? ' · repeats' : ''}
                  {e.props?.location ? ` · ${e.props.location}` : ''}
                </Text>
              </View>
              <Chip label={e.kind.replace('_', ' ')} tone={EVENT_TONE[e.kind]} />
            </View>
          ))}
        </SectionCard>

        <SectionCard title="My clock history">
          {clock.slice(0, 14).map((c) => (
            <View key={c.id} style={styles.row}>
              <Text style={[type.body, { width: 44, fontWeight: '700', textTransform: 'uppercase' }]}>{c.event_type}</Text>
              <Text style={[type.caption, { flex: 1 }]}>{fmtDateTime(c.occurred_at)}</Text>
              <Chip label={c.geofence_status ?? 'unverified'}
                tone={c.geofence_status === 'inside' ? 'success' : c.geofence_status === 'outside' ? 'warning' : 'default'} />
            </View>
          ))}
        </SectionCard>

        <SectionCard title="Past shifts">
          {shifts.past.slice(0, 10).map((s) => (
            <View key={s.id} style={styles.row}>
              <Text style={[type.body, { flex: 1 }]}>{fmtDateTime(s.starts_at)} – {fmtTime(s.ends_at)}</Text>
              <Chip label={s.status.replace('_', ' ')} tone={SHIFT_TONE[s.status]} />
            </View>
          ))}
        </SectionCard>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border, gap: spacing.sm },
});
