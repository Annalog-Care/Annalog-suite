import { useEffect, useState } from 'react';
import { Alert, Platform, Text, StyleSheet } from 'react-native';
import { hasPin, setPin, verifyPin, biometricAvailable, isBiometricEnrolled, enrollBiometric } from '../../api/client';
import { Screen, LoadingView } from '../../components/ui';
import PinPad from './PinPad';
import { colors, spacing } from '../../theme';

const TITLES = {
  setup1: 'Create a 4-digit PIN',
  setup2: 'Enter it once more',
  verify: 'Enter your PIN',
};

export default function PinScreen({ route, navigation }) {
  const { staffId, name, role } = route.params;
  const [mode, setMode] = useState(null);
  const [first, setFirst] = useState('');
  const [pin, setPinValue] = useState('');
  const [msg, setMsg] = useState(null);
  const [lockSec, setLockSec] = useState(0);

  useEffect(() => { hasPin(staffId).then((h) => setMode(h ? 'verify' : 'setup1')); }, [staffId]);

  useEffect(() => {
    if (lockSec <= 0) return undefined;
    const t = setTimeout(() => setLockSec((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [lockSec]);

  const proceed = async () => {
    const next = () => navigation.navigate('Geofence', { staffId, role, name });
    // Alert is a no-op on react-native-web; only offer biometric enrollment on native.
    if (Platform.OS !== 'web' && (await biometricAvailable()) && !(await isBiometricEnrolled(staffId))) {
      Alert.alert('Enable Face ID?', 'Use Face ID to unlock the app next time.', [
        { text: 'Not now', onPress: next },
        { text: 'Enable', onPress: async () => { await enrollBiometric(staffId); next(); } },
      ]);
    } else next();
  };

  const onChange = async (v) => {
    setPinValue(v); setMsg(null);
    if (v.length < 4) return;
    if (mode === 'setup1') { setFirst(v); setPinValue(''); setMode('setup2'); return; }
    if (mode === 'setup2') {
      if (v === first) { await setPin(staffId, v); await proceed(); }
      else { setMsg('PINs did not match — start over.'); setFirst(''); setPinValue(''); setMode('setup1'); }
      return;
    }
    const res = await verifyPin(staffId, v);
    if (res.ok) { await proceed(); return; }
    setPinValue('');
    if (res.locked) setLockSec(res.lockedForSec);
    else setMsg(`Wrong PIN — ${res.remainingAttempts} attempts left.`);
  };

  if (!mode) return <LoadingView />;
  return (
    <Screen>
      <Text style={styles.name}>{name}</Text>
      <Text style={styles.title}>{lockSec > 0 ? `Too many attempts — wait ${lockSec}s` : TITLES[mode]}</Text>
      {msg && <Text style={styles.error}>{msg}</Text>}
      <PinPad value={pin} onChange={onChange} disabled={lockSec > 0} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  name: { textAlign: 'center', fontSize: 20, fontWeight: '700', marginTop: spacing.xl, color: colors.text },
  title: { textAlign: 'center', color: colors.textMuted, marginTop: spacing.sm },
  error: { textAlign: 'center', color: colors.danger, marginTop: spacing.sm, fontWeight: '600' },
});
