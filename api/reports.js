// Admin reports over the clinical/scheduling history, with plain-text export.
import { all, byId } from '../data/store';
import { isAdmin } from './session';
import { isAbnormal, vitalType } from './vitals';
import { atTime } from '../data/dates';

function guard() { if (!isAdmin()) throw new Error('admin only'); }
const inRange = (ts, from, to) => (!from || ts >= from) && (!to || ts <= to);
const name = (t, id) => { const r = byId(t, id); return r ? `${r.given_name} ${r.family_name}` : id; };

export async function emarExceptions({ from, to } = {}) {
  guard();
  const exceptions = all('medication_administrations')
    .filter((a) => a.status !== 'given' && inRange(a.administered_at, from, to))
    .map((a) => ({ kind: a.status, at: a.administered_at, resident: name('residents', a.resident_id), med: byId('med_orders', a.med_order_id)?.display ?? '?', note: a.note }));
  // missed = scheduled time >2h past with no administration within ±2h
  const missed = [];
  const now = Date.now();
  for (const o of all('med_orders')) {
    if (o.prn || o.status !== 'active') continue;
    for (let d = 7; d >= 0; d--) {
      const day = new Date(now - d * 86400000).toISOString().slice(0, 10);
      for (const t of o.props.schedule.times) {
        const dueMs = new Date(atTime(day, t)).getTime();
        const dueISO = new Date(dueMs).toISOString();
        if (dueMs > now - 2 * 3600000 || !inRange(dueISO, from, to)) continue;
        const covered = all('medication_administrations').some((a) =>
          a.med_order_id === o.id && Math.abs(new Date(a.administered_at).getTime() - dueMs) <= 2 * 3600000);
        if (!covered) missed.push({ kind: 'missed', at: dueISO, resident: name('residents', o.resident_id), med: o.display, note: null });
      }
    }
  }
  return [...exceptions, ...missed].sort((a, b) => b.at.localeCompare(a.at));
}

export async function vitalsOutOfRange({ from, to } = {}) {
  guard();
  return all('vitals_observations')
    .filter((v) => inRange(v.observed_at, from, to) && isAbnormal(v.code, v.value_numeric))
    .map((v) => ({ at: v.observed_at, resident: name('residents', v.resident_id), type: vitalType(v.code)?.label ?? v.code, value: `${v.value_numeric} ${v.unit}` }))
    .sort((a, b) => b.at.localeCompare(a.at));
}

export async function adlCompletion({ from, to } = {}) {
  guard();
  const byResident = {};
  all('adl_events').filter((e) => inRange(e.occurred_at, from, to)).forEach((e) => {
    const key = name('residents', e.resident_id);
    byResident[key] = byResident[key] ?? { resident: key, toileting: 0, shower: 0, feeding: 0, mobility: 0, other: 0, total: 0 };
    byResident[key][e.kind] += 1;
    byResident[key].total += 1;
  });
  return Object.values(byResident).sort((a, b) => a.resident.localeCompare(b.resident));
}

export async function attendance({ from, to } = {}) {
  guard();
  const shifts = all('shifts').filter((s) => inRange(s.starts_at, from, to));
  const offFence = all('clock_events').filter((e) => inRange(e.occurred_at, from, to) && e.geofence_status === 'outside');
  const overrides = all('app_sessions').filter((s) => inRange(s.started_at, from, to) && s.location_status === 'outside_override');
  const unverified = all('app_sessions').filter((s) => inRange(s.started_at, from, to) && s.location_status === 'unverified');
  return {
    scheduled: shifts.length,
    completed: shifts.filter((s) => s.status === 'completed').length,
    noShows: shifts.filter((s) => s.status === 'no_show')
      .map((s) => ({ caregiver: name('staff', s.caregiver_id), at: s.starts_at })),
    offFenceClockEvents: offFence.map((e) => ({ caregiver: name('staff', e.caregiver_id), at: e.occurred_at })),
    overrideLogins: overrides.length,
    unverifiedSessions: unverified.length,
  };
}

export async function familyActivity({ from, to } = {}) {
  guard();
  return all('family_updates')
    .filter((f) => inRange(f.occurred_at, from, to) && f.visibility === 'family')
    .map((f) => ({ at: f.occurred_at, resident: name('residents', f.resident_id), author: name('staff', f.author_id), body: f.body }))
    .sort((a, b) => b.at.localeCompare(a.at));
}

export function exportText(title, rows) {
  const lines = [title, '='.repeat(title.length), ''];
  if (Array.isArray(rows)) {
    rows.forEach((r) => lines.push(
      typeof r === 'string' ? r
        : Object.entries(r).map(([k, v]) => `${k}: ${v}`).join(' | ')));
  } else {
    Object.entries(rows).forEach(([k, v]) => lines.push(`${k}: ${JSON.stringify(v)}`));
  }
  return lines.join('\n');
}
