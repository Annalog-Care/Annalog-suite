// Template-driven structured assessments. Score = sum of selected option points.
import * as Crypto from 'expo-crypto';
import { all, insert } from '../data/store';
import { getSession } from './session';
import { logAccess } from './audit';

export const ASSESSMENT_TEMPLATES = {
  fall_risk: {
    label: 'Fall Risk',
    questions: [
      { id: 'history', text: 'Falls in the past 3 months?', options: [{ value: 'no', label: 'None', points: 0 }, { value: 'yes_once', label: 'One', points: 2 }, { value: 'yes_multi', label: 'More than one', points: 4 }] },
      { id: 'gait', text: 'Gait / balance', options: [{ value: 'steady', label: 'Steady', points: 0 }, { value: 'aid', label: 'Uses aid', points: 2 }, { value: 'unsteady', label: 'Unsteady', points: 3 }] },
      { id: 'meds', text: 'Medications that increase risk', options: [{ value: 'none', label: 'None', points: 0 }, { value: '1to3', label: '1–3', points: 1 }, { value: '4plus', label: '4 or more', points: 2 }] },
      { id: 'cognition', text: 'Cognition', options: [{ value: 'intact', label: 'Intact', points: 0 }, { value: 'impaired', label: 'Impaired', points: 2 }] },
      { id: 'toileting', text: 'Toileting', options: [{ value: 'independent', label: 'Independent', points: 0 }, { value: 'assist', label: 'Needs assist', points: 1 }] },
    ],
  },
  cognition: {
    label: 'Cognition',
    questions: [
      { id: 'orientation', text: 'Orientation', options: [{ value: 'full', label: 'Person/place/time', points: 0 }, { value: 'partial', label: 'Person + place', points: 2 }, { value: 'person_only', label: 'Person only', points: 4 }] },
      { id: 'recall', text: '3-word recall', options: [{ value: 'all', label: 'All three', points: 0 }, { value: 'some', label: 'One or two', points: 2 }, { value: 'none', label: 'None', points: 3 }] },
      { id: 'language', text: 'Language', options: [{ value: 'normal', label: 'Normal', points: 0 }, { value: 'word_finding', label: 'Word-finding trouble', points: 1 }, { value: 'severe', label: 'Severely limited', points: 3 }] },
      { id: 'function', text: 'Daily function', options: [{ value: 'independent', label: 'Independent', points: 0 }, { value: 'some_assist', label: 'Some assist', points: 1 }, { value: 'heavy_assist', label: 'Heavy assist', points: 2 }] },
    ],
  },
  nutrition: {
    label: 'Nutrition',
    questions: [
      { id: 'appetite', text: 'Appetite', options: [{ value: 'good', label: 'Good', points: 0 }, { value: 'fair', label: 'Fair', points: 1 }, { value: 'poor', label: 'Poor', points: 3 }] },
      { id: 'weight_change', text: 'Weight change (30 days)', options: [{ value: 'stable', label: 'Stable', points: 0 }, { value: 'loss_minor', label: 'Loss < 5 lb', points: 2 }, { value: 'loss_major', label: 'Loss ≥ 5 lb', points: 4 }] },
      { id: 'swallowing', text: 'Swallowing', options: [{ value: 'normal', label: 'Normal', points: 0 }, { value: 'difficulty', label: 'Difficulty', points: 2 }] },
      { id: 'diet_adherence', text: 'Therapeutic diet adherence', options: [{ value: 'good', label: 'Good', points: 0 }, { value: 'partial', label: 'Partial', points: 1 }, { value: 'poor', label: 'Poor', points: 2 }] },
    ],
  },
};

export function scoreAssessment(type, responses) {
  const tpl = ASSESSMENT_TEMPLATES[type];
  return tpl.questions.reduce((sum, q) => {
    const opt = q.options.find((o) => o.value === responses[q.id]);
    return sum + (opt ? opt.points : 0);
  }, 0);
}

export async function getAssessments(residentId) {
  await logAccess('read', 'assessments', residentId);
  return all('assessments').filter((a) => a.resident_id === residentId)
    .slice().sort((a, b) => b.completed_at.localeCompare(a.completed_at));
}

export async function submitAssessment({ resident_id, assessment_type, responses }) {
  const s = getSession();
  const row = {
    id: Crypto.randomUUID(), resident_id, assessment_type, responses,
    score: scoreAssessment(assessment_type, responses),
    completed_by: s.caregiver.id, completed_at: new Date().toISOString(),
  };
  await insert('assessments', row);
  await logAccess('write', 'assessments', resident_id, { assessment_type });
  return row;
}
