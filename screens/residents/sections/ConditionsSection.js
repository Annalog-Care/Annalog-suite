import { ScrollView, Text, View } from 'react-native';
import { getConditions, getAllergies, getImmunizations } from '../../../api/client';
import { useApi } from '../../../hooks/useApi';
import { LoadingView, ErrorView, SectionCard, Chip, fmtDate } from '../../../components/ui';
import { spacing, type } from '../../../theme';

const SEV_TONE = { severe: 'danger', moderate: 'warning', mild: 'default' };
const STATUS_TONE = { active: 'info', remission: 'success', resolved: 'default' };

export default function ConditionsSection({ residentId }) {
  const { data, loading, error, reload } = useApi(async () => ({
    conditions: await getConditions(residentId),
    allergies: await getAllergies(residentId),
    immunizations: await getImmunizations(residentId),
  }), [residentId]);
  if (loading) return <LoadingView />;
  if (error) return <ErrorView message={error} onRetry={reload} />;
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: spacing.xl }}>
      <SectionCard title="Allergies">
        {data.allergies.length === 0 && <Text style={type.caption}>No known allergies.</Text>}
        {data.allergies.map((a) => (
          <View key={a.id} style={{ marginBottom: spacing.sm }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text style={[type.body, { fontWeight: '700' }]}>{a.substance}</Text>
              <Chip label={a.severity} tone={SEV_TONE[a.severity]} />
              <Chip label={a.category} />
              {!a.active && <Chip label="inactive" />}
            </View>
            <Text style={type.caption}>Reaction: {a.reaction}</Text>
          </View>
        ))}
      </SectionCard>

      <SectionCard title="Problem list">
        {data.conditions.map((c) => (
          <View key={c.id} style={{ marginBottom: spacing.sm }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text style={[type.body, { fontWeight: '600', flex: 1 }]}>{c.display}</Text>
              <Chip label={c.clinical_status} tone={STATUS_TONE[c.clinical_status]} />
            </View>
            <Text style={type.caption}>
              {c.code_system.toUpperCase()} {c.code} · onset {fmtDate(c.onset_date)}{c.notes ? ` · ${c.notes}` : ''}
            </Text>
          </View>
        ))}
      </SectionCard>

      <SectionCard title="Immunizations">
        {data.immunizations.map((im) => (
          <View key={im.id} style={{ marginBottom: spacing.sm }}>
            <Text style={[type.body, { fontWeight: '600' }]}>{im.vaccine}</Text>
            <Text style={type.caption}>{fmtDate(im.administered_on)} · lot {im.lot} · {im.site}</Text>
          </View>
        ))}
      </SectionCard>
    </ScrollView>
  );
}
