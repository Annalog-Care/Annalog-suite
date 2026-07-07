// Health-note timeline (append-only) + document pointers.
import { useState } from 'react';
import { ScrollView, Text, TextInput, View, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { getNotes, addNote, getDocuments } from '../../../api/client';
import { useApi } from '../../../hooks/useApi';
import { LoadingView, ErrorView, SectionCard, PrimaryButton, fmtDateTime } from '../../../components/ui';
import { colors, spacing, radius, type } from '../../../theme';

export default function NotesSection({ residentId }) {
  const [body, setBody] = useState('');
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const { data, loading, error, reload } = useApi(async () => ({
    notes: await getNotes(residentId),
    docs: await getDocuments(residentId),
  }), [residentId]);
  if (loading) return <LoadingView />;
  if (error) return <ErrorView message={error} onRetry={reload} />;

  const notes = data.notes.filter((n) => n.body.toLowerCase().includes(q.toLowerCase()));

  const save = async () => {
    setBusy(true);
    try { await addNote(residentId, body.trim()); setBody(''); await reload(); }
    finally { setBusy(false); }
  };

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: spacing.xl }}>
      <SectionCard title="Add a note">
        <TextInput
          style={[styles.input, styles.multi]} multiline placeholder="What happened? Notes are permanent once saved."
          placeholderTextColor={colors.textMuted} value={body} onChangeText={setBody}
        />
        <PrimaryButton title={busy ? '…' : 'Save note'} onPress={save} disabled={!body.trim() || busy} />
      </SectionCard>

      <SectionCard title={`Notes (${data.notes.length})`}>
        <TextInput
          style={styles.input} placeholder="Search notes…" placeholderTextColor={colors.textMuted}
          value={q} onChangeText={setQ}
        />
        {notes.map((n) => (
          <View key={n.id} style={styles.note}>
            <Text style={type.body}>{n.body}</Text>
            <Text style={type.caption}>{fmtDateTime(n.occurred_at)}</Text>
          </View>
        ))}
      </SectionCard>

      <SectionCard title="Documents">
        {data.docs.length === 0 && <Text style={type.caption}>No documents on file.</Text>}
        {data.docs.map((d) => (
          <View key={d.id} style={styles.docRow}>
            <Ionicons name="document-attach-outline" size={20} color={colors.primary} style={{ marginRight: spacing.sm }} />
            <View style={{ flex: 1 }}>
              <Text style={[type.body, { fontWeight: '600' }]}>{d.title}</Text>
              <Text style={type.caption}>{d.doc_type.replace('_', ' ')} · {d.mime} · stored externally</Text>
            </View>
          </View>
        ))}
      </SectionCard>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.sm, backgroundColor: colors.bg, color: colors.text, marginBottom: spacing.sm },
  multi: { minHeight: 70, textAlignVertical: 'top' },
  note: { paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  docRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.sm },
});
