// Vitals observations (LOINC-coded) with abnormal-range flagging.
import * as Crypto from 'expo-crypto';
import { all, byId, insert } from '../data/store';
import { getSession } from './session';
import { scopedResidentIds } from './_scope';
import { logAccess } from './audit';

export const VITAL_TYPES = [
  { code: '8480-6', label: 'Systolic BP', unit: 'mmHg', min: 90, max: 140 },
  { code: '8462-4', label: 'Diastolic BP', unit: 'mmHg', min: 60, max: 90 },
  { code: '8867-4', label: 'Pulse', unit: 'bpm', min: 55, max: 100 },
  { code: '2708-6', label: 'SpO2', unit: '%', min: 92, max: 100 },
  { code: '8310-5', label: 'Temperature', unit: '°F', min: 97, max: 99.5 },
  { code: '29463-7', label: 'Weight', unit: 'lb', min: null, max: null },
  { code: '2339-0', label: 'Glucose', unit: 'mg/dL', min: 70, max: 180 },
  { code: '72514-3', label: 'Pain (0–10)', unit: '', min: 0, max: 3 },
];

export function vitalType(code) { return VITAL_TYPES.find((v) => v.code === code); }

export function isAbnormal(code, value) {
  const t = vitalType(code);
  if (!t || t.min === null) return false;
  return value < t.min || value > t.max;
}

export async function getVitals(residentId, code) {
  await logAccess('read', 'vitals_observations', residentId);
  return all('vitals_observations')
    .filter((v) => v.resident_id === residentId && (!code || v.code === code))
    .slice().sort((a, b) => a.observed_at.localeCompare(b.observed_at));
}

export async function recordVital({ resident_id, code, value_numeric, unit, method = 'manual' }) {
  const s = getSession();
  const row = {
    id: Crypto.randomUUID(), observed_at: new Date().toISOString(),
    resident_id, code_system: 'loinc', code, value_numeric, unit, method,
    props: { recorded_by: s.caregiver.id },
  };
  await insert('vitals_observations', row);
  await logAccess('write', 'vitals_observations', resident_id, { code });
  return row;
}

export async function getAbnormalVitals({ hours = 24 } = {}) {
  const ids = scopedResidentIds();
  const cutoff = new Date(Date.now() - hours * 3600 * 1000).toISOString();
  return all('vitals_observations')
    .filter((v) => ids.has(v.resident_id) && v.observed_at >= cutoff && isAbnormal(v.code, v.value_numeric))
    .map((obs) => ({ obs, resident: byId('residents', obs.resident_id), type: vitalType(obs.code) }))
    .sort((a, b) => b.obs.observed_at.localeCompare(a.obs.observed_at));
}
