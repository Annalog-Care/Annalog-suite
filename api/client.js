// The ONLY file screens talk to for data. Phase 2 swap: replace each
// function body with `fetch('http://<lan-ip>:3000/...')` — same names,
// same return shapes, zero screen changes.
import {
  CURRENT_CAREGIVER,
  RESIDENTS,
  CONDITIONS,
  EMERGENCY_CONTACTS,
  MEDICATION_ORDERS,
  MEDICATION_ADMINISTRATIONS,
  CALENDAR_EVENTS,
  HEALTH_NOTES,
  REMINDERS,
} from '../data/mockData';

// In-memory "database" — copied so runtime edits don't mutate the source
// arrays, exactly like rows living in Postgres instead of in your code.
const db = {
  administrations: [...MEDICATION_ADMINISTRATIONS],
  visits: CALENDAR_EVENTS.map((v) => ({ ...v })),
  notes: [...HEALTH_NOTES],
  tasks: REMINDERS.map((t) => ({ ...t })),
};

let nextId = 1000;
const newId = (prefix) => `${prefix}${nextId++}`;

// ---- caregiver ----
export async function getCurrentCaregiver() {
  return CURRENT_CAREGIVER;
}

export async function getTodayStats() {
  const visits = db.visits;
  return {
    visits_completed: visits.filter((v) => v.status === 'completed').length,
    visits_total: visits.length,
    tasks_pending: db.tasks.filter((t) => t.status === 'pending').length,
    meds_given_today: db.administrations.filter((a) =>
      a.administered_at.startsWith(todayISO())
    ).length,
  };
}

// ---- residents ----
export async function getResidents() {
  return RESIDENTS;
}

export async function getResident(id) {
  return RESIDENTS.find((r) => r.id === id) ?? null;
}

export async function getConditions(residentId) {
  return CONDITIONS.filter((c) => c.resident_id === residentId);
}

export async function getEmergencyContact(residentId) {
  return EMERGENCY_CONTACTS.find((e) => e.resident_id === residentId) ?? null;
}

// ---- medications ----
export async function getMedicationOrders(residentId) {
  return MEDICATION_ORDERS.filter((m) => m.resident_id === residentId);
}

export async function getAdministrations(residentId) {
  return db.administrations
    .filter((a) => a.resident_id === residentId)
    .sort((a, b) => b.administered_at.localeCompare(a.administered_at));
}

export async function markMedicationGiven(order, note = null) {
  const row = {
    id: newId('a'),
    med_order_id: order.id,
    resident_id: order.resident_id,
    administered_at: new Date().toISOString(),
    status: 'given',
    dose_given: order.dose,
    administered_by: CURRENT_CAREGIVER.id,
    note,
  };
  db.administrations.push(row);
  return row;
}

// ---- visits ----
export async function getVisits() {
  return [...db.visits].sort((a, b) => a.starts_at.localeCompare(b.starts_at));
}

export async function completeVisit(visitId) {
  const visit = db.visits.find((v) => v.id === visitId);
  if (visit) visit.status = 'completed';
  return visit;
}

// ---- notes ----
export async function getNotes(residentId) {
  return db.notes
    .filter((n) => n.resident_id === residentId)
    .sort((a, b) => b.occurred_at.localeCompare(a.occurred_at));
}

export async function addNote(residentId, body) {
  const note = {
    id: newId('n'),
    resident_id: residentId,
    author_id: CURRENT_CAREGIVER.id,
    body,
    occurred_at: new Date().toISOString(),
  };
  db.notes.push(note);
  return note;
}

// ---- tasks ----
export async function getTasks(residentId) {
  return db.tasks
    .filter((t) => t.resident_id === residentId)
    .sort((a, b) => a.due_at.localeCompare(b.due_at));
}

export async function toggleTask(taskId) {
  const task = db.tasks.find((t) => t.id === taskId);
  if (task) task.status = task.status === 'done' ? 'pending' : 'done';
  return task;
}

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}
