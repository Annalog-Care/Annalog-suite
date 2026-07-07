# EHR App — Shared API Contract

> Referenced by all three implementation plans. Plans 2 and 3 MUST use these
> exact table names, function signatures, and return shapes. Anything a later
> plan consumes is defined here or in an earlier plan's Interfaces block.
> Spec: `docs/superpowers/specs/2026-07-07-ehr-mobile-app-design.md`

## Conventions

- IDs: `Crypto.randomUUID()` (expo-crypto). Timestamps: ISO-8601 strings.
- All `api/` functions are `async` and read the active session from
  `api/session.js` — screens never pass the session around.
- Scoping: caregiver sessions see residents from `caregiver_assignments`
  (active `valid_during`); `{ includeAll: true }` or an admin session sees all.
- Audit: `api/` functions that read or write resident data call
  `logAccess(action, entity, subjectResidentId, context?)` internally.
  Screens never call it directly.
- Append-only tables (update throws): `medication_administrations`,
  `vitals_observations`, `adl_events`, `clock_events`, `position_pings`,
  `health_notes`, `phi_access`.

## Store tables (data/store.js collections)

| Table | Key fields |
|---|---|
| `care_settings` | id, name, kind, capacity, timezone |
| `units` / `rooms` / `beds` | id, name / unit_id, number / room_id, label |
| `staff` | id, care_setting_id, given_name, family_name, email, phone, role_title, hired_on, role ('caregiver'\|'admin'), photo_color, active |
| `residents` | id, care_setting_id, given_name, family_name, nickname, dob, sex, gender, email, phone, mailing_address {line1,city,state,postal_code}, photo_color |
| `occupancy` | id, resident_id, bed_id, moved_in_at, moved_out_at (null = current) |
| `presence_status` | resident_id, status ('present'\|'away'\|'deceased'), effective_at, note |
| `parties` | id, kind ('person'\|'org'), name, phone, email, relationship |
| `providers` | id, name, npi, specialty, phone |
| `resident_party_roles` | id, resident_id, party_id, role ('poa'\|'fiduciary'\|'emergency_contact'\|'family'\|'preferred_provider') |
| `conditions` | id, resident_id, code_system, code, display, clinical_status ('active'\|'remission'\|'resolved'), onset_date, notes |
| `allergies` | id, resident_id, substance, category ('food'\|'medication'\|'environment'\|'other'), severity ('mild'\|'moderate'\|'severe'), reaction, active |
| `immunizations` | id, resident_id, vaccine, administered_on, lot, site, administered_by |
| `status_flags` | id, resident_id, flag_type ('care_level'\|'admission_type'\|'dnr'\|'dementia'\|'ambulatory'\|'respite'), value |
| `dietary_orders` | id, resident_id, diet_type, restrictions [], texture, status |
| `care_team_memberships` | id, resident_id, party_id, role, started_on |
| `med_orders` | id, resident_id, code_system, code, display, dose, route, frequency, prn (bool), status ('active'\|'on_hold'\|'stopped'), prescriber_id, started_on, ended_on, props {schedule: {times: ["08:00",...]}} |
| `medication_administrations` | id, administered_at, resident_id, med_order_id, status ('given'\|'refused'\|'held'), dose_given, administered_by, note |
| `vitals_observations` | id, observed_at, resident_id, code_system ('loinc'), code, value_numeric, unit, method, props |
| `adl_events` | id, occurred_at, resident_id, kind ('toileting'\|'shower'\|'feeding'\|'mobility'\|'other'), props, recorded_by |
| `assessments` | id, resident_id, assessment_type ('fall_risk'\|'cognition'\|'nutrition'), responses {qId: answer}, score, completed_by, completed_at |
| `care_plans` | id, resident_id, title, content {focus, interventions []}, updated_at |
| `care_plan_goals` | id, care_plan_id, goal, status ('proposed'\|'in_progress'\|'achieved'\|'abandoned'), target_date |
| `health_notes` | id, resident_id, author_id, body, occurred_at |
| `clinical_documents` | id, resident_id, doc_type, title, mime, object_key, created_at |
| `shifts` | id, caregiver_id, starts_at, ends_at, role_title, status ('scheduled'\|'started'\|'completed'\|'no_show'\|'cancelled') |
| `caregiver_assignments` | id, caregiver_id, resident_id, valid_from, valid_to (null = active) |
| `calendar_events` | id, kind ('care_task'\|'activity'\|'visit'\|'appointment'), title, starts_at, ends_at, rrule (string\|null), resident_id, caregiver_id, props |
| `clock_events` | id, occurred_at, caregiver_id, event_type ('in'\|'out'), source ('app'), shift_id, lat, lng, accuracy_m, geofence_status |
| `admissions_pipeline` | id, resident_id, status ('prospective'\|'moving_in'\|'moved_in'\|'cancelled'), move_in_date, outstanding [{item, done}] |
| `messages` | id, created_at, sender_id, type ('reminder'\|'escalation'\|'broadcast'\|'direct'), body, root_id, parent_id, deleted_at |
| `message_recipients` | message_id, recipient_id, delivered_at, read_at, acknowledged_at |
| `reminders` | id, recipient_id, resident_id, due_at, body, status ('pending'\|'dispatched'\|'acknowledged'\|'cancelled') |
| `geofences` | id, name, kind ('exterior'), definition {center: {lat, lng}, radius_m} |
| `position_pings` | id, occurred_at, subject_kind, subject_id, source ('app_gps'), lat, lng, accuracy_m |
| `assets` | id, kind, name, room_id, serial |
| `work_orders` | id, asset_id, opened_by, title, description, status ('open'\|'in_progress'\|'done'), priority ('low'\|'normal'\|'high'), opened_at, closed_at |
| `work_order_assignees` | id, work_order_id, staff_id, role ('assignee'\|'lead'\|'helper') |
| `maintenance_notes` | id, work_order_id, author_id, body, created_at |
| `incident_reports` | id, resident_id, reported_by, occurred_at, location, incident_type ('fall'\|'injury'\|'medication_error'\|'behavioral'\|'elopement'\|'other'), severity ('minor'\|'moderate'\|'severe'\|'critical'), description, witnesses [], injuries [], immediate_actions, notified {family, physician, state}, status ('submitted'\|'under_review'\|'closed'), review_notes, reviewed_by, closed_at |
| `family_updates` | id, resident_id, author_id, body, occurred_at, visibility ('family'\|'internal'), props |
| `phi_access` | id, event_time, actor, action, entity, subject_resident_id, context |
| `app_sessions` | id, caregiver_id, started_at, ended_at, location_status |
| `app_settings` | singleton row: id 'settings', session_timeout_min |

