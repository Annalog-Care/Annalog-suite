// GPS-stamped clock in/out (EVV-style), linked to today's shift.
import * as Crypto from 'expo-crypto';
import { all, insert } from '../data/store';
import { getSession } from './session';
import { checkGeofence } from './auth';

export async function getClockState() {
  const s = getSession();
  const mine = all('clock_events').filter((e) => e.caregiver_id === s.caregiver.id)
    .slice().sort((a, b) => b.occurred_at.localeCompare(a.occurred_at));
  const lastEvent = mine[0] ?? null;
  return { clockedIn: lastEvent?.event_type === 'in', lastEvent };
}

async function record(eventType) {
  const s = getSession();
  const geo = await checkGeofence();
  const now = new Date().toISOString();
  const shift = all('shifts').find((x) =>
    x.caregiver_id === s.caregiver.id && x.starts_at <= now && x.ends_at >= now) ?? null;
  const row = {
    id: Crypto.randomUUID(), occurred_at: now, caregiver_id: s.caregiver.id,
    event_type: eventType, source: 'app', shift_id: shift?.id ?? null,
    lat: geo.lat ?? null, lng: geo.lng ?? null, accuracy_m: geo.accuracy_m ?? null,
    geofence_status: geo.status,
  };
  await insert('clock_events', row);
  if (geo.lat != null) {
    await insert('position_pings', {
      id: Crypto.randomUUID(), occurred_at: now, subject_kind: 'caregiver',
      subject_id: s.caregiver.id, source: 'app_gps',
      lat: geo.lat, lng: geo.lng, accuracy_m: geo.accuracy_m ?? null,
    });
  }
  return row;
}

export async function clockIn() { return record('in'); }
export async function clockOut() { return record('out'); }

export async function getClockEvents({ caregiverId } = {}) {
  const s = getSession();
  const target = caregiverId ?? s.caregiver.id;
  return all('clock_events').filter((e) => e.caregiver_id === target)
    .slice().sort((a, b) => b.occurred_at.localeCompare(a.occurred_at));
}
