// Family engagement log: post updates family can see; internal notes flagged.
import { useState } from 'react';
import { ScrollView, Switch, Text, TextInput, View, StyleSheet } from 'react-native';
import { getFamilyUpdates, postFamilyUpdate, getCalendarEvents } from '../../../api/client';
import { useApi } from '../../../hooks/useApi';
import { LoadingView, ErrorView, SectionCard, Chip, PrimaryButton, fmtDateTime, fmtTime } from '../../../components/ui';
import { colors, spacing, radius, type } from '../../../theme';

export default function FamilySection({ residentId }) {
  const [body, setBody] = useState('');
  const [familyVisible, setFamilyVisible] = useState(true);
  const [busy, setBusy] = useState(false);
  const { data, loading, error, reload } = useApi(async () => ({
    updates: await getFamilyUpdates(residentId),
    visits: (await getCalendarEvents({ residentId })).filter((e) => ['visit', 'appointment'].includes(e.kind)),
  }), [residentId]);
  if (loading) return <LoadingView />;
  if (error) return <ErrorView message={error} onRetry={reload} />;

  const post = async () => {
    setBusy(true);
    try {
      await postFamilyUpdate({ resident_id: residentId, body: body.trim(), visibility: familyVisible ? 'family' : 'internal' });
      setBody(''); await reload();
    } finally { setBusy(false); }
  };

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: spacing.xl }}>
      <SectionCard title="Post an update">
        <TextInput
          style={[styles.input, styles.multi]} multiline placeholder="Share a moment with the family…"
          placeholderTextColor={colors.textMuted} value={body} onChangeText={setBody}
        />
        <View style={styles.switchRow}>
          <Text style={type.body}>Visible to family</Text>
          <Switch value={familyVisible} onValueChange={setFamilyVisible} trackColor={{ true: colors.primary }} />
        </View>
        <PrimaryButton title={busy ? '…' : 'Post update'} onPress={post} disabled={!body.trim() || busy} />
      </SectionCard>

      <SectionCard title="Updates">
        {data.updates.length === 0 && <Text style={type.caption}>No updates yet.</Text>}
        {data.updates.map((u) => (
          <View key={u.id} style={styles.update}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text style={[type.caption, { flex: 1 }]}>{fmtDateTime(u.occurred_at)}</Text>
              <Chip label={u.visibility} tone={u.visibility === 'family' ? 'success' : 'default'} />
            </View>
            <Text style={type.body}>{u.body}</Text>
          </View>
        ))}
      </SectionCard>

      <SectionCard title="Visits & appointments">
        {data.visits.length === 0 && <Text style={type.caption}>Nothing scheduled.</Text>}
        {data.visits.map((v) => (
          <View key={v.id} style={styles.visitRow}>
            <Text style={[type.body, { flex: 1 }]}>{v.title}</Text>
            <Text style={type.caption}>{fmtDateTime(v.starts_at)}–{fmtTime(v.ends_at)}</Text>
          </View>
        ))}
      </SectionCard>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.sm, backgroundColor: colors.bg, color: colors.text, marginBottom: spacing.sm },
  multi: { minHeight: 60, textAlignVertical: 'top' },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.xs },
  update: { paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  visitRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
});
