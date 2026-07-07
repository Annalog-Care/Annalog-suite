// Structured incident reporting + this resident's report history.
import { useState } from 'react';
import { ScrollView, Pressable, Switch, Text, TextInput, View, StyleSheet } from 'react-native';
import { getIncidents, submitIncident, INCIDENT_TYPES, SEVERITIES } from '../../../api/client';
import { useApi } from '../../../hooks/useApi';
import { LoadingView, ErrorView, SectionCard, Chip, PrimaryButton, FormField, fmtDateTime } from '../../../components/ui';
import { colors, spacing, radius, type } from '../../../theme';

const SEV_TONE = { minor: 'default', moderate: 'warning', severe: 'danger', critical: 'danger' };
const STATUS_TONE = { submitted: 'warning', under_review: 'info', closed: 'success' };

function OptionRow({ options, value, onChange }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
      {options.map((o) => (
        <Pressable key={o} onPress={() => onChange(o)}
          style={[styles.opt, value === o && styles.optActive]}>
          <Text style={[styles.optText, value === o && { color: '#fff' }]}>{o.replace('_', ' ')}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const EMPTY = { incident_type: null, severity: null, location: '', description: '', immediate_actions: '', witnesses: '', injuries: '', notifyFamily: false, notifyPhysician: false, notifyState: false };

export default function IncidentsSection({ residentId }) {
  const [form, setForm] = useState(null); // null = closed
  const [busy, setBusy] = useState(false);
  const { data, loading, error, reload } = useApi(() => getIncidents({ residentId }), [residentId]);
  if (loading) return <LoadingView />;
  if (error) return <ErrorView message={error} onRetry={reload} />;

  const set = (patch) => setForm({ ...form, ...patch });
  const valid = form && form.incident_type && form.severity && form.description.trim();

  const submit = async () => {
    setBusy(true);
    try {
      await submitIncident({
        resident_id: residentId,
        incident_type: form.incident_type, severity: form.severity,
        location: form.location.trim() || null,
        description: form.description.trim(),
        immediate_actions: form.immediate_actions.trim() || null,
        witnesses: form.witnesses ? form.witnesses.split(',').map((w) => w.trim()).filter(Boolean) : [],
        injuries: form.injuries ? form.injuries.split(',').map((w) => w.trim()).filter(Boolean) : [],
        notified: { family: form.notifyFamily, physician: form.notifyPhysician, state: form.notifyState },
      });
      setForm(null);
      await reload();
    } finally { setBusy(false); }
  };

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: spacing.xl }}>
      <SectionCard title="Report an incident">
        {!form && <PrimaryButton title="New incident report" tone="danger" onPress={() => setForm({ ...EMPTY })} />}
        {form && (
          <>
            <FormField label="Type *"><OptionRow options={INCIDENT_TYPES} value={form.incident_type} onChange={(v) => set({ incident_type: v })} /></FormField>
            <FormField label="Severity *"><OptionRow options={SEVERITIES} value={form.severity} onChange={(v) => set({ severity: v })} /></FormField>
            <FormField label="Location"><TextInput style={styles.input} value={form.location} onChangeText={(v) => set({ location: v })} placeholder="e.g. Room 104" placeholderTextColor={colors.textMuted} /></FormField>
            <FormField label="What happened? *"><TextInput style={[styles.input, styles.multi]} multiline value={form.description} onChangeText={(v) => set({ description: v })} /></FormField>
            <FormField label="Immediate actions taken"><TextInput style={[styles.input, styles.multi]} multiline value={form.immediate_actions} onChangeText={(v) => set({ immediate_actions: v })} /></FormField>
            <FormField label="Witnesses (comma-separated)"><TextInput style={styles.input} value={form.witnesses} onChangeText={(v) => set({ witnesses: v })} /></FormField>
            <FormField label="Injuries (comma-separated)"><TextInput style={styles.input} value={form.injuries} onChangeText={(v) => set({ injuries: v })} /></FormField>
            <FormField label="Notified">
              <View style={styles.switchRow}><Text style={type.body}>Family</Text><Switch value={form.notifyFamily} onValueChange={(v) => set({ notifyFamily: v })} /></View>
              <View style={styles.switchRow}><Text style={type.body}>Physician</Text><Switch value={form.notifyPhysician} onValueChange={(v) => set({ notifyPhysician: v })} /></View>
              <View style={styles.switchRow}><Text style={type.body}>State agency</Text><Switch value={form.notifyState} onValueChange={(v) => set({ notifyState: v })} /></View>
            </FormField>
            <PrimaryButton title={busy ? '…' : 'Submit report'} tone="danger" onPress={submit} disabled={!valid || busy} />
            <PrimaryButton title="Cancel" onPress={() => setForm(null)} />
          </>
        )}
      </SectionCard>

      <SectionCard title="Report history">
        {data.length === 0 && <Text style={type.caption}>No incidents on file.</Text>}
        {data.map((i) => (
          <View key={i.id} style={styles.report}>
            <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
              <Text style={[type.body, { fontWeight: '700', flex: 1, textTransform: 'capitalize' }]}>{i.incident_type.replace('_', ' ')}</Text>
              <Chip label={i.severity} tone={SEV_TONE[i.severity]} />
              <Chip label={i.status.replace('_', ' ')} tone={STATUS_TONE[i.status]} />
            </View>
            <Text style={type.caption}>{fmtDateTime(i.occurred_at)}{i.location ? ` · ${i.location}` : ''}</Text>
            <Text style={[type.body, { marginTop: 4 }]}>{i.description}</Text>
            {i.review_notes ? <Text style={[type.caption, { marginTop: 4 }]}>Review: {i.review_notes}</Text> : null}
          </View>
        ))}
      </SectionCard>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  opt: { paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.bg },
  optActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  optText: { fontSize: 13, color: colors.text, textTransform: 'capitalize' },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.sm, backgroundColor: colors.bg, color: colors.text },
  multi: { minHeight: 70, textAlignVertical: 'top' },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 4 },
  report: { paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
});
