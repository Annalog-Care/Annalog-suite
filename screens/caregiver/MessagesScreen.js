// Inbox with threads, escalation acks, compose (direct/broadcast), reminders.
import { useState } from 'react';
import { ScrollView, Pressable, Text, TextInput, View, StyleSheet, RefreshControl } from 'react-native';
import { getInbox, getThread, sendMessage, acknowledge, getReminders, acknowledgeReminder, listRosterStaff } from '../../api/client';
import { useApi } from '../../hooks/useApi';
import { useSession } from '../../contexts/SessionContext';
import { Screen, LoadingView, ErrorView, SectionCard, Chip, Avatar, PrimaryButton, fmtDateTime } from '../../components/ui';
import { colors, spacing, radius, type } from '../../theme';

const TYPE_TONE = { direct: 'primary', broadcast: 'info', escalation: 'danger', reminder: 'warning' };

function Thread({ rootId, staff, onBack, onChanged }) {
  const { session } = useSession();
  const [reply, setReply] = useState('');
  const { data, loading, error, reload } = useApi(() => getThread(rootId), [rootId]);
  if (loading) return <LoadingView />;
  if (error) return <ErrorView message={error} onRetry={reload} />;
  const root = data[0];
  const send = async () => {
    const others = [...new Set(data.map((m) => m.sender_id))].filter((id) => id !== session.caregiver.id);
    await sendMessage({ type: 'direct', body: reply.trim(), recipient_ids: others.length ? others : [root.sender_id], parent_id: root.id });
    setReply(''); await reload(); onChanged();
  };
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: spacing.xl }}>
      <SectionCard
        title={root.type === 'escalation' ? '⚠ Escalation' : root.type === 'broadcast' ? 'Broadcast' : 'Conversation'}
        rightAction={<Pressable onPress={onBack}><Text style={styles.link}>Back</Text></Pressable>}
      >
        {data.map((m) => {
          const sender = staff.find((s) => s.id === m.sender_id);
          const mine = m.sender_id === session.caregiver.id;
          return (
            <View key={m.id} style={[styles.bubbleRow, mine && { flexDirection: 'row-reverse' }]}>
              {sender && <Avatar name={`${sender.given_name} ${sender.family_name}`} color={sender.photo_color} size={32} />}
              <View style={[styles.bubble, mine && styles.bubbleMine]}>
                <Text style={[type.body, mine && { color: '#fff' }]}>{m.body}</Text>
                <Text style={[type.caption, mine && { color: '#D9EDF2' }]}>{fmtDateTime(m.created_at)}</Text>
              </View>
            </View>
          );
        })}
        {root.type === 'escalation' && (
          <PrimaryButton title="Acknowledge escalation" tone="danger" onPress={async () => { await acknowledge(root.id); onChanged(); onBack(); }} />
        )}
        <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm }}>
          <TextInput style={[styles.input, { flex: 1 }]} placeholder="Reply…" placeholderTextColor={colors.textMuted} value={reply} onChangeText={setReply} />
          <PrimaryButton title="Send" onPress={send} disabled={!reply.trim()} />
        </View>
      </SectionCard>
    </ScrollView>
  );
}

function Compose({ staff, onDone, onCancel }) {
  const { session } = useSession();
  const [body, setBody] = useState('');
  const [to, setTo] = useState([]);
  const [broadcast, setBroadcast] = useState(false);
  const others = staff.filter((s) => s.id !== session.caregiver.id);
  const toggle = (id) => setTo(to.includes(id) ? to.filter((x) => x !== id) : [...to, id]);
  const send = async () => {
    await sendMessage({ type: broadcast ? 'broadcast' : 'direct', body: body.trim(), recipient_ids: to });
    onDone();
  };
  return (
    <SectionCard title="New message" rightAction={<Pressable onPress={onCancel}><Text style={styles.link}>Cancel</Text></Pressable>}>
      {session.role === 'admin' && (
        <Pressable onPress={() => setBroadcast(!broadcast)} style={styles.bcRow}>
          <Chip label={broadcast ? 'Broadcast to all staff' : 'Direct message'} tone={broadcast ? 'info' : 'primary'} />
          <Text style={type.caption}>tap to switch</Text>
        </Pressable>
      )}
      {!broadcast && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.sm }}>
          {others.map((s) => (
            <Pressable key={s.id} onPress={() => toggle(s.id)}
              style={[styles.recipient, to.includes(s.id) && styles.recipientActive]}>
              <Text style={[type.caption, to.includes(s.id) && { color: '#fff' }]}>{s.given_name} {s.family_name}</Text>
            </Pressable>
          ))}
        </View>
      )}
      <TextInput style={[styles.input, { minHeight: 60, textAlignVertical: 'top' }]} multiline placeholder="Message…" placeholderTextColor={colors.textMuted} value={body} onChangeText={setBody} />
      <PrimaryButton title="Send" onPress={send} disabled={!body.trim() || (!broadcast && to.length === 0)} />
    </SectionCard>
  );
}

