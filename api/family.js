// Family engagement log (schema extension).
import * as Crypto from 'expo-crypto';
import { all, insert } from '../data/store';
import { getSession } from './session';
import { logAccess } from './audit';

export async function getFamilyUpdates(residentId) {
  await logAccess('read', 'family_updates', residentId);
  return all('family_updates').filter((f) => f.resident_id === residentId)
    .slice().sort((a, b) => b.occurred_at.localeCompare(a.occurred_at));
}

export async function postFamilyUpdate({ resident_id, body, visibility = 'family', props = {} }) {
  const s = getSession();
  const row = {
    id: Crypto.randomUUID(), resident_id, author_id: s.caregiver.id,
    body, occurred_at: new Date().toISOString(), visibility, props,
  };
  await insert('family_updates', row);
  await logAccess('write', 'family_updates', resident_id);
  return row;
}
