import { _setDbForTests } from '../data/store';
import { buildSeed } from '../data/seed';
import { setSession, clearSession } from '../api/session';
import { recordAdl, getAdlSummary, ADL_KINDS, ASSIST_LEVELS } from '../api/adls';
import { addSoapNote, get24hReport } from '../api/clinical';
import { getChartBanner } from '../api/residents';

beforeEach(() => {
  _setDbForTests(buildSeed());
  setSession({ role: 'caregiver', caregiver: { id: 'cg1', name: 'Malia' }, care_setting_id: 'cs1' });
});
afterEach(() => clearSession());

test('Katz ADL set with assist levels', async () => {
  expect(ADL_KINDS).toEqual(expect.arrayContaining(['bathing', 'dressing', 'grooming', 'oral_care', 'toileting', 'continence', 'transferring', 'ambulation', 'eating']));
  const row = await recordAdl({ resident_id: 'r1', kind: 'bathing', assist_level: 'limited_assist' });
  expect(row.assist_level).toBe('limited_assist');
  await expect(recordAdl({ resident_id: 'r1', kind: 'bathing', assist_level: 'a-lot' })).rejects.toThrow(/assist level/);
  await expect(recordAdl({ resident_id: 'r1', kind: 'juggling' })).rejects.toThrow(/unknown ADL/);
});

test('legacy ADL kinds map onto the Katz set in summaries', async () => {
  await recordAdl({ resident_id: 'r1', kind: 'shower', assist_level: 'supervision' });
  const summary = await getAdlSummary('r1');
  expect(summary.bathing).toBeGreaterThanOrEqual(1);
  expect(summary.shower).toBeUndefined();
});

test('SOAP notes land in the 24h report with resident context', async () => {
  await addSoapNote('r2', { subjective: 'Says hip hurts', objective: 'Grimacing on transfer', assessment: 'Pain uncontrolled', plan: 'PRN + notify RN' });
  const report = await get24hReport();
  const mine = report.find((n) => n.kind === 'soap' && n.resident_id === 'r2');
  expect(mine.soap.plan).toMatch(/PRN/);
  expect(mine.resident.family_name).toBe('Mendes');
  expect(mine.body).toContain('S: Says hip hurts');
});

test('chart banner has flags, room and active allergies', async () => {
  const banner = await getChartBanner('r2');
  expect(banner.resident.room).toBeTruthy();
  expect(banner.resident.flags.some((f) => f.flag_type === 'dnr' && f.value === 'yes')).toBe(true);
  expect(banner.allergies[0].substance).toBe('Sulfa drugs');
});
