import { buildSeed } from '../data/seed';

const db = buildSeed();
const ids = (t) => new Set(db[t].map((r) => r.id));

test('counts', () => {
  expect(db.residents).toHaveLength(9); // r1..r8 admitted + r9 prospect
  expect(db.staff).toHaveLength(6);
  expect(db.med_orders.length).toBeGreaterThanOrEqual(16);
  expect(db.vitals_observations.length).toBeGreaterThan(400);
  expect(db.medication_administrations.length).toBeGreaterThan(100);
});

test('referential integrity', () => {
  const residentIds = ids('residents'), staffIds = ids('staff'), orderIds = ids('med_orders');
  db.med_orders.forEach((o) => expect(residentIds.has(o.resident_id)).toBe(true));
  db.medication_administrations.forEach((a) => {
    expect(orderIds.has(a.med_order_id)).toBe(true);
    expect(staffIds.has(a.administered_by)).toBe(true);
  });
  db.occupancy.forEach((o) => expect(ids('beds').has(o.bed_id)).toBe(true));
  db.caregiver_assignments.forEach((a) => expect(staffIds.has(a.caregiver_id)).toBe(true));
});

test('every admitted resident has a bed, presence, care plan, dietary order', () => {
  db.residents.filter((r) => r.id !== 'r9').forEach((r) => {
    expect(db.occupancy.some((o) => o.resident_id === r.id && !o.moved_out_at)).toBe(true);
    expect(db.presence_status.some((p) => p.resident_id === r.id)).toBe(true);
    expect(db.care_plans.some((c) => c.resident_id === r.id)).toBe(true);
    expect(db.dietary_orders.some((d) => d.resident_id === r.id)).toBe(true);
  });
});

test('active non-prn orders carry a schedule', () => {
  db.med_orders.filter((o) => o.status === 'active' && !o.prn)
    .forEach((o) => expect(o.props.schedule.times.length).toBeGreaterThan(0));
});

test('an unacked escalation exists for the demo', () => {
  const esc = db.messages.filter((m) => m.type === 'escalation').map((m) => m.id);
  expect(db.message_recipients.some((r) => esc.includes(r.message_id) && !r.acknowledged_at)).toBe(true);
});
