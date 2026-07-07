// Caregiver visibility scoping via scheduling.caregiver_assignment.
import { all } from '../data/store';
import { getSession } from './session';

export function scopedResidentIds({ includeAll = false } = {}) {
  const s = getSession();
  if (s.role === 'admin' || includeAll) return new Set(all('residents').map((r) => r.id));
  const now = new Date().toISOString();
  return new Set(all('caregiver_assignments')
    .filter((a) => a.caregiver_id === s.caregiver.id && a.valid_from <= now && (!a.valid_to || a.valid_to > now))
    .map((a) => a.resident_id));
}
