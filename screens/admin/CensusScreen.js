// Census: facility tree with occupancy, presence board, admissions pipeline.
// Tapping an occupant opens the shared resident chart.
import { useState } from 'react';
import { ScrollView, Pressable, Text, View, StyleSheet, RefreshControl } from 'react-native';
import {
  getFacilityTree, getResidents, moveIn, moveOut, setPresence,
  getPipeline, advancePipeline, toggleOutstanding,
} from '../../api/client';
import { useApi } from '../../hooks/useApi';
import { Screen, LoadingView, ErrorView, SectionCard, Chip, PrimaryButton, fmtDate } from '../../components/ui';
import { colors, spacing, radius, type } from '../../theme';

const PRESENCE_CYCLE = { present: 'away', away: 'present' };
const PIPE_NEXT = { prospective: 'moving_in', moving_in: 'moved_in' };
const PIPE_TONE = { prospective: 'info', moving_in: 'warning', moved_in: 'success', cancelled: 'default' };

async function load() {
  const [tree, residents, pipeline] = await Promise.all([
    getFacilityTree(), getResidents({ includeAll: true }), getPipeline(),
  ]);
  return { tree, residents, pipeline };
}

export default function CensusScreen({ navigation }) {
  const [movingResident, setMovingResident] = useState(null); // resident picking a bed
  const { data, loading, error, reload } = useApi(load, []);
  if (loading) return <LoadingView />;
  if (error) return <ErrorView message={error} onRetry={reload} />;
  const { tree, residents, pipeline } = data;
  const homeless = residents.filter((r) => !r.room);

  return (
    <Screen>
      <ScrollView refreshControl={<RefreshControl refreshing={false} onRefresh={reload} />} contentContainerStyle={{ paddingBottom: spacing.xl }}>
        {movingResident && (
          <SectionCard title={`Pick a bed for ${movingResident.given_name} ${movingResident.family_name}`}
            rightAction={<Pressable onPress={() => setMovingResident(null)}><Text style={styles.link}>Cancel</Text></Pressable>}>
            {tree.flatMap((u) => u.rooms.flatMap((r) => r.beds.filter((b) => !b.occupant).map((b) => (
              <Pressable key={b.id} style={styles.row}
                onPress={async () => { await moveIn(movingResident.id, b.id); setMovingResident(null); reload(); }}>
                <Text style={[type.body, { flex: 1 }]}>{u.name} · Room {r.number} · Bed {b.label}</Text>
                <Text style={styles.link}>Move in</Text>
              </Pressable>
            ))))}
          </SectionCard>
        )}

        {tree.map((u) => (
          <SectionCard key={u.id} title={u.name}>
            {u.rooms.map((r) => r.beds.map((b) => (
              <View key={b.id} style={styles.row}>
                <Text style={[type.caption, { width: 64 }]}>Rm {r.number}</Text>
                {b.occupant ? (
                  <>
                    <Pressable style={{ flex: 1 }}
                      onPress={() => navigation.navigate('ResidentChart', { residentId: b.occupant.id, name: `${b.occupant.given_name} ${b.occupant.family_name}` })}>
                      <Text style={[type.body, { fontWeight: '600', color: colors.primary }]}>
                        {b.occupant.given_name} {b.occupant.family_name}
                      </Text>
                    </Pressable>
                    <Pressable onPress={async () => { await moveOut(b.occupant.id); reload(); }}>
                      <Text style={[styles.link, { color: colors.danger }]}>Move out</Text>
                    </Pressable>
                  </>
                ) : <Text style={[type.caption, { flex: 1 }]}>Empty</Text>}
              </View>
            )))}
          </SectionCard>
        ))}

        <SectionCard title="Presence board (tap to toggle)">
          {residents.filter((r) => r.presence).map((r) => (
            <View key={r.id} style={styles.row}>
              <Text style={[type.body, { flex: 1 }]}>{r.given_name} {r.family_name}</Text>
              {r.presence.note ? <Text style={type.caption}>{r.presence.note}</Text> : null}
              <Pressable onPress={async () => { await setPresence(r.id, PRESENCE_CYCLE[r.presence.status] ?? 'present'); reload(); }}>
                <Chip label={r.presence.status} tone={r.presence.status === 'present' ? 'success' : 'warning'} />
              </Pressable>
            </View>
          ))}
        </SectionCard>

        <SectionCard title="Admissions pipeline">
          {pipeline.map((p) => (
            <View key={p.id} style={styles.pipeCard}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Text style={[type.body, { fontWeight: '700', flex: 1 }]}>{p.resident?.given_name} {p.resident?.family_name}</Text>
                <Chip label={p.status.replace('_', ' ')} tone={PIPE_TONE[p.status]} />
              </View>
              <Text style={type.caption}>target move-in {fmtDate(p.move_in_date)}</Text>
              {p.outstanding.map((o, i) => (
                <Pressable key={i} style={styles.checkRow} onPress={async () => { await toggleOutstanding(p.id, i); reload(); }}>
                  <Text style={{ fontSize: 16 }}>{o.done ? '☑' : '☐'}</Text>
                  <Text style={[type.body, o.done && { color: colors.textMuted, textDecorationLine: 'line-through' }]}>{o.item}</Text>
                </Pressable>
              ))}
              {PIPE_NEXT[p.status] && (
                <PrimaryButton title={`Advance to ${PIPE_NEXT[p.status].replace('_', ' ')}`}
                  onPress={async () => {
                    const next = PIPE_NEXT[p.status];
                    await advancePipeline(p.id, next);
                    if (next === 'moved_in') setMovingResident(p.resident);
                    reload();
                  }} />
              )}
            </View>
          ))}
        </SectionCard>

        {homeless.length > 0 && (
          <SectionCard title="No bed assigned">
            {homeless.map((r) => (
              <View key={r.id} style={styles.row}>
                <Text style={[type.body, { flex: 1 }]}>{r.given_name} {r.family_name}</Text>
                <Pressable onPress={() => setMovingResident(r)}><Text style={styles.link}>Assign bed</Text></Pressable>
              </View>
            ))}
          </SectionCard>
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  link: { color: colors.primary, fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 7, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border, gap: spacing.sm },
  pipeCard: { paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: 3 },
});
