// Mock data shaped EXACTLY like the Annalog Postgres schema, so that in
// Phase 2 the real API can return these same objects and no screen changes.
// Table each array mirrors is noted above it. Demo data only — no real PHI.

// facility__care_setting
export const CARE_SETTING = {
  id: 'cs1',
  name: 'Hale Aloha Care Home',
  kind: 'residential_care_home',
  timezone: 'Pacific/Honolulu',
};

// directory__caregiver — the hardcoded "logged in" user (no auth in prototype)
export const CURRENT_CAREGIVER = {
  id: 'cg1',
  care_setting_id: 'cs1',
  given_name: 'Malia',
  family_name: 'Kahale',
  email: 'malia.kahale@haleAloha.example',
  phone: '808-555-0142',
  role_title: 'Lead Caregiver',
  hired_on: '2023-04-17',
};

// directory__resident (room comes from the facility__occupancy→bed→room join;
// flattened here because the app only ever displays it)
export const RESIDENTS = [
  {
    id: 'r1', care_setting_id: 'cs1',
    given_name: 'Eleanor', family_name: 'Watanabe', nickname: 'Ellie',
    dob: '1941-03-22', sex: 'female', phone: '808-555-0101', email: null,
    mailing_address: { line1: '12 Plumeria Ln', city: 'Hilo', state: 'HI', postal_code: '96720' },
    room: '101',
  },
  {
    id: 'r2', care_setting_id: 'cs1',
    given_name: 'Harold', family_name: 'Mendes', nickname: 'Hal',
    dob: '1938-11-04', sex: 'male', phone: null, email: null,
    mailing_address: { line1: '88 Koa St', city: 'Hilo', state: 'HI', postal_code: '96720' },
    room: '102',
  },
  {
    id: 'r3', care_setting_id: 'cs1',
    given_name: 'Grace', family_name: 'Alvarez', nickname: null,
    dob: '1946-07-30', sex: 'female', phone: '808-555-0134', email: 'gracea@example.com',
    mailing_address: { line1: '5 Ohia Ave', city: 'Keaau', state: 'HI', postal_code: '96749' },
    room: '103',
  },
  {
    id: 'r4', care_setting_id: 'cs1',
    given_name: 'Thomas', family_name: 'Ikeda', nickname: 'Tom',
    dob: '1935-01-15', sex: 'male', phone: null, email: null,
    mailing_address: { line1: '210 Banyan Dr', city: 'Hilo', state: 'HI', postal_code: '96720' },
    room: '104',
  },
  {
    id: 'r5', care_setting_id: 'cs1',
    given_name: 'Dorothy', family_name: 'Nakamura', nickname: 'Dot',
    dob: '1943-09-09', sex: 'female', phone: '808-555-0177', email: null,
    mailing_address: { line1: '47 Lehua St', city: 'Hilo', state: 'HI', postal_code: '96720' },
    room: '105',
  },
];

// clinical__condition (code shown as plain text for the demo; real rows
// reference clinical__terminology_code)
export const CONDITIONS = [
  { id: 'c1', resident_id: 'r1', code: 'Type 2 Diabetes', clinical_status: 'active', onset_date: '2012-06-01', notes: 'Diet-controlled with metformin.' },
  { id: 'c2', resident_id: 'r1', code: 'Hypertension', clinical_status: 'active', onset_date: '2009-02-14', notes: null },
  { id: 'c3', resident_id: 'r2', code: 'COPD', clinical_status: 'active', onset_date: '2015-10-20', notes: 'Uses rescue inhaler PRN.' },
  { id: 'c4', resident_id: 'r2', code: 'Atrial Fibrillation', clinical_status: 'active', onset_date: '2018-03-05', notes: 'On anticoagulant.' },
  { id: 'c5', resident_id: 'r3', code: 'Osteoarthritis', clinical_status: 'active', onset_date: '2016-08-11', notes: 'Knees; uses walker.' },
  { id: 'c6', resident_id: 'r4', code: "Alzheimer's Disease", clinical_status: 'active', onset_date: '2020-12-01', notes: 'Mid-stage; sundowning in evenings.' },
  { id: 'c7', resident_id: 'r4', code: 'Hypothyroidism', clinical_status: 'active', onset_date: '2011-04-22', notes: null },
  { id: 'c8', resident_id: 'r5', code: 'Chronic Kidney Disease (Stage 3)', clinical_status: 'active', onset_date: '2019-05-30', notes: 'Renal diet.' },
];

