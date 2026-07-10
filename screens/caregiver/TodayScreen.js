// Caregiver home: shift + clock in/out, due meds, reminders, escalations, calendar, alerts.
import { useState } from 'react';
import { ScrollView, Text, View, StyleSheet, RefreshControl } from 'react-native';
import {
  getClockState, clockIn, clockOut, getDueMeds, getReminders, acknowledgeReminder,
  getUnackedEscalations, acknowledge, getCalendarEvents, getAbnormalVitals, getMyShifts,
  get24hReport,
} from '../../api/client';
import { useApi } from '../../hooks/useApi';
import { useSession } from '../../contexts/SessionContext';
import { Screen, LoadingView, ErrorView, SectionCard, Chip, PrimaryButton, fmtTime, fmtDateTime } from '../../components/ui';
import { colors, spacing, type } from '../../theme';
import { todayISO } from '../../data/dates';
import TrackWhereAmI from '../../components/TrackWhereAmI';

async function loadToday() {
  const [clock, due, reminders, escalations, events, abnormal, shifts, report] = await Promise.all([
    getClockState(), getDueMeds(), getReminders(), getUnackedEscalations(),
    getCalendarEvents({ date: todayISO() }), getAbnormalVitals(), getMyShifts(),
    get24hReport(),
  ]);
  return { clock, due, reminders, escalations, events, abnormal, shifts, report };
}

export default function TodayScreen() {
  const { session } = useSession();
  const { data, loading, error, reload } = useApi(loadToday, []);
  const [busy, setBusy] = useState(false);

  if (loading) return <LoadingView />;
  if (error) return <ErrorView message={error} onRetry={reload} />;

  const { clock, due, reminders, escalations, events, abnormal, shifts, report } = data;
  const currentShift = shifts.upcoming.find((s) => s.starts_at <= new Date().toISOString());
  const pendingReminders = reminders.filter((r) => ['pending', 'dispatched'].includes(r.status));

  const toggleClock = async () => {
    setBusy(true);
    try { await (clock.clockedIn ? clockOut() : clockIn()); await reload(); }
    finally { setBusy(false); }
  };

  return (
    <Screen>
      <ScrollView refreshControl={<RefreshControl refreshing={false} onRefresh={reload} />} contentContainerStyle={{ paddingBottom: spacing.xl }}>
        <TrackWhereAmI />
        <SectionCard title={`Aloha, ${session.caregiver.given_name}`}>
          <Text style={type.caption}>
            {currentShift
              ? `On shift until ${fmtTime(currentShift.ends_at)}`
              : shifts.upcoming[0] ? `Next shift ${fmtDateTime(shifts.upcoming[0].starts_at)}` : 'No upcoming shift'}
            {'  ·  '}location {session.location_status}
          </Text>
          <PrimaryButton
            title={busy ? '…' : clock.clockedIn ? 'Clock out' : 'Clock in'}
            tone={clock.clockedIn ? 'warning' : 'success'}
            onPress={toggleClock} disabled={busy}
          />
          {clock.lastEvent && (
            <Text style={[type.caption, { marginTop: spacing.sm }]}>
              Last: clock {clock.lastEvent.event_type} {fmtDateTime(clock.lastEvent.occurred_at)} ({clock.lastEvent.geofence_status})
            </Text>
          )}
        </SectionCard>

        {escalations.length > 0 && (
          <SectionCard title="⚠ Escalations needing acknowledgment">
            {escalations.map(({ message, sender }) => (
              <View key={message.id} style={styles.item}>
                <Text style={type.body}>{message.body}</Text>
                <Text style={type.caption}>{sender?.given_name} {sender?.family_name} · {fmtDateTime(message.created_at)}</Text>
                <PrimaryButton title="Acknowledge" tone="danger" onPress={async () => { await acknowledge(message.id); reload(); }} />
              </View>
            ))}
          </SectionCard>
        )}

        <SectionCard title={`Med passes (${due.length})`}>
          {due.length === 0 && <Text style={type.caption}>Nothing due right now. 🎉</Text>}
          {due.map((d) => (
            <View key={`${d.order.id}-${d.dueTime}`} style={styles.item}>
              <View style={styles.itemRow}>
                <Text style={[type.body, { fontWeight: '600', flex: 1 }]}>
                  {d.resident.given_name} {d.resident.family_name} — {d.order.display}
                </Text>
                <Chip label={d.overdue ? 'OVERDUE' : fmtTime(d.dueTime)} tone={d.overdue ? 'danger' : 'primary'} />
              </View>
              <Text style={type.caption}>{d.order.dose} · {d.order.route} · record in Residents → Medications</Text>
            </View>
          ))}
        </SectionCard>

        {abnormal.length > 0 && (
          <SectionCard title="Abnormal vitals (24 h)">
            {abnormal.slice(0, 5).map(({ obs, resident, type: t }) => (
              <View key={obs.id} style={styles.itemRow}>
                <Text style={[type.body, { flex: 1 }]}>{resident.given_name} {resident.family_name} — {t.label}</Text>
                <Chip label={`${obs.value_numeric} ${obs.unit}`} tone="danger" />
              </View>
            ))}
          </SectionCard>
        )}

        <SectionCard title={`Tasks & reminders (${pendingReminders.length})`}>
          {pendingReminders.length === 0 && <Text style={type.caption}>All caught up.</Text>}
          {pendingReminders.map((r) => (
            <View key={r.id} style={styles.item}>
              <View style={styles.itemRow}>
                <Text style={[type.body, { flex: 1 }]}>{r.body}</Text>
                <Chip label={fmtTime(r.due_at)} tone="warning" />
              </View>
              <PrimaryButton title="Done" tone="success" onPress={async () => { await acknowledgeReminder(r.id); reload(); }} />
            </View>
          ))}
        </SectionCard>

        <SectionCard title={`24-hour report (${report.length})`}>
          {report.length === 0 && <Text style={type.caption}>No notes in the last 24 hours.</Text>}
          {report.slice(0, 8).map((n) => (
            <View key={n.id} style={styles.item}>
              <View style={styles.itemRow}>
                <Text style={[type.body, { fontWeight: '600', flex: 1 }]}>
                  {n.resident ? `${n.resident.given_name} ${n.resident.family_name}` : 'Facility'}
                </Text>
                {n.kind === 'soap' && <Chip label="SOAP" tone="primary" />}
                <Text style={type.caption}>{fmtTime(n.occurred_at)}</Text>
              </View>
              <Text style={type.caption} numberOfLines={2}>{n.body}</Text>
            </View>
          ))}
        </SectionCard>

        <SectionCard title="Today's calendar">
          {events.length === 0 && <Text style={type.caption}>No events today.</Text>}
          {events.map((e) => (
            <View key={e.id} style={styles.itemRow}>
              <Text style={[type.caption, { width: 70 }]}>{fmtTime(e.starts_at)}</Text>
              <Text style={[type.body, { flex: 1 }]}>{e.title}</Text>
              <Chip label={e.kind.replace('_', ' ')} tone="info" />
            </View>
          ))}
        </SectionCard>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  item: { paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  itemRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4, gap: spacing.sm },
});
