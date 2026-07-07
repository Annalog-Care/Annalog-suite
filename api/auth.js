// Login portal: roster, PIN (salted hash in SecureStore, lockout), device
// biometrics (Face ID via expo-local-authentication), geofence check, sessions.
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import * as Crypto from 'expo-crypto';
import * as LocalAuthentication from 'expo-local-authentication';
import * as Location from 'expo-location';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { all, byId, insert, update } from '../data/store';

// SecureStore has no web implementation — fall back to AsyncStorage (localStorage)
// in the browser. PINs are still stored as salted hashes either way.
const secureGet = (k) => (Platform.OS === 'web' ? AsyncStorage.getItem(k) : SecureStore.getItemAsync(k));
const secureSet = (k, v) => (Platform.OS === 'web' ? AsyncStorage.setItem(k, v) : SecureStore.setItemAsync(k, v));
const secureDel = (k) => (Platform.OS === 'web' ? AsyncStorage.removeItem(k) : SecureStore.deleteItemAsync(k));
import { setSession, peekSession, clearSession } from './session';
import { distanceMeters } from '../utils/geo';

const attempts = {}; // staffId -> { count, lockedUntil }
const MAX_ATTEMPTS = 5, LOCK_MS = 30_000;
const pinKey = (id) => `annalog.pin.${id}`;
const bioKey = (id) => `annalog.bio.${id}`;

export async function listRosterStaff() {
  return all('staff').filter((s) => s.active)
    .slice().sort((a, b) => a.given_name.localeCompare(b.given_name));
}

async function hashPin(salt, pin) {
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${salt}:${pin}`);
}

export async function hasPin(staffId) {
  return (await secureGet(pinKey(staffId))) !== null;
}

export async function setPin(staffId, pin) {
  const salt = Crypto.randomUUID();
  const hash = await hashPin(salt, pin);
  await secureSet(pinKey(staffId), JSON.stringify({ salt, hash }));
  attempts[staffId] = { count: 0, lockedUntil: 0 };
}

export async function resetPin(staffId) {
  await secureDel(pinKey(staffId));
  attempts[staffId] = { count: 0, lockedUntil: 0 };
}

export async function verifyPin(staffId, pin) {
  const a = attempts[staffId] ?? (attempts[staffId] = { count: 0, lockedUntil: 0 });
  const now = Date.now();
  if (a.lockedUntil > now) {
    return { ok: false, locked: true, remainingAttempts: 0, lockedForSec: Math.ceil((a.lockedUntil - now) / 1000) };
  }
  const raw = await secureGet(pinKey(staffId));
  if (!raw) return { ok: false, locked: false, remainingAttempts: MAX_ATTEMPTS, lockedForSec: 0 };
  const { salt, hash } = JSON.parse(raw);
  if ((await hashPin(salt, pin)) === hash) {
    attempts[staffId] = { count: 0, lockedUntil: 0 };
    return { ok: true, locked: false, remainingAttempts: MAX_ATTEMPTS, lockedForSec: 0 };
  }
  a.count += 1;
  if (a.count >= MAX_ATTEMPTS) { a.lockedUntil = now + LOCK_MS; a.count = 0; }
  const locked = a.lockedUntil > now;
  return { ok: false, locked, remainingAttempts: Math.max(0, MAX_ATTEMPTS - a.count), lockedForSec: locked ? LOCK_MS / 1000 : 0 };
}

export async function biometricAvailable() {
  try {
    return (await LocalAuthentication.hasHardwareAsync()) && (await LocalAuthentication.isEnrolledAsync());
  } catch { return false; }
}
export async function isBiometricEnrolled(staffId) {
  return (await secureGet(bioKey(staffId))) === '1';
}
export async function enrollBiometric(staffId) { await secureSet(bioKey(staffId), '1'); }
export async function biometricLogin(displayName) {
  const res = await LocalAuthentication.authenticateAsync({
    promptMessage: `Unlock Annalog for ${displayName}`,
    cancelLabel: 'Use PIN', disableDeviceFallback: true,
  });
  return res.success;
}

export async function checkGeofence() {
  let status;
  try {
    ({ status } = await Location.requestForegroundPermissionsAsync());
  } catch { return { status: 'unverified', reason: 'unavailable' }; }
  if (status !== 'granted') return { status: 'unverified', reason: 'permission_denied' };
  try {
    const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    const fence = all('geofences').find((g) => g.kind === 'exterior');
    const point = { lat: pos.coords.latitude, lng: pos.coords.longitude };
    const distance = distanceMeters(point, fence.definition.center);
    return {
      status: distance <= fence.definition.radius_m ? 'inside' : 'outside',
      lat: point.lat, lng: point.lng,
      accuracy_m: pos.coords.accuracy, distance_m: Math.round(distance),
    };
  } catch {
    return { status: 'unverified', reason: 'unavailable' };
  }
}

export async function login(staffId, geofence, { override = false } = {}) {
  const staff = byId('staff', staffId);
  if (!staff || !staff.active) throw new Error('unknown staff member');
  let locationStatus = geofence.status;
  if (geofence.status === 'outside' && staff.role !== 'admin') {
    if (!override) throw new Error('outside geofence: override required');
    locationStatus = 'outside_override';
  }
  const session = {
    caregiver: staff, role: staff.role, care_setting_id: staff.care_setting_id,
    location_status: locationStatus, started_at: new Date().toISOString(),
    session_id: Crypto.randomUUID(),
  };
  setSession(session);
  await insert('app_sessions', {
    id: session.session_id, caregiver_id: staffId,
    started_at: session.started_at, ended_at: null, location_status: locationStatus,
  });
  if (geofence.lat != null) {
    await insert('position_pings', {
      id: Crypto.randomUUID(), occurred_at: session.started_at,
      subject_kind: 'caregiver', subject_id: staffId, source: 'app_gps',
      lat: geofence.lat, lng: geofence.lng, accuracy_m: geofence.accuracy_m ?? null,
    });
  }
  return session;
}

export async function logout() {
  const s = peekSession();
  if (s) await update('app_sessions', s.session_id, { ended_at: new Date().toISOString() });
  clearSession();
}
