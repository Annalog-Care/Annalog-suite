import { View, Text, Pressable, StyleSheet } from 'react-native';
import { colors, spacing, type, card } from '../theme';

// Small helpers reused by other screens too.
export function fullName(r) {
  const nick = r.nickname ? ` “${r.nickname}”` : '';
  return `${r.given_name}${nick} ${r.family_name}`;
}

export function ageFromDob(dob) {
  const birth = new Date(dob);
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  const hadBirthday =
    now.getMonth() > birth.getMonth() ||
    (now.getMonth() === birth.getMonth() && now.getDate() >= birth.getDate());
  return hadBirthday ? age : age - 1;
}

export function initials(r) {
  return `${r.given_name[0]}${r.family_name[0]}`.toUpperCase();
}

export default function PatientCard({ resident, onPress }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.7 }]}
    >
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>{initials(resident)}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={type.heading}>{fullName(resident)}</Text>
        <Text style={type.caption}>
          Room {resident.room} · {ageFromDob(resident.dob)} yrs · {resident.sex}
        </Text>
      </View>
      <Text style={styles.chevron}>›</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    ...card,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: colors.primary, fontWeight: '700', fontSize: 16 },
  chevron: { fontSize: 26, color: colors.textMuted },
});
