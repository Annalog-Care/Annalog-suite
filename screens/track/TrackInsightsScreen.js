// screens/track/TrackInsightsScreen.js — time-in-room rollups + coverage gaps.
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Screen, LoadingView, EmptyView, SectionCard } from '../../components/ui';
import { colors, spacing, type } from '../../theme';
import { useTrackFeed } from '../../hooks/useTrackFeed';
import { fmtDur } from '../../utils/duration';

export default function TrackInsightsScreen() {
  const { summary, presence, loading } = useTrackFeed();
  if (loading) return <LoadingView />;

  const withData = summary.filter((s) => Object.keys(s.rooms).length);
  const visitedRooms = new Set(withData.flatMap((s) => Object.keys(s.rooms)));
  const allRooms = new Set(presence.map((p) => p.room).filter(Boolean));
  for (const r of visitedRooms) allRooms.add(r);
  const gaps = [...allRooms].filter((r) => !visitedRooms.has(r));

  if (!withData.length) {
    return <EmptyView icon="bar-chart-outline" title="No dwell data yet today" hint="Once caregivers move between rooms, time-in-room totals build up here." />;
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.wrap}>
        {withData.map((s) => {
          const rooms = Object.entries(s.rooms).sort((a, b) => b[1] - a[1]);
          const max = rooms[0][1];
          return (
            <SectionCard key={s.personId} title={s.name}>
              {rooms.map(([room, secs]) => (
                <View key={room} style={styles.barRow}>
                  <Text style={styles.barLabel}>{room}</Text>
                  <View style={styles.barTrack}>
                    <View style={[styles.bar, { width: `${Math.max(6, (secs / max) * 100)}%` }]} />
                  </View>
                  <Text style={styles.barValue}>{fmtDur(secs)}</Text>
                </View>
              ))}
            </SectionCard>
          );
        })}
        {gaps.length > 0 && (
          <SectionCard title="Coverage gaps today">
            <Text style={type.body}>Not yet visited: {gaps.join(', ')}</Text>
          </SectionCard>
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: spacing.lg, gap: spacing.md, maxWidth: 700, width: '100%', alignSelf: 'center' },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.sm },
  barLabel: { ...type.caption, width: 90 },
  barTrack: { flex: 1, height: 14, borderRadius: 7, backgroundColor: colors.bg, overflow: 'hidden' },
  bar: { height: '100%', borderRadius: 7, backgroundColor: '#2743F0' },
  barValue: { ...type.caption, width: 64, textAlign: 'right', fontVariant: ['tabular-nums'] },
});
