import { randomUUID } from '../utils/uuid';
import { all, insert } from '../data/store';
import { getSession } from './session';
import { logAccess } from './audit';

export async function getConditions(residentId) {
  await logAccess('read', 'conditions', residentId);
  return all('conditions').filter((c) => c.resident_id === residentId);
}

export async function getAllergies(residentId) {
  await logAccess('read', 'allergies', residentId);
  return all('allergies').filter((a) => a.resident_id === residentId);
}

export async function getImmunizations(residentId) {
  await logAccess('read', 'immunizations', residentId);
  return all('immunizations').filter((i) => i.resident_id === residentId)
    .slice().sort((a, b) => b.administered_on.localeCompare(a.administered_on));
}

export async function getNotes(residentId) {
  await logAccess('read', 'health_notes', residentId);
  return all('health_notes').filter((n) => n.resident_id === residentId)
    .slice().sort((a, b) => b.occurred_at.localeCompare(a.occurred_at));
}

// kind: 'narrative' (default) or 'soap'. SOAP notes carry the four classic
// sections; body holds a flattened copy so search and old readers still work.
export async function addNote(residentId, body, { kind = 'narrative', soap = null } = {}) {
  const s = getSession();
  const note = {
    id: randomUUID(), resident_id: residentId, author_id: s.caregiver.id,
    kind, soap, body, occurred_at: new Date().toISOString(),
  };
  await insert('health_notes', note);
  await logAccess('write', 'health_notes', residentId, { kind });
  return note;
}

export async function addSoapNote(residentId, { subjective, objective, assessment, plan }) {
  const soap = { subjective, objective, assessment, plan };
  const body = [
    subjective && `S: ${subjective}`, objective && `O: ${objective}`,
    assessment && `A: ${assessment}`, plan && `P: ${plan}`,
  ].filter(Boolean).join('\n');
  return addNote(residentId, body, { kind: 'soap', soap });
}

// The 24-hour report: every note across the whole census in the last day,
// newest first — what the incoming shift reads at handoff.
export async function get24hReport() {
  const cutoff = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const notes = all('health_notes')
    .filter((n) => n.occurred_at >= cutoff)
    .slice().sort((a, b) => b.occurred_at.localeCompare(a.occurred_at));
  const residents = Object.fromEntries(all('residents').map((r) => [r.id, r]));
  const staff = Object.fromEntries(all('staff').map((s) => [s.id, s]));
  await logAccess('read', 'health_notes', '24h_report');
  return notes.map((n) => ({
    ...n,
    resident: residents[n.resident_id] ?? null,
    author: staff[n.author_id] ?? null,
  }));
}

export async function getDocuments(residentId) {
  await logAccess('read', 'clinical_documents', residentId);
  return all('clinical_documents').filter((d) => d.resident_id === residentId);
}
