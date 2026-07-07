import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, radius } from '../../theme';

const KEYS = [['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9'], [null, '0', 'back']];

export default function PinPad({ value, onChange, disabled = false }) {
  const press = (k) => {
    if (disabled) return;
    if (k === 'back') onChange(value.slice(0, -1));
    else if (value.length < 4) onChange(value + k);
  };
  return (
    <View>
      <View style={styles.dots}>
        {[0, 1, 2, 3].map((i) => (
          <View key={i} style={[styles.dot, i < value.length && styles.dotFilled]} />
        ))}
      </View>
      {KEYS.map((row, ri) => (
        <View key={ri} style={styles.row}>
          {row.map((k, ki) => (k === null ? (
            <View key={ki} style={styles.key} />
          ) : (
            <Pressable
              key={ki}
              onPress={() => press(k)}
              style={({ pressed }) => [styles.key, styles.keyReal, pressed && styles.keyPressed, disabled && styles.keyDisabled]}
            >
              {k === 'back'
                ? <Ionicons name="backspace-outline" size={26} color={colors.textMuted} />
                : <Text style={styles.keyText}>{k}</Text>}
            </Pressable>
          )))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  dots: { flexDirection: 'row', justifyContent: 'center', marginVertical: spacing.xl },
  dot: { width: 16, height: 16, borderRadius: 8, borderWidth: 2, borderColor: colors.primary, marginHorizontal: spacing.sm },
  dotFilled: { backgroundColor: colors.primary },
  row: { flexDirection: 'row', justifyContent: 'center' },
  key: { width: 76, height: 60, margin: spacing.xs, alignItems: 'center', justifyContent: 'center' },
  keyReal: { backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border },
  keyPressed: { backgroundColor: colors.border },
  keyDisabled: { opacity: 0.4 },
  keyText: { fontSize: 24, fontWeight: '600', color: colors.text },
});
