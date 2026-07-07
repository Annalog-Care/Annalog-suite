# Annalog Caregiver & Admin Mobile EHR — Design

**Date:** 2026-07-07
**Status:** Approved pending user review
**Project:** CaregiverApp (Expo / React Native)

## 1. Purpose

Turn the current skeleton app (one working list screen, placeholders everywhere else)
into a fully-fledged mobile EHR for a residential care facility, serving two roles:

- **Caregivers** — deliver and document care: meds, vitals, ADLs, notes, incidents,
  shifts, messaging.
- **Administrators** — run the facility: staffing, census, compliance reports,
  audit, work orders.

The app mirrors the **AnnalogDatabase** Postgres schema
(`/home/kawika/Documents/Annalog/AnnalogDatabase`) field-for-field so a real
backend can replace the simulated one later without screen changes.

## 2. Decisions made during brainstorming

| Question | Decision |
|---|---|
| Data source | **Rich mock data, API-ready.** No real backend in this project; `api/` client layer stays the single swap point. |
| Login flow | **Pick name → PIN → Face ID.** Roster-based selection, PIN on first run, biometrics thereafter. |
| Location | **Geofence check at login + GPS-stamped clock-in/out.** No continuous tracking. |
| Roles | **Two apps in one binary.** Role at login routes to a caregiver navigation tree or a purpose-built admin tree. Admins can still open resident charts from Census. |
| Scope | **Everything.** Vitals & observations, incident reporting, assessments & ADLs, and family engagement are all in v1 — nothing deferred. |
| Architecture | Keep React Navigation (no Expo Router rewrite). |

## 3. Platform

- Expo, upgraded to **SDK 57**. Per `AGENTS.md`, every Expo API must be verified
  against https://docs.expo.dev/versions/v57.0.0/ before code is written.
- New dependencies:
  - `expo-local-authentication` — Face ID / fingerprint
  - `expo-location` — geofence check, GPS stamps for clock events
  - `expo-secure-store` — PIN hashes, session token, biometric-enrollment flag
  - `@react-native-async-storage/async-storage` — persistence for the simulated backend
  - `react-native-svg` (Expo-supported) with a small custom trend-chart
    component for vitals — no heavyweight charting dependency
- Existing: React Navigation (bottom tabs + native stacks), `theme.js` design tokens.

## 4. Data layer — the simulated Annalog backend

### 4.1 Structure

```
data/
  db/            one module per database schema (source of truth for shapes)
    directory.js   residents, caregivers, parties, resident_party_roles, providers, actors
    clinical.js    conditions, allergies, immunizations, med orders, administrations,
                   vitals, adl_events, assessments, care_plans, care_plan_goals,
                   dietary_orders, health_notes, clinical_documents, status_flags,
                   care_team_memberships
    scheduling.js  shifts, caregiver_assignments, calendar_events, clock_events,
                   admissions_pipeline
    comms.js       messages, message_recipients, reminders, escalation_policies
    rtls.js        geofences, position_pings, presence_status
    facility.js    care_setting, units, rooms, beds, occupancy, assets,
                   work_orders, work_order_assignees, maintenance_notes
    audit.js       phi_access log
    extensions.js  incident_reports, family_updates (schema extensions, §4.4)
  store.js       AsyncStorage-backed persistence + seed/reset
api/
  client.js      re-exports domain clients (unchanged import path for screens)
  auth.js        session, PIN, biometrics, geofence-at-login
  residents.js, clinical.js, meds.js, vitals.js, adls.js, carePlans.js,
  assessments.js, incidents.js, family.js, schedule.js, clock.js,
  messages.js, admin.js, audit.js
```

Screens import only from `api/`. The `api/` modules call the simulated backend;
each function is written so its body can later become a `fetch()` to a real
gateway with the same name and return shape.

### 4.2 Field fidelity

Every column of every user-facing AnnalogDatabase table appears in the mock
shapes with the same names and value domains, including:

- `directory.resident`: family_name, given_name, nickname, dob, sex, gender,
  email, phone, mailing_address (jsonb shape), care_setting_id
- `directory.caregiver`: family_name, given_name, email, phone, role_title,
  hired_on (+ app-side additions: photo, role `caregiver|admin`, PIN hash ref)
