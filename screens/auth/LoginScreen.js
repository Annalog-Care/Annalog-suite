// screens/auth/LoginScreen.js — one login for every Annalog service.
// Email + password (Postgres-backed when USE_BACKEND is on). First sign-in
// with the onboarding default password forces a password change.
import { useState } from 'react';
import {
  KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet,
  Text, TextInput, View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, radius, type, shadow } from '../../theme';
import { useSession } from '../../contexts/SessionContext';
import { listRosterStaff, DEFAULT_PASSWORD } from '../../api/auth';
import { setPassword } from '../../api/authGateway';
import { getStaff } from '../../api/caregiversGateway';
import { USE_BACKEND } from '../../api/config';
import { useApi } from '../../hooks/useApi';

// Demo chips must list accounts that can actually sign in: the Postgres
// staff directory in backend mode, the mock roster otherwise.
async function listSignableAccounts() {
  const staff = USE_BACKEND ? await getStaff() : await listRosterStaff();
  return staff.filter((s) => s.email);
}

export default function LoginScreen() {
  const { passwordLogin } = useSession();
  const [email, setEmail] = useState('');
  const [password, setPasswordInput] = useState('');
  const [newPw, setNewPw] = useState('');
  const [newPw2, setNewPw2] = useState('');
  const [mode, setMode] = useState('login'); // 'login' | 'setPassword'
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const { data: roster } = useApi(listSignableAccounts, []);

  const signIn = async () => {
    setBusy(true); setError(null);
    try {
      // The context only enters the suite when the password isn't the
      // onboarding default; otherwise we stay here and ask for a new one.
      const session = await passwordLogin(email, password);
      if (session.must_set_password) setMode('setPassword');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const saveNewPassword = async () => {
    setBusy(true); setError(null);
    try {
      if (newPw !== newPw2) throw new Error('Passwords do not match');
      await setPassword(email.trim(), newPw);
      await passwordLogin(email, newPw);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.screen}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          <View style={styles.brandRow}>
            <View style={styles.logo}><Text style={styles.logoText}>a</Text></View>
            <Text style={styles.brand}>annalog<Text style={{ color: colors.primary }}>.</Text></Text>
          </View>
          <Text style={styles.headline}>
            {mode === 'login' ? 'Sign in to your suite' : 'Set your password'}
          </Text>
          <Text style={[type.caption, { marginBottom: spacing.lg }]}>
            {mode === 'login'
              ? 'One login for Annalog Care, AnnalogTrack and every Annalog service.'
              : 'You signed in with the onboarding password. Choose your own to continue.'}
          </Text>

          {mode === 'login' ? (
            <>
              <Text style={styles.label}>WORK EMAIL</Text>
              <TextInput
                style={styles.input} value={email} onChangeText={setEmail}
                placeholder="you@halealoha.example" placeholderTextColor={colors.textMuted}
                autoCapitalize="none" autoComplete="email" inputMode="email"
              />
              <Text style={styles.label}>PASSWORD</Text>
              <View style={styles.pwRow}>
                <TextInput
                  style={[styles.input, { flex: 1, marginBottom: 0 }]} value={password}
                  onChangeText={setPasswordInput} placeholder="••••••••"
                  placeholderTextColor={colors.textMuted} secureTextEntry={!showPw}
                  onSubmitEditing={signIn}
                />
                <Pressable onPress={() => setShowPw(!showPw)} hitSlop={8} style={styles.eye}>
                  <Ionicons name={showPw ? 'eye-off-outline' : 'eye-outline'} size={20} color={colors.textMuted} />
                </Pressable>
              </View>
              {error && <Text style={styles.error}>{error}</Text>}
              <Pressable
                onPress={signIn} disabled={busy || !email.trim() || !password}
                style={({ pressed }) => [styles.button, (busy || !email.trim() || !password) && styles.buttonOff, pressed && { opacity: 0.9 }]}
              >
                <Text style={styles.buttonText}>{busy ? 'Signing in…' : 'Sign in'}</Text>
              </Pressable>
              <Text style={[type.caption, { marginTop: spacing.md }]}>
                First time here? Use the onboarding password{' '}
                <Text style={{ fontWeight: '700' }}>{DEFAULT_PASSWORD}</Text> — you'll set your own right away.
              </Text>
            </>
          ) : (
            <>
              <Text style={styles.label}>NEW PASSWORD (MIN 8 CHARACTERS)</Text>
              <TextInput
                style={styles.input} value={newPw} onChangeText={setNewPw}
                placeholder="New password" placeholderTextColor={colors.textMuted} secureTextEntry
              />
              <Text style={styles.label}>CONFIRM PASSWORD</Text>
              <TextInput
                style={styles.input} value={newPw2} onChangeText={setNewPw2}
                placeholder="Repeat it" placeholderTextColor={colors.textMuted} secureTextEntry
                onSubmitEditing={saveNewPassword}
              />
              {error && <Text style={styles.error}>{error}</Text>}
              <Pressable
                onPress={saveNewPassword} disabled={busy || newPw.length < 8 || !newPw2}
                style={({ pressed }) => [styles.button, (busy || newPw.length < 8 || !newPw2) && styles.buttonOff, pressed && { opacity: 0.9 }]}
              >
                <Text style={styles.buttonText}>{busy ? 'Saving…' : 'Save & enter the suite'}</Text>
              </Pressable>
            </>
          )}
        </View>

        {mode === 'login' && roster?.length > 0 && (
          <View style={styles.demo}>
            <Text style={styles.demoLabel}>DEMO ACCOUNTS — TAP TO FILL</Text>
            <View style={styles.demoRow}>
              {roster.map((s) => (
                <Pressable key={s.id} onPress={() => { setEmail(s.email); setPasswordInput(DEFAULT_PASSWORD); }}
                  style={styles.demoChip}>
                  <View style={[styles.demoDot, { backgroundColor: s.photo_color }]} />
                  <Text style={styles.demoName}>{`${s.given_name} ${s.family_name}`}</Text>
                  <Text style={type.caption}>{s.role === 'admin' ? 'admin' : 'caregiver'}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  scroll: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.xl },
  card: {
    width: '100%', maxWidth: 430, backgroundColor: colors.card,
    borderRadius: radius.xl, borderWidth: 1, borderColor: colors.border,
    padding: spacing.xl, ...shadow,
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.xl },
  logo: { width: 34, height: 34, borderRadius: 10, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  logoText: { color: '#fff', fontSize: 22, fontWeight: '900', marginTop: -2 },
  brand: { fontSize: 22, fontWeight: '800', color: colors.text, letterSpacing: -0.5 },
  headline: { ...type.title, marginBottom: spacing.xs },
  label: { fontSize: 11, fontWeight: '700', letterSpacing: 1.2, color: colors.textMuted, marginBottom: spacing.xs, marginTop: spacing.sm },
  input: {
    borderWidth: 1, borderColor: colors.border, borderRadius: radius.md,
    paddingHorizontal: spacing.md, paddingVertical: spacing.md,
    backgroundColor: colors.bg, color: colors.text, fontSize: 15, marginBottom: spacing.sm,
  },
  pwRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.sm },
  eye: { padding: spacing.sm },
  error: { color: colors.danger, fontSize: 13, marginTop: spacing.xs },
  button: {
    backgroundColor: colors.primary, borderRadius: radius.md,
    paddingVertical: spacing.md + 2, alignItems: 'center', marginTop: spacing.lg,
  },
  buttonOff: { opacity: 0.4 },
  buttonText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  demo: { width: '100%', maxWidth: 430, marginTop: spacing.xl },
  demoLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 1.4, color: colors.textMuted, marginBottom: spacing.sm },
  demoRow: { gap: spacing.sm },
  demoChip: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
    backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border,
    borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm,
  },
  demoDot: { width: 10, height: 10, borderRadius: 5 },
  demoName: { ...type.body, fontWeight: '600', flex: 1 },
});