// Flattened join of directory__party + directory__resident_party_role
// (role = 'emergency_contact')
export const EMERGENCY_CONTACTS = [
  { resident_id: 'r1', display_name: 'Susan Watanabe-Lee', phone: '808-555-0201', relationship_detail: 'Daughter' },
  { resident_id: 'r2', display_name: 'Rita Mendes', phone: '808-555-0202', relationship_detail: 'Wife' },
  { resident_id: 'r3', display_name: 'Marco Alvarez', phone: '808-555-0203', relationship_detail: 'Son' },
  { resident_id: 'r4', display_name: 'Karen Ikeda', phone: '808-555-0204', relationship_detail: 'Daughter' },
  { resident_id: 'r5', display_name: 'James Nakamura', phone: '808-555-0205', relationship_detail: 'Nephew' },
];

// clinical__medication_order (code = drug name for the demo)
export const MEDICATION_ORDERS = [
  { id: 'm1', resident_id: 'r1', code: 'Metformin', dose: '500 mg', route: 'oral', frequency: 'twice daily with meals', prn: false, status: 'active' },
  { id: 'm2', resident_id: 'r1', code: 'Lisinopril', dose: '10 mg', route: 'oral', frequency: 'every morning', prn: false, status: 'active' },
  { id: 'm3', resident_id: 'r2', code: 'Albuterol inhaler', dose: '2 puffs', route: 'inhaled', frequency: 'as needed for shortness of breath', prn: true, status: 'active' },
  { id: 'm4', resident_id: 'r2', code: 'Apixaban', dose: '5 mg', route: 'oral', frequency: 'twice daily', prn: false, status: 'active' },
  { id: 'm5', resident_id: 'r3', code: 'Acetaminophen', dose: '650 mg', route: 'oral', frequency: 'as needed for joint pain', prn: true, status: 'active' },
  { id: 'm6', resident_id: 'r4', code: 'Donepezil', dose: '10 mg', route: 'oral', frequency: 'every evening', prn: false, status: 'active' },
  { id: 'm7', resident_id: 'r4', code: 'Levothyroxine', dose: '75 mcg', route: 'oral', frequency: 'every morning, empty stomach', prn: false, status: 'active' },
  { id: 'm8', resident_id: 'r5', code: 'Calcitriol', dose: '0.25 mcg', route: 'oral', frequency: 'once daily', prn: false, status: 'active' },
];

// clinical__medication_administration — starts with yesterday's doses;
// "mark as given" appends rows here at runtime
export const MEDICATION_ADMINISTRATIONS = [
  { id: 'a1', med_order_id: 'm1', resident_id: 'r1', administered_at: '2026-07-06T08:05:00-10:00', status: 'given', dose_given: '500 mg', administered_by: 'cg1', note: null },
  { id: 'a2', med_order_id: 'm2', resident_id: 'r1', administered_at: '2026-07-06T08:05:00-10:00', status: 'given', dose_given: '10 mg', administered_by: 'cg1', note: null },
  { id: 'a3', med_order_id: 'm4', resident_id: 'r2', administered_at: '2026-07-06T08:20:00-10:00', status: 'given', dose_given: '5 mg', administered_by: 'cg1', note: null },
];

