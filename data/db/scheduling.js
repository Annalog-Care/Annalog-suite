// Seed: scheduling schema — shifts, assignments, clock events, calendar, admissions.
import { daysAgo, daysFromNow, atTime } from '../dates';

const RIDS = ['r1', 'r2', 'r3', 'r4', 'r5', 'r6', 'r7', 'r8'];

export function buildShifts() {
  const defs = [
    ['06:00', '14:00', ['cg1', 'cg2']],
    ['14:00', '22:00', ['cg3']],
    ['22:00', '06:00', ['cg4']],
  ];
  const rows = [];
  for (let d = 7; d >= -7; d--) {
    defs.forEach(([start, end, cgs], si) => cgs.forEach((cg) => {
      const day = daysAgo(d);
      rows.push({
        id: `sh-${d}-${si}-${cg}`, caregiver_id: cg,
        starts_at: atTime(day, start),
        ends_at: atTime(si < 2 ? day : daysAgo(d - 1), end), // night shift ends next day
        role_title: 'Caregiver',
        status: d > 0 ? (d === 3 && cg === 'cg2' ? 'no_show' : 'completed') : 'scheduled',
      });
    }));
  }
  return rows;
}

const ASSIGN = { cg1: ['r1', 'r2', 'r3', 'r4'], cg2: ['r5', 'r6', 'r7', 'r8'], cg3: RIDS, cg4: RIDS };

export const CAREGIVER_ASSIGNMENTS = Object.entries(ASSIGN).flatMap(([cg, rids]) =>
  rids.map((rid) => ({
    id: `ca-${cg}-${rid}`, caregiver_id: cg, resident_id: rid,
    valid_from: atTime(daysAgo(60), '00:00'), valid_to: null,
  })));

export function buildClockEvents(shifts) {
  const rows = [];
  shifts.filter((s) => s.status === 'completed').forEach((s, i) => {
    const inAt = new Date(new Date(s.starts_at).getTime() - 4 * 60000).toISOString();
    const outAt = new Date(new Date(s.ends_at).getTime() + 6 * 60000).toISOString();
    rows.push({ id: `ce-in-${s.id}`, occurred_at: inAt, caregiver_id: s.caregiver_id, event_type: 'in', source: 'app', shift_id: s.id, lat: 19.7297, lng: -155.09, accuracy_m: 12, geofence_status: i % 9 === 0 ? 'outside' : 'inside' });
    rows.push({ id: `ce-out-${s.id}`, occurred_at: outAt, caregiver_id: s.caregiver_id, event_type: 'out', source: 'app', shift_id: s.id, lat: 19.7297, lng: -155.09, accuracy_m: 12, geofence_status: 'inside' });
  });
  return rows;
}

export const CALENDAR_EVENTS = [
  { id: 'ev1', kind: 'activity', title: 'Morning stretch circle', starts_at: atTime(daysAgo(0), '09:30'), ends_at: atTime(daysAgo(0), '10:00'), rrule: 'FREQ=DAILY', resident_id: null, caregiver_id: 'cg1', props: {} },
  { id: 'ev2', kind: 'activity', title: 'Bingo afternoon', starts_at: atTime(daysAgo(0), '14:30'), ends_at: atTime(daysAgo(0), '15:30'), rrule: 'FREQ=WEEKLY;BYDAY=WE', resident_id: null, caregiver_id: 'cg3', props: {} },
  { id: 'ev3', kind: 'appointment', title: 'Podiatry — Dorothy', starts_at: atTime(daysFromNow(2), '10:00'), ends_at: atTime(daysFromNow(2), '11:00'), rrule: null, resident_id: 'r5', caregiver_id: 'cg2', props: { location: 'Hilo Foot Clinic' } },
  { id: 'ev4', kind: 'appointment', title: 'Cardiology follow-up — George', starts_at: atTime(daysAgo(0), '11:00'), ends_at: atTime(daysAgo(0), '12:30'), rrule: null, resident_id: 'r7', caregiver_id: 'cg2', props: { location: 'Hilo Medical Center' } },
  { id: 'ev5', kind: 'visit', title: 'Family visit — Watanabe', starts_at: atTime(daysFromNow(1), '13:00'), ends_at: atTime(daysFromNow(1), '15:00'), rrule: null, resident_id: 'r1', caregiver_id: null, props: {} },
  { id: 'ev6', kind: 'visit', title: 'Hospice check-in — Ruth', starts_at: atTime(daysFromNow(3), '09:00'), ends_at: atTime(daysFromNow(3), '10:00'), rrule: 'FREQ=WEEKLY;BYDAY=FR', resident_id: 'r6', caregiver_id: null, props: {} },
  { id: 'ev7', kind: 'care_task', title: 'Weekly weights — all residents', starts_at: atTime(daysFromNow(1), '07:00'), ends_at: atTime(daysFromNow(1), '08:00'), rrule: 'FREQ=WEEKLY;BYDAY=MO', resident_id: null, caregiver_id: 'cg1', props: {} },
  { id: 'ev8', kind: 'care_task', title: 'Shower day — Thomas', starts_at: atTime(daysAgo(0), '16:00'), ends_at: atTime(daysAgo(0), '16:45'), rrule: 'FREQ=WEEKLY;BYDAY=MO,TH', resident_id: 'r4', caregiver_id: 'cg3', props: {} },
  { id: 'ev9', kind: 'activity', title: 'Ukulele hour', starts_at: atTime(daysFromNow(2), '15:00'), ends_at: atTime(daysFromNow(2), '16:00'), rrule: 'FREQ=WEEKLY;BYDAY=TH', resident_id: null, caregiver_id: 'cg3', props: {} },
  { id: 'ev10', kind: 'appointment', title: 'Dental cleaning — Betty', starts_at: atTime(daysFromNow(5), '09:30'), ends_at: atTime(daysFromNow(5), '10:30'), rrule: null, resident_id: 'r8', caregiver_id: 'cg2', props: { location: 'Aloha Dental' } },
  { id: 'ev11', kind: 'visit', title: 'Pre-admission tour — Walter Pang', starts_at: atTime(daysFromNow(1), '10:00'), ends_at: atTime(daysFromNow(1), '11:00'), rrule: null, resident_id: 'r9', caregiver_id: null, props: {} },
  { id: 'ev12', kind: 'care_task', title: 'Med room inventory', starts_at: atTime(daysFromNow(4), '13:00'), ends_at: atTime(daysFromNow(4), '14:00'), rrule: 'FREQ=MONTHLY', resident_id: null, caregiver_id: 'cg1', props: {} },
];

export const ADMISSIONS_PIPELINE = [
  { id: 'ap1', resident_id: 'r8', status: 'moved_in', move_in_date: daysAgo(40), outstanding: [{ item: 'TB clearance', done: true }, { item: 'Physician orders', done: true }, { item: 'Contract signed', done: true }] },
  { id: 'ap2', resident_id: 'r9', status: 'prospective', move_in_date: daysFromNow(14), outstanding: [{ item: 'TB clearance', done: true }, { item: 'Physician orders', done: false }, { item: 'Contract signed', done: false }, { item: 'Deposit received', done: false }] },
];
