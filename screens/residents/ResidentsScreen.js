// Census list, assignment-scoped with an all-census toggle.
import { useState } from 'react';
import { FlatList, Pressable, Switch, Text, TextInput, View, StyleSheet } from 'react-native';
import { getResidents } from '../../api/client';
import { useApi } from '../../hooks/useApi';
import { useSession } from '../../contexts/SessionContext';
import { Screen, LoadingView, ErrorView, EmptyView, Avatar, Chip } from '../../components/ui';
import { colors, spacing, radius, type } from '../../theme';

const FLAG_TONES = { dnr: 'danger', dementia: 'warning', care_level: 'info' };

export function flagChips(flags) {
  return flags
    .filter((f) => f.flag_type !== 'ambulatory')
    .map((f) => ({
      key: f.id,
      label: f.flag_type === 'care_level' ? `Level ${f.value}` : f.flag_type === 'dnr' ? 'DNR' : `${f.flag_type} ${f.value}`,
      tone: FLAG_TONES[f.flag_type] ?? 'default',
    }));
}

export default function ResidentsScreen({ navigation }) {
  const { session } = useSession();
  const [showAll, setShowAll] = useState(session.role === 'admin');
  const { data, loading, error, reload } = useApi(() => getResidents({ includeAll: showAll }), [showAll]);
  const [q, setQ] = useState('');

  if (loading) return <LoadingView />;
  if (error) return <ErrorView message={error} onRetry={reload} />;

  const rows = data.filter((r) =>
    `${r.given_name} ${r.family_name} ${r.nickname ?? ''}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <Screen>
      <TextInput
        style={styles.search} placeholder="Search residents…" placeholderTextColor={colors.textMuted}
        value={q} onChangeText={setQ} autoCapitalize="none"
      />
      {session.role !== 'admin' && (
        <View style={styles.toggleRow}>
          <Text style={type.caption}>Show full census (not just my residents)</Text>
          <Switch value={showAll} onValueChange={setShowAll} trackColor={{ true: colors.primary }} />
        </View>
      )}
      <FlatList
        data={rows}
        keyExtractor={(r) => r.id}
        contentContainerStyle={{ paddingBottom: spacing.xl }}
        ListEmptyComponent={<EmptyView icon="people-outline" title="No residents" hint={showAll ? 'Try a different search.' : 'Toggle "full census" or check assignments.'} />}
        renderItem={({ item }) => (
          <Pressable style={styles.card} onPress={() => navigation.navigate('ResidentChart', { residentId: item.id, name: `${item.given_name} ${item.family_name}` })}>
            <Avatar name={`${item.given_name} ${item.family_name}`} color={item.photo_color} size={52} />
            <View style={{ flex: 1, marginLeft: spacing.md }}>
              <Text style={styles.name}>
                {item.given_name} {item.family_name}{item.nickname ? ` “${item.nickname}”` : ''}
              </Text>
              <Text style={type.caption}>
                Room {item.room ?? '—'} · {item.presence ? item.presence.status : 'not admitted'}
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 4 }}>
                {flagChips(item.flags).map((c) => <Chip key={c.key} label={c.label} tone={c.tone} />)}
              </View>
            </View>
          </Pressable>
        )}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  search: { marginHorizontal: spacing.lg, marginTop: spacing.lg, padding: spacing.md, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, backgroundColor: colors.card, color: colors.text },
  toggleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginHorizontal: spacing.lg, marginVertical: spacing.sm },
  card: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: spacing.md, marginHorizontal: spacing.lg, marginTop: spacing.sm },
  name: { ...type.body, fontWeight: '700' },
});
