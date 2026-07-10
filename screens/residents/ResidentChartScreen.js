// The resident chart: a safety banner (identity, code status, flags,
// allergies) that never scrolls away, plus ten sections on a chip rail.
import { useState } from 'react';
import { ScrollView, Pressable, Text, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { getChartBanner } from '../../api/client';
import { useApi } from '../../hooks/useApi';
import { Screen } from '../../components/ui';
import { colors, spacing, radius, type } from '../../theme';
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

function age(dob) {
  const d = new Date(dob), now = new Date();
  let a = now.getFullYear() - d.getFullYear();
  if (now.getMonth() < d.getMonth() || (now.getMonth() === d.getMonth() && now.getDate() < d.getDate())) a--;
  return a;
}

function Banner({ residentId }) {
  const { data } = useApi(() => getChartBanner(residentId), [residentId]);
  if (!data) return null;
  const { resident: r, allergies } = data;
  const flag = (t) => r.flags.find((f) => f.flag_type === t);
  const dnr = flag('dnr')?.value === 'yes';
  const dementia = flag('dementia');
  const careLevel = flag('care_level');

  return (
    <View style={styles.banner}>
      <View style={[styles.avatar, { backgroundColor: r.photo_color ?? colors.primary }]}>
        <Text style={styles.avatarText}>{r.given_name[0]}{r.family_name[0]}</Text>
      </View>
      <View style={{ flex: 1, minWidth: 160 }}>
        <Text style={styles.bannerName}>
          {r.given_name} {r.family_name}{r.nickname ? ` “${r.nickname}”` : ''}
        </Text>
        <Text style={type.caption}>
          {age(r.dob)} yrs · {r.sex} · {r.room ? `Room ${r.room}` : 'no room'}
          {r.presence?.status === 'away' ? ' · AWAY' : ''}
        </Text>
      </View>
      <View style={styles.badges}>
        <View style={[styles.badge, dnr ? styles.badgeDanger : styles.badgeOk]}>
          <Ionicons name={dnr ? 'heart-dislike-outline' : 'heart-outline'} size={12}
            color={dnr ? colors.danger : colors.green} />
          <Text style={[styles.badgeText, { color: dnr ? colors.danger : colors.green }]}>
            {dnr ? 'DNR' : 'FULL CODE'}
          </Text>
        </View>
        {careLevel && (
          <View style={[styles.badge, styles.badgeNeutral]}>
            <Text style={[styles.badgeText, { color: colors.textMuted }]}>
              {String(careLevel.value).toUpperCase()} CARE
            </Text>
          </View>
        )}
        {dementia && (
          <View style={[styles.badge, styles.badgeWarn]}>
            <Text style={[styles.badgeText, { color: colors.amber }]}>DEMENTIA · {String(dementia.value).toUpperCase()}</Text>
          </View>
        )}
        {allergies.map((a) => (
          <View key={a.id} style={[styles.badge, styles.badgeDanger]}>
            <Ionicons name="alert-circle-outline" size={12} color={colors.danger} />
            <Text style={[styles.badgeText, { color: colors.danger }]}>{a.substance.toUpperCase()}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

export default function ResidentChartScreen({ route }) {
  const { residentId } = route.params;
  const [active, setActive] = useState('overview');
  const Section = SECTIONS.find((s) => s.key === active).C;
  return (
    <Screen>
      <Banner residentId={residentId} />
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
  banner: {
    flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.md,
    backgroundColor: colors.card, paddingHorizontal: spacing.lg, paddingVertical: spacing.md,
    borderBottomWidth: 1, borderBottomColor: colors.border,
  },
  avatar: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#fff', fontWeight: '800', fontSize: 16 },
  bannerName: { fontSize: 18, fontWeight: '800', color: colors.text, letterSpacing: -0.2 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, maxWidth: 420, justifyContent: 'flex-end' },
  badge: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: spacing.sm, paddingVertical: 3, borderRadius: 999, borderWidth: 1,
  },
  badgeDanger: { borderColor: colors.danger, backgroundColor: colors.dangerSoft },
  badgeWarn: { borderColor: colors.amber, backgroundColor: colors.amberSoft },
  badgeOk: { borderColor: colors.green, backgroundColor: colors.greenSoft },
  badgeNeutral: { borderColor: colors.border, backgroundColor: colors.bg },
  badgeText: { fontSize: 10.5, fontWeight: '800', letterSpacing: 0.6 },
  rail: { flexGrow: 0, paddingVertical: spacing.sm, backgroundColor: colors.card, borderBottomWidth: 1, borderBottomColor: colors.border },
  tab: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: 999, marginRight: spacing.xs, backgroundColor: colors.bg },
  tabActive: { backgroundColor: colors.primary },
  tabText: { color: colors.textMuted, fontWeight: '600', fontSize: 13 },
  tabTextActive: { color: '#fff' },
});
