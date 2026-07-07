// Template-driven assessments: pick a template, answer, auto-scored; history below.
import { useState } from 'react';
import { ScrollView, Pressable, Text, View, StyleSheet } from 'react-native';
import { ASSESSMENT_TEMPLATES, getAssessments, submitAssessment } from '../../../api/client';
import { useApi } from '../../../hooks/useApi';
import { LoadingView, ErrorView, SectionCard, Chip, PrimaryButton, fmtDateTime } from '../../../components/ui';
import { colors, spacing, radius, type } from '../../../theme';

export default function AssessmentsSection({ residentId }) {
  const [activeType, setActiveType] = useState(null);
  const [responses, setResponses] = useState({});
  const [busy, setBusy] = useState(false);
  const { data, loading, error, reload } = useApi(() => getAssessments(residentId), [residentId]);
  if (loading) return <LoadingView />;
  if (error) return <ErrorView message={error} onRetry={reload} />;

  const tpl = activeType ? ASSESSMENT_TEMPLATES[activeType] : null;
  const complete = tpl && tpl.questions.every((q) => responses[q.id]);

  const submit = async () => {
    setBusy(true);
    try {
      await submitAssessment({ resident_id: residentId, assessment_type: activeType, responses });
      setActiveType(null); setResponses({});
      await reload();
    } finally { setBusy(false); }
  };

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: spacing.xl }}>
      <SectionCard title="Start an assessment">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          {Object.entries(ASSESSMENT_TEMPLATES).map(([key, t]) => (
            <Pressable key={key}
              onPress={() => { setActiveType(activeType === key ? null : key); setResponses({}); }}
              style={[styles.tplBtn, activeType === key && styles.tplBtnActive]}>
              <Text style={[styles.tplText, activeType === key && { color: '#fff' }]}>{t.label}</Text>
            </Pressable>
          ))}
        </View>
      </SectionCard>

      {tpl && (
        <SectionCard title={tpl.label}>
          {tpl.questions.map((q) => (
            <View key={q.id} style={{ marginBottom: spacing.md }}>
              <Text style={[type.body, { fontWeight: '600', marginBottom: spacing.xs }]}>{q.text}</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                {q.options.map((o) => (
                  <Pressable key={o.value}
                    onPress={() => setResponses({ ...responses, [q.id]: o.value })}
                    style={[styles.opt, responses[q.id] === o.value && styles.optActive]}>
                    <Text style={[styles.optText, responses[q.id] === o.value && { color: '#fff' }]}>{o.label}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ))}
          <PrimaryButton title={busy ? '…' : 'Submit assessment'} onPress={submit} disabled={!complete || busy} />
        </SectionCard>
      )}

      <SectionCard title="History">
        {data.length === 0 && <Text style={type.caption}>No assessments completed.</Text>}
        {data.map((a) => (
          <View key={a.id} style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={[type.body, { fontWeight: '600' }]}>{ASSESSMENT_TEMPLATES[a.assessment_type]?.label ?? a.assessment_type}</Text>
              <Text style={type.caption}>{fmtDateTime(a.completed_at)}</Text>
            </View>
            <Chip label={`score ${a.score}`} tone={a.score >= 8 ? 'danger' : a.score >= 4 ? 'warning' : 'success'} />
          </View>
        ))}
      </SectionCard>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  tplBtn: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.bg },
  tplBtnActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  tplText: { fontWeight: '600', color: colors.text },
  opt: { paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.bg },
  optActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  optText: { fontSize: 13, color: colors.text },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
});
