// Admin-only operations: staff, assignments, census, work orders, geofence, settings, dashboard.
import * as Crypto from 'expo-crypto';
import { all, byId, insert, update } from '../data/store';
import { getSession, isAdmin } from './session';
import { logAccess } from './audit';
import { resetPin } from './auth';
import { getDueMeds } from './meds';

function guard() { if (!isAdmin()) throw new Error('admin only'); }

// ---- staff ----
export async function getStaff() {
  guard();
  return all('staff').slice().sort((a, b) => a.family_name.localeCompare(b.family_name));
}

export async function saveStaff(row) {
  guard();
  if (row.id) return update('staff', row.id, row);
  const s = getSession();
  return insert('staff', {
    id: Crypto.randomUUID(), care_setting_id: s.care_setting_id,
    role: 'caregiver', active: true, photo_color: '#00695C', ...row,
  });
}

export async function getStaffDetail(staffId) {
  guard();
  return {
    staff: byId('staff', staffId),
    shifts: all('shifts').filter((x) => x.caregiver_id === staffId)
      .slice().sort((a, b) => b.starts_at.localeCompare(a.starts_at)),
    clockEvents: all('clock_events').filter((x) => x.caregiver_id === staffId)
      .slice().sort((a, b) => b.occurred_at.localeCompare(a.occurred_at)),
    assignments: all('caregiver_assignments')
      .filter((a) => a.caregiver_id === staffId && !a.valid_to)
      .map((a) => ({ ...a, resident: byId('residents', a.resident_id) })),
  };
}

export async function resetStaffPin(staffId) {
  guard();
  await resetPin(staffId);
}

// ---- assignments ----
export async function assignResident(caregiverId, residentId) {
  guard();
  return insert('caregiver_assignments', {
    id: Crypto.randomUUID(), caregiver_id: caregiverId, resident_id: residentId,
    valid_from: new Date().toISOString(), valid_to: null,
  });
}

export async function unassignResident(assignmentId) {
  guard();
  return update('caregiver_assignments', assignmentId, { valid_to: new Date().toISOString() });
}

// ---- census / occupancy / presence / pipeline ----
export async function getFacilityTree() {
  guard();
  return all('units').map((u) => ({
    ...u,
    rooms: all('rooms').filter((r) => r.unit_id === u.id).map((r) => ({
      ...r,
      beds: all('beds').filter((b) => b.room_id === r.id).map((b) => {
        const occ = all('occupancy').find((o) => o.bed_id === b.id && !o.moved_out_at);
        return { ...b, occupant: occ ? byId('residents', occ.resident_id) : null };
      }),
    })),
  }));
}

export async function moveIn(residentId, bedId) {
  guard();
  const open = all('occupancy').find((o) => o.resident_id === residentId && !o.moved_out_at);
  if (open) await update('occupancy', open.id, { moved_out_at: new Date().toISOString() });
  await logAccess('write', 'occupancy', residentId, { bed_id: bedId });
  const existing = all('presence_status').find((p) => p.resident_id === residentId);
  if (!existing) all('presence_status').push({ resident_id: residentId, status: 'present', effective_at: new Date().toISOString(), note: null });
  return insert('occupancy', {
    id: Crypto.randomUUID(), resident_id: residentId, bed_id: bedId,
    moved_in_at: new Date().toISOString(), moved_out_at: null,
  });
}

export async function moveOut(residentId) {
  guard();
  const open = all('occupancy').find((o) => o.resident_id === residentId && !o.moved_out_at);
  if (!open) throw new Error('resident has no bed');
  await logAccess('write', 'occupancy', residentId, { moved_out: true });
  return update('occupancy', open.id, { moved_out_at: new Date().toISOString() });
}

export async function setPresence(residentId, status, note = null) {
  guard();
  const row = all('presence_status').find((p) => p.resident_id === residentId);
  const now = new Date().toISOString();
  if (row) { row.status = status; row.effective_at = now; row.note = note; }
  else all('presence_status').push({ resident_id: residentId, status, effective_at: now, note });
  await logAccess('write', 'presence_status', residentId, { status });
  return row;
}

export async function getPipeline() {
  guard();
  return all('admissions_pipeline').map((p) => ({ ...p, resident: byId('residents', p.resident_id) }));
}

export async function advancePipeline(id, status) {
  guard();
  return update('admissions_pipeline', id, { status });
}

export async function toggleOutstanding(id, index) {
  guard();
  const row = byId('admissions_pipeline', id);
  row.outstanding[index].done = !row.outstanding[index].done;
  return update('admissions_pipeline', id, { outstanding: row.outstanding });
}

// ---- resident admin edits ----
export async function saveResident(row) {
  guard();
  await logAccess('write', 'resident', row.id ?? null);
  if (row.id) return update('residents', row.id, row);
  const s = getSession();
  return insert('residents', { id: Crypto.randomUUID(), care_setting_id: s.care_setting_id, photo_color: '#00838F', ...row });
}

