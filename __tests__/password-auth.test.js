import { _setDbForTests } from '../data/store';
import { buildSeed } from '../data/seed';
import { clearSession } from '../api/session';
import { loginWithPassword, setPassword, DEFAULT_PASSWORD } from '../api/auth';

beforeEach(() => {
  _setDbForTests(buildSeed());
  clearSession();
});

test('first sign-in with onboarding default forces a password change', async () => {
  const s = await loginWithPassword('malia@halealoha.example', DEFAULT_PASSWORD);
  expect(s.must_set_password).toBe(true);
  expect(s.caregiver.given_name).toBe('Malia');
  expect(s.role).toBe('caregiver');
});

test('wrong password and unknown email are rejected', async () => {
  await expect(loginWithPassword('malia@halealoha.example', 'wrong')).rejects.toThrow(/Incorrect/);
  await expect(loginWithPassword('nobody@nowhere.example', DEFAULT_PASSWORD)).rejects.toThrow(/No account/);
});

test('after setting a password, it is required and default stops working', async () => {
  await setPassword('malia@halealoha.example', 'super-secret-9');
  const s = await loginWithPassword('malia@halealoha.example', 'super-secret-9');
  expect(s.must_set_password).toBe(false);
  clearSession();
  await expect(loginWithPassword('malia@halealoha.example', DEFAULT_PASSWORD)).rejects.toThrow(/Incorrect/);
});

test('short passwords are refused', async () => {
  await expect(setPassword('malia@halealoha.example', 'short')).rejects.toThrow(/8 characters/);
});
