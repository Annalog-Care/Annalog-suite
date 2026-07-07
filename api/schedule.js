// Shifts and the facility calendar.
import * as Crypto from 'expo-crypto';
import { all, insert, update } from '../data/store';
import { getSession, isAdmin } from './session';
import { scopedResidentIds } from './_scope';

export async function getMyShifts() {
  const s = getSession();
  const now = new Date().toISOString();
  const mine = all('shifts').filter((x) => x.caregiver_id === s.caregiver.id);
  return {
    upcoming: mine.filter((x) => x.ends_at >= now).sort((a, b) => a.starts_at.localeCompare(b.starts_at)),
    past: mine.filter((x) => x.ends_at < now).sort((a, b) => b.starts_at.localeCompare(a.starts_at)),
  };
}

export async function getShifts({ caregiverId, from, to } = {}) {
  return all('shifts')
    .filter((x) => (!caregiverId || x.caregiver_id === caregiverId)
      && (!from || x.starts_at >= from) && (!to || x.starts_at <= to))
    .slice().sort((a, b) => a.starts_at.localeCompare(b.starts_at));
}

export async function createShift({ caregiver_id, starts_at, ends_at, role_title = 'Caregiver' }) {
  if (!isAdmin()) throw new Error('admin only');
  return insert('shifts', { id: Crypto.randomUUID(), caregiver_id, starts_at, ends_at, role_title, status: 'scheduled' });
}

export async function updateShiftStatus(shiftId, status) {
  if (!isAdmin()) throw new Error('admin only');
  return update('shifts', shiftId, { status });
}

export async function getCalendarEvents({ date, residentId } = {}) {
  const ids = scopedResidentIds();
  return all('calendar_events')
    .filter((e) => (e.resident_id === null || ids.has(e.resident_id))
      && (!residentId || e.resident_id === residentId)
      && (!date || e.starts_at.startsWith(date) || e.rrule))
    .slice().sort((a, b) => a.starts_at.localeCompare(b.starts_at));
}

export async function createCalendarEvent({ kind, title, starts_at, ends_at, rrule = null, resident_id = null, caregiver_id = null, props = {} }) {
  return insert('calendar_events', { id: Crypto.randomUUID(), kind, title, starts_at, ends_at, rrule, resident_id, caregiver_id, props });
}
