// ADL events: toileting, shower, feeding, mobility.
import * as Crypto from 'expo-crypto';
import { all, insert } from '../data/store';
import { getSession } from './session';
import { logAccess } from './audit';
import { todayISO } from '../data/dates';

export const ADL_KINDS = ['toileting', 'shower', 'feeding', 'mobility', 'other'];

export async function getAdlEvents(residentId, { days = 7 } = {}) {
  await logAccess('read', 'adl_events', residentId);
  const cutoff = new Date(Date.now() - days * 86400 * 1000).toISOString();
  return all('adl_events')
    .filter((e) => e.resident_id === residentId && e.occurred_at >= cutoff)
    .slice().sort((a, b) => b.occurred_at.localeCompare(a.occurred_at));
}

export async function recordAdl({ resident_id, kind, props = {} }) {
  const s = getSession();
  const row = {
    id: Crypto.randomUUID(), occurred_at: new Date().toISOString(),
    resident_id, kind, props, recorded_by: s.caregiver.id,
  };
  await insert('adl_events', row);
  await logAccess('write', 'adl_events', resident_id, { kind });
  return row;
}

export async function getAdlSummary(residentId) {
  const day = todayISO();
  const counts = Object.fromEntries(ADL_KINDS.map((k) => [k, 0]));
  all('adl_events')
    .filter((e) => e.resident_id === residentId && e.occurred_at.startsWith(day))
    .forEach((e) => { counts[e.kind] = (counts[e.kind] ?? 0) + 1; });
  return counts;
}