- `clinical.medication_order`: code_system (rxnorm), code, display name, dose,
  route, frequency, prn, status (active|on_hold|stopped), prescriber_id,
  started_on, ended_on
- `clinical.medication_administration`: administered_at, resident_id,
  med_order_id, status (given|refused|held), dose_given, administered_by, note
- `clinical.vitals_observation`: observed_at, code_system (loinc), code,
  value_numeric, unit, method, props
- `clinical.adl_event`: occurred_at, kind (toileting|shower|feeding|mobility|other),
  props, recorded_by
- `clinical.assessment`: assessment_type, responses (jsonb), completed_by,
  valid-time semantics simplified to versions list
- `clinical.care_plan` / `care_plan_goal`: title, content, goals with status
  (proposed|in_progress|achieved|abandoned) and target_date
- `clinical.condition`: code_system, code, clinical_status
  (active|remission|resolved), onset_date, notes
- `clinical.allergy_intolerance`: substance, category, severity, reaction, active
- `clinical.immunization`: vaccine, administered_on, lot, site, administered_by
- `clinical.clinical_status_flag`: flag_type (care_level|admission_type|dnr|
  dementia|ambulatory|respite) + value
- `clinical.dietary_order`: diet_type, restrictions, texture, status
- `clinical.health_note`: author_id, body, occurred_at
- `clinical.clinical_document`: doc_type, title, mime, bucket/object_key (pointer only)
- `scheduling.shift`: caregiver_id, starts_at, ends_at, role_title,
  status (scheduled|started|completed|no_show|cancelled)
- `scheduling.caregiver_assignment`: caregiver_id, resident_id, valid_during
- `scheduling.calendar_event`: kind (care_task|activity|visit|appointment),
  title, starts_at, ends_at, rrule, resident_id, caregiver_id, props
- `scheduling.clock_event`: occurred_at, caregiver_id, event_type (in|out),
  source ('app'), shift_id (+ app addition: lat/lng/accuracy + geofence result)
- `scheduling.admissions_pipeline`: resident_id, status (prospective|moving_in|
  moved_in|cancelled), move_in_date, outstanding (jsonb checklist)
- `comms.message`: sender_caregiver_id, type (reminder|escalation|broadcast|direct),
  body, root_id/parent_id threading, props, deleted_at
- `comms.message_recipient`: delivered_at, read_at, acknowledged_at per recipient
- `comms.reminder`: recipient_caregiver_id, resident_id, due_at, body,
  status (pending|dispatched|acknowledged|cancelled)
- `rtls.geofence`: name, kind, definition (center lat/lng + radius for v1)
- `rtls.position_ping`: occurred_at, subject_kind, subject_id, source ('app_gps'),
  lat, lng, accuracy_m — written only at login check and clock events
- `facility.presence_status`: resident presence (present|away|deceased),
  effective_at, note
- `facility.*`: units → rooms → beds, occupancy (current view semantics),
  assets, work_orders (status open→done, priority, assignees), maintenance_notes
- `audit.phi_access`: event_time, actor, action, entity, subject_resident_id, context

**Deliberately absent** (mirrors real column grants): resident SSN, caregiver
SSN/ITIN, pay rate. No UI reads or displays them.

### 4.3 Enforced semantics

The simulated backend enforces the real database's rules so screens are honest:

- **Append-only:** medication_administration, vitals_observation, adl_event,
  clock_event, position_ping, health_note, phi_access. No update/delete APIs exist.
- **Assignment scoping:** caregiver sessions see assigned residents by default
  (via caregiver_assignment); full census behind an explicit toggle; admin
  sessions see everything.
- **Audit:** every read of a resident chart section and every write appends a
  phi_access row (HIPAA requires read logging to be app-emitted).
- **Message immutability:** bodies never edited; soft delete via deleted_at;
  only delivered/read/acknowledged timestamps update on recipients.
- **Persistence:** state survives restarts (AsyncStorage), with a dev-only
  "reset demo data" in settings.

### 4.4 Schema extensions (not yet in AnnalogDatabase)

Documented here as proposals for future `deploy/` migrations:

