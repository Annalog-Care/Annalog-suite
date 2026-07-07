// eMAR: med orders, administrations, and the due/overdue pass computation.
import * as Crypto from 'expo-crypto';
import { all, byId } from '../data/store';
import { insert } from '../data/store';
import { getSession } from './session';
import { scopedResidentIds } from './_scope';
import { logAccess } from './audit';
import { todayISO, atTime } from '../data/dates';

export async function getMedOrders(residentId) {
  await logAccess('read', 'med_orders', residentId);
  const order = { active: 0, on_hold: 1, stopped: 2 };
  return all('med_orders').filter((m) => m.resident_id === residentId)
    .slice().sort((a, b) => order[a.status] - order[b.status] || a.display.localeCompare(b.display));
}

export async function getAdministrations(residentId, medOrderId) {
  await logAccess('read', 'medication_administrations', residentId);
  return all('medication_administrations')
    .filter((a) => a.resident_id === residentId && (!medOrderId || a.med_order_id === medOrderId))
    .slice().sort((a, b) => b.administered_at.localeCompare(a.administered_at));
}

export async function recordAdministration({ resident_id, med_order_id, status, dose_given, note }) {
  const s = getSession();
  const row = {
    id: Crypto.randomUUID(), administered_at: new Date().toISOString(),
    resident_id, med_order_id, status,
    dose_given: status === 'given' ? dose_given : null,
    administered_by: s.caregiver.id, note: note ?? null,
  };
  await insert('medication_administrations', row);
  await logAccess('write', 'medication_administrations', resident_id, { status });
  return row;
}

const TWO_H = 2 * 3600 * 1000, ONE_H = 3600 * 1000;

// Due = a scheduled time today with no administration within ±2h and not more
// than 2h in the future. Overdue once >1h past. PRN / non-active never due.
export async function getDueMeds() {
  const ids = scopedResidentIds();
  const now = Date.now();
  const day = todayISO();
  const out = [];
  for (const o of all('med_orders')) {
    if (!ids.has(o.resident_id) || o.prn || o.status !== 'active') continue;
    for (const t of o.props.schedule.times) {
      const dueMs = new Date(atTime(day, t)).getTime();
      if (dueMs > now + TWO_H) continue; // not yet in window
      // covered by any same-day administration from 2h before the slot onward
      // (a late pass still clears the slot)
      const administered = all('medication_administrations').some((a) =>
        a.med_order_id === o.id && a.administered_at.startsWith(day)
        && new Date(a.administered_at).getTime() >= dueMs - TWO_H);
      if (administered) continue;
      out.push({
        order: o, resident: byId('residents', o.resident_id),
        dueTime: new Date(dueMs).toISOString(), overdue: now > dueMs + ONE_H,
      });
    }
  }
  return out.sort((a, b) => a.dueTime.localeCompare(b.dueTime));
}
