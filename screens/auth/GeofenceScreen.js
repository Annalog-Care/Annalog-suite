import { useEffect, useState } from 'react';
import { Text, View, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { checkGeofence } from '../../api/client';
import { useSession } from '../../contexts/SessionContext';
import { Screen, LoadingView, ErrorView, PrimaryButton } from '../../components/ui';
import { colors, spacing } from '../../theme';

export default function GeofenceScreen({ route, navigation }) {
  const { staffId, role } = route.params;
  const { finishLogin } = useSession();
  const [result, setResult] = useState(null);
  const [err, setErr] = useState(null);

  const complete = async (opts) => {
    try { await finishLogin(staffId, result, opts); }
    catch (e) { setErr(e.message); }
  };

  useEffect(() => { checkGeofence().then(setResult); }, []);

  useEffect(() => {
    if (result?.status !== 'inside') return undefined;
    const t = setTimeout(() => { complete(); }, 600);
    return () => clearTimeout(t);
  }, [result]); // eslint-disable-line react-hooks/exhaustive-deps

  if (err) return <ErrorView message={err} onRetry={() => navigation.popToTop()} />;
  if (!result) return <LoadingView />;

  return (
    <Screen>
      <View style={styles.center}>
        {result.status === 'inside' && (
          <>
            <Ionicons name="checkmark-circle" size={72} color={colors.success} />
            <Text style={styles.title}>You're at the facility</Text>
            <Text style={styles.sub}>Signing you in…</Text>
          </>
        )}
        {result.status === 'outside' && (
          <>
            <Ionicons name="warning" size={72} color={colors.warning} />
            <Text style={styles.title}>Outside the facility geofence</Text>
            <Text style={styles.sub}>You appear to be {result.distance_m} m from the facility.</Text>
            {role === 'admin'
              ? <PrimaryButton title="Continue" onPress={() => complete()} />
              : <PrimaryButton title="Request override & continue" tone="warning" onPress={() => complete({ override: true })} />}
          </>
        )}
        {result.status === 'unverified' && (
          <>
            <Ionicons name="help-circle" size={72} color={colors.info} />
            <Text style={styles.title}>Location unavailable</Text>
            <Text style={styles.sub}>Your session will be flagged as location-unverified.</Text>
            <PrimaryButton title="Continue" onPress={() => complete()} />
          </>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  title: { fontSize: 18, fontWeight: '700', marginTop: spacing.md, textAlign: 'center', color: colors.text },
  sub: { color: colors.textMuted, marginVertical: spacing.md, textAlign: 'center' },
});
