import { _setDbForTests } from '../data/store';
import { buildSeed } from '../data/seed';
import { setSession, clearSession } from '../api/session';
import { recordRoomEvent, getPresence, getRoomEvents, getDwellSummary } from '../api/track';

// jest.setup.js already mocks AsyncStorage; give the store a fresh seed per
// test. The track reads call logAccess -> getSession(), which throws without
// an active session, so set one.
beforeEach(() => {
  _setDbForTests(buildSeed());
  setSession({ role: 'admin', caregiver: { id: 'ad1', name: 'Noelani Akana' } });
});
afterEach(() => clearSession());

test('room event updates presence', async () => {
  await recordRoomEvent({ personId: 'cg1', room: 'Room 101', enteredAtIso: new Date().toISOString(), previousRoom: null, previousRoomSeconds: null });
  const presence = await getPresence();
  const malia = presence.find((p) => p.personId === 'cg1');
  expect(malia.room).toBe('Room 101');
  expect(malia.name).toMatch(/Malia/);
  const idle = presence.find((p) => p.personId === 'cg2');
  expect(idle.room).toBeNull();
});

test('events ledger is newest-first and capped', async () => {
  for (let i = 0; i < 5; i++) {
    await recordRoomEvent({ personId: 'cg1', room: `Room 10${(i % 4) + 1}`, enteredAtIso: new Date(Date.now() + i * 1000).toISOString(), previousRoom: null, previousRoomSeconds: null });
  }
  const events = await getRoomEvents({ limit: 3 });
  expect(events).toHaveLength(3);
  expect(events[0].entered_at >= events[1].entered_at).toBe(true);
});

test('dwell summary accumulates seconds per room', async () => {
  const day = new Date().toISOString();
  await recordRoomEvent({ personId: 'cg1', room: 'Room 102', enteredAtIso: day, previousRoom: 'Room 101', previousRoomSeconds: 90 });
  const summary = await getDwellSummary({ dayISO: day.slice(0, 10) });
  const malia = summary.find((s) => s.personId === 'cg1');
  expect(malia.rooms['Room 101']).toBe(90);
});
