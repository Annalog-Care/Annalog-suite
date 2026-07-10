import { SERVICES, servicesForRole } from '../suite/services';

test('registry has care and track live for both roles', () => {
  const keys = SERVICES.map((s) => s.key);
  expect(keys).toEqual(expect.arrayContaining(['care', 'track', 'facilities', 'hr', 'connect', 'insights']));
  for (const role of ['admin', 'caregiver']) {
    const mine = servicesForRole(role).map((s) => s.key);
    expect(mine).toEqual(expect.arrayContaining(['care', 'track']));
  }
});

test('caregivers do not see admin-only services', () => {
  expect(servicesForRole('caregiver').map((s) => s.key)).not.toContain('hr');
});

test('every service has required tile fields', () => {
  for (const s of SERVICES) {
    expect(s).toEqual(expect.objectContaining({
      key: expect.any(String), name: expect.any(String), tagline: expect.any(String),
      icon: expect.any(String), accent: expect.stringMatching(/^#/), status: expect.stringMatching(/^(live|soon)$/),
    }));
  }
});
