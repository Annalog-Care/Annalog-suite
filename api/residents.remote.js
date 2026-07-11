// residents.remote.js — the "real backend" version of the residents API.
//
// It exposes the SAME function names and SAME return shapes as the mock
// api/residents.js, but instead of reading local seed data it makes HTTP calls
// to the AnnalogBackend, which in turn reads Postgres. Because the shapes match,
// the screens don't know or care which one they're using.
import { BACKEND_URL } from './config';

async function getJson(path) {
  const res = await fetch(`${BACKEND_URL}${path}`);
  if (!res.ok) throw new Error(`backend ${res.status}: ${await res.text()}`);
  return res.json();
}

// Mirrors mock getResidents(opts). Scoping/auth is not enforced yet on the
// server, so opts is accepted but currently ignored — the backend returns all
// residents. (Auth-based scoping is the natural next endpoint to add.)
export async function getResidents(_opts = {}) {
  return getJson('/api/residents');
}

// Mirrors mock getResidentOverview(residentId). The backend currently returns
// the core resident record (with room/presence/flags). Contacts, provider,
// dietary and care-team are separate normalized tables and are the next slice
// to expose — until then they come back empty so the screen still renders.
export async function getResidentOverview(residentId) {
  const r = await getJson(`/api/residents/${residentId}`);
  return {
    resident: r,
    room: r.room,
    flags: r.flags,
    presence: r.presence,
    contacts: [],
    provider: null,
    dietary: null,
    careTeam: [],
  };
}
