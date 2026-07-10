# The Annalog Suite

Annalog is a family of services. After login the app opens on a **portal**
(services grid). Live services today: **Annalog Care** (the EHR) and
**AnnalogTrack** (live caregiver location). AnnalogFacilities, AnnalogHR,
AnnalogConnect and AnnalogInsights are branded placeholders.

## Navigation

- Root stack (`App.js` → `SuiteNavigator`): `portal` → `care` / `track` / `placeholder`.
- Admins land on the portal; caregivers land in Care.
- Every service screen's header has an "apps" button (top right) back to the portal.
- The service catalog lives in `suite/services.js`.

## AnnalogTrack data flow

```
[UWB tags on serial ports]
   └─ annalog-rooms server (~/annalog-rooms, UNCHANGED) — ws://<host>:3000
        └─ trackBridge.js (AnuAnnalogBackend, WS client, reconnect w/ backoff)
             ├─ trackState.js (in-memory presence + event ledger + dwell agg)
             ├─ rtls.position_ping (Postgres, best-effort durable log)
             └─ REST: /api/track/presence | events | summary | status
                  └─ api/trackGateway.js (mock ⇄ remote via USE_BACKEND)
                       └─ useTrackFeed() hook (4s poll) → Track screens
```

- **Hardware absent?** `trackSimulator.js` (backend) or the in-app simulator in
  `api/track.js` (mock mode) generates realistic movement, so the UI is always
  live. When the real feed speaks, the backend simulator yields automatically
  (`isFeedAlive` window, 20s).
- **Scaling to Raspberry Pis:** run one annalog-rooms server per Pi and list
  them all in `ROOMS_FEED_URLS`.

## Run modes

**1. Mock (default — no setup):**
```bash
npm run web
```
The app simulates everything, including caregiver movement.

**2. Backend + simulator:**
```bash
cd ../AnuAnnalogBackend && npm start          # port 4000
EXPO_PUBLIC_USE_BACKEND=1 EXPO_PUBLIC_BACKEND_URL=http://localhost:4000 npm run web
```
Check `curl http://localhost:4000/api/track/status` → `{"mode":"simulator"}`.

**3. Backend + real UWB hardware:**
Start `~/annalog-rooms` (`npm start`, tags on serial ports), then the backend.
Status flips to `{"hardware":"live","mode":"uwb"}` and real events flow.

## Backend env vars (AnuAnnalogBackend)

| Var | Default | Purpose |
|---|---|---|
| `ROOMS_FEED_URLS` | `ws://localhost:3000` | Comma-separated annalog-rooms feeds |
| `TRACK_TAG_MAP` | `{}` | JSON: tag name → staff uuid (enables Postgres persistence + identity mapping) |
| `TRACK_CARE_SETTING_ID` | unset | uuid for `rtls.position_ping.care_setting_id`; persistence skipped when unset |
| `DATABASE_URL` | local Docker Postgres (port 5433) | see `db.js` |

## Tests

- App: `npm test` (jest) — includes `__tests__/track.test.js`, `services.test.js`, `duration.test.js`.
- Backend: `npm test` (node --test) — `trackState.test.js`.