// scheduling__calendar_event with kind='visit'. In the real table `status`
// lives in the props jsonb column; flattened here for convenience.
export const CALENDAR_EVENTS = [
  { id: 'v1', kind: 'visit', title: 'Morning meds & vitals', starts_at: '2026-07-07T08:00:00-10:00', ends_at: '2026-07-07T08:30:00-10:00', resident_id: 'r1', caregiver_id: 'cg1', status: 'completed' },
  { id: 'v2', kind: 'visit', title: 'Breathing check & meds', starts_at: '2026-07-07T09:00:00-10:00', ends_at: '2026-07-07T09:30:00-10:00', resident_id: 'r2', caregiver_id: 'cg1', status: 'completed' },
  { id: 'v3', kind: 'visit', title: 'Physical therapy walk', starts_at: '2026-07-07T10:30:00-10:00', ends_at: '2026-07-07T11:00:00-10:00', resident_id: 'r3', caregiver_id: 'cg1', status: 'upcoming' },
  { id: 'v4', kind: 'visit', title: 'Lunch assistance', starts_at: '2026-07-07T12:00:00-10:00', ends_at: '2026-07-07T12:45:00-10:00', resident_id: 'r4', caregiver_id: 'cg1', status: 'upcoming' },
  { id: 'v5', kind: 'visit', title: 'Wound dressing change', starts_at: '2026-07-07T14:00:00-10:00', ends_at: '2026-07-07T14:30:00-10:00', resident_id: 'r5', caregiver_id: 'cg1', status: 'upcoming' },
  { id: 'v6', kind: 'visit', title: 'Evening meds & sundowning check', starts_at: '2026-07-07T17:30:00-10:00', ends_at: '2026-07-07T18:00:00-10:00', resident_id: 'r4', caregiver_id: 'cg1', status: 'upcoming' },
];

// clinical__health_note
export const HEALTH_NOTES = [
  { id: 'n1', resident_id: 'r1', author_id: 'cg1', body: 'Blood sugar 132 before breakfast. Ate well, good spirits.', occurred_at: '2026-07-07T08:25:00-10:00' },
  { id: 'n2', resident_id: 'r2', author_id: 'cg1', body: 'Mild wheezing this morning; used inhaler at 9:10, resolved by 9:25.', occurred_at: '2026-07-07T09:28:00-10:00' },
  { id: 'n3', resident_id: 'r4', author_id: 'cg1', body: 'Restless last evening around 6pm. Calmed with music. Slept through the night.', occurred_at: '2026-07-06T21:00:00-10:00' },
  { id: 'n4', resident_id: 'r5', author_id: 'cg1', body: 'Dressing on left heel changed. Wound smaller, no drainage.', occurred_at: '2026-07-05T14:20:00-10:00' },
];

// comms__reminder — used as the per-resident task checklist.
// status: 'pending' | 'done'
export const REMINDERS = [
  { id: 't1', resident_id: 'r1', recipient_caregiver_id: 'cg1', body: 'Check blood sugar before dinner', due_at: '2026-07-07T17:00:00-10:00', status: 'pending' },
  { id: 't2', resident_id: 'r1', recipient_caregiver_id: 'cg1', body: 'Refill pill organizer for the week', due_at: '2026-07-07T15:00:00-10:00', status: 'done' },
  { id: 't3', resident_id: 'r2', recipient_caregiver_id: 'cg1', body: 'Count inhaler doses remaining', due_at: '2026-07-07T16:00:00-10:00', status: 'pending' },
  { id: 't4', resident_id: 'r3', recipient_caregiver_id: 'cg1', body: 'Encourage 10-minute walk after lunch', due_at: '2026-07-07T13:00:00-10:00', status: 'pending' },
  { id: 't5', resident_id: 'r4', recipient_caregiver_id: 'cg1', body: 'Lay out photo album for afternoon activity', due_at: '2026-07-07T14:30:00-10:00', status: 'done' },
  { id: 't6', resident_id: 'r5', recipient_caregiver_id: 'cg1', body: 'Confirm renal diet tray with kitchen', due_at: '2026-07-07T11:00:00-10:00', status: 'pending' },
];
