// screens/track/TrackBoardScreen.js — CarePredict-style live floor board.
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Screen, LoadingView, EmptyView } from '../../components/ui';
import { colors, spacing, type, card } from '../../theme';
import { useTrackFeed } from '../../hooks/useTrackFeed';
import { fmtDur, secondsSince, sinceLabel } from '../../utils/duration';

const TRACK_ACCENT = '#2743F0';
const NO_SIGNAL = 'No signal yet';

export default function TrackBoardScreen() {
  const { presence, loading, stale } = useTrackFeed();
  if (loading) return <LoadingView />;
  if (!presence.length) return <EmptyView icon="locate-outline" title="No one on the map yet" hint="Waiting for the first movement event." />;

  const rooms = {};
  for (const p of presence) {
    const key = p.room ?? NO_SIGNAL;
    (rooms[key] ??= []).push(p);
  }
  const roomNames = Object.keys(rooms).sort((a, b) =>
    a === NO_SIGNAL ? 1 : b === NO_SIGNAL ? -1 : a.localeCompare(b));

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.wrap}>
        <View style={styles.statusRow}>
          <View style={[styles.liveDot, stale && styles.staleDot]} />
          <Text style={type.caption}>{stale ? 'Reconnecting — showing last known positions' : 'Live'}</Text>
        </View>
        <View style={styles.grid}>
          {roomNames.map((room) => (
            <View key={room} style={[styles.room, room === NO_SIGNAL && styles.tray]}>
              <Text style={styles.roomName}>{room.toUpperCase()}</Text>
              {rooms[room].map((p) => (
                <View key={p.personId} style={styles.chip}>
                  <View style={[styles.dot, { backgroundColor: p.color ?? TRACK_ACCENT }]} />
                  <Text style={styles.chipName}>{p.name}</Text>
                  {p.enteredAt && (
                    <Text style={styles.chipSince}>
                      {sinceLabel(p.enteredAt)} · {fmtDur(secondsSince(p.enteredAt))}
                    </Text>
                  )}
                </View>
              ))}
            </View>
          ))}
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: spacing.lg, maxWidth: 1000, width: '100%', alignSelf: 'center' },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.md },
  liveDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.green },
  staleDot: { backgroundColor: colors.amber },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.lg },
  room: { ...card, width: 300, minHeight: 150 },
  tray: { backgroundColor: 'transparent', borderStyle: 'dashed' },
  roomName: { fontSize: 12, fontWeight: '700', letterSpacing: 1.4, color: colors.textMuted, marginBottom: spacing.md },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap',
    borderWidth: 1.5, borderColor: colors.text, borderRadius: 999,
    paddingHorizontal: spacing.md, paddingVertical: spacing.sm, marginBottom: spacing.sm,
    backgroundColor: colors.bg,
  },
  dot: { width: 10, height: 10, borderRadius: 5 },
  chipName: { fontWeight: '700', fontSize: 15, color: colors.text },
  chipSince: { fontSize: 12, color: colors.textMuted },
});
