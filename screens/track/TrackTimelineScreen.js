// screens/track/TrackTimelineScreen.js — the movement ledger.
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { Screen, LoadingView, EmptyView } from '../../components/ui';
import { colors, spacing, type } from '../../theme';
import { useTrackFeed } from '../../hooks/useTrackFeed';
import { fmtDur } from '../../utils/duration';

export default function TrackTimelineScreen() {
  const { events, loading } = useTrackFeed();
  if (loading) return <LoadingView />;
  if (!events.length) return <EmptyView icon="time-outline" title="No movement yet" hint="Room entries will appear here as they happen." />;

  return (
    <Screen>
      <FlatList
        contentContainerStyle={styles.wrap}
        data={events}
        keyExtractor={(e) => e.id}
        renderItem={({ item: e }) => (
          <View style={styles.row}>
            <Text style={styles.time}>
              {new Date(e.entered_at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', second: '2-digit' })}
            </Text>
            <Text style={type.body}>
              <Text style={styles.who}>{e.person_name}</Text> entered {e.room}
              {e.previous_room ? ` — left ${e.previous_room} after ${fmtDur(e.previous_room_seconds ?? 0)}` : ''}
            </Text>
          </View>
        )}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: spacing.lg, maxWidth: 700, width: '100%', alignSelf: 'center' },
  row: { flexDirection: 'row', gap: spacing.md, paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border },
  time: { ...type.caption, width: 86, fontVariant: ['tabular-nums'] },
  who: { fontWeight: '700' },
});
