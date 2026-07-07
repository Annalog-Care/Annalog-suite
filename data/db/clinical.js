// Seed: clinical schema — conditions, allergies, immunizations, flags, diet,
// med orders, care plans, notes, and generated history (administrations, vitals, ADLs).
import { daysAgo, daysFromNow, atTime } from '../dates';

export const CONDITIONS = [
  { id: 'c1', resident_id: 'r1', code_system: 'snomed', code: '44054006', display: 'Type 2 Diabetes', clinical_status: 'active', onset_date: '2012-06-01', notes: 'Diet-controlled with metformin.' },
  { id: 'c2', resident_id: 'r1', code_system: 'snomed', code: '38341003', display: 'Hypertension', clinical_status: 'active', onset_date: '2009-02-14', notes: null },
  { id: 'c3', resident_id: 'r2', code_system: 'snomed', code: '13645005', display: 'COPD', clinical_status: 'active', onset_date: '2015-10-20', notes: 'Rescue inhaler PRN.' },
  { id: 'c4', resident_id: 'r2', code_system: 'snomed', code: '49436004', display: 'Atrial fibrillation', clinical_status: 'active', onset_date: '2018-03-05', notes: 'On warfarin.' },
  { id: 'c5', resident_id: 'r3', code_system: 'snomed', code: '396275006', display: 'Osteoarthritis', clinical_status: 'active', onset_date: '2016-08-11', notes: 'Knees; uses walker.' },
  { id: 'c6', resident_id: 'r3', code_system: 'snomed', code: '235595009', display: 'GERD', clinical_status: 'active', onset_date: '2014-04-02', notes: null },
  { id: 'c7', resident_id: 'r4', code_system: 'snomed', code: '26929004', display: "Alzheimer's disease", clinical_status: 'active', onset_date: '2020-12-01', notes: 'Mid-stage; sundowning in evenings.' },
  { id: 'c8', resident_id: 'r4', code_system: 'snomed', code: '40930008', display: 'Hypothyroidism', clinical_status: 'active', onset_date: '2011-04-22', notes: null },
  { id: 'c9', resident_id: 'r5', code_system: 'snomed', code: '433144002', display: 'Chronic kidney disease stage 3', clinical_status: 'active', onset_date: '2019-05-30', notes: 'Renal diet.' },
  { id: 'c10', resident_id: 'r6', code_system: 'snomed', code: '42343007', display: 'Congestive heart failure', clinical_status: 'active', onset_date: '2021-02-17', notes: 'Daily weights.' },
  { id: 'c11', resident_id: 'r7', code_system: 'snomed', code: '49049000', display: "Parkinson's disease", clinical_status: 'active', onset_date: '2018-09-12', notes: 'Fall risk.' },
  { id: 'c12', resident_id: 'r8', code_system: 'snomed', code: '35489007', display: 'Depression', clinical_status: 'remission', onset_date: '2015-01-20', notes: 'Stable on sertraline.' },
];

export const ALLERGIES = [
  { id: 'al1', resident_id: 'r1', substance: 'Penicillin', category: 'medication', severity: 'severe', reaction: 'Hives, difficulty breathing', active: true },
  { id: 'al2', resident_id: 'r2', substance: 'Sulfa drugs', category: 'medication', severity: 'moderate', reaction: 'Rash', active: true },
  { id: 'al3', resident_id: 'r3', substance: 'Shellfish', category: 'food', severity: 'severe', reaction: 'Anaphylaxis', active: true },
  { id: 'al4', resident_id: 'r4', substance: 'Latex', category: 'environment', severity: 'mild', reaction: 'Skin irritation', active: true },
  { id: 'al5', resident_id: 'r5', substance: 'Codeine', category: 'medication', severity: 'moderate', reaction: 'Nausea, confusion', active: true },
  { id: 'al6', resident_id: 'r6', substance: 'Peanuts', category: 'food', severity: 'moderate', reaction: 'Swelling', active: true },
  { id: 'al7', resident_id: 'r7', substance: 'Aspirin', category: 'medication', severity: 'mild', reaction: 'Stomach upset', active: false },
  { id: 'al8', resident_id: 'r8', substance: 'Dust mites', category: 'environment', severity: 'mild', reaction: 'Sneezing', active: true },
];