export default function MessagesScreen() {
  const [view, setView] = useState({ mode: 'inbox' }); // inbox | thread | compose
  const { data, loading, error, reload } = useApi(async () => ({
    inbox: await getInbox(), reminders: await getReminders(), staff: await listRosterStaff(),
  }), []);
  if (loading) return <LoadingView />;
  if (error) return <ErrorView message={error} onRetry={reload} />;
  const { inbox, reminders, staff } = data;
  const pending = reminders.filter((r) => ['pending', 'dispatched'].includes(r.status));

  if (view.mode === 'thread') {
    return <Screen><Thread rootId={view.rootId} staff={staff} onBack={() => setView({ mode: 'inbox' })} onChanged={reload} /></Screen>;
  }

  return (
    <Screen>
      <ScrollView refreshControl={<RefreshControl refreshing={false} onRefresh={reload} />} contentContainerStyle={{ paddingBottom: spacing.xl }}>
        {view.mode === 'compose'
          ? <Compose staff={staff} onDone={() => { setView({ mode: 'inbox' }); reload(); }} onCancel={() => setView({ mode: 'inbox' })} />
          : (
            <SectionCard title="Inbox" rightAction={<Pressable onPress={() => setView({ mode: 'compose' })}><Text style={styles.link}>＋ New</Text></Pressable>}>
              {inbox.length === 0 && <Text style={type.caption}>No messages.</Text>}
              {inbox.map((t) => {
                const sender = staff.find((s) => s.id === t.latest.sender_id);
                return (
                  <Pressable key={t.root.id} style={styles.threadRow} onPress={() => setView({ mode: 'thread', rootId: t.root.id })}>
                    <View style={{ flex: 1 }}>
                      <Text style={[type.body, t.unread && { fontWeight: '700' }]} numberOfLines={1}>{t.latest.body}</Text>
                      <Text style={type.caption}>{sender ? `${sender.given_name} ${sender.family_name}` : ''} · {fmtDateTime(t.latest.created_at)}</Text>
                    </View>
                    {t.needsAck && <Chip label="ACK" tone="danger" />}
                    {t.unread && !t.needsAck && <Chip label="new" tone="primary" />}
                    <Chip label={t.root.type} tone={TYPE_TONE[t.root.type]} />
                  </Pressable>
                );
              })}
            </SectionCard>
          )}

        <SectionCard title={`Reminders (${pending.length})`}>
          {pending.length === 0 && <Text style={type.caption}>Nothing pending.</Text>}
          {pending.map((r) => (
            <View key={r.id} style={styles.threadRow}>
              <View style={{ flex: 1 }}>
                <Text style={type.body}>{r.body}</Text>
                <Text style={type.caption}>due {fmtDateTime(r.due_at)}</Text>
              </View>
              <PrimaryButton title="Done" tone="success" onPress={async () => { await acknowledgeReminder(r.id); reload(); }} />
            </View>
          ))}
        </SectionCard>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  link: { color: colors.primary, fontWeight: '700' },
  threadRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border, gap: spacing.xs },
  bubbleRow: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.xs, marginBottom: spacing.sm },
  bubble: { backgroundColor: colors.bg, borderRadius: radius.lg, padding: spacing.md, maxWidth: '78%' },
  bubbleMine: { backgroundColor: colors.primary },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.sm, backgroundColor: colors.bg, color: colors.text },
  bcRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.sm },
  recipient: { paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.bg },
  recipientActive: { backgroundColor: colors.primary, borderColor: colors.primary },
});