## api/ modules

### api/session.js  (Plan 1)
- `setSession(s)`, `getSession()` (throws if none), `peekSession()`, `clearSession()`, `isAdmin()`
- Session shape: `{ caregiver, role, care_setting_id, location_status ('inside'|'outside'|'outside_override'|'unverified'), started_at, session_id }`

### api/auth.js  (Plan 1)
- `listRosterStaff()` → active staff sorted by given_name
- `hasPin(staffId)` → bool; `setPin(staffId, pin)`; `verifyPin(staffId, pin)` → `{ ok, locked, remainingAttempts, lockedForSec }` (5 attempts → 30 s lock)
- `biometricAvailable()` → bool; `isBiometricEnrolled(staffId)` → bool; `enrollBiometric(staffId)`; `biometricLogin(displayName)` → bool
- `checkGeofence()` → `{ status: 'inside'|'outside'|'unverified', lat?, lng?, accuracy_m?, distance_m?, reason? }`
- `login(staffId, geofenceResult, { override } = {})` → session (writes app_sessions + position_ping when coords exist)
- `logout()` (stamps app_sessions.ended_at)

### api/audit.js  (Plan 1)
- `logAccess(action, entity, subjectResidentId, context?)` — appends phi_access with actor from session
- `getAuditLog({ actor?, residentId?, entity?, from?, to? } = {})` → rows desc (admin-only, throws otherwise)

### api/residents.js  (Plan 1)
- `getResidents({ includeAll } = {})` → `[{ ...resident, room, presence, flags: [{flag_type, value}] }]` (assignment-scoped for caregivers)
- `getResidentOverview(residentId)` → `{ resident, room, bed, contacts: [{party, role}], provider, flags, dietary, careTeam, presence }`

### api/clinical.js  (Plan 2)
- `getConditions(residentId)`, `getAllergies(residentId)`, `getImmunizations(residentId)`
- `getNotes(residentId)` → desc; `addNote(residentId, body)`
- `getDocuments(residentId)`

### api/meds.js  (Plan 2)
- `getMedOrders(residentId)` → grouped-ready list (all statuses)
- `getAdministrations(residentId, medOrderId?)` → desc
- `recordAdministration({ resident_id, med_order_id, status, dose_given, note })`
- `getDueMeds()` → `[{ order, resident, dueTime (ISO), overdue (bool) }]` for the session's residents. Due = scheduled time in props.schedule.times with no administration within ±2 h; overdue if >1 h past. PRN and non-active orders never due.

### api/vitals.js  (Plan 2)
- `VITAL_TYPES` — `[{ code, label, unit, min, max, inputs }]`:
  `8480-6` Systolic BP mmHg 90–140 · `8462-4` Diastolic BP mmHg 60–90 ·
  `8867-4` Pulse bpm 55–100 · `2708-6` SpO2 % 92–100 · `8310-5` Temp °F 97–99.5 ·
  `29463-7` Weight lb (no range) · `2339-0` Glucose mg/dL 70–180 · `72514-3` Pain 0–10 (flag ≥4)
- `getVitals(residentId, code?)` → asc by observed_at; `recordVital({ resident_id, code, value_numeric, unit, method })`
- `isAbnormal(code, value)` → bool; `getAbnormalVitals({ hours = 24 } = {})` → `[{ obs, resident, type }]`

