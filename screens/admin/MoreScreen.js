// More: audit trail, work orders, geofence settings, app settings.
import { useState } from 'react';
import { ScrollView, Pressable, Platform, Alert, Text, TextInput, View, StyleSheet } from 'react-native';
import {
  getAuditLog, getWorkOrders, saveWorkOrder, addMaintenanceNote,
  getGeofence, updateGeofenceRadius, getSettings, updateSettings,
  getStaff, assignWorkOrder, resetStore,
} from '../../api/client';
import { useApi } from '../../hooks/useApi';
import { useSession } from '../../contexts/SessionContext';
import { Screen, LoadingView, ErrorView, SectionCard, Chip, PrimaryButton, FormField, fmtDateTime } from '../../components/ui';
import { colors, spacing, radius, type } from '../../theme';

const WO_TONE = { open: 'danger', in_progress: 'warning', done: 'success' };
const WO_NEXT = { open: 'in_progress', in_progress: 'done' };

function confirm(title, msg, onYes) {
  if (Platform.OS === 'web') { if (window.confirm(`${title}\n${msg}`)) onYes(); }
  else Alert.alert(title, msg, [{ text: 'Cancel' }, { text: 'Yes', onPress: onYes }]);
}

function AuditTrail() {
  const [actor, setActor] = useState('');
  const { data, loading, error, reload } = useApi(() => getAuditLog(), []);
  if (loading) return <LoadingView />;
  if (error) return <ErrorView message={error} onRetry={reload} />;
  const rows = data.filter((r) => !actor || r.actor.includes(actor)).slice(0, 60);
  return (
    <SectionCard title={`Audit trail (${data.length} events)`} rightAction={<Pressable onPress={reload}><Text style={styles.link}>Refresh</Text></Pressable>}>
      <TextInput style={styles.input} placeholder="Filter by actor id (e.g. cg1)…" placeholderTextColor={colors.textMuted} value={actor} onChangeText={setActor} />
      {rows.map((r) => (
        <View key={r.id} style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={type.body}>{r.actor} · {r.action} · {r.entity}</Text>
            <Text style={type.caption}>{fmtDateTime(r.event_time)}{r.subject_resident_id ? ` · resident ${r.subject_resident_id}` : ''}</Text>
          </View>
          <Chip label={r.action} tone={r.action === 'write' ? 'warning' : 'default'} />
        </View>
      ))}
    </SectionCard>
  );
}

function WorkOrders() {
  const [form, setForm] = useState(null);
  const [noteFor, setNoteFor] = useState(null);
  const [note, setNote] = useState('');
  const { data, loading, error, reload } = useApi(async () => ({
    orders: await getWorkOrders(), staff: await getStaff(),
  }), []);
  if (loading) return <LoadingView />;
  if (error) return <ErrorView message={error} onRetry={reload} />;
  return (
    <SectionCard title="Work orders" rightAction={<Pressable onPress={() => setForm(form ? null : { title: '', description: '', priority: 'normal' })}><Text style={styles.link}>{form ? 'Cancel' : '＋ New'}</Text></Pressable>}>
      {form && (
        <View style={styles.block}>
          <FormField label="Title *"><TextInput style={styles.input} value={form.title} onChangeText={(v) => setForm({ ...form, title: v })} /></FormField>
          <FormField label="Description"><TextInput style={[styles.input, { minHeight: 50 }]} multiline value={form.description} onChangeText={(v) => setForm({ ...form, description: v })} /></FormField>
          <View style={{ flexDirection: 'row', gap: spacing.xs, marginBottom: spacing.sm }}>
            {['low', 'normal', 'high'].map((p) => (
              <Pressable key={p} onPress={() => setForm({ ...form, priority: p })} style={[styles.opt, form.priority === p && styles.optActive]}>
                <Text style={[type.caption, form.priority === p && { color: '#fff' }]}>{p}</Text>
              </Pressable>
            ))}
          </View>
          <PrimaryButton title="Create" disabled={!form.title.trim()} onPress={async () => { await saveWorkOrder(form); setForm(null); reload(); }} />
        </View>
      )}
      {data.orders.map((w) => (
        <View key={w.id} style={styles.block}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text style={[type.body, { fontWeight: '700', flex: 1 }]}>{w.title}</Text>
            <Chip label={w.priority} tone={w.priority === 'high' ? 'danger' : 'default'} />
            <Chip label={w.status.replace('_', ' ')} tone={WO_TONE[w.status]} />
          </View>
          <Text style={type.caption}>
            {w.asset ? `${w.asset.name} · ` : ''}opened {fmtDateTime(w.opened_at)}
            {w.assignees.length ? ` · ${w.assignees.map((a) => a.staff?.given_name).join(', ')}` : ''}
          </Text>
          <Text style={type.body}>{w.description}</Text>
          {w.notes.map((n) => <Text key={n.id} style={type.caption}>↳ {n.body} ({fmtDateTime(n.created_at)})</Text>)}
          {noteFor === w.id ? (
            <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs }}>
              <TextInput style={[styles.input, { flex: 1, marginBottom: 0 }]} placeholder="Maintenance note…" placeholderTextColor={colors.textMuted} value={note} onChangeText={setNote} />
              <PrimaryButton title="Add" disabled={!note.trim()} onPress={async () => { await addMaintenanceNote(w.id, note.trim()); setNote(''); setNoteFor(null); reload(); }} />
            </View>
          ) : (
            <View style={{ flexDirection: 'row', gap: spacing.md, marginTop: spacing.xs }}>
              <Pressable onPress={() => setNoteFor(w.id)}><Text style={styles.link}>Add note</Text></Pressable>
              {w.assignees.length === 0 && w.status !== 'done' && (
                <Pressable onPress={async () => { await assignWorkOrder(w.id, data.staff.find((s) => s.role === 'caregiver')?.id ?? data.staff[0].id); reload(); }}>
                  <Text style={styles.link}>Assign</Text>
                </Pressable>
              )}
              {WO_NEXT[w.status] && (
                <Pressable onPress={async () => { await saveWorkOrder({ id: w.id, status: WO_NEXT[w.status] }); reload(); }}>
                  <Text style={styles.link}>Mark {WO_NEXT[w.status].replace('_', ' ')}</Text>
                </Pressable>
              )}
            </View>
          )}
        </View>
      ))}
    </SectionCard>
  );
}

