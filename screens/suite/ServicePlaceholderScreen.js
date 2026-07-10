// screens/suite/ServicePlaceholderScreen.js — branded "coming soon" page.
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../../components/ui';
import { colors, spacing, type } from '../../theme';
import { serviceByKey } from '../../suite/services';

export default function ServicePlaceholderScreen({ route }) {
  const s = serviceByKey(route.params.service);
  return (
    <Screen>
      <View style={styles.center}>
        <View style={[styles.badge, { backgroundColor: `${s.accent}1A` }]}>
          <Ionicons name={s.icon} size={40} color={s.accent} />
        </View>
        <Text style={styles.name}>{s.name}</Text>
        <Text style={styles.tagline}>{s.tagline}</Text>
        <Text style={styles.body}>
          This Annalog service is on the roadmap. It will plug into the same
          residents, staff and facility records you already use in Annalog Care.
        </Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  badge: { width: 80, height: 80, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.lg },
  name: { ...type.title },
  tagline: { ...type.body, color: colors.textMuted, marginTop: spacing.xs },
  body: { ...type.caption, textAlign: 'center', maxWidth: 420, marginTop: spacing.lg, lineHeight: 19 },
});
