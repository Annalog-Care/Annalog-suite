// Staff management: directory, detail (shifts/clock/assignments), add/edit, PIN reset.
import { useState } from 'react';
import { ScrollView, Alert, Platform, Pressable, Text, TextInput, View, StyleSheet, RefreshControl } from 'react-native';
import {
  getStaff, saveStaff, getStaffDetail, resetStaffPin,
  assignResident, unassignResident, getResidents, createShift, updateShiftStatus,
} from '../../api/client';
import { useApi } from '../../hooks/useApi';
import { Screen, LoadingView, ErrorView, SectionCard, Chip, Avatar, PrimaryButton, FormField, fmtDateTime, fmtTime } from '../../components/ui';
import { colors, spacing, radius, type } from '../../theme';

const SHIFT_TONE = { scheduled: 'info', completed: 'success', no_show: 'danger', cancelled: 'default', started: 'primary' };

function confirm(title, msg, onYes) {
  if (Platform.OS === 'web') { if (window.confirm(`${title}\n${msg}`)) onYes(); }
  else Alert.alert(title, msg, [{ text: 'Cancel' }, { text: 'Yes', onPress: onYes }]);
}

function StaffForm({ initial, onDone, onCancel }) {
  const [f, setF] = useState(initial ?? { given_name: '', family_name: '', email: '', phone: '', role_title: 'Caregiver', role: 'caregiver', hired_on: new Date().toISOString().slice(0, 10) });
  const set = (k) => (v) => setF({ ...f, [k]: v });
  const input = (k, label, props = {}) => (
    <FormField label={label}>
      <TextInput style={styles.input} value={f[k] ?? ''} onChangeText={set(k)} placeholderTextColor={colors.textMuted} {...props} />
    </FormField>
  );
  return (
    <SectionCard title={initial ? 'Edit staff member' : 'Add staff member'} rightAction={<Pressable onPress={onCancel}><Text style={styles.link}>Cancel</Text></Pressable>}>
      {input('given_name', 'First name *')}
      {input('family_name', 'Last name *')}
      {input('email', 'Email', { keyboardType: 'email-address', autoCapitalize: 'none' })}
      {input('phone', 'Phone', { keyboardType: 'phone-pad' })}
      {input('role_title', 'Role title')}
      {input('hired_on', 'Hired on (YYYY-MM-DD)')}
      <FormField label="Role *">
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          {['caregiver', 'admin'].map((r) => (
            <Pressable key={r} onPress={() => setF({ ...f, role: r })} style={[styles.opt, f.role === r && styles.optActive]}>
              <Text style={[type.caption, f.role === r && { color: '#fff' }]}>{r}</Text>
            </Pressable>
          ))}
        </View>
      </FormField>
      <PrimaryButton title="Save" disabled={!f.given_name.trim() || !f.family_name.trim()}
        onPress={async () => { await saveStaff(f); onDone(); }} />
    </SectionCard>
  );
}

function ShiftCreator({ staffId, onDone }) {
  const [day, setDay] = useState(new Date().toISOString().slice(0, 10));
  const [slot, setSlot] = useState(null);
  const SLOTS = [['Day', '06:00', '14:00'], ['Evening', '14:00', '22:00'], ['Night', '22:00', '06:00']];
  return (
    <View style={{ marginTop: spacing.sm }}>
      <FormField label="Date (YYYY-MM-DD)">
        <TextInput style={styles.input} value={day} onChangeText={setDay} />
      </FormField>
      <View style={{ flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.sm }}>
        {SLOTS.map(([label, s, e]) => (
          <Pressable key={label} onPress={() => setSlot([s, e])} style={[styles.opt, slot?.[0] === s && styles.optActive]}>
            <Text style={[type.caption, slot?.[0] === s && { color: '#fff' }]}>{label} {s}–{e}</Text>
          </Pressable>
        ))}
      </View>
      <PrimaryButton title="Create shift" disabled={!slot || !/^\d{4}-\d{2}-\d{2}$/.test(day)}
        onPress={async () => {
          const endDay = slot[0] === '22:00' ? new Date(new Date(`${day}T12:00:00`).getTime() + 86400000).toISOString().slice(0, 10) : day;
          await createShift({ caregiver_id: staffId, starts_at: new Date(`${day}T${slot[0]}:00`).toISOString(), ends_at: new Date(`${endDay}T${slot[1]}:00`).toISOString() });
          onDone();
        }} />
    </View>
  );
}

