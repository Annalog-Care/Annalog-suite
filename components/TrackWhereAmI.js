// components/TrackWhereAmI.js — small AnnalogTrack presence banner for Today.
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, radius } from '../theme';
import { useSession } from '../contexts/SessionContext';
import { useTrackFeed } from '../hooks/useTrackFeed';
import { sinceLabel } from '../utils/duration';

export default function TrackWhereAmI() {
  const { session } = useSession();
  const { presence } = useTrackFeed();
  const me = session?.caregiver;
  const myName = me ? `${me.given_name} ${me.family_name}` : null;
  const mine = presence.find((p) => p.personId === me?.id || p.name === myName);
  if (!mine?.room) return null;
  const teammates = presence.filter((p) => p !== mine && p.room);
  return (
    <View style={styles.banner}>
      <Ionicons name="locate" size={16} color="#2743F0" />
      <Text style={styles.text}>
        You are in <Text style={styles.strong}>{mine.room}</Text> {sinceLabel(mine.enteredAt)}
        {teammates.length ? ` · ${teammates.map((t) => `${t.name.split(' ')[0]} in ${t.room}`).join(', ')}` : ''}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
    backgroundColor: '#2743F01A', borderRadius: radius.md,
    paddingHorizontal: spacing.md, paddingVertical: spacing.sm,
    marginBottom: spacing.md,
  },
  text: { fontSize: 13, color: colors.text, flexShrink: 1 },
  strong: { fontWeight: '700' },
});