const RIDS = ['r1', 'r2', 'r3', 'r4', 'r5', 'r6', 'r7', 'r8'];

export const IMMUNIZATIONS = [
  ...RIDS.flatMap((rid, i) => [
    { id: `im-flu-${rid}`, resident_id: rid, vaccine: 'Influenza (2025–2026)', administered_on: daysAgo(200 + i * 3), lot: `FLU-77${i}`, site: 'left deltoid', administered_by: 'cg1' },
    { id: `im-cov-${rid}`, resident_id: rid, vaccine: 'COVID-19 booster', administered_on: daysAgo(150 + i * 2), lot: `CV-31${i}`, site: 'right deltoid', administered_by: 'cg3' },
  ]),
  { id: 'im-shx-r1', resident_id: 'r1', vaccine: 'Shingrix (dose 2)', administered_on: daysAgo(400), lot: 'SHX-112', site: 'left deltoid', administered_by: 'cg1' },
  { id: 'im-shx-r3', resident_id: 'r3', vaccine: 'Shingrix (dose 2)', administered_on: daysAgo(380), lot: 'SHX-118', site: 'left deltoid', administered_by: 'cg2' },
  { id: 'im-shx-r5', resident_id: 'r5', vaccine: 'Shingrix (dose 1)', administered_on: daysAgo(90), lot: 'SHX-201', site: 'right deltoid', administered_by: 'cg1' },
];

// [care_level, ambulatory] per resident
const FLAG_CONFIG = { r1: ['2', 'yes'], r2: ['3', 'yes'], r3: ['1', 'yes'], r4: ['3', 'no'], r5: ['2', 'yes'], r6: ['2', 'yes'], r7: ['3', 'no'], r8: ['1', 'yes'] };

export const STATUS_FLAGS = [
  ...RIDS.flatMap((rid) => [
    { id: `sf-cl-${rid}`, resident_id: rid, flag_type: 'care_level', value: FLAG_CONFIG[rid][0] },
    { id: `sf-am-${rid}`, resident_id: rid, flag_type: 'ambulatory', value: FLAG_CONFIG[rid][1] },
  ]),
  { id: 'sf-dnr-r2', resident_id: 'r2', flag_type: 'dnr', value: 'yes' },
  { id: 'sf-dnr-r4', resident_id: 'r4', flag_type: 'dnr', value: 'yes' },
  { id: 'sf-dem-r4', resident_id: 'r4', flag_type: 'dementia', value: 'mid-stage' },
  { id: 'sf-dem-r7', resident_id: 'r7', flag_type: 'dementia', value: 'early' },
];

export const DIETARY_ORDERS = [
  { id: 'do1', resident_id: 'r1', diet_type: 'Diabetic (consistent carb)', restrictions: ['no concentrated sweets'], texture: 'regular', status: 'active' },
  { id: 'do2', resident_id: 'r2', diet_type: 'Cardiac (low sodium)', restrictions: ['<2g sodium/day', 'vitamin K consistent (warfarin)'], texture: 'regular', status: 'active' },
  { id: 'do3', resident_id: 'r3', diet_type: 'Regular', restrictions: ['no shellfish'], texture: 'regular', status: 'active' },
  { id: 'do4', resident_id: 'r4', diet_type: 'Regular', restrictions: [], texture: 'mechanical soft', status: 'active' },
  { id: 'do5', resident_id: 'r5', diet_type: 'Renal', restrictions: ['low potassium', 'low phosphorus'], texture: 'regular', status: 'active' },
  { id: 'do6', resident_id: 'r6', diet_type: 'Cardiac (low sodium)', restrictions: ['fluid restriction 1.5 L/day', 'no peanuts'], texture: 'regular', status: 'active' },
  { id: 'do7', resident_id: 'r7', diet_type: 'Regular', restrictions: [], texture: 'chopped', status: 'active' },
  { id: 'do8', resident_id: 'r8', diet_type: 'Regular', restrictions: [], texture: 'regular', status: 'active' },
];

