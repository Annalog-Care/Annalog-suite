import { all, byId } from '../data/store';
import { scopedResidentIds } from './_scope';
import { logAccess } from './audit';

export function decorateResident(r) {
  const occ = all('occupancy').find((o) => o.resident_id === r.id && !o.moved_out_at);
  const bed = occ ? byId('beds', occ.bed_id) : null;
  const room = bed ? byId('rooms', bed.room_id) : null;
  return {
    ...r,
    room: room ? room.number : null,
    presence: all('presence_status').find((p) => p.resident_id === r.id) ?? null,
    flags: all('status_flags').filter((f) => f.resident_id === r.id),
  };
}

// Chart banner: the always-visible safety strip at the top of a resident's
// chart — identity, room, code status, risk flags, active allergies.
export async function getChartBanner(residentId) {
  const r = byId('residents', residentId);
  if (!r) throw new Error(`no resident ${residentId}`);
  await logAccess('read', 'resident_banner', residentId);
  return {
    resident: decorateResident(r),
    allergies: all('allergies').filter((a) => a.resident_id === residentId && a.active),
  };
}

export async function getResidents(opts = {}) {
  const ids = scopedResidentIds(opts);
  await logAccess('read', 'resident_list', null, { count: ids.size });
  return all('residents').filter((r) => ids.has(r.id)).map(decorateResident)
    .sort((a, b) => a.family_name.localeCompare(b.family_name));
}

export async function getResidentOverview(residentId) {
  const resident = byId('residents', residentId);
  if (!resident) throw new Error(`no resident ${residentId}`);
  await logAccess('read', 'resident_overview', residentId);
  const roles = all('resident_party_roles').filter((x) => x.resident_id === residentId);
  const d = decorateResident(resident);
  const providerRole = roles.find((x) => x.role === 'preferred_provider');
  return {
    resident: d, room: d.room, flags: d.flags, presence: d.presence,
    contacts: roles.filter((x) => x.role !== 'preferred_provider')
      .map((x) => ({ party: byId('parties', x.party_id), role: x.role }))
      .filter((c) => c.party),
    provider: providerRole ? byId('providers', providerRole.party_id) : null,
    dietary: all('dietary_orders').find((x) => x.resident_id === residentId) ?? null,
    careTeam: all('care_team_memberships').filter((x) => x.resident_id === residentId)
      .map((x) => ({ ...x, party: byId('parties', x.party_id) })),
  };
}
