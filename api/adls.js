// ADL events — the full Katz-style set, each recorded with an assist level,
// the way PointClickCare/AlayaCare-class products chart daily living.
import { randomUUID } from '../utils/uuid';
import { all, insert } from '../data/store';
import { getSession } from './session';
import { logAccess } from './audit';
import { todayISO } from '../data/dates';

export const ADL_KINDS = [
  'bathing', 'dressing', 'grooming', 'oral_care', 'toileting',
  'continence', 'transferring', 'ambulation', 'eating', 'other',
];

// Older events used a smaller vocabulary; map them onto the Katz set so
// history and summaries stay coherent.
export const LEGACY_KINDS = { shower: 'bathing', feeding: 'eating', mobility: 'ambulation' };
export const normalizeKind = (kind) => LEGACY_KINDS[kind] ?? kind;

export const ASSIST_LEVELS = [
  'independent', 'supervision', 'limited_assist', 'extensive_assist', 'total_dependence',
];

export const adlLabel = (kind) => normalizeKind(kind).replace(/_/g, ' ');
export const assistLabel = (level) => (level ?? '').replace(/_/g, ' ');

export async function getAdlEvents(residentId, { days = 7 } = {}) {
  await logAccess('read', 'adl_events', residentId);
  const cutoff = new Date(Date.now() - days * 86400 * 1000).toISOString();
  return all('adl_events')
    .filter((e) => e.resident_id === residentId && e.occurred_at >= cutoff)
    .slice().sort((a, b) => b.occurred_at.localeCompare(a.occurred_at));
}

export async function recordAdl({ resident_id, kind, assist_level = null, props = {} }) {
  if (!ADL_KINDS.includes(normalizeKind(kind))) throw new Error(`unknown ADL kind: ${kind}`);
  if (assist_level && !ASSIST_LEVELS.includes(assist_level)) {
    throw new Error(`unknown assist level: ${assist_level}`);
  }
  const s = getSession();
  const row = {
    id: randomUUID(), occurred_at: new Date().toISOString(),
    resident_id, kind: normalizeKind(kind), assist_level, props,
    recorded_by: s.caregiver.id,
  };
  await insert('adl_events', row);
  await logAccess('write', 'adl_events', resident_id, { kind: row.kind, assist_level });
  return row;
}

export async function getAdlSummary(residentId) {
  const day = todayISO();
  const counts = Object.fromEntries(ADL_KINDS.map((k) => [k, 0]));
  all('adl_events')
    .filter((e) => e.resident_id === residentId && e.occurred_at.startsWith(day))
    .forEach((e) => {
      const k = normalizeKind(e.kind);
      counts[k] = (counts[k] ?? 0) + 1;
    });
  return counts;
}
