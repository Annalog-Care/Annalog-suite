// Compliance reports: incident queue + eMAR exceptions, vitals, ADLs, attendance,
// family activity. Date-range presets, share-sheet export.
import { useState } from 'react';
import { ScrollView, Pressable, Share, Text, TextInput, View, StyleSheet } from 'react-native';
import {
  getIncidents, reviewIncident, emarExceptions, vitalsOutOfRange,
  adlCompletion, attendance, familyActivity, exportText,
} from '../../api/client';
import { useApi } from '../../hooks/useApi';
import { Screen, LoadingView, ErrorView, SectionCard, Chip, PrimaryButton, fmtDateTime } from '../../components/ui';
import { colors, spacing, radius, type } from '../../theme';

const RANGES = [['7 days', 7], ['30 days', 30], ['90 days', 90]];
const SEV_TONE = { minor: 'default', moderate: 'warning', severe: 'danger', critical: 'danger' };
const STATUS_TONE = { submitted: 'warning', under_review: 'info', closed: 'success' };
const EXC_TONE = { refused: 'danger', held: 'warning', missed: 'danger' };

function IncidentQueue({ range }) {
  const [notes, setNotes] = useState({});
  const { data, loading, error, reload } = useApi(() => getIncidents(), []);
  if (loading) return <LoadingView />;
  if (error) return <ErrorView message={error} onRetry={reload} />;
  const open = data.filter((i) => i.status !== 'closed');
  const act = async (i, status) => {
    await reviewIncident(i.id, { status, review_notes: notes[i.id] ?? i.review_notes });
    reload();
  };
  return (
    <SectionCard title={`Incident review queue (${open.length} open)`}>
      {open.length === 0 && <Text style={type.caption}>Queue is clear.</Text>}
      {open.map((i) => (
        <View key={i.id} style={styles.block}>
          <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
            <Text style={[type.body, { fontWeight: '700', flex: 1, textTransform: 'capitalize' }]}>{i.incident_type.replace('_', ' ')}</Text>
            <Chip label={i.severity} tone={SEV_TONE[i.severity]} />
            <Chip label={i.status.replace('_', ' ')} tone={STATUS_TONE[i.status]} />
          </View>
          <Text style={type.caption}>{fmtDateTime(i.occurred_at)}{i.location ? ` · ${i.location}` : ''}</Text>
          <Text style={type.body}>{i.description}</Text>
          <TextInput style={styles.input} placeholder="Review notes…" placeholderTextColor={colors.textMuted}
            value={notes[i.id] ?? ''} onChangeText={(v) => setNotes({ ...notes, [i.id]: v })} />
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            {i.status === 'submitted' && <View style={{ flex: 1 }}><PrimaryButton title="Start review" onPress={() => act(i, 'under_review')} /></View>}
            <View style={{ flex: 1 }}><PrimaryButton title="Close" tone="success" onPress={() => act(i, 'closed')} /></View>
          </View>
        </View>
      ))}
    </SectionCard>
  );
}

function ListReport({ title, rows, render }) {
  return (
    <SectionCard title={`${title} (${Array.isArray(rows) ? rows.length : '—'})`}
      rightAction={<Pressable onPress={() => Share.share({ message: exportText(title, rows) })}><Text style={styles.link}>Share</Text></Pressable>}>
      {Array.isArray(rows) && rows.length === 0 && <Text style={type.caption}>Nothing in range.</Text>}
      {render(rows)}
    </SectionCard>
  );
}

const REPORTS = {
  incidents: { label: 'Incidents' },
  emar: { label: 'eMAR exceptions' },
  vitals: { label: 'Vitals out of range' },
  adls: { label: 'ADL completion' },
  attendance: { label: 'Attendance' },
  family: { label: 'Family activity' },
};

