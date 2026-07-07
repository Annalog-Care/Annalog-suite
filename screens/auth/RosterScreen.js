import { useState } from 'react';
import { FlatList, Pressable, Text, TextInput, StyleSheet } from 'react-native';
import { listRosterStaff } from '../../api/client';
import { useApi } from '../../hooks/useApi';
import { Screen, LoadingView, ErrorView, EmptyView, Avatar, Chip } from '../../components/ui';
import { colors, spacing, radius } from '../../theme';

export default function RosterScreen({ navigation }) {
  const { data, loading, error, reload } = useApi(listRosterStaff, []);
  const [q, setQ] = useState('');
  if (loading) return <LoadingView />;
  if (error) return <ErrorView message={error} onRetry={reload} />;
  const staff = data.filter((s) =>
    `${s.given_name} ${s.family_name}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <Screen>
      <TextInput
        style={styles.search} placeholder="Search staff…" placeholderTextColor={colors.textMuted}
        value={q} onChangeText={setQ} autoCapitalize="none"
      />
      <FlatList
        data={staff}
        keyExtractor={(s) => s.id}
        numColumns={2}
        columnWrapperStyle={styles.rowWrap}
        contentContainerStyle={{ paddingBottom: spacing.xl }}
        ListEmptyComponent={<EmptyView icon="people-outline" title="No staff found" hint="Try a different search." />}
        renderItem={({ item }) => (
          <Pressable
            style={styles.card}
            onPress={() => navigation.navigate('Pin', {
              staffId: item.id, role: item.role,
              name: `${item.given_name} ${item.family_name}`,
            })}
          >
            <Avatar name={`${item.given_name} ${item.family_name}`} color={item.photo_color} size={64} />
            <Text style={styles.name}>{item.given_name} {item.family_name}</Text>
            <Text style={styles.role}>{item.role_title}</Text>
            {item.role === 'admin' && <Chip label="Admin" tone="info" />}
          </Pressable>
        )}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  search: { margin: spacing.lg, padding: spacing.md, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, backgroundColor: colors.card, color: colors.text },
  rowWrap: { paddingHorizontal: spacing.sm },
  card: { flex: 1, alignItems: 'center', backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: spacing.lg, margin: spacing.sm },
  name: { fontWeight: '700', fontSize: 15, marginTop: spacing.sm, textAlign: 'center', color: colors.text },
  role: { color: colors.textMuted, fontSize: 12, marginBottom: spacing.xs, textAlign: 'center' },
});
