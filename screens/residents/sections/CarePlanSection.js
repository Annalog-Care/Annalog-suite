// Care plan: focus, interventions, goals with tappable status updates.
import { ScrollView, Pressable, Text, View, StyleSheet } from 'react-native';
import { getCarePlan, updateGoalStatus, GOAL_STATUSES } from '../../../api/client';
import { useApi } from '../../../hooks/useApi';
import { LoadingView, ErrorView, EmptyView, SectionCard, Chip, fmtDate } from '../../../components/ui';
import { colors, spacing, type } from '../../../theme';

const GOAL_TONE = { proposed: 'default', in_progress: 'info', achieved: 'success', abandoned: 'warning' };

export default function CarePlanSection({ residentId }) {
  const { data, loading, error, reload } = useApi(() => getCarePlan(residentId), [residentId]);
  if (loading) return <LoadingView />;
  if (error) return <ErrorView message={error} onRetry={reload} />;
  if (!data) return <EmptyView icon="clipboard-outline" title="No care plan yet" />;

  const cycleStatus = async (goal) => {
    const next = GOAL_STATUSES[(GOAL_STATUSES.indexOf(goal.status) + 1) % GOAL_STATUSES.length];
    await updateGoalStatus(goal.id, next);
    reload();
  };

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: spacing.xl }}>
      <SectionCard title={data.plan.title}>
        <Text style={[type.caption, { marginBottom: spacing.sm }]}>Updated {fmtDate(data.plan.updated_at)}</Text>
        {data.plan.content.interventions.map((iv, i) => (
          <Text key={i} style={[type.body, { marginBottom: 4 }]}>• {iv}</Text>
        ))}
      </SectionCard>
      <SectionCard title="Goals (tap status to update)">
        {data.goals.map((g) => (
          <View key={g.id} style={styles.goal}>
            <Text style={[type.body, { flex: 1 }]}>{g.goal}</Text>
            <View style={{ alignItems: 'flex-end' }}>
              <Pressable onPress={() => cycleStatus(g)}>
                <Chip label={g.status.replace('_', ' ')} tone={GOAL_TONE[g.status]} />
              </Pressable>
              <Text style={type.caption}>target {fmtDate(g.target_date)}</Text>
            </View>
          </View>
        ))}
      </SectionCard>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  goal: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border, gap: spacing.sm },
});