function StaffDetail({ staffId, onBack }) {
  const [showAssign, setShowAssign] = useState(false);
  const { data, loading, error, reload } = useApi(async () => ({
    detail: await getStaffDetail(staffId),
    residents: await getResidents({ includeAll: true }),
  }), [staffId]);
  if (loading) return <LoadingView />;
  if (error) return <ErrorView message={error} onRetry={reload} />;
  const { detail, residents } = data;
  const s = detail.staff;
  const assignedIds = new Set(detail.assignments.map((a) => a.resident_id));
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: spacing.xl }}>
      <SectionCard title={`${s.given_name} ${s.family_name}`} rightAction={<Pressable onPress={onBack}><Text style={styles.link}>Back</Text></Pressable>}>
        <Text style={type.caption}>{s.role_title} · {s.email} · {s.phone} · hired {s.hired_on}</Text>
        <PrimaryButton title="Reset PIN" tone="warning"
          onPress={() => confirm('Reset PIN?', `${s.given_name} will set a new PIN at next login.`, async () => { await resetStaffPin(staffId); })} />
      </SectionCard>

      <SectionCard title={`Assigned residents (${detail.assignments.length})`}
        rightAction={<Pressable onPress={() => setShowAssign(!showAssign)}><Text style={styles.link}>{showAssign ? 'Done' : 'Edit'}</Text></Pressable>}>
        {detail.assignments.map((a) => (
          <View key={a.id} style={styles.row}>
            <Text style={[type.body, { flex: 1 }]}>{a.resident?.given_name} {a.resident?.family_name}</Text>
            {showAssign && (
              <Pressable onPress={async () => { await unassignResident(a.id); reload(); }}>
                <Text style={[styles.link, { color: colors.danger }]}>Remove</Text>
              </Pressable>
            )}
          </View>
        ))}
        {showAssign && residents.filter((r) => !assignedIds.has(r.id)).map((r) => (
          <View key={r.id} style={styles.row}>
            <Text style={[type.caption, { flex: 1 }]}>{r.given_name} {r.family_name}</Text>
            <Pressable onPress={async () => { await assignResident(staffId, r.id); reload(); }}>
              <Text style={styles.link}>Assign</Text>
            </Pressable>
          </View>
        ))}
      </SectionCard>

      <SectionCard title="Shifts">
        <ShiftCreator staffId={staffId} onDone={reload} />
        {detail.shifts.slice(0, 12).map((sh) => (
          <View key={sh.id} style={styles.row}>
            <Text style={[type.body, { flex: 1 }]}>{fmtDateTime(sh.starts_at)} – {fmtTime(sh.ends_at)}</Text>
            <Chip label={sh.status.replace('_', ' ')} tone={SHIFT_TONE[sh.status]} />
            {sh.status === 'scheduled' && (
              <Pressable onPress={async () => { await updateShiftStatus(sh.id, 'cancelled'); reload(); }}>
                <Text style={[styles.link, { color: colors.danger }]}>Cancel</Text>
              </Pressable>
            )}
          </View>
        ))}
      </SectionCard>

      <SectionCard title="Clock history">
        {detail.clockEvents.slice(0, 10).map((c) => (
          <View key={c.id} style={styles.row}>
            <Text style={[type.body, { width: 40, fontWeight: '700', textTransform: 'uppercase' }]}>{c.event_type}</Text>
            <Text style={[type.caption, { flex: 1 }]}>{fmtDateTime(c.occurred_at)}</Text>
            <Chip label={c.geofence_status ?? 'unverified'} tone={c.geofence_status === 'inside' ? 'success' : 'warning'} />
          </View>
        ))}
      </SectionCard>
    </ScrollView>
  );
}

export default function StaffScreen() {
  const [view, setView] = useState({ mode: 'list' });
  const { data, loading, error, reload } = useApi(getStaff, []);
  if (loading) return <LoadingView />;
  if (error) return <ErrorView message={error} onRetry={reload} />;

  if (view.mode === 'detail') return <Screen><StaffDetail staffId={view.staffId} onBack={() => { setView({ mode: 'list' }); reload(); }} /></Screen>;

  return (
    <Screen>
      <ScrollView refreshControl={<RefreshControl refreshing={false} onRefresh={reload} />} contentContainerStyle={{ paddingBottom: spacing.xl }}>
        {view.mode === 'form'
          ? <StaffForm initial={view.initial} onDone={() => { setView({ mode: 'list' }); reload(); }} onCancel={() => setView({ mode: 'list' })} />
          : (
            <SectionCard title="Staff directory" rightAction={<Pressable onPress={() => setView({ mode: 'form' })}><Text style={styles.link}>＋ Add</Text></Pressable>}>
              {data.map((s) => (
                <Pressable key={s.id} style={styles.staffRow} onPress={() => setView({ mode: 'detail', staffId: s.id })}>
                  <Avatar name={`${s.given_name} ${s.family_name}`} color={s.photo_color} size={44} />
                  <View style={{ flex: 1, marginLeft: spacing.sm }}>
                    <Text style={[type.body, { fontWeight: '600' }]}>{s.given_name} {s.family_name}</Text>
                    <Text style={type.caption}>{s.role_title}</Text>
                  </View>
                  {s.role === 'admin' && <Chip label="Admin" tone="info" />}
                  {!s.active && <Chip label="inactive" />}
                  <Pressable onPress={() => setView({ mode: 'form', initial: s })}><Text style={styles.link}>Edit</Text></Pressable>
                </Pressable>
              ))}
            </SectionCard>
          )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  link: { color: colors.primary, fontWeight: '700' },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.sm, backgroundColor: colors.bg, color: colors.text },
  opt: { paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.bg },
  optActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border, gap: spacing.sm },
  staffRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border, gap: spacing.xs },
});