function Settings() {
  const { logout } = useSession();
  const { data, loading, error, reload } = useApi(async () => ({
    fence: await getGeofence(), settings: await getSettings(),
  }), []);
  if (loading) return <LoadingView />;
  if (error) return <ErrorView message={error} onRetry={reload} />;
  const { fence, settings } = data;
  const bump = async (delta) => { await updateGeofenceRadius(Math.max(25, fence.definition.radius_m + delta)); reload(); };
  const bumpTimeout = async (delta) => { await updateSettings({ session_timeout_min: Math.max(1, settings.session_timeout_min + delta) }); reload(); };
  return (
    <>
      <SectionCard title="Geofence">
        <Text style={type.body}>Center: {fence.definition.center.lat.toFixed(4)}, {fence.definition.center.lng.toFixed(4)}</Text>
        <View style={styles.stepRow}>
          <Text style={type.body}>Radius: {fence.definition.radius_m} m</Text>
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            <Pressable style={styles.step} onPress={() => bump(-25)}><Text style={styles.stepText}>−25</Text></Pressable>
            <Pressable style={styles.step} onPress={() => bump(25)}><Text style={styles.stepText}>＋25</Text></Pressable>
          </View>
        </View>
      </SectionCard>
      <SectionCard title="App settings">
        <View style={styles.stepRow}>
          <Text style={type.body}>Session timeout: {settings.session_timeout_min} min</Text>
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            <Pressable style={styles.step} onPress={() => bumpTimeout(-5)}><Text style={styles.stepText}>−5</Text></Pressable>
            <Pressable style={styles.step} onPress={() => bumpTimeout(5)}><Text style={styles.stepText}>＋5</Text></Pressable>
          </View>
        </View>
        <PrimaryButton title="Reset demo data" tone="danger"
          onPress={() => confirm('Reset demo data?', 'All recorded data returns to the seed state and you will be signed out.', async () => { await resetStore(); await logout(); })} />
      </SectionCard>
    </>
  );
}

const TABS = [['workorders', 'Work orders'], ['audit', 'Audit trail'], ['settings', 'Settings']];

export default function MoreScreen() {
  const [tab, setTab] = useState('workorders');
  return (
    <Screen>
      <ScrollView contentContainerStyle={{ paddingBottom: spacing.xl }}>
        <View style={{ flexDirection: 'row', gap: spacing.xs, padding: spacing.lg, paddingBottom: 0 }}>
          {TABS.map(([key, label]) => (
            <Pressable key={key} onPress={() => setTab(key)} style={[styles.opt, tab === key && styles.optActive]}>
              <Text style={[type.caption, { fontWeight: '600' }, tab === key && { color: '#fff' }]}>{label}</Text>
            </Pressable>
          ))}
        </View>
        {tab === 'audit' && <AuditTrail />}
        {tab === 'workorders' && <WorkOrders />}
        {tab === 'settings' && <Settings />}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  link: { color: colors.primary, fontWeight: '700' },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.sm, backgroundColor: colors.bg, color: colors.text, marginBottom: spacing.sm },
  opt: { paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  optActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border, gap: spacing.sm },
  block: { paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  stepRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: spacing.sm },
  step: { backgroundColor: colors.primarySoft, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.xs },
  stepText: { color: colors.primary, fontWeight: '700' },
});
