import { useEffect, useState } from 'react';
import { Text, View, Pressable, StyleSheet } from 'react-native';
import { biometricLogin, isBiometricEnrolled, verifyPin } from '../../api/client';
import { useSession } from '../../contexts/SessionContext';
import { Avatar } from '../../components/ui';
import PinPad from './PinPad';
import { colors, spacing } from '../../theme';

export default function LockScreen() {
  const { session, unlock, logout } = useSession();
  const name = `${session.caregiver.given_name} ${session.caregiver.family_name}`;
  const [showPin, setShowPin] = useState(false);
  const [pin, setPin] = useState('');
  const [msg, setMsg] = useState(null);

  useEffect(() => {
    (async () => {
      if (await isBiometricEnrolled(session.caregiver.id)) {
        try {
          if (await biometricLogin(name)) { unlock(); return; }
        } catch { /* fall through to PIN */ }
      }
      setShowPin(true);
    })();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const onChange = async (v) => {
    setPin(v); setMsg(null);
    if (v.length < 4) return;
    const res = await verifyPin(session.caregiver.id, v);
    if (res.ok) { unlock(); return; }
    setPin('');
    setMsg(res.locked ? `Locked — try again in ${res.lockedForSec}s` : `Wrong PIN — ${res.remainingAttempts} left.`);
  };

  return (
    <View style={styles.overlay}>
      <Avatar name={name} color={session.caregiver.photo_color} size={72} />
      <Text style={styles.name}>{name}</Text>
      <Text style={styles.sub}>Session locked</Text>
      {msg && <Text style={styles.error}>{msg}</Text>}
      {showPin
        ? <PinPad value={pin} onChange={onChange} />
        : <Pressable onPress={() => setShowPin(true)}><Text style={styles.link}>Use PIN</Text></Pressable>}
      <Pressable onPress={logout}><Text style={styles.link}>Sign out</Text></Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFillObject, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', padding: spacing.xl, zIndex: 10 },
  name: { fontSize: 20, fontWeight: '700', marginTop: spacing.md, color: colors.text },
  sub: { color: colors.textMuted, marginBottom: spacing.sm },
  error: { color: colors.danger, fontWeight: '600', marginBottom: spacing.xs },
  link: { color: colors.primary, fontWeight: '600', padding: spacing.md },
});
