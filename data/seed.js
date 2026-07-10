// Assembles every table of the simulated Annalog database.
import { STAFF, RESIDENTS, PARTIES, PROVIDERS, RESIDENT_PARTY_ROLES } from './db/directory';
import { CARE_SETTINGS, UNITS, ROOMS, BEDS, OCCUPANCY, PRESENCE, GEOFENCES, ASSETS, WORK_ORDERS, WORK_ORDER_ASSIGNEES, MAINTENANCE_NOTES } from './db/facility';
import {
  CONDITIONS, ALLERGIES, IMMUNIZATIONS, STATUS_FLAGS, DIETARY_ORDERS, CARE_TEAM,
  MED_ORDERS, CARE_PLANS, CARE_PLAN_GOALS, HEALTH_NOTES, CLINICAL_DOCUMENTS, ASSESSMENTS,
  buildAdministrations, buildVitals, buildAdlEvents,
} from './db/clinical';
import { buildShifts, buildClockEvents, CAREGIVER_ASSIGNMENTS, CALENDAR_EVENTS, ADMISSIONS_PIPELINE } from './db/scheduling';
import { MESSAGES, MESSAGE_RECIPIENTS, REMINDERS } from './db/comms';
import { INCIDENT_REPORTS, FAMILY_UPDATES } from './db/extensions';

export function buildSeed() {
  const shifts = buildShifts();
  const admitted = RESIDENTS.filter((r) => r.id !== 'r9');
  return {
    care_settings: [...CARE_SETTINGS],
    units: [...UNITS],
    rooms: [...ROOMS],
    beds: [...BEDS],
    staff: STAFF.map((s) => ({ ...s })),
    residents: RESIDENTS.map((r) => ({ ...r })),
    occupancy: OCCUPANCY.map((o) => ({ ...o })),
    presence_status: PRESENCE.map((p) => ({ ...p })),
    parties: [...PARTIES],
    providers: [...PROVIDERS],
    resident_party_roles: [...RESIDENT_PARTY_ROLES],
    conditions: [...CONDITIONS],
    allergies: [...ALLERGIES],
    immunizations: [...IMMUNIZATIONS],
    status_flags: [...STATUS_FLAGS],
    dietary_orders: DIETARY_ORDERS.map((d) => ({ ...d })),
    care_team_memberships: [...CARE_TEAM],
    med_orders: MED_ORDERS.map((m) => ({ ...m })),
    medication_administrations: buildAdministrations(MED_ORDERS),
    vitals_observations: buildVitals(admitted),
    adl_events: buildAdlEvents(admitted),
    assessments: [...ASSESSMENTS],
    care_plans: CARE_PLANS.map((c) => ({ ...c })),
    care_plan_goals: CARE_PLAN_GOALS.map((g) => ({ ...g })),
    health_notes: [...HEALTH_NOTES],
    clinical_documents: [...CLINICAL_DOCUMENTS],
    shifts,
    caregiver_assignments: CAREGIVER_ASSIGNMENTS.map((a) => ({ ...a })),
    calendar_events: [...CALENDAR_EVENTS],
    clock_events: buildClockEvents(shifts),
    admissions_pipeline: ADMISSIONS_PIPELINE.map((a) => ({ ...a, outstanding: a.outstanding.map((x) => ({ ...x })) })),
    messages: MESSAGES.map((m) => ({ ...m })),
    message_recipients: MESSAGE_RECIPIENTS.map((m) => ({ ...m })),
    reminders: REMINDERS.map((r) => ({ ...r })),
    geofences: GEOFENCES.map((g) => ({ ...g, definition: { ...g.definition, center: { ...g.definition.center } } })),
    position_pings: [],
    room_events: [],
    assets: [...ASSETS],
    work_orders: WORK_ORDERS.map((w) => ({ ...w })),
    work_order_assignees: [...WORK_ORDER_ASSIGNEES],
    maintenance_notes: [...MAINTENANCE_NOTES],
    incident_reports: INCIDENT_REPORTS.map((x) => ({ ...x })),
    family_updates: [...FAMILY_UPDATES],
    phi_access: [],
    app_sessions: [],
    app_settings: [{ id: 'settings', session_timeout_min: 15 }],
  };
}
