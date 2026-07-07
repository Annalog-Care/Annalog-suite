// eMAR: orders grouped by status, med-pass recording (given/refused/held), history.
import { useState } from 'react';
import { ScrollView, Text, TextInput, View, StyleSheet } from 'react-native';
import { getMedOrders, getAdministrations, recordAdministration } from '../../../api/client';
import { useApi } from '../../../hooks/useApi';
import { LoadingView, ErrorView, SectionCard, Chip, PrimaryButton, fmtDateTime } from '../../../components/ui';
import { colors, spacing, radius, type } from '../../../theme';

const STATUS_TONE = { active: 'success', on_hold: 'warning', stopped: 'default' };
const ADMIN_TONE = { given: 'success', refused: 'danger', held: 'warning' };

function MedPass({ order, onDone }) {
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const record = async (status) => {
    setBusy(true);
    try {
      await recordAdministration({ resident_id: order.resident_id, med_order_id: order.id, status, dose_given: order.dose, note: note || null });
      onDone();
    } finally { setBusy(false); }
  };
  return (
    <View style={styles.pass}>
      <TextInput
        style={styles.noteInput} placeholder="Note (optional)" placeholderTextColor={colors.textMuted}
        value={note} onChangeText={setNote}
      />
      <View style={{ flexDirection: 'row', gap: spacing.sm }}>
        <View style={{ flex: 1 }}><PrimaryButton title="Given" tone="success" disabled={busy} onPress={() => record('given')} /></View>
        <View style={{ flex: 1 }}><PrimaryButton title="Refused" tone="danger" disabled={busy} onPress={() => record('refused')} /></View>
        <View style={{ flex: 1 }}><PrimaryButton title="Held" tone="warning" disabled={busy} onPress={() => record('held')} /></View>
      </View>
    </View>
  );
}

export default function MedsSection({ residentId }) {
  const [openPass, setOpenPass] = useState(null); // order id
  const { data, loading, error, reload } = useApi(async () => ({
    orders: await getMedOrders(residentId),
    history: await getAdministrations(residentId),
  }), [residentId]);
  if (loading) return <LoadingView />;
  if (error) return <ErrorView message={error} onRetry={reload} />;
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: spacing.xl }}>
      <SectionCard title="Medication orders">
        {data.orders.map((o) => (
          <View key={o.id} style={styles.order}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text style={[type.body, { fontWeight: '700', flex: 1 }]}>{o.display}</Text>
              {o.prn && <Chip label="PRN" tone="info" />}
              <Chip label={o.status.replace('_', ' ')} tone={STATUS_TONE[o.status]} />
            </View>
            <Text style={type.caption}>
              {o.dose} · {o.route} · {o.frequency}
              {o.props.schedule.times.length ? ` (${o.props.schedule.times.join(', ')})` : ''}
              {o.ended_on ? ` · ended ${o.ended_on}` : ''}
            </Text>
            {o.status === 'active' && (
              openPass === o.id
                ? <MedPass order={o} onDone={() => { setOpenPass(null); reload(); }} />
                : <PrimaryButton title="Record pass" onPress={() => setOpenPass(o.id)} />
            )}
          </View>
        ))}
      </SectionCard>

      <SectionCard title={`Administration history (${data.history.length})`}>
        {data.history.slice(0, 30).map((a) => {
          const order = data.orders.find((o) => o.id === a.med_order_id);
          return (
            <View key={a.id} style={styles.histRow}>
              <View style={{ flex: 1 }}>
                <Text style={type.body}>{order?.display ?? a.med_order_id}</Text>
                <Text style={type.caption}>{fmtDateTime(a.administered_at)}{a.note ? ` · ${a.note}` : ''}</Text>
              </View>
              <Chip label={a.status} tone={ADMIN_TONE[a.status]} />
            </View>
          );
        })}
      </SectionCard>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  order: { paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  pass: { marginTop: spacing.sm },
  noteInput: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.sm, backgroundColor: colors.bg, color: colors.text, marginBottom: spacing.xs },
  histRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
});