- **`clinical.incident_report`**: resident_id, reported_by, occurred_at, location,
  incident_type (fall|injury|medication_error|behavioral|elopement|other),
  severity (minor|moderate|severe|critical), description, witnesses (jsonb),
  injuries (jsonb), immediate_actions, notified (jsonb: family/physician/state),
  status (submitted|under_review|closed), review_notes, reviewed_by, closed_at.
- **`clinical.family_update`** (family engagement log): resident_id, author_id,
  body, occurred_at, visibility (family|internal), props (activity highlights).
  Family-side viewing is out of scope; the app records and lists updates.

## 5. Authentication & session

1. **Splash / facility** — care-setting branding, then staff roster.
2. **Roster** — photo, name, role_title for each active caregiver/admin;
   search for large staffs. Tap your name.
3. **PIN** — first run: create 4-digit PIN (salted hash → SecureStore, keyed by
   caregiver id). Later runs: PIN entry, 5 attempts then 30 s lockout.
4. **Face ID** — after first successful PIN login, offer biometric enrollment
   (`expo-local-authentication`). Thereafter: Face ID prompt first, PIN fallback.
   Devices without biometrics fall back to PIN silently.
5. **Geofence check** — one location read (`expo-location`, balanced accuracy)
   tested against the facility geofence (center + radius from rtls.geofence).
   - Inside → proceed; a position_ping (source `app_gps`) is recorded.
   - Outside/unavailable, caregiver → warning with "request override" (records
     an override flag visible to admins) — not a hard lock.
   - Admins may log in off-site without override.
   - Location permission denied → login proceeds, session marked
     "location unverified", admin-visible.
6. **Session** — in-memory session {caregiver, role, care_setting_id}; expires
   after 15 min inactivity (configurable in admin settings) → re-lock behind
   Face ID/PIN (not full logout). Explicit logout returns to roster.

Role (`caregiver` | `admin`) is a field on the staff record and selects the
navigation tree.

## 6. Caregiver app

Tabs: **Today · Residents · Schedule · Messages**

### Today
- Shift banner: current/next shift, **Clock in / Clock out** button → GPS stamp +
  geofence verdict → clock_event (+ position_ping). Off-fence clock-ins allowed
  but flagged.
- Med passes due/overdue, grouped by resident; tap → med-pass flow. Because
  `frequency` is free text in the schema, each mock order also carries a
  structured schedule in `props` (e.g. `{times: ["08:00","20:00"]}`); due =
  scheduled time with no administration recorded within ±2 h, overdue past 1 h.
  PRN orders are never "due" — they appear only in the resident's eMAR section.
- Pending reminders/tasks with acknowledge.
- Unacknowledged escalations (pinned until acked).
- Today's calendar events for my residents.
- Alerts: abnormal vitals (out-of-range per code), new incident follow-ups.

### Residents
- List = my assigned residents (assignment-scoped); search; "Show all census"
  toggle. Card: photo, name (nickname), room, presence, flag chips (DNR,
  dementia, care level, diet).
- **Resident chart** (sectioned):
  1. **Overview** — demographics, room/bed via occupancy, contacts (emergency,
     POA, family, preferred provider from resident_party_role), status flags,
     dietary order, care team.
  2. **Conditions & allergies** — problem list; allergies (severity, reaction);
     immunizations.
  3. **Medications (eMAR)** — orders grouped by status; order detail with
     administration history; **med-pass flow**: given / refused / held +
     dose_given + note → append administration.
  4. **Vitals** — record form (BP sys/dia, glucose, temperature, pulse, SpO2,
     weight, pain 0–10; LOINC-coded under the hood); per-vital trend chart;
     abnormal flagging with reference ranges.
  5. **ADLs** — quick-log grid (toileting, shower, feeding, mobility, other)
     with kind-specific props; today's summary + history.
  6. **Care plan** — active plan content, goals with status + target dates;
     goal status updates.
  7. **Assessments** — start from templates (fall risk, cognition, nutrition);
     structured responses (jsonb); history of completed versions.
  8. **Incidents** — new incident report (full form per §4.4) → admin queue;
     list of this resident's reports + status.
  9. **Notes & documents** — health-note timeline (add, search); document
     pointer list.
  10. **Family log** — post family-visible updates; visit/appointment history.

