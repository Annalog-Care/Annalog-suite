# Annalog Suite — Design Spec

**Date:** 2026-07-10
**Status:** Approved
**Repo:** CaregiverApp (branch `ehr-app`), touches AnuAnnalogBackend, reads annalog-rooms

## Vision

Annalog is a company with multiple products. The webapp becomes a **suite portal**:
after login the user lands on a services grid. Two services are fully built now —
**Annalog Care** (the EHR) and **AnnalogTrack** (live caregiver location from the
UWB rooms system). Other services appear as branded placeholder tiles.

Design inspiration: CarePredict (senior-living RTLS + care ops dashboards).

## 1. Suite portal

- After login, show a services home screen (app grid), replacing the current
  direct role-routing in `App.js`.
- Tiles: Annalog Care, AnnalogTrack (both live), AnnalogFacilities, AnnalogHR,
  AnnalogConnect, AnnalogInsights (placeholders with "coming soon" landing pages).
- Each service has a name mark and accent color layered on the shared `theme.js`.
- Role-aware: caregivers default into Annalog Care's caregiver view; admins see
  the full grid. A suite switcher (header control) returns to the portal.

## 2. AnnalogTrack

### Data flow

```
[UWB tags on serial ports] → annalog-rooms server (UNCHANGED, ws://…:3000)
        → bridge (WS client in AnuAnnalogBackend) → Postgres (rtls.position_ping,
          facility.presence_status, facility.room)
        → REST endpoints → trackGateway.js (mock vs remote) → Track UI (poll ~3-5s)
```

- **annalog-rooms stays untouched.** Its WebSocket is the hardware feed. Future
  Raspberry Pi scale-out = same rooms server per Pi; bridge accepts a list of
  feed URLs.
- **Bridge** (`AnuAnnalogBackend`): connects to the rooms server WS, upserts
  presence, inserts position pings / room events into the existing
  AnnalogDatabase tables. Reconnects with backoff.
- **Simulator**: when no hardware feed is reachable, the backend generates
  realistic caregiver movement between seeded rooms so the UI is always live.
  Mock-store mode (no backend) gets an equivalent in-app simulator.
- **Endpoints**: current presence per person, room-event history, dwell
  aggregates (time per room per person per day/shift).
- **App**: `api/track.js` (mock) + `api/track.remote.js` + `api/trackGateway.js`,
  same pattern as residents/caregivers gateways.

### UI (both caregiver and admin apps)

- **Live floor board** — room cards with caregiver chips, dwell timer
  ("since 2:41 PM"), live/lost connection indicator.
- **People view** — per caregiver: current room, time in room, today's trail.
- **Timeline** — chronological room-event ledger with dwell durations.
- **Insights** — time-in-room rollups, unvisited-room coverage gaps.
- Caregiver Today screen: "You are in Room X" chip; teammates' locations.

## 3. Annalog Care — EHR expansion

Expand from the current modules (eMAR, vitals, basic ADLs, care plans,
assessments, incidents, family log, schedule, clock, messages) to full
EHR coverage. New modules marked ★.

**Clinical core**
- Face sheet: photo, demographics, ★code status & advance directives (POLST),
  ★always-visible alert flags (allergies, fall risk, elopement) in chart header.
- ★Conditions/diagnoses list, ★allergies & intolerances, ★immunizations.
- Medications: existing eMAR + ★PRN effectiveness follow-ups, ★refusal
  tracking, ★med destruction log.
- Vitals: existing + ★blood glucose, ★pain scale, ★intake/output,
  ★weight trend with change alerts.
- ★Progress notes: SOAP/narrative shift notes + 24-hour report view.
- ★Orders & labs: physician orders list; lab results with out-of-range flags.
- ★Wound care: location, staging, serial measurements.

**Daily living**
- ADLs → full Katz set: bathing, dressing, grooming, oral care, toileting,
  continence, transferring, ambulation, eating. Each event records an
  **assist level** (independent / supervision / limited assist / extensive /
  total dependence) plus kind-specific structured props (meal intake %,
  gait aid, continence episode type…). Existing 5 kinds migrate into this set.
- ★Nutrition & dietary: diet orders (texture, restrictions), meal intake %,
  hydration log.
- ★Behavior & mood tracking, ★sleep log, ★activity participation.

**Care management**
- Care plans → structured problem / goal / intervention with review due-dates.
- Assessments → scored instruments: Morse fall scale, Braden skin risk,
  PHQ-9 mood, nutrition screen — with score history.
- Incidents: existing + ★follow-up workflow, ★infection tracking.
- ★Encounters: hospitalizations, ER visits, LOA, provider visits.
- ★Contacts & payers: family/POA, physician, pharmacy, insurance.
- ★Documents & consents; ★per-resident tasks/reminders.

All modules follow the existing architecture: mock implementation in
`data/store.js` seed + `api/<module>.js`, gateway file when a remote path
exists, append-only audit logging via `logAccess`, and backend endpoints
where the AnnalogDatabase schema already has matching tables.

## 4. UI overhaul

- Shared design system in `theme.js` + `components/ui`: cards, stat tiles,
  chips, section headers, empty states, alert banners; per-service accent.
- Resident chart: sectioned navigation (sidebar on web) instead of long scroll;
  chart header with photo + alert flags + code status.
- Calm clinical palette, CarePredict-inspired density and hierarchy.

## 5. Build order

1. **Suite portal** — grid, branding, routing, placeholders (small).
2. **AnnalogTrack** — bridge + simulator + DB + API + UI (medium).
3. **Care EHR expansion** — modules above (large; sub-phased per module group:
   clinical core → daily living → care management).
4. **UI polish pass** — applied during 3, final sweep at end.

Each phase must be demoable: `npm run web` (mock mode) always works; backend
mode (`EXPO_PUBLIC_USE_BACKEND=1`) exercises Postgres via AnuAnnalogBackend.

## Error handling & testing

- Bridge: reconnect with exponential backoff; simulator takes over after a
  feed is silent past a threshold; never crash the backend on feed loss.
- App: polling failures degrade to last-known state with a stale indicator.
- Tests: jest unit tests for new api modules (mock path), tracker-event
  mapping, ADL assist-level validation; existing app render smoke test must
  keep passing.
