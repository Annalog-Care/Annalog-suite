// HIPAA-style PHI access log. Reads are app-emitted (api functions call logAccess).
import * as Crypto from 'expo-crypto';
import { all, insert } from '../data/store';
import { getSession, isAdmin } from './session';

export async function logAccess(action, entity, subjectResidentId, context = {}) {
  const s = getSession();
  await insert('phi_access', {
    id: Crypto.randomUUID(), event_time: new Date().toISOString(),
    actor: s.caregiver.id, action, entity,
    subject_resident_id: subjectResidentId ?? null, context,
  });
}

export async function getAuditLog({ actor, residentId, entity, from, to } = {}) {
  if (!isAdmin()) throw new Error('admin only');
  return all('phi_access')
    .filter((r) => (!actor || r.actor === actor)
      && (!residentId || r.subject_resident_id === residentId)
      && (!entity || r.entity.includes(entity))
      && (!from || r.event_time >= from) && (!to || r.event_time <= to))
    .slice().sort((a, b) => b.event_time.localeCompare(a.event_time));
}