### api/adls.js  (Plan 2)
- `getAdlEvents(residentId, { days = 7 } = {})` → desc; `recordAdl({ resident_id, kind, props })`
- `getAdlSummary(residentId)` → today's counts per kind

### api/carePlans.js  (Plan 2)
- `getCarePlan(residentId)` → `{ plan, goals }` or null
- `updateGoalStatus(goalId, status)`

### api/assessments.js  (Plan 2)
- `ASSESSMENT_TEMPLATES` — `{ fall_risk, cognition, nutrition }`, each `{ label, questions: [{ id, text, options: [{value, label, points}] }] }`
- `getAssessments(residentId)` → desc; `submitAssessment({ resident_id, assessment_type, responses })` → row with computed score

### api/incidents.js  (Plan 2 write/list; Plan 3 review)
- `getIncidents({ residentId?, status? } = {})` → desc
- `submitIncident(report)` → row (status 'submitted')
- `reviewIncident(id, { status, review_notes })` — admin-only

### api/family.js  (Plan 2)
- `getFamilyUpdates(residentId)` → desc; `postFamilyUpdate({ resident_id, body, visibility, props })`

### api/schedule.js  (Plan 2 mine; Plan 3 manage)
- `getMyShifts()` → `{ upcoming, past }`; `getShifts({ caregiverId?, from?, to? } = {})`
- `getCalendarEvents({ date, residentId? } = {})` → scoped to session residents for caregivers
- `createShift({ caregiver_id, starts_at, ends_at, role_title })`; `updateShiftStatus(shiftId, status)`
- `createCalendarEvent({ kind, title, starts_at, ends_at, rrule, resident_id, caregiver_id })`

### api/clock.js  (Plan 2)
- `getClockState()` → `{ clockedIn (bool), lastEvent }`
- `clockIn()` / `clockOut()` → clock_event (runs checkGeofence, stamps coords + geofence_status, links today's shift)
- `getClockEvents({ caregiverId? } = {})` → desc

### api/messages.js  (Plan 2)
- `getInbox()` → threads desc: `[{ root, latest, unread (bool), needsAck (bool), participants }]`
- `getThread(rootId)` → messages asc (marks read)
- `sendMessage({ type, body, recipient_ids, parent_id? })`
- `acknowledge(messageId)`; `getUnackedEscalations()` → for session user
- `getReminders()` → session user's, due asc; `acknowledgeReminder(id)`

### api/admin.js  (Plan 3, all admin-only)
- Staff: `getStaff()`, `saveStaff(row)` (create/update), `getStaffDetail(staffId)` → `{ staff, shifts, clockEvents, assignments }`, `resetStaffPin(staffId)`
- Assignments: `getAssignments(caregiverId)`, `assignResident(caregiverId, residentId)`, `unassignResident(assignmentId)`
- Census: `getFacilityTree()` → units→rooms→beds+occupant, `moveIn(residentId, bedId)`, `moveOut(residentId)`, `setPresence(residentId, status, note)`, `getPipeline()`, `advancePipeline(id, status)`, `toggleOutstanding(id, index)`
- Residents: `saveResident(row)`, `saveFlag(residentId, flag_type, value)`, `saveDietary(row)`
- Work orders: `getWorkOrders({ status? })`, `saveWorkOrder(row)`, `assignWorkOrder(workOrderId, staffId, role)`, `addMaintenanceNote(workOrderId, body)`
- Geofence: `getGeofence()`, `updateGeofenceRadius(radius_m)`
- Settings: `getSettings()`, `updateSettings(patch)`
- Dashboard: `getDashboardStats()` → `{ onShift: [{staff, clockedIn, locationStatus}], census: {occupied, capacity}, overdueMeds, unackedEscalations, incidentsOpen, workOrdersOpen, pipelineToday }`

### api/reports.js  (Plan 3, admin-only)
- `emarExceptions({ from, to })` → `[{ admin (row), resident, order }]` + computed missed doses
- `vitalsOutOfRange({ from, to })`, `adlCompletion({ from, to })` → per resident/day counts
- `attendance({ from, to })` → scheduled vs clocked, no_shows, offFence, overrides
- `familyActivity({ from, to })`
- `exportText(report)` → plain-text summary string for Share.share

## Shared UI (components/ui/, Plan 1)

- `<Screen>` — SafeArea + padding wrapper
- `<LoadingView />`, `<ErrorView message onRetry />`, `<EmptyView icon title hint />`
- `<SectionCard title children rightAction? />`
- `<Chip label tone ('default'|'info'|'warning'|'danger'|'success') />`
- `<Avatar name color size? />` (initials)
- `<PrimaryButton title onPress disabled? tone? />`, `<FormField label children />`
- `useApi(fn, deps)` → `{ data, loading, error, reload }` — every screen's data hook
- Plan 2 adds `<TrendChart points={[{x: ISO, y}]} min max unit />` (react-native-svg)

## Theme

Extend existing `theme.js` tokens (`colors.primary`, `colors.textMuted`, ...) —
add `colors.danger`, `colors.warning`, `colors.success`, `colors.info`,
`spacing`, `radius`. All screens use theme tokens, no inline hex.
