// screens/track/TrackPeopleScreen.js — where is each caregiver right now.
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { Screen, LoadingView } from '../../components/ui';
import { colors, spacing, type, card } from '../../theme';
import { useTrackFeed } from '../../hooks/useTrackFeed';
import { fmtDur, secondsSince, sinceLabel } from '../../utils/duration';

export default function TrackPeopleScreen() {
  const { presence, events, loading } = useTrackFeed();
  if (loading) return <LoadingView />;

  const trailFor = (personId) =>
    events.filter((e) => e.person_id === personId).slice(0, 5);

  return (
    <Screen>
      <FlatList
        contentContainerStyle={styles.wrap}
        data={presence}
        keyExtractor={(p) => p.personId}
        renderItem={({ item: p }) => (
          <View style={styles.card}>
            <View style={styles.head}>
              <View style={[styles.dot, { backgroundColor: p.color ?? colors.primary }]} />
              <Text style={type.heading}>{p.name}</Text>
            </View>
            <Text style={type.body}>
              {p.room ? `${p.room} — ${sinceLabel(p.enteredAt)} (${fmtDur(secondsSince(p.enteredAt))})` : 'No signal yet'}
            </Text>
            {trailFor(p.personId).map((e) => (
              <Text key={e.id} style={styles.trail}>
                {new Date(e.entered_at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })} → {e.room}
                {e.previous_room ? `  (left ${e.previous_room} after ${fmtDur(e.previous_room_seconds ?? 0)})` : ''}
              </Text>
            ))}
          </View>
        )}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: spacing.lg, gap: spacing.md, maxWidth: 700, width: '100%', alignSelf: 'center' },
  card: { ...card },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.xs },
  dot: { width: 12, height: 12, borderRadius: 6 },
  trail: { ...type.caption, marginTop: spacing.xs },
});