export const CARE_TEAM = RIDS.map((rid, i) => ({
  id: `ctm-${rid}`, resident_id: rid, party_id: `p${i * 2 + 1}`, role: 'family_support', started_on: daysAgo(200),
}));

export const MED_ORDERS = [
  { id: 'm1', resident_id: 'r1', code_system: 'rxnorm', code: '860975', display: 'Metformin 500 mg', dose: '500 mg', route: 'PO', frequency: 'BID', prn: false, status: 'active', prescriber_id: 'pr1', started_on: '2024-01-10', ended_on: null, props: { schedule: { times: ['08:00', '20:00'] } } },
  { id: 'm2', resident_id: 'r1', code_system: 'rxnorm', code: '314076', display: 'Lisinopril 10 mg', dose: '10 mg', route: 'PO', frequency: 'QAM', prn: false, status: 'active', prescriber_id: 'pr1', started_on: '2023-06-02', ended_on: null, props: { schedule: { times: ['08:00'] } } },
  { id: 'm3', resident_id: 'r2', code_system: 'rxnorm', code: '855332', display: 'Warfarin 2 mg', dose: '2 mg', route: 'PO', frequency: 'QPM', prn: false, status: 'active', prescriber_id: 'pr2', started_on: '2022-11-15', ended_on: null, props: { schedule: { times: ['17:00'] } } },
  { id: 'm4', resident_id: 'r2', code_system: 'rxnorm', code: '745679', display: 'Albuterol HFA inhaler', dose: '2 puffs', route: 'inhaled', frequency: 'PRN', prn: true, status: 'active', prescriber_id: 'pr2', started_on: '2021-04-20', ended_on: null, props: { schedule: { times: [] } } },
  { id: 'm5', resident_id: 'r2', code_system: 'rxnorm', code: '485210', display: 'Tiotropium 18 mcg', dose: '1 capsule', route: 'inhaled', frequency: 'QAM', prn: false, status: 'active', prescriber_id: 'pr2', started_on: '2021-04-20', ended_on: null, props: { schedule: { times: ['09:00'] } } },
  { id: 'm6', resident_id: 'r3', code_system: 'rxnorm', code: '198051', display: 'Omeprazole 20 mg', dose: '20 mg', route: 'PO', frequency: 'QAM', prn: false, status: 'active', prescriber_id: 'pr1', started_on: '2023-02-14', ended_on: null, props: { schedule: { times: ['07:30'] } } },
  { id: 'm7', resident_id: 'r3', code_system: 'rxnorm', code: '198440', display: 'Acetaminophen 500 mg', dose: '500 mg', route: 'PO', frequency: 'PRN', prn: true, status: 'active', prescriber_id: 'pr1', started_on: '2023-02-14', ended_on: null, props: { schedule: { times: [] } } },
  { id: 'm8', resident_id: 'r4', code_system: 'rxnorm', code: '997224', display: 'Donepezil 10 mg', dose: '10 mg', route: 'PO', frequency: 'QHS', prn: false, status: 'active', prescriber_id: 'pr1', started_on: '2021-01-05', ended_on: null, props: { schedule: { times: ['20:00'] } } },
  { id: 'm9', resident_id: 'r4', code_system: 'rxnorm', code: '966224', display: 'Levothyroxine 75 mcg', dose: '75 mcg', route: 'PO', frequency: 'QAM', prn: false, status: 'active', prescriber_id: 'pr1', started_on: '2019-08-22', ended_on: null, props: { schedule: { times: ['07:00'] } } },
  { id: 'm10', resident_id: 'r4', code_system: 'rxnorm', code: '856377', display: 'Trazodone 50 mg', dose: '50 mg', route: 'PO', frequency: 'QHS', prn: false, status: 'on_hold', prescriber_id: 'pr1', started_on: '2025-11-02', ended_on: null, props: { schedule: { times: ['21:00'] } } },
  { id: 'm11', resident_id: 'r5', code_system: 'rxnorm', code: '483448', display: 'Sevelamer 800 mg', dose: '800 mg', route: 'PO', frequency: 'TID with meals', prn: false, status: 'active', prescriber_id: 'pr2', started_on: '2023-07-19', ended_on: null, props: { schedule: { times: ['08:00', '12:00', '18:00'] } } },
  { id: 'm12', resident_id: 'r5', code_system: 'rxnorm', code: '197361', display: 'Amlodipine 5 mg', dose: '5 mg', route: 'PO', frequency: 'QAM', prn: false, status: 'active', prescriber_id: 'pr2', started_on: '2022-03-08', ended_on: null, props: { schedule: { times: ['08:00'] } } },
  { id: 'm13', resident_id: 'r6', code_system: 'rxnorm', code: '310429', display: 'Furosemide 40 mg', dose: '40 mg', route: 'PO', frequency: 'QAM', prn: false, status: 'active', prescriber_id: 'pr1', started_on: '2024-05-30', ended_on: null, props: { schedule: { times: ['08:00'] } } },
  { id: 'm14', resident_id: 'r6', code_system: 'rxnorm', code: '200033', display: 'Carvedilol 6.25 mg', dose: '6.25 mg', route: 'PO', frequency: 'BID', prn: false, status: 'active', prescriber_id: 'pr1', started_on: '2024-05-30', ended_on: null, props: { schedule: { times: ['08:00', '20:00'] } } },
  { id: 'm15', resident_id: 'r6', code_system: 'rxnorm', code: '628953', display: 'Potassium chloride 20 mEq', dose: '20 mEq', route: 'PO', frequency: 'QAM', prn: false, status: 'stopped', prescriber_id: 'pr1', started_on: '2024-05-30', ended_on: '2025-12-15', props: { schedule: { times: ['08:00'] } } },
  { id: 'm16', resident_id: 'r7', code_system: 'rxnorm', code: '197444', display: 'Carbidopa-levodopa 25-100', dose: '1 tablet', route: 'PO', frequency: 'TID', prn: false, status: 'active', prescriber_id: 'pr2', started_on: '2020-10-12', ended_on: null, props: { schedule: { times: ['07:00', '12:00', '17:00'] } } },
  { id: 'm17', resident_id: 'r8', code_system: 'rxnorm', code: '312940', display: 'Sertraline 50 mg', dose: '50 mg', route: 'PO', frequency: 'QAM', prn: false, status: 'active', prescriber_id: 'pr1', started_on: '2018-06-25', ended_on: null, props: { schedule: { times: ['08:00'] } } },
  { id: 'm18', resident_id: 'r8', code_system: 'rxnorm', code: '316965', display: 'Calcium + Vitamin D', dose: '1 tablet', route: 'PO', frequency: 'QAM', prn: false, status: 'active', prescriber_id: 'pr1', started_on: '2020-02-11', ended_on: null, props: { schedule: { times: ['08:00'] } } },
];

