import { View, Text, StyleSheet } from 'react-native';
import { colors, type } from '../theme';

// Temporary stand-in while we build screens one at a time.
export default function PlaceholderScreen({ route }) {
  return (
    <View style={styles.container}>
      <Text style={type.title}>{route.name}</Text>
      <Text style={type.caption}>Coming up next — building screens in order.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
});
