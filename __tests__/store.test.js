import { initStore, all, insert, update, resetStore, _setDbForTests } from '../data/store';

beforeEach(async () => { _setDbForTests(null); await initStore(); });

test('initStore seeds tables', async () => {
  expect(all('residents').length).toBeGreaterThan(0);
  expect(all('staff').length).toBeGreaterThan(0);
});

test('insert adds a row', async () => {
  const n = all('health_notes').length;
  await insert('health_notes', { id: 'x1', resident_id: 'r1', body: 'hi' });
  expect(all('health_notes')).toHaveLength(n + 1);
});

test('update works on mutable tables', async () => {
  const shift = all('shifts')[0];
  await update('shifts', shift.id, { status: 'cancelled' });
  expect(all('shifts')[0].status).toBe('cancelled');
});

test('update throws on append-only tables', async () => {
  await insert('vitals_observations', { id: 'v-x', resident_id: 'r1' });
  await expect(update('vitals_observations', 'v-x', { value_numeric: 1 }))
    .rejects.toThrow(/append-only/);
});

test('unknown table throws', () => {
  expect(() => all('nope')).toThrow(/unknown table/);
});

test('resetStore restores seed', async () => {
  await insert('health_notes', { id: 'x2', resident_id: 'r1', body: 'tmp' });
  await resetStore();
  expect(all('health_notes').find((r) => r.id === 'x2')).toBeUndefined();
});