// [title, interventions[], goals[]] per resident
const PLAN_CONFIG = {
  r1: ['Diabetes management', ['Glucose checks before breakfast and dinner', 'Diabetic diet adherence', 'Daily foot inspection'], ['Fasting glucose under 150', 'Walk 15 minutes daily']],
  r2: ['Respiratory & anticoagulation support', ['SpO2 check each shift', 'Inhaler technique support', 'Watch for bruising/bleeding'], ['SpO2 at or above 92%', 'No missed warfarin doses']],
  r3: ['Mobility & pain management', ['Walker within reach at all times', 'PT exercises 3×/week', 'PRN acetaminophen before activity as needed'], ['Walk to dining room independently', 'Pain at or below 3/10 daily']],
  r4: ['Dementia care & safety', ['Consistent evening routine to reduce sundowning', 'Redirect rather than correct', 'Mechanical-soft diet supervision'], ['Fewer than 2 agitation episodes weekly', 'Maintain weight within 5 lb']],
  r5: ['Renal diet & blood-pressure control', ['Renal diet adherence', 'Daily BP check', 'Sevelamer with every meal'], ['BP under 140/90', 'Phosphorus within range at next lab draw']],
  r6: ['Heart-failure monitoring', ['Daily morning weight', 'Fluid restriction tracking', 'Elevate legs each afternoon'], ['No weight gain over 2 lb in 24 h', 'No edema above +1']],
  r7: ["Parkinson's mobility & fall prevention", ['Meds exactly on schedule', 'Gait belt for all transfers', 'Fall-risk assessment monthly'], ['Zero falls this quarter', 'Maintain current transfer ability']],
  r8: ['Wellbeing & engagement', ['Encourage daily group activity', 'Weekly family call support', 'Monitor mood changes'], ['Attend 4+ activities weekly', 'Mood stable or improved']],
};

