// auth.remote.js — email/password auth against AnuAnnalogBackend + Postgres.
// Same names and return shapes as the password functions in api/auth.js.
import { BACKEND_URL } from './config';
import { randomUUID } from '../utils/uuid';
import { setSession, peekSession, clearSession } from './session';

async function postJson(path, body) {
  const res = await fetch(`${BACKEND_URL}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `backend ${res.status}`);
  return data;
}

export async function loginWithPassword(email, password) {
  const { staff, mustSetPassword } = await postJson('/api/auth/login', { email, password });
  const session = {
    caregiver: staff,
    role: staff.role ?? 'caregiver',
    care_setting_id: staff.care_setting_id ?? null,
    location_status: 'remote',
    started_at: new Date().toISOString(),
    session_id: randomUUID(),
  };
  setSession(session);
  return { ...session, must_set_password: mustSetPassword };
}

export async function setPassword(email, newPassword) {
  await postJson('/api/auth/set-password', { email, newPassword });
}

export async function logout() {
  if (peekSession()) clearSession();
}
