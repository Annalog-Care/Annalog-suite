// Seed: schema extensions — incident reports and family engagement log.
// These don't exist in AnnalogDatabase yet; shapes documented in the spec (§4.4).
import { daysAgo, atTime } from '../dates';

export const INCIDENT_REPORTS = [
  {
    id: 'inc1', resident_id: 'r4', reported_by: 'cg3', occurred_at: atTime(daysAgo(2), '18:40'),
    location: 'Room 104', incident_type: 'fall', severity: 'moderate',
    description: 'Found on floor next to bed after dinner. Alert, oriented ×1 (baseline). Assisted back to bed with two-person lift.',
    witnesses: ['cg3'], injuries: ['Bruise on left forearm'],
    immediate_actions: 'Vitals taken (stable), neuro checks started, bed lowered, fall mat placed.',
    notified: { family: true, physician: true, state: false },
    status: 'submitted', review_notes: null, reviewed_by: null, closed_at: null,
  },
  {
    id: 'inc2', resident_id: 'r2', reported_by: 'cg1', occurred_at: atTime(daysAgo(8), '17:05'),
    location: 'Med room', incident_type: 'medication_error', severity: 'minor',
    description: 'Warfarin evening dose given 55 minutes late due to shift-change handoff gap.',
    witnesses: [], injuries: [],
    immediate_actions: 'Dose given at 17:55, prescriber notified, no adverse effects observed.',
    notified: { family: false, physician: true, state: false },
    status: 'closed', review_notes: 'Handoff checklist updated to include pending med passes.', reviewed_by: 'ad1', closed_at: atTime(daysAgo(6), '10:00'),
  },
];

export const FAMILY_UPDATES = [
  { id: 'fu1', resident_id: 'r1', author_id: 'cg1', body: 'Ellie won bingo twice this afternoon and taught the table her card-shuffling trick.', occurred_at: atTime(daysAgo(1), '16:10'), visibility: 'family', props: { activity: 'bingo' } },
  { id: 'fu2', resident_id: 'r1', author_id: 'cg3', body: 'Great appetite this week — she especially loved the kalua pork night.', occurred_at: atTime(daysAgo(4), '18:30'), visibility: 'family', props: {} },
  { id: 'fu3', resident_id: 'r3', author_id: 'cg2', body: 'Grace walked to the garden and back with her walker today, no knee pain.', occurred_at: atTime(daysAgo(2), '10:45'), visibility: 'family', props: { activity: 'walk' } },
  { id: 'fu4', resident_id: 'r5', author_id: 'cg2', body: 'Dot joined ukulele hour and sang along to every song.', occurred_at: atTime(daysAgo(3), '15:40'), visibility: 'family', props: { activity: 'music' } },
  { id: 'fu5', resident_id: 'r5', author_id: 'cg1', body: 'Reminder: podiatry visit scheduled this week — we will send an update after.', occurred_at: atTime(daysAgo(1), '09:20'), visibility: 'family', props: {} },
  { id: 'fu6', resident_id: 'r3', author_id: 'cg1', body: 'Internal: daughter Maria asked for a call after next PT session.', occurred_at: atTime(daysAgo(1), '11:00'), visibility: 'internal', props: {} },
];
