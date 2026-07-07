// The resident chart: one screen, ten sections switched by a chip rail.
// Every field of the Annalog schema surfaces in one of these sections.
import { useState } from 'react';
import { ScrollView, Pressable, Text, StyleSheet, View } from 'react-native';
import { Screen } from '../../components/ui';
import { colors, spacing, radius } from '../../theme';
import OverviewSection from './sections/OverviewSection';
import ConditionsSection from './sections/ConditionsSection';
import MedsSection from './sections/MedsSection';
import VitalsSection from './sections/VitalsSection';
import AdlsSection from './sections/AdlsSection';
import CarePlanSection from './sections/CarePlanSection';
import AssessmentsSection from './sections/AssessmentsSection';
import IncidentsSection from './sections/IncidentsSection';
import NotesSection from './sections/NotesSection';
import FamilySection from './sections/FamilySection';

const SECTIONS = [
  { key: 'overview', label: 'Overview', C: OverviewSection },
  { key: 'conditions', label: 'Conditions', C: ConditionsSection },
  { key: 'meds', label: 'Medications', C: MedsSection },
  { key: 'vitals', label: 'Vitals', C: VitalsSection },
  { key: 'adls', label: 'ADLs', C: AdlsSection },
  { key: 'careplan', label: 'Care plan', C: CarePlanSection },
  { key: 'assessments', label: 'Assessments', C: AssessmentsSection },
  { key: 'incidents', label: 'Incidents', C: IncidentsSection },
  { key: 'notes', label: 'Notes & docs', C: NotesSection },
  { key: 'family', label: 'Family log', C: FamilySection },
];

export default function ResidentChartScreen({ route }) {
  const { residentId } = route.params;
  const [active, setActive] = useState('overview');
  const Section = SECTIONS.find((s) => s.key === active).C;
  return (
    <Screen>
      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.rail} contentContainerStyle={{ paddingHorizontal: spacing.md }}>
          {SECTIONS.map((s) => (
            <Pressable key={s.key} onPress={() => setActive(s.key)}
              style={[styles.tab, active === s.key && styles.tabActive]}>
              <Text style={[styles.tabText, active === s.key && styles.tabTextActive]}>{s.label}</Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>
      <Section residentId={residentId} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  rail: { flexGrow: 0, paddingVertical: spacing.sm, backgroundColor: colors.card, borderBottomWidth: 1, borderBottomColor: colors.border },
  tab: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.lg, marginRight: spacing.xs, backgroundColor: colors.bg },
  tabActive: { backgroundColor: colors.primary },
  tabText: { color: colors.textMuted, fontWeight: '600', fontSize: 13 },
  tabTextActive: { color: '#fff' },
});
