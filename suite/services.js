// suite/services.js — the Annalog product catalog.
// The portal renders one tile per service the signed-in role can use.
// status 'live' routes to the service's navigator; 'soon' routes to the
// branded placeholder page.
export const SERVICES = [
  { key: 'care', name: 'Annalog Care', tagline: 'Resident EHR & daily care', icon: 'medkit', accent: '#1D7A8C', status: 'live', roles: ['admin', 'caregiver'] },
  { key: 'track', name: 'AnnalogTrack', tagline: 'Live team location', icon: 'locate', accent: '#2743F0', status: 'live', roles: ['admin', 'caregiver'] },
  { key: 'facilities', name: 'AnnalogFacilities', tagline: 'Work orders, assets & inspections', icon: 'construct', accent: '#B26A00', status: 'soon', roles: ['admin'] },
  { key: 'hr', name: 'AnnalogHR', tagline: 'Staff, credentials & payroll', icon: 'id-card', accent: '#6A1B9A', status: 'soon', roles: ['admin'] },
  { key: 'connect', name: 'AnnalogConnect', tagline: 'Family portal & updates', icon: 'people-circle', accent: '#AD1457', status: 'soon', roles: ['admin', 'caregiver'] },
  { key: 'insights', name: 'AnnalogInsights', tagline: 'Analytics & benchmarks', icon: 'bar-chart', accent: '#0E8F7A', status: 'soon', roles: ['admin'] },
];

export function servicesForRole(role) {
  return SERVICES.filter((s) => s.roles.includes(role));
}

export function serviceByKey(key) {
  return SERVICES.find((s) => s.key === key) ?? null;
}
