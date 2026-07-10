import { fmtDur, sinceLabel } from '../utils/duration';

test('formats seconds', () => {
  expect(fmtDur(42)).toBe('42s');
  expect(fmtDur(65)).toBe('1m 05s');
  expect(fmtDur(3700)).toBe('1h 01m');
});

test('since label renders a time', () => {
  expect(sinceLabel('2026-07-10T14:41:00.000Z')).toMatch(/since/);
});