export async function saveFlag(residentId, flagType, value) {
  guard();
  const existing = all('status_flags').find((f) => f.resident_id === residentId && f.flag_type === flagType);
  await logAccess('write', 'status_flags', residentId, { flagType, value });
  if (existing) return update('status_flags', existing.id, { value });
  return insert('status_flags', { id: Crypto.randomUUID(), resident_id: residentId, flag_type: flagType, value });
}

export async function saveDietary(row) {
  guard();
  await logAccess('write', 'dietary_orders', row.resident_id);
  if (row.id) return update('dietary_orders', row.id, row);
  return insert('dietary_orders', { id: Crypto.randomUUID(), status: 'active', restrictions: [], texture: 'regular', ...row });
}

// ---- work orders ----
export async function getWorkOrders({ status } = {}) {
  guard();
  return all('work_orders').filter((w) => !status || w.status === status)
    .map((w) => ({
      ...w,
      asset: w.asset_id ? byId('assets', w.asset_id) : null,
      assignees: all('work_order_assignees').filter((a) => a.work_order_id === w.id)
        .map((a) => ({ ...a, staff: byId('staff', a.staff_id) })),
      notes: all('maintenance_notes').filter((n) => n.work_order_id === w.id)
        .sort((a, b) => b.created_at.localeCompare(a.created_at)),
    }))
    .sort((a, b) => b.opened_at.localeCompare(a.opened_at));
}

export async function saveWorkOrder(row) {
  guard();
  const s = getSession();
  if (row.id) {
    if (row.status === 'done') row.closed_at = new Date().toISOString();
    return update('work_orders', row.id, row);
  }
  return insert('work_orders', {
    id: Crypto.randomUUID(), asset_id: null, opened_by: s.caregiver.id,
    status: 'open', priority: 'normal', opened_at: new Date().toISOString(), closed_at: null, ...row,
  });
}

export async function assignWorkOrder(workOrderId, staffId, role = 'assignee') {
  guard();
  return insert('work_order_assignees', { id: Crypto.randomUUID(), work_order_id: workOrderId, staff_id: staffId, role });
}

export async function addMaintenanceNote(workOrderId, body) {
  guard();
  const s = getSession();
  return insert('maintenance_notes', { id: Crypto.randomUUID(), work_order_id: workOrderId, author_id: s.caregiver.id, body, created_at: new Date().toISOString() });
}

// ---- geofence & settings ----
export async function getGeofence() {
  guard();
  return all('geofences').find((g) => g.kind === 'exterior');
}

export async function updateGeofenceRadius(radiusM) {
  guard();
  const g = all('geofences').find((x) => x.kind === 'exterior');
  return update('geofences', g.id, { definition: { ...g.definition, radius_m: radiusM } });
}

export async function getSettings() {
  guard();
  return all('app_settings')[0];
}

export async function updateSettings(patch) {
  guard();
  return update('app_settings', 'settings', patch);
}

// ---- dashboard ----
export async function getDashboardStats() {
  guard();
  const now = new Date().toISOString();
  const onShift = all('shifts')
    .filter((x) => x.starts_at <= now && x.ends_at >= now && x.status !== 'cancelled')
    .map((x) => {
      const staff = byId('staff', x.caregiver_id);
      const last = all('clock_events').filter((e) => e.caregiver_id === x.caregiver_id)
        .sort((a, b) => b.occurred_at.localeCompare(a.occurred_at))[0] ?? null;
      const session = all('app_sessions').filter((sx) => sx.caregiver_id === x.caregiver_id)
        .sort((a, b) => b.started_at.localeCompare(a.started_at))[0] ?? null;
      return {
        staff, shift: x,
        clockedIn: last?.event_type === 'in',
        locationStatus: session?.location_status ?? last?.geofence_status ?? 'unverified',
      };
    });
  const occupied = all('occupancy').filter((o) => !o.moved_out_at).length;
  const capacity = all('care_settings')[0].capacity;
  const due = await getDueMeds(); // admin session → all residents
  const unacked = all('message_recipients').filter((r) => {
    const m = byId('messages', r.message_id);
    return m && m.type === 'escalation' && !r.acknowledged_at;
  }).length;
  return {
    onShift,
    census: { occupied, capacity },
    overdueMeds: due.filter((d) => d.overdue).length,
    dueMeds: due.length,
    unackedEscalations: unacked,
    incidentsOpen: all('incident_reports').filter((i) => i.status !== 'closed').length,
    workOrdersOpen: all('work_orders').filter((w) => w.status !== 'done').length,
    pipelineActive: all('admissions_pipeline').filter((p) => !['moved_in', 'cancelled'].includes(p.status)).length,
  };
}
