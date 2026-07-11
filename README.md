# Annalog Suite

**One login, every service.** Annalog Suite is the web/mobile front door for the
Annalog family of senior-care products. After signing in, staff land on a
services portal and enter the product they need:

| Service | Status | What it does |
|---|---|---|
| **Annalog Care** | ✅ Live | The EHR — resident charts, eMAR, vitals, Katz ADLs, SOAP progress notes, care plans, assessments, incidents, family log, scheduling, messaging |
| **AnnalogTrack** | ✅ Live | Live caregiver location from UWB room presence ([annalog-rooms](https://github.com/KawikaTu/annalog-rooms)) — floor board, timeline, dwell insights |
| AnnalogFacilities | 🔜 | Work orders, assets & inspections |
| AnnalogHR | 🔜 | Staff, credentials & payroll |
| AnnalogConnect | 🔜 | Family portal & updates |
| AnnalogInsights | 🔜 | Analytics & benchmarks |

Built with **Expo 57 / React Native 0.86** (web, iOS, Android from one codebase),
React Navigation 7, and jest.

## Architecture

```
┌─────────────────────────────  Annalog Suite (this repo)  ─────────────────────────────┐
│  screens/suite      portal grid + placeholder services                                │
│  screens/auth       email+password login (forced first-login password change)         │
│  screens/caregiver  Today: clock-in, due meds, 24h report, escalations                │
│  screens/residents  chart: safety banner + 10 clinical sections                       │
│  screens/track      AnnalogTrack: live board / people / timeline / insights           │
│  screens/admin      dashboard, staff, census, reports                                 │
│  api/*              domain modules + *Gateway.js mock⇄backend swap points             │
│  data/              seeded AsyncStorage store enforcing append-only clinical rules    │
└────────────────────────────────────────────────────────────────────────────────────────┘
                │ USE_BACKEND=1
                ▼
   annalog-backend (REST, :4000) ──► Postgres (AnnalogDatabase schema)
                ▲
   annalog-rooms (UWB hardware feed, ws://:3000) — caregiver location events
```

**The gateway pattern:** every domain that can talk to the real backend has
three files — `api/<domain>.js` (mock, runs on the built-in seeded store),
`api/<domain>.remote.js` (HTTP), and `api/<domain>Gateway.js` which picks one
at load time from the `EXPO_PUBLIC_USE_BACKEND` flag. Screens import only from
gateways (via `api/client.js`), so both modes share identical shapes.

## Getting started

```bash
npm install
npm run web            # mock mode — no other services needed
```

Sign in with any demo account shown on the login screen. The onboarding
default password is `annalog123`; you'll be asked to set your own.

### Against the real backend + Postgres

```bash
# 1. start the database (see AnnalogDatabase repo) and annalog-backend on :4000
# 2. run the app pointing at it:
EXPO_PUBLIC_USE_BACKEND=1 EXPO_PUBLIC_BACKEND_URL=http://localhost:4000 npm run web
```

Auth, staff, residents and AnnalogTrack are then served from Postgres; the
rest of the EHR still runs on the local store until matching endpoints exist.

## Tests

```bash
npm test               # jest — api modules, auth, track, EHR rules, app smoke render
```

## Repo layout

```
App.js                 root navigation: auth → suite portal → services
suite/services.js      the service catalog (tiles, accents, roles)
screens/               one folder per surface (suite, auth, caregiver, residents, track, admin)
api/                   domain modules + gateways (see Architecture)
data/                  seed + AsyncStorage store (append-only clinical tables)
components/ui/         shared UI kit (cards, chips, buttons, charts)
theme.js               design tokens — colors, spacing, type, shadows
docs/                  architecture notes, design specs, implementation plans
```

## Related repositories

- [`annalog-backend`](https://github.com/KawikaTu/annalog-backend) — REST API between the suite and Postgres (auth, staff, residents, track ingest)
- [`annalog-rooms`](https://github.com/KawikaTu/annalog-rooms) — UWB room-presence hardware server feeding AnnalogTrack
- `AnnalogDatabase` — sqitch-managed Postgres schema (RLS, TimescaleDB hypertables)
