// screens/suite/PortalScreen.js — the Annalog "app grid" front door.
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../../components/ui';
import { colors, spacing, radius, type } from '../../theme';
import { useSession } from '../../contexts/SessionContext';
import { servicesForRole } from '../../suite/services';

export default function PortalScreen({ navigation }) {
  const { session } = useSession();
  const services = servicesForRole(session.role);

  const open = (s) =>
    s.status === 'live'
      ? navigation.navigate(s.key)
      : navigation.navigate('placeholder', { service: s.key });

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.wrap}>
        <Text style={styles.brand}>Annalog</Text>
        <Text style={styles.sub}>
          Aloha, {session.caregiver.given_name}. Your services:
        </Text>
        <View style={styles.grid}>
          {services.map((s) => (
            <Pressable key={s.key} style={styles.tile} onPress={() => open(s)}
              accessibilityRole="button" accessibilityLabel={s.name}>
              <View style={[styles.iconWrap, { backgroundColor: `${s.accent}1A` }]}>
                <Ionicons name={s.icon} size={26} color={s.accent} />
              </View>
              <Text style={styles.name}>{s.name}</Text>
              <Text style={styles.tagline}>{s.tagline}</Text>
              {s.status === 'soon' && (
                <View style={styles.soon}><Text style={styles.soonText}>COMING SOON</Text></View>
              )}
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: spacing.xl, maxWidth: 900, width: '100%', alignSelf: 'center' },
  brand: { fontSize: 34, fontWeight: '900', color: colors.text, letterSpacing: -0.5 },
  sub: { ...type.caption, fontSize: 15, marginTop: spacing.xs, marginBottom: spacing.xl },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.lg },
  tile: {
    backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1,
    borderColor: colors.border, padding: spacing.lg, width: 260, minHeight: 140,
  },
  iconWrap: {
    width: 46, height: 46, borderRadius: radius.md,
    alignItems: 'center', justifyContent: 'center', marginBottom: spacing.md,
  },
  name: { ...type.heading },
  tagline: { ...type.caption, marginTop: 2 },
  soon: {
    alignSelf: 'flex-start', marginTop: spacing.sm, paddingHorizontal: spacing.sm,
    paddingVertical: 2, borderRadius: radius.sm, backgroundColor: colors.bg,
    borderWidth: 1, borderColor: colors.border,
  },
  soonText: { fontSize: 10, fontWeight: '700', color: colors.textMuted, letterSpacing: 1 },
});
