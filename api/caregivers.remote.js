// caregivers.remote.js — the "real backend" version of the caregiver/staff API.
//
// Same function names and return shapes as the mock admin.getStaff /
// getStaffDetail, but the data comes over HTTP from AnnalogBackend, which reads
// it from the directory.staff + directory.caregiver tables in Postgres.
import { BACKEND_URL } from './config';

async function getJson(path) {
  const res = await fetch(`${BACKEND_URL}${path}`);
  if (!res.ok) throw new Error(`backend ${res.status}: ${await res.text()}`);
  return res.json();
}

// Mirrors mock getStaff(): a sorted list of caregivers.
export async function getStaff() {
  return getJson('/api/caregivers');
}

// Mirrors mock getStaffDetail(): { staff, shifts, clockEvents, assignments }.
// shifts/clockEvents/assignments come back empty until those endpoints exist.
export async function getStaffDetail(staffId) {
  return getJson(`/api/caregivers/${staffId}`);
}