### Schedule
- My shifts (upcoming/past, status), shift detail.
- Facility calendar filtered to my residents; event detail (rrule rendered as
  human-readable recurrence).
- My clock-event history with geofence verdicts.

### Messages
- Inbox: direct / broadcast / escalation, threaded; unread + unacked badges.
- Escalations require explicit Acknowledge (sets acknowledged_at) and stay pinned.
- Compose: direct to any staff member; reply in thread.
- Reminders feed with acknowledge/cancel.

## 7. Admin app

Tabs: **Dashboard · Staff · Census · Reports · More**

### Dashboard
On-shift & clocked-in staff (on-site/off-site/unverified), census vs. capacity,
facility-wide overdue meds, unacked escalations, incidents awaiting review,
open work orders, admissions-pipeline movements today.

### Staff
- Directory: add/edit caregiver (names, contact, role_title, hired_on, role,
  photo). No SSN/pay fields.
- Staff detail: shift history, clock events (+GPS/geofence), current assignments.
- Shift management: create/edit/cancel shifts, mark no_show.
- **Assignments:** assign/unassign residents per caregiver (drives caregiver
  visibility scoping).

### Census
- Facility structure browser: units → rooms → beds with occupants.
- Occupancy: move-in (assign bed), move-out; occupancy history per resident.
- Presence board (present/away, effective_at, note) with quick status change.
- Admissions pipeline: kanban-ish list per status, outstanding checklist,
  move_in_date; advancing to moved_in prompts bed assignment.
- Resident chart access (same chart as caregivers + edit demographics/contacts,
  manage flags & dietary order).

### Reports
Each filterable by date range, share-sheet exportable (text/CSV summary):
- Incident review queue: triage → under_review → closed, review notes, follow-ups.
- eMAR exceptions: refused/held + computed missed doses.
- Vitals out-of-range.
- ADL completion summary per resident/day.
- Shift & attendance: scheduled vs. clocked, no-shows, off-fence clock events,
  overrides, unverified-location sessions.
- Family engagement activity.

### More
- **Audit trail**: phi_access viewer (filter by actor, resident, action, date).
- **Work orders**: list/create/assign (assignee/lead/helper), status flow
  open→done, priority, maintenance notes (append-only).
- **Geofence**: view center/radius on a simple representation, adjust radius.
- **Settings**: session timeout, staff PIN reset, demo-data reset (dev).

## 8. Cross-cutting

### Error & empty states
- Client-layer convention: every screen handles loading / error (retry card) /
  empty (guidance text) explicitly; shared components for all three.
- Face ID failure → PIN fallback. Location denied/unavailable → degrade with
  "location unverified" flag, never block care work.
- Writes are optimistic with rollback + toast on failure.

### Offline
All data is local (AsyncStorage), so v1 is inherently offline-capable. The API
contract documents that a future real client must queue writes offline and
replay; screens already treat api/ as async and tolerate latency.

### Testing
- **Jest unit tests** for backend rules: assignment scoping, append-only
  enforcement, med-due computation, geofence containment math, audit emission,
  PIN hashing/lockout, escalation ack pinning.
- **Component tests** (React Native Testing Library) for critical flows:
  login (roster→PIN→biometric mock→geofence mock), med pass, vitals entry +
  abnormal flag, incident submit → appears in admin queue, clock in/out.
- Manual verification checklist per screen in the implementation plan.

## 9. Out of scope (planned follow-ups)

- Real backend/API over AnnalogDatabase (contract preserved via api/ layer).
- Family-member-facing access to the family log.
- Continuous location tracking / indoor RTLS.
- Voice transcripts/intents surfaces.
- Photo capture & document upload (document pointers only in v1).
- Push notifications (in-app badges only).

## 10. Success criteria

- Both roles can log in via roster → PIN → Face ID with geofence verdict recorded.
- A caregiver can complete a realistic shift entirely in-app: clock in, review
  Today, pass meds, record vitals/ADLs/notes, file an incident, message staff,
  acknowledge an escalation, clock out.
- An admin can run the facility: see live dashboard, schedule staff, manage
  assignments/occupancy/admissions, review incidents, read audit trail.
- Every user-facing AnnalogDatabase field is represented somewhere in the UI.
- All Jest suites pass; every screen has real data (no placeholders remain).
