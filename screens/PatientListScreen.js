import { useEffect, useState } from 'react';
import { View, TextInput, FlatList, Text, StyleSheet } from 'react-native';
import { getResidents } from '../api/client';
import PatientCard, { fullName } from '../components/PatientCard';
import { colors, spacing, type } from '../theme';

export default function PatientListScreen({ navigation }) {
  const [residents, setResidents] = useState([]);
  const [search, setSearch] = useState('');

  // Runs once when the screen first appears: load data into state.
  useEffect(() => {
    getResidents().then(setResidents);
  }, []);

  const visible = residents.filter((r) =>
    fullName(r).toLowerCase().includes(search.toLowerCase())
  );

  return (
    <View style={styles.container}>
      <TextInput
        style={styles.search}
        placeholder="Search patients…"
        placeholderTextColor={colors.textMuted}
        value={search}
        onChangeText={setSearch}
      />
      <FlatList
        data={visible}
        keyExtractor={(r) => r.id}
        renderItem={({ item }) => (
          <PatientCard
            resident={item}
            onPress={() =>
              navigation.navigate('PatientProfile', { residentId: item.id })
            }
          />
        )}
        ListEmptyComponent={
          <Text style={[type.caption, styles.empty]}>No patients match.</Text>
        }
        contentContainerStyle={{ paddingBottom: spacing.xl }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg, padding: spacing.lg },
  search: {
    backgroundColor: colors.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    fontSize: 15,
    color: colors.text,
    marginBottom: spacing.lg,
  },
  empty: { textAlign: 'center', marginTop: spacing.xl },
});
