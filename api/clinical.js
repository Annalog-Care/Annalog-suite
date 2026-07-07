import * as Crypto from 'expo-crypto';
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

export async function addNote(residentId, body) {
  const s = getSession();
  const note = {
    id: Crypto.randomUUID(), resident_id: residentId, author_id: s.caregiver.id,
    body, occurred_at: new Date().toISOString(),
  };
  await insert('health_notes', note);
  await logAccess('write', 'health_notes', residentId);
  return note;
}

export async function getDocuments(residentId) {
  await logAccess('read', 'clinical_documents', residentId);
  return all('clinical_documents').filter((d) => d.resident_id === residentId);
}
