// screens/suite/PortalScreen.js — the Annalog Suite front door (app grid).
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../../components/ui';
import { colors, spacing, radius, type, shadow } from '../../theme';
import { useSession } from '../../contexts/SessionContext';
import { servicesForRole } from '../../suite/services';

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

export default function PortalScreen({ navigation }) {
  const { session, logout } = useSession();
  const services = servicesForRole(session.role);
  const live = services.filter((s) => s.status === 'live');
  const soon = services.filter((s) => s.status !== 'live');

  const open = (s) =>
    s.status === 'live'
      ? navigation.navigate(s.key)
      : navigation.navigate('placeholder', { service: s.key });

  const today = new Date().toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' });

  const Tile = ({ s }) => (
    <Pressable key={s.key} onPress={() => open(s)} accessibilityRole="button" accessibilityLabel={s.name}
      style={({ pressed }) => [styles.tile, pressed && styles.tilePressed, s.status !== 'live' && styles.tileSoon]}>
      <View style={[styles.iconWrap, { backgroundColor: `${s.accent}14` }]}>
        <Ionicons name={s.icon} size={26} color={s.accent} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.name}>
          Annalog<Text style={{ color: s.accent }}>{s.name.replace('Annalog', '')}</Text>
        </Text>
        <Text style={styles.tagline}>{s.tagline}</Text>
      </View>
      {s.status === 'live'
        ? <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        : <View style={styles.soon}><Text style={styles.soonText}>SOON</Text></View>}
    </Pressable>
  );

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.wrap}>
        <View style={styles.header}>
          <View style={styles.brandRow}>
            <View style={styles.logo}><Text style={styles.logoText}>a</Text></View>
            <Text style={styles.brand}>annalog<Text style={{ color: colors.primary }}>.</Text></Text>
            <View style={{ flex: 1 }} />
            <Pressable onPress={logout} hitSlop={10} style={styles.signOut} accessibilityLabel="Sign out">
              <Ionicons name="log-out-outline" size={18} color={colors.textMuted} />
              <Text style={type.caption}>Sign out</Text>
            </Pressable>
          </View>
          <Text style={styles.hello}>{greeting()}, {session.caregiver.given_name}</Text>
          <Text style={type.caption}>{today} · Hale Aloha Care Home</Text>
        </View>

        <Text style={styles.sectionLabel}>YOUR SERVICES</Text>
        <View style={styles.grid}>{live.map((s) => <Tile key={s.key} s={s} />)}</View>

        {soon.length > 0 && (
          <>
            <Text style={styles.sectionLabel}>MORE FROM ANNALOG</Text>
            <View style={styles.grid}>{soon.map((s) => <Tile key={s.key} s={s} />)}</View>
          </>
        )}

        <Text style={styles.footer}>Annalog Suite · one login, every service</Text>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: spacing.xl, maxWidth: 760, width: '100%', alignSelf: 'center' },
  header: { marginBottom: spacing.xl },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.xl },
  logo: {
    width: 34, height: 34, borderRadius: 10, backgroundColor: colors.primary,
    alignItems: 'center', justifyContent: 'center',
  },
  logoText: { color: '#fff', fontSize: 22, fontWeight: '900', marginTop: -2 },
  brand: { fontSize: 22, fontWeight: '800', color: colors.text, letterSpacing: -0.5 },
  signOut: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  hello: { ...type.title, fontSize: 28 },
  sectionLabel: {
    fontSize: 11, fontWeight: '700', letterSpacing: 1.6, color: colors.textMuted,
    marginBottom: spacing.md, marginTop: spacing.lg,
  },
  grid: { gap: spacing.md },
  tile: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md,
    backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1,
    borderColor: colors.border, padding: spacing.lg, ...shadow,
  },
  tilePressed: { opacity: 0.85 },
  tileSoon: { opacity: 0.75 },
  iconWrap: {
    width: 48, height: 48, borderRadius: radius.md,
    alignItems: 'center', justifyContent: 'center',
  },
  name: { fontSize: 17, fontWeight: '800', color: colors.text, letterSpacing: -0.2 },
  tagline: { ...type.caption, marginTop: 1 },
  soon: {
    paddingHorizontal: spacing.sm, paddingVertical: 3, borderRadius: radius.sm,
    backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.border,
  },
  soonText: { fontSize: 10, fontWeight: '700', color: colors.textMuted, letterSpacing: 1 },
  footer: { ...type.caption, textAlign: 'center', marginTop: spacing.xl * 1.5 },
});