export const CARE_PLANS = RIDS.map((rid) => ({
  id: `cp-${rid}`, resident_id: rid, title: PLAN_CONFIG[rid][0],
  content: { focus: PLAN_CONFIG[rid][0], interventions: PLAN_CONFIG[rid][1] },
  updated_at: atTime(daysAgo(20), '10:00'),
}));

export const CARE_PLAN_GOALS = RIDS.flatMap((rid, i) =>
  PLAN_CONFIG[rid][2].map((goal, j) => ({
    id: `cpg-${rid}-${j}`, care_plan_id: `cp-${rid}`, goal,
    status: (i + j) % 3 === 0 ? 'in_progress' : (i + j) % 3 === 1 ? 'proposed' : 'achieved',
    target_date: daysFromNow(30 + j * 15),
  })));

const NOTE_BODIES = [
  'Ate well at breakfast, in good spirits.',
  'Complained of mild discomfort after activity; resolved with rest.',
  'Family visited this afternoon — resident very engaged.',
  'Slept poorly last night; monitoring today.',
  'Participated in group activity, no concerns.',
];

export const HEALTH_NOTES = RIDS.flatMap((rid, i) =>
  [9, 6, 3, 1].map((d, j) => ({
    id: `hn-${rid}-${j}`, resident_id: rid, author_id: ['cg1', 'cg2', 'cg3', 'cg4'][(i + j) % 4],
    body: NOTE_BODIES[(i + j) % NOTE_BODIES.length], occurred_at: atTime(daysAgo(d), ['09:15', '13:40', '19:05', '07:50'][j]),
  })));

export const CLINICAL_DOCUMENTS = [
  { id: 'cd1', resident_id: 'r2', doc_type: 'advance_directive', title: 'POLST form', mime: 'application/pdf', object_key: 'docs/r2/polst.pdf', created_at: atTime(daysAgo(180), '11:00') },
  { id: 'cd2', resident_id: 'r4', doc_type: 'history_physical', title: 'Annual H&P — Dr. Kim', mime: 'application/pdf', object_key: 'docs/r4/hp-2026.pdf', created_at: atTime(daysAgo(45), '15:30') },
];

export const ASSESSMENTS = [
  { id: 'asm1', resident_id: 'r7', assessment_type: 'fall_risk', responses: { history: 'yes_once', gait: 'unsteady', meds: '4plus', cognition: 'impaired', toileting: 'assist' }, score: 11, completed_by: 'cg1', completed_at: atTime(daysAgo(15), '10:30') },
  { id: 'asm2', resident_id: 'r4', assessment_type: 'cognition', responses: { orientation: 'person_only', recall: 'none', language: 'word_finding', function: 'heavy_assist' }, score: 9, completed_by: 'cg1', completed_at: atTime(daysAgo(30), '14:00') },
  { id: 'asm3', resident_id: 'r5', assessment_type: 'nutrition', responses: { appetite: 'fair', weight_change: 'stable', swallowing: 'normal', diet_adherence: 'good' }, score: 3, completed_by: 'cg2', completed_at: atTime(daysAgo(10), '11:15') },
  { id: 'asm4', resident_id: 'r3', assessment_type: 'fall_risk', responses: { history: 'no', gait: 'aid', meds: '1to3', cognition: 'intact', toileting: 'independent' }, score: 5, completed_by: 'cg2', completed_at: atTime(daysAgo(20), '09:45') },
];

