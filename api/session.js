// In-memory session for the signed-in staff member.
let current = null;

export function setSession(s) { current = s; }
export function getSession() {
  if (!current) throw new Error('no active session');
  return current;
}
export function peekSession() { return current; }
export function clearSession() { current = null; }
export function isAdmin() { return getSession().role === 'admin'; }
