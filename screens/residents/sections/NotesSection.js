// Progress notes (narrative + SOAP, append-only) + document pointers.
import { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { getNotes, addNote, addSoapNote, getDocuments } from '../../../api/client';
import { useApi } from '../../../hooks/useApi';
import { LoadingView, ErrorView, SectionCard, Chip, PrimaryButton, fmtDateTime } from '../../../components/ui';
import { colors, spacing, radius, type } from '../../../theme';

const SOAP_FIELDS = [
  ['subjective', 'S — Subjective', 'What the resident says / reports'],
  ['objective', 'O — Objective', 'What you observed, measured, saw'],
  ['assessment', 'A — Assessment', 'What you think is going on'],
  ['plan', 'P — Plan', 'What happens next / follow-up'],
];

export default function NotesSection({ residentId }) {
  const [composer, setComposer] = useState('narrative'); // 'narrative' | 'soap'
  const [body, setBody] = useState('');
  const [soap, setSoap] = useState({ subjective: '', objective: '', assessment: '', plan: '' });
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const { data, loading, error, reload } = useApi(async () => ({
    notes: await getNotes(residentId),
    docs: await getDocuments(residentId),
  }), [residentId]);
  if (loading) return <LoadingView />;
  if (error) return <ErrorView message={error} onRetry={reload} />;

  const notes = data.notes.filter((n) => n.body.toLowerCase().includes(q.toLowerCase()));
  const soapReady = Object.values(soap).some((v) => v.trim());

  const save = async () => {
    setBusy(true);
    try {
      if (composer === 'soap') {
        await addSoapNote(residentId, soap);
        setSoap({ subjective: '', objective: '', assessment: '', plan: '' });
      } else {
        await addNote(residentId, body.trim());
        setBody('');
      }
      await reload();
    } finally { setBusy(false); }
  };

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: spacing.xl }}>
      <SectionCard title="New progress note">
        <View style={styles.toggle}>
          {['narrative', 'soap'].map((m) => (
            <Pressable key={m} onPress={() => setComposer(m)}
              style={[styles.toggleBtn, composer === m && styles.toggleOn]}>
              <Text style={[styles.toggleText, composer === m && { color: '#fff' }]}>
                {m === 'soap' ? 'SOAP' : 'Narrative'}
              </Text>
            </Pressable>
          ))}
        </View>

        {composer === 'narrative' ? (
          <TextInput
            style={[styles.input, styles.multi]} multiline
            placeholder="What happened? Notes are permanent once saved."
            placeholderTextColor={colors.textMuted} value={body} onChangeText={setBody}
          />
        ) : (
          SOAP_FIELDS.map(([key, label, hint]) => (
            <View key={key}>
              <Text style={styles.soapLabel}>{label}</Text>
              <TextInput
                style={[styles.input, styles.multiSm]} multiline placeholder={hint}
                placeholderTextColor={colors.textMuted} value={soap[key]}
                onChangeText={(v) => setSoap({ ...soap, [key]: v })}
              />
            </View>
          ))
        )}
        <PrimaryButton
          title={busy ? '…' : 'Save note'}
          onPress={save}
          disabled={busy || (composer === 'soap' ? !soapReady : !body.trim())}
        />
      </SectionCard>

      <SectionCard title={`Notes (${data.notes.length})`}>
        <TextInput
          style={styles.input} placeholder="Search notes…" placeholderTextColor={colors.textMuted}
          value={q} onChangeText={setQ}
        />
        {notes.map((n) => (
          <View key={n.id} style={styles.note}>
            {n.kind === 'soap' && n.soap ? (
              <View style={{ gap: 2 }}>
                {SOAP_FIELDS.map(([key, label]) => n.soap[key] ? (
                  <Text key={key} style={type.body}>
                    <Text style={styles.soapTag}>{label.slice(0, 1)}</Text> {n.soap[key]}
                  </Text>
                ) : null)}
              </View>
            ) : (
              <Text style={type.body}>{n.body}</Text>
            )}
            <View style={styles.noteMeta}>
              {n.kind === 'soap' && <Chip label="SOAP" tone="primary" />}
              <Text style={type.caption}>{fmtDateTime(n.occurred_at)}</Text>
            </View>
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
  toggle: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md },
  toggleBtn: {
    paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, borderRadius: 999,
    borderWidth: 1, borderColor: colors.primary, backgroundColor: colors.card,
  },
  toggleOn: { backgroundColor: colors.primary },
  toggleText: { color: colors.primaryDark, fontWeight: '700', fontSize: 13 },
  soapLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 0.8, color: colors.textMuted, marginBottom: spacing.xs },
  soapTag: { fontWeight: '800', color: colors.primary },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.sm, backgroundColor: colors.bg, color: colors.text, marginBottom: spacing.sm },
  multi: { minHeight: 70, textAlignVertical: 'top' },
  multiSm: { minHeight: 44, textAlignVertical: 'top' },
  note: { paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  noteMeta: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.xs },
  docRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.sm },
});