const CG_IDS = ['cg1', 'cg2', 'cg3', 'cg4'];

export function buildAdministrations(medOrders) {
  const rows = [];
  let k = 0;
  for (let d = 7; d >= 1; d--) {
    const day = daysAgo(d);
    for (const o of medOrders) {
      if (o.prn || o.status !== 'active') continue;
      for (const t of o.props.schedule.times) {
        k += 1;
        const status = k % 17 === 0 ? 'refused' : k % 23 === 0 ? 'held' : 'given';
        rows.push({
          id: `ma-${o.id}-${d}-${t}`, administered_at: atTime(day, t),
          resident_id: o.resident_id, med_order_id: o.id, status,
          dose_given: status === 'given' ? o.dose : null,
          administered_by: CG_IDS[k % CG_IDS.length],
          note: status === 'refused' ? 'Resident declined' : null,
        });
      }
    }
  }
  return rows;
}

export function buildVitals(residents) {
  const rows = [];
  const push = (r, d, code, value, unit) => rows.push({
    id: `vo-${r.id}-${d}-${code}`, observed_at: atTime(daysAgo(d), '09:00'),
    resident_id: r.id, code_system: 'loinc', code, value_numeric: value,
    unit, method: 'manual', props: {},
  });
  residents.forEach((r, i) => {
    for (let d = 14; d >= 1; d--) {
      const w = (d * 3 + i * 7) % 10; // deterministic wobble 0-9
      push(r, d, '8480-6', 112 + w * 3, 'mmHg');
      push(r, d, '8462-4', 68 + w, 'mmHg');
      push(r, d, '8867-4', 62 + w * 2, 'bpm');
      push(r, d, '2708-6', 94 + (w % 5), '%');
      push(r, d, '8310-5', Math.round((97.4 + w / 10) * 10) / 10, '°F');
      if (d % 7 === 0) push(r, d, '29463-7', 118 + i * 9 + w, 'lb');
      if (r.id === 'r1') push(r, d, '2339-0', 95 + w * 12, 'mg/dL');
    }
  });
  // guaranteed abnormals for the alerts UI:
  rows.push({ id: 'vo-abn-1', observed_at: atTime(daysAgo(0), '07:30'), resident_id: 'r2', code_system: 'loinc', code: '2708-6', value_numeric: 88, unit: '%', method: 'manual', props: {} });
  rows.push({ id: 'vo-abn-2', observed_at: atTime(daysAgo(0), '08:00'), resident_id: 'r1', code_system: 'loinc', code: '2339-0', value_numeric: 214, unit: 'mg/dL', method: 'manual', props: {} });
  return rows;
}

export function buildAdlEvents(residents) {
  const kinds = ['toileting', 'feeding', 'shower', 'mobility'];
  const rows = [];
  residents.forEach((r, i) => {
    for (let d = 3; d >= 0; d--) {
      kinds.forEach((kind, j) => {
        if ((i + j + d) % 3 === 0 && kind === 'shower') return; // showers not daily
        rows.push({
          id: `adl-${r.id}-${d}-${kind}`, occurred_at: atTime(daysAgo(d), ['07:30', '12:15', '16:00', '19:30'][j]),
          resident_id: r.id, kind,
          props: kind === 'feeding' ? { meal: 'lunch', intake_pct: 75 } : kind === 'mobility' ? { assist: 'walker' } : {},
          recorded_by: CG_IDS[(i + d) % CG_IDS.length],
        });
      });
    }
  });
  return rows;
}
