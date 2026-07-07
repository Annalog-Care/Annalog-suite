// Incident reports (schema extension): submit → admin review queue → closed.
import * as Crypto from 'expo-crypto';
import { all, insert, update } from '../data/store';
import { getSession, isAdmin } from './session';
import { logAccess } from './audit';

export const INCIDENT_TYPES = ['fall', 'injury', 'medication_error', 'behavioral', 'elopement', 'other'];
export const SEVERITIES = ['minor', 'moderate', 'severe', 'critical'];

export async function getIncidents({ residentId, status } = {}) {
  await logAccess('read', 'incident_reports', residentId ?? null);
  return all('incident_reports')
    .filter((i) => (!residentId || i.resident_id === residentId) && (!status || i.status === status))
    .slice().sort((a, b) => b.occurred_at.localeCompare(a.occurred_at));
}

export async function submitIncident(report) {
  const s = getSession();
  const row = {
    id: Crypto.randomUUID(), reported_by: s.caregiver.id,
    occurred_at: report.occurred_at ?? new Date().toISOString(),
    witnesses: [], injuries: [],
    notified: { family: false, physician: false, state: false },
    ...report,
    status: 'submitted', review_notes: null, reviewed_by: null, closed_at: null,
  };
  await insert('incident_reports', row);
  await logAccess('write', 'incident_reports', row.resident_id, { incident_type: row.incident_type });
  return row;
}

export async function reviewIncident(id, { status, review_notes }) {
  if (!isAdmin()) throw new Error('admin only');
  const s = getSession();
  const patch = { status, review_notes: review_notes ?? null, reviewed_by: s.caregiver.id };
  if (status === 'closed') patch.closed_at = new Date().toISOString();
  const row = await update('incident_reports', id, patch);
  await logAccess('write', 'incident_review', row.resident_id, { status });
  return row;
}