function ReportBody({ report, range }) {
  const from = new Date(Date.now() - range * 86400000).toISOString();
  const { data, loading, error, reload } = useApi(async () => {
    if (report === 'emar') return emarExceptions({ from });
    if (report === 'vitals') return vitalsOutOfRange({ from });
    if (report === 'adls') return adlCompletion({ from });
    if (report === 'attendance') return attendance({ from });
    if (report === 'family') return familyActivity({ from });
    return null;
  }, [report, range]);
  if (report === 'incidents') return <IncidentQueue range={range} />;
  if (loading) return <LoadingView />;
  if (error) return <ErrorView message={error} onRetry={reload} />;

  if (report === 'emar') {
    return <ListReport title="eMAR exceptions" rows={data} render={(rows) => rows.slice(0, 50).map((r, i) => (
      <View key={i} style={styles.row}>
        <View style={{ flex: 1 }}>
          <Text style={type.body}>{r.resident} — {r.med}</Text>
          <Text style={type.caption}>{fmtDateTime(r.at)}{r.note ? ` · ${r.note}` : ''}</Text>
        </View>
        <Chip label={r.kind} tone={EXC_TONE[r.kind]} />
      </View>
    ))} />;
  }
  if (report === 'vitals') {
    return <ListReport title="Vitals out of range" rows={data} render={(rows) => rows.slice(0, 50).map((r, i) => (
      <View key={i} style={styles.row}>
        <View style={{ flex: 1 }}>
          <Text style={type.body}>{r.resident} — {r.type}</Text>
          <Text style={type.caption}>{fmtDateTime(r.at)}</Text>
        </View>
        <Chip label={r.value} tone="danger" />
      </View>
    ))} />;
  }
  if (report === 'adls') {
    return <ListReport title="ADL completion" rows={data} render={(rows) => rows.map((r, i) => (
      <View key={i} style={styles.row}>
        <Text style={[type.body, { flex: 1 }]}>{r.resident}</Text>
        <Text style={type.caption}>🚻{r.toileting} 🚿{r.shower} 🍽{r.feeding} 🚶{r.mobility} · total {r.total}</Text>
      </View>
    ))} />;
  }
  if (report === 'attendance') {
    return <ListReport title="Attendance" rows={data} render={(d) => (
      <View>
        <Text style={type.body}>Shifts scheduled: {d.scheduled} · completed: {d.completed}</Text>
        <Text style={type.body}>Override logins: {d.overrideLogins} · unverified sessions: {d.unverifiedSessions}</Text>
        <Text style={[type.body, { fontWeight: '700', marginTop: spacing.sm }]}>No-shows ({d.noShows.length})</Text>
        {d.noShows.map((n, i) => <Text key={i} style={type.caption}>{n.caregiver} — {fmtDateTime(n.at)}</Text>)}
        <Text style={[type.body, { fontWeight: '700', marginTop: spacing.sm }]}>Off-fence clock events ({d.offFenceClockEvents.length})</Text>
        {d.offFenceClockEvents.slice(0, 10).map((n, i) => <Text key={i} style={type.caption}>{n.caregiver} — {fmtDateTime(n.at)}</Text>)}
      </View>
    )} />;
  }
  return <ListReport title="Family activity" rows={data} render={(rows) => rows.slice(0, 30).map((r, i) => (
    <View key={i} style={styles.block}>
      <Text style={type.body}>{r.body}</Text>
      <Text style={type.caption}>{r.resident} · by {r.author} · {fmtDateTime(r.at)}</Text>
    </View>
  ))} />;
}

export default function ReportsScreen() {
  const [report, setReport] = useState('incidents');
  const [range, setRange] = useState(30);
  return (
    <Screen>
      <ScrollView contentContainerStyle={{ paddingBottom: spacing.xl }}>
        <View style={styles.pickerWrap}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
            {Object.entries(REPORTS).map(([key, r]) => (
              <Pressable key={key} onPress={() => setReport(key)} style={[styles.opt, report === key && styles.optActive]}>
                <Text style={[type.caption, { fontWeight: '600' }, report === key && { color: '#fff' }]}>{r.label}</Text>
              </Pressable>
            ))}
          </View>
          <View style={{ flexDirection: 'row', gap: spacing.xs, marginTop: spacing.sm }}>
            {RANGES.map(([label, days]) => (
              <Pressable key={days} onPress={() => setRange(days)} style={[styles.opt, range === days && styles.optActive]}>
                <Text style={[type.caption, range === days && { color: '#fff' }]}>{label}</Text>
              </Pressable>
            ))}
          </View>
        </View>
        <ReportBody report={report} range={range} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  pickerWrap: { padding: spacing.lg, paddingBottom: 0 },
  opt: { paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  optActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  link: { color: colors.primary, fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border, gap: spacing.sm },
  block: { paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.sm, backgroundColor: colors.bg, color: colors.text, marginVertical: spacing.xs },
});
