import { all, update } from '../data/store';
import { logAccess } from './audit';

export async function getCarePlan(residentId) {
  await logAccess('read', 'care_plan', residentId);
  const plan = all('care_plans').find((p) => p.resident_id === residentId) ?? null;
  if (!plan) return null;
  return { plan, goals: all('care_plan_goals').filter((g) => g.care_plan_id === plan.id) };
}

export const GOAL_STATUSES = ['proposed', 'in_progress', 'achieved', 'abandoned'];

export async function updateGoalStatus(goalId, status) {
  const goal = await update('care_plan_goals', goalId, { status });
  const plan = all('care_plans').find((p) => p.id === goal.care_plan_id);
  await logAccess('write', 'care_plan_goal', plan?.resident_id ?? null, { status });
  return goal;
}
