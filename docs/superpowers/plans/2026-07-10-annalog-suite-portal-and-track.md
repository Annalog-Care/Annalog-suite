# Annalog Suite Portal + AnnalogTrack Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the app into an Annalog multi-service portal and ship AnnalogTrack — live caregiver room tracking fed by the untouched annalog-rooms UWB server, with simulator fallback, Postgres persistence, and full UI.

**Architecture:** The Expo app gains a root "portal" stack (services grid) above the existing Care tabs; AnnalogTrack is a new tab navigator whose data comes through the repo's established gateway pattern (`api/trackGateway.js` picks mock vs remote by `USE_BACKEND`). Mock mode runs an in-app movement simulator against the AsyncStorage store. Backend mode: AnuAnnalogBackend gains a WebSocket bridge that ingests the annalog-rooms feed (ws://…:3000), keeps in-memory live state, best-effort persists pings to Postgres `rtls.position_ping`, and serves REST endpoints; its own simulator activates when no hardware feed is alive.

**Tech Stack:** Expo 57 / React Native 0.86 / React Navigation 7, jest + @testing-library/react-native, Express 4 + `ws` + `pg` (AnuAnnalogBackend), Postgres (AnnalogDatabase schema).

## Global Constraints

- Expo docs: use APIs per https://docs.expo.dev/versions/v57.0.0/ (AGENTS.md rule).
- `npm run web` in mock mode (no env vars) must always work end-to-end.
- Backend mode is opt-in via `EXPO_PUBLIC_USE_BACKEND=1` + `EXPO_PUBLIC_BACKEND_URL` (see `api/config.js`).
- annalog-rooms (`~/annalog-rooms`) is read-only — never modify it; consume its WebSocket only.
- Follow existing patterns: mock api module + `.remote.js` + gateway; `logAccess` audit on reads/writes of tracked data; theme tokens from `theme.js`; UI primitives from `components/ui`.
- All tests via `npm test` (jest, jsdom-less RN preset) in CaregiverApp; `node --test` in AnuAnnalogBackend.
- Commit after every task (git, branch `ehr-app`).

---

### Task 1: Service registry + Portal screen

**Files:**
- Create: `suite/services.js`
- Create: `screens/suite/PortalScreen.js`
- Test: `__tests__/services.test.js`

**Interfaces:**
- Produces: `SERVICES` array and `servicesForRole(role) -> service[]` where a service is `{ key, name, tagline, icon, accent, status: 'live'|'soon', roles: string[] }`. `PortalScreen` navigates to route named by `service.key` when `status === 'live'`, else to `'placeholder'` with `{ service: key }` param.

- [ ] **Step 1: Write the failing test**

```js
// __tests__/services.test.js
import { SERVICES, servicesForRole } from '../suite/services';

test('registry has care and track live for both roles', () => {
  const keys = SERVICES.map((s) => s.key);
  expect(keys).toEqual(expect.arrayContaining(['care', 'track', 'facilities', 'hr', 'connect', 'insights']));
  for (const role of ['admin', 'caregiver']) {
    const mine = servicesForRole(role).map((s) => s.key);
    expect(mine).toEqual(expect.arrayContaining(['care', 'track']));
  }
});

test('caregivers do not see admin-only services', () => {
  expect(servicesForRole('caregiver').map((s) => s.key)).not.toContain('hr');
});

test('every service has required tile fields', () => {
  for (const s of SERVICES) {
    expect(s).toEqual(expect.objectContaining({
      key: expect.any(String), name: expect.any(String), tagline: expect.any(String),
      icon: expect.any(String), accent: expect.stringMatching(/^#/), status: expect.stringMatching(/^(live|soon)$/),
    }));
  }
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx jest __tests__/services.test.js`
Expected: FAIL — `Cannot find module '../suite/services'`

- [ ] **Step 3: Implement the registry**

```js
// suite/services.js — the Annalog product catalog.
// The portal renders one tile per service the signed-in role can use.
// status 'live' routes to the service's navigator; 'soon' routes to the
// branded placeholder page.
export const SERVICES = [
  { key: 'care', name: 'Annalog Care', tagline: 'Resident EHR & daily care', icon: 'medkit', accent: '#1D7A8C', status: 'live', roles: ['admin', 'caregiver'] },
  { key: 'track', name: 'AnnalogTrack', tagline: 'Live team location', icon: 'locate', accent: '#2743F0', status: 'live', roles: ['admin', 'caregiver'] },
  { key: 'facilities', name: 'AnnalogFacilities', tagline: 'Work orders, assets & inspections', icon: 'construct', accent: '#B26A00', status: 'soon', roles: ['admin'] },
  { key: 'hr', name: 'AnnalogHR', tagline: 'Staff, credentials & payroll', icon: 'id-card', accent: '#6A1B9A', status: 'soon', roles: ['admin'] },
  { key: 'connect', name: 'AnnalogConnect', tagline: 'Family portal & updates', icon: 'people-circle', accent: '#AD1457', status: 'soon', roles: ['admin', 'caregiver'] },
  { key: 'insights', name: 'AnnalogInsights', tagline: 'Analytics & benchmarks', icon: 'bar-chart', accent: '#0E8F7A', status: 'soon', roles: ['admin'] },
];

export function servicesForRole(role) {
  return SERVICES.filter((s) => s.roles.includes(role));
}

export function serviceByKey(key) {
  return SERVICES.find((s) => s.key === key) ?? null;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx jest __tests__/services.test.js`
Expected: PASS (3 tests)

- [ ] **Step 5: Build the Portal screen**

```js
// screens/suite/PortalScreen.js — the Annalog "app grid" front door.
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../../components/ui';
import { colors, spacing, radius, type } from '../../theme';
import { useSession } from '../../contexts/SessionContext';
import { servicesForRole } from '../../suite/services';

export default function PortalScreen({ navigation }) {
  const { session } = useSession();
  const services = servicesForRole(session.role);

  const open = (s) =>
    s.status === 'live'
      ? navigation.navigate(s.key)
      : navigation.navigate('placeholder', { service: s.key });

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.wrap}>
        <Text style={styles.brand}>Annalog</Text>
        <Text style={styles.sub}>
          Aloha, {session.name}. Your services:
        </Text>
        <View style={styles.grid}>
          {services.map((s) => (
            <Pressable key={s.key} style={styles.tile} onPress={() => open(s)}
              accessibilityRole="button" accessibilityLabel={s.name}>
              <View style={[styles.iconWrap, { backgroundColor: `${s.accent}1A` }]}>
                <Ionicons name={s.icon} size={26} color={s.accent} />
              </View>
              <Text style={styles.name}>{s.name}</Text>
              <Text style={styles.tagline}>{s.tagline}</Text>
              {s.status === 'soon' && (
                <View style={styles.soon}><Text style={styles.soonText}>COMING SOON</Text></View>
              )}
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: spacing.xl, maxWidth: 900, width: '100%', alignSelf: 'center' },
  brand: { fontSize: 34, fontWeight: '900', color: colors.text, letterSpacing: -0.5 },
  sub: { ...type.caption, fontSize: 15, marginTop: spacing.xs, marginBottom: spacing.xl },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.lg },
  tile: {
    backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1,
    borderColor: colors.border, padding: spacing.lg, width: 260, minHeight: 140,
  },
  iconWrap: {
    width: 46, height: 46, borderRadius: radius.md,
    alignItems: 'center', justifyContent: 'center', marginBottom: spacing.md,
  },
  name: { ...type.heading },
  tagline: { ...type.caption, marginTop: 2 },
  soon: {
    alignSelf: 'flex-start', marginTop: spacing.sm, paddingHorizontal: spacing.sm,
    paddingVertical: 2, borderRadius: radius.sm, backgroundColor: colors.bg,
    borderWidth: 1, borderColor: colors.border,
  },
  soonText: { fontSize: 10, fontWeight: '700', color: colors.textMuted, letterSpacing: 1 },
});
```

Note: `useSession()`'s `session` object exposes `role` and `name` — verify field names against `contexts/SessionContext.js` before wiring (`session.name` may be `session.caregiver.name`; use whatever the existing Today screen header uses).

- [ ] **Step 6: Run the full suite**

Run: `npm test`
Expected: PASS (all suites, including existing app smoke test)

- [ ] **Step 7: Commit**

```bash
git add suite/services.js screens/suite/PortalScreen.js __tests__/services.test.js
git commit -m "feat(suite): service registry + Annalog portal screen"
```

---

### Task 2: Placeholder service page + root routing restructure

**Files:**
- Create: `screens/suite/ServicePlaceholderScreen.js`
- Modify: `App.js`
- Test: existing `__tests__/App.test.js` smoke test must keep passing

**Interfaces:**
- Consumes: `PortalScreen`, `serviceByKey` from Task 1.
- Produces: root stack routes `portal`, `care` (existing role tabs), `placeholder`; a `SuiteButton` header control (Ionicons `apps`) added to `stackScreenOptions.headerRight` that calls `navigation.navigate('portal')` (bubbles to root). Task 6 adds the `track` route.

- [ ] **Step 1: Placeholder screen**

```js
// screens/suite/ServicePlaceholderScreen.js — branded "coming soon" page.
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../../components/ui';
import { colors, spacing, type } from '../../theme';
import { serviceByKey } from '../../suite/services';

export default function ServicePlaceholderScreen({ route }) {
  const s = serviceByKey(route.params.service);
  return (
    <Screen>
      <View style={styles.center}>
        <View style={[styles.badge, { backgroundColor: `${s.accent}1A` }]}>
          <Ionicons name={s.icon} size={40} color={s.accent} />
        </View>
        <Text style={styles.name}>{s.name}</Text>
        <Text style={styles.tagline}>{s.tagline}</Text>
        <Text style={styles.body}>
          This Annalog service is on the roadmap. It will plug into the same
          residents, staff and facility records you already use in Annalog Care.
        </Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  badge: { width: 80, height: 80, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.lg },
  name: { ...type.title },
  tagline: { ...type.body, color: colors.textMuted, marginTop: spacing.xs },
  body: { ...type.caption, textAlign: 'center', maxWidth: 420, marginTop: spacing.lg, lineHeight: 19 },
});
```

- [ ] **Step 2: Restructure App.js root navigation**

In `App.js`:

1. Add imports:
```js
import { Pressable } from 'react-native';
import PortalScreen from './screens/suite/PortalScreen';
import ServicePlaceholderScreen from './screens/suite/ServicePlaceholderScreen';
import { serviceByKey } from './suite/services';
```
2. Add a suite button and include it in the shared header options:
```js
function SuiteButton({ navigation }) {
  return (
    <Pressable onPress={() => navigation.navigate('portal')} hitSlop={10}
      accessibilityLabel="Annalog services">
      <Ionicons name="apps" size={22} color="#fff" />
    </Pressable>
  );
}

const stackScreenOptions = ({ navigation }) => ({
  headerStyle: { backgroundColor: colors.primary },
  headerTintColor: '#fff',
  headerTitleStyle: { fontWeight: '700' },
  headerRight: () => <SuiteButton navigation={navigation} />,
});
```
   (`stackScreenOptions` becomes a function — React Navigation accepts a function for `screenOptions`; every existing `<Stack.Navigator screenOptions={stackScreenOptions}>` keeps working unchanged. `navigate('portal')` bubbles from nested navigators to the root stack.)
3. Replace the signed-in branch of `Root()` with a root stack:
```js
const RootStack = createNativeStackNavigator();

function SuiteNavigator({ role }) {
  const CareTabs = role === 'admin' ? AdminTabs : CaregiverTabs;
  return (
    <RootStack.Navigator
      initialRouteName={role === 'admin' ? 'portal' : 'care'}
      screenOptions={{ headerShown: false }}
    >
      <RootStack.Screen name="portal" component={PortalScreen} />
      <RootStack.Screen name="care" component={CareTabs} />
      <RootStack.Screen
        name="placeholder"
        component={ServicePlaceholderScreen}
        options={({ route }) => ({
          headerShown: true,
          title: serviceByKey(route.params.service)?.name ?? 'Annalog',
          headerStyle: { backgroundColor: colors.primary },
          headerTintColor: '#fff',
        })}
      />
    </RootStack.Navigator>
  );
}

function Root() {
  const { ready, session, locked } = useSession();
  if (!ready) return <LoadingView />;
  return (
    <NavigationContainer>
      <StatusBar style="light" />
      {!session ? <AuthStack /> : <SuiteNavigator role={session.role} />}
      {session && locked && <LockScreen />}
    </NavigationContainer>
  );
}
```

- [ ] **Step 3: Run tests + manual smoke**

Run: `npm test`
Expected: PASS. Then `npm run web`, sign in as an admin (Noelani) → portal grid appears; open Annalog Care → tabs work; press the `apps` header icon → back to portal; open a "coming soon" tile → placeholder page. Sign in as caregiver (Malia) → lands directly in Care; `apps` icon reaches the portal.

- [ ] **Step 4: Commit**

```bash
git add App.js screens/suite/ServicePlaceholderScreen.js
git commit -m "feat(suite): root portal navigation, suite switcher, placeholder services"
```

---

### Task 3: Mock Track API + in-app movement simulator

**Files:**
- Modify: `data/seed.js` (add `room_events: []` table)
- Modify: `data/store.js` (add `'room_events'` to `APPEND_ONLY`)
- Create: `api/track.js`
- Test: `__tests__/track.test.js`

**Interfaces:**
- Consumes: `all/insert` from `data/store`, `logAccess` from `api/audit`, `STAFF` rows (`{ id, given_name, family_name, role, photo_color, active }`), `rooms` rows (`{ id, unit_id, number }`).
- Produces (used by gateway + screens):
  - `getPresence() -> Promise<[{ personId, name, color, room, roomId, enteredAt }]>` (room `null` = no signal)
  - `getRoomEvents({ limit = 50 }) -> Promise<[{ id, person_id, person_name, room, previous_room, entered_at, previous_room_seconds }]>` newest first
  - `getDwellSummary({ dayISO }) -> Promise<[{ personId, name, rooms: { [roomLabel]: seconds } }]>`
  - `recordRoomEvent(evt)` — shared ingest used by the simulator (and tests)
  - `startMockTrackFeed() / stopMockTrackFeed()` — simulator control
  - `roomLabel(room) -> 'Room 101'` helper

- [ ] **Step 1: Seed + store changes**

In `data/seed.js`, after `position_pings: [],` add:
```js
    room_events: [],
```
In `data/store.js`, extend the append-only set:
```js
const APPEND_ONLY = new Set([
  'medication_administrations', 'vitals_observations', 'adl_events',
  'clock_events', 'position_pings', 'health_notes', 'phi_access',
  'room_events',
]);
```
Also bump `STORAGE_KEY` to `'annalog.db.v2'` so existing browser stores re-seed with the new table.

- [ ] **Step 2: Write the failing test**

```js
// __tests__/track.test.js
import { _setDbForTests } from '../data/store';
import { buildSeed } from '../data/seed';
import { setSession, clearSession } from '../api/session';
import { recordRoomEvent, getPresence, getRoomEvents, getDwellSummary } from '../api/track';

// jest.setup.js already mocks AsyncStorage; give the store a fresh seed per
// test. The track reads call logAccess -> getSession(), which throws without
// an active session, so set one.
beforeEach(() => {
  _setDbForTests(buildSeed());
  setSession({ role: 'admin', caregiver: { id: 'ad1', name: 'Noelani Akana' } });
});
afterEach(() => clearSession());

test('room event updates presence', async () => {
  await recordRoomEvent({ personId: 'cg1', room: 'Room 101', enteredAtIso: new Date().toISOString(), previousRoom: null, previousRoomSeconds: null });
  const presence = await getPresence();
  const malia = presence.find((p) => p.personId === 'cg1');
  expect(malia.room).toBe('Room 101');
  expect(malia.name).toMatch(/Malia/);
  const idle = presence.find((p) => p.personId === 'cg2');
  expect(idle.room).toBeNull();
});

test('events ledger is newest-first and capped', async () => {
  for (let i = 0; i < 5; i++) {
    await recordRoomEvent({ personId: 'cg1', room: `Room 10${(i % 4) + 1}`, enteredAtIso: new Date(Date.now() + i * 1000).toISOString(), previousRoom: null, previousRoomSeconds: null });
  }
  const events = await getRoomEvents({ limit: 3 });
  expect(events).toHaveLength(3);
  expect(events[0].entered_at >= events[1].entered_at).toBe(true);
});

test('dwell summary accumulates seconds per room', async () => {
  const day = new Date().toISOString();
  await recordRoomEvent({ personId: 'cg1', room: 'Room 102', enteredAtIso: day, previousRoom: 'Room 101', previousRoomSeconds: 90 });
  const summary = await getDwellSummary({ dayISO: day.slice(0, 10) });
  const malia = summary.find((s) => s.personId === 'cg1');
  expect(malia.rooms['Room 101']).toBe(90);
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npx jest __tests__/track.test.js`
Expected: FAIL — `Cannot find module '../api/track'`

- [ ] **Step 4: Implement api/track.js**

```js
// api/track.js — AnnalogTrack, mock implementation.
// Presence is derived from the append-only room_events table (latest event
// per person wins), same way the backend derives it from the UWB feed.
import { randomUUID } from '../utils/uuid';
import { all, insert } from '../data/store';
import { logAccess } from './audit';

export function roomLabel(room) {
  return `Room ${room.number}`;
}

function staffName(s) {
  return `${s.given_name} ${s.family_name}`;
}

function activeCaregivers() {
  return all('staff').filter((s) => s.active && s.role === 'caregiver');
}

// Shared ingest point: the simulator and tests both write through here.
export async function recordRoomEvent({ personId, room, enteredAtIso, previousRoom, previousRoomSeconds }) {
  const row = {
    id: randomUUID(), person_id: personId, room,
    previous_room: previousRoom ?? null,
    previous_room_seconds: previousRoomSeconds ?? null,
    entered_at: enteredAtIso,
  };
  await insert('room_events', row);
  return row;
}

function latestEventPerPerson() {
  const latest = {};
  for (const e of all('room_events')) {
    if (!latest[e.person_id] || e.entered_at > latest[e.person_id].entered_at) {
      latest[e.person_id] = e;
    }
  }
  return latest;
}

export async function getPresence() {
  await logAccess('read', 'room_events', 'presence');
  const latest = latestEventPerPerson();
  const roomIdByLabel = Object.fromEntries(all('rooms').map((r) => [roomLabel(r), r.id]));
  return activeCaregivers().map((s) => {
    const e = latest[s.id];
    return {
      personId: s.id, name: staffName(s), color: s.photo_color,
      room: e?.room ?? null, roomId: e ? roomIdByLabel[e.room] ?? null : null,
      enteredAt: e?.entered_at ?? null,
    };
  });
}

export async function getRoomEvents({ limit = 50 } = {}) {
  await logAccess('read', 'room_events', 'ledger');
  const names = Object.fromEntries(all('staff').map((s) => [s.id, staffName(s)]));
  return all('room_events')
    .slice()
    .sort((a, b) => b.entered_at.localeCompare(a.entered_at))
    .slice(0, limit)
    .map((e) => ({ ...e, person_name: names[e.person_id] ?? e.person_id }));
}

export async function getDwellSummary({ dayISO } = {}) {
  await logAccess('read', 'room_events', 'summary');
  const day = dayISO ?? new Date().toISOString().slice(0, 10);
  const byPerson = {};
  for (const e of all('room_events')) {
    if (!e.entered_at.startsWith(day) || !e.previous_room || !e.previous_room_seconds) continue;
    byPerson[e.person_id] ??= {};
    byPerson[e.person_id][e.previous_room] =
      (byPerson[e.person_id][e.previous_room] ?? 0) + e.previous_room_seconds;
  }
  return activeCaregivers().map((s) => ({
    personId: s.id, name: staffName(s), rooms: byPerson[s.id] ?? {},
  }));
}

// --- Simulator ---------------------------------------------------------------
// Moves each active caregiver between seeded rooms on a human-ish cadence so
// the Track UI is always alive in mock mode. Interval kept modest to avoid
// hammering AsyncStorage.
let simTimer = null;
const simState = {}; // personId -> { room, enteredAt(ms) }

async function simTick() {
  const rooms = all('rooms').map(roomLabel);
  const movers = activeCaregivers();
  // Move ONE random caregiver per tick, like a real facility.
  const s = movers[Math.floor(Math.random() * movers.length)];
  const cur = simState[s.id];
  const options = rooms.filter((r) => r !== cur?.room);
  const next = options[Math.floor(Math.random() * options.length)];
  const now = Date.now();
  await recordRoomEvent({
    personId: s.id, room: next, enteredAtIso: new Date(now).toISOString(),
    previousRoom: cur?.room ?? null,
    previousRoomSeconds: cur ? Math.round((now - cur.enteredAt) / 1000) : null,
  });
  simState[s.id] = { room: next, enteredAt: now };
}

export function startMockTrackFeed() {
  if (simTimer) return;
  simTick(); // seed immediately so the board isn't empty
  simTimer = setInterval(simTick, 20000);
}

export function stopMockTrackFeed() {
  clearInterval(simTimer);
  simTimer = null;
}
```

- [ ] **Step 5: Run tests**

Run: `npx jest __tests__/track.test.js`
Expected: PASS (3 tests). Then `npm test` — all suites PASS.

- [ ] **Step 6: Commit**

```bash
git add data/seed.js data/store.js api/track.js __tests__/track.test.js
git commit -m "feat(track): mock track api, room_events table, movement simulator"
```

---

### Task 4: Track remote API + gateway

**Files:**
- Create: `api/track.remote.js`
- Create: `api/trackGateway.js`

**Interfaces:**
- Consumes: `BACKEND_URL`, `USE_BACKEND` from `api/config.js`; Task 3's mock functions; Task 5's endpoints.
- Produces: `api/trackGateway.js` exporting `getPresence, getRoomEvents, getDwellSummary, startMockTrackFeed, stopMockTrackFeed` — screens import ONLY from the gateway.

- [ ] **Step 1: Remote implementation**

```js
// api/track.remote.js — AnnalogTrack over HTTP from AnuAnnalogBackend.
// Same names and return shapes as the mock api/track.js.
import { BACKEND_URL } from './config';

async function getJson(path) {
  const res = await fetch(`${BACKEND_URL}${path}`);
  if (!res.ok) throw new Error(`backend ${res.status}: ${await res.text()}`);
  return res.json();
}

export const getPresence = () => getJson('/api/track/presence');
export const getRoomEvents = ({ limit = 50 } = {}) => getJson(`/api/track/events?limit=${limit}`);
export const getDwellSummary = ({ dayISO } = {}) =>
  getJson(`/api/track/summary${dayISO ? `?day=${dayISO}` : ''}`);

// The backend runs its own simulator/bridge; nothing to start app-side.
export const startMockTrackFeed = () => {};
export const stopMockTrackFeed = () => {};
```

- [ ] **Step 2: Gateway**

```js
// trackGateway.js — picks mock vs. real backend for AnnalogTrack.
// Same swap pattern as residentsGateway.js / caregiversGateway.js.
import * as mock from './track';
import * as remote from './track.remote';
import { USE_BACKEND } from './config';

const impl = USE_BACKEND ? remote : mock;

export const getPresence = impl.getPresence;
export const getRoomEvents = impl.getRoomEvents;
export const getDwellSummary = impl.getDwellSummary;
export const startMockTrackFeed = impl.startMockTrackFeed;
export const stopMockTrackFeed = impl.stopMockTrackFeed;
export const roomLabel = mock.roomLabel;
```

- [ ] **Step 3: Verify + commit**

Run: `npm test` — PASS (gateway resolves mock in tests since env var unset).

```bash
git add api/track.remote.js api/trackGateway.js
git commit -m "feat(track): remote track api + gateway swap point"
```

---

### Task 5: Backend — rooms bridge, simulator, track endpoints, Postgres persistence

**Files (all in `/home/kawika/Documents/Annalog/AnuAnnalogBackend`):**
- Create: `trackState.js`
- Create: `trackBridge.js`
- Create: `trackSimulator.js`
- Modify: `server.js`
- Modify: `package.json` (add `"ws": "^8.17.0"`, add `"test": "node --test"` script)
- Test: `trackState.test.js`

**Interfaces:**
- Consumes: annalog-rooms WS messages: `{ type:'init', rooms, people }` and `{ type:'room_entered', tagName, room, enteredAtIso, previousRoom, previousRoomSeconds, ... }` (see `~/annalog-rooms/backend/server.js` + `roomTracker.js`); `query` from `db.js`.
- Produces:
  - `trackState.js`: `applyRoomEvent(evt)`, `getPresence()`, `getEvents(limit)`, `getSummary(dayISO)`, `noteFeedAlive()`, `isFeedAlive()` — evt shape `{ personId, personName, room, enteredAtIso, previousRoom, previousRoomSeconds, source }`.
  - REST: `GET /api/track/presence`, `GET /api/track/events?limit=N`, `GET /api/track/summary?day=YYYY-MM-DD`, `GET /api/track/status` — response shapes identical to the mock api (Task 3 Produces block).
  - Env config: `ROOMS_FEED_URLS` (comma-separated, default `ws://localhost:3000`), `TRACK_TAG_MAP` (JSON `{"Kawika":"<staff uuid>", ...}`), `TRACK_CARE_SETTING_ID` (uuid for position_ping inserts; persistence skipped when unset).

- [ ] **Step 1: Failing test for the state module**

```js
// trackState.test.js  (run with: npm test)
import test from 'node:test';
import assert from 'node:assert/strict';
import { applyRoomEvent, getPresence, getEvents, getSummary, _resetForTests } from './trackState.js';

test('event updates presence and ledger', () => {
  _resetForTests();
  applyRoomEvent({ personId: 'tag:Kawika', personName: 'Kawika', room: 'Room A', enteredAtIso: '2026-07-10T10:00:00.000Z', previousRoom: null, previousRoomSeconds: null, source: 'uwb' });
  const p = getPresence();
  assert.equal(p.length, 1);
  assert.equal(p[0].room, 'Room A');
  assert.equal(getEvents(10).length, 1);
});

test('summary accumulates dwell from previous_room_seconds', () => {
  _resetForTests();
  applyRoomEvent({ personId: 'tag:K', personName: 'K', room: 'Room B', enteredAtIso: '2026-07-10T10:05:00.000Z', previousRoom: 'Room A', previousRoomSeconds: 300, source: 'uwb' });
  const s = getSummary('2026-07-10');
  assert.equal(s[0].rooms['Room A'], 300);
});

test('ledger is capped at 500', () => {
  _resetForTests();
  for (let i = 0; i < 600; i++) {
    applyRoomEvent({ personId: 'p', personName: 'P', room: `R${i}`, enteredAtIso: new Date(1700000000000 + i * 1000).toISOString(), previousRoom: null, previousRoomSeconds: null, source: 'sim' });
  }
  assert.equal(getEvents(1000).length, 500);
});
```

Run: `npm test` in AnuAnnalogBackend — FAIL (module not found).

- [ ] **Step 2: Implement trackState.js**

```js
// trackState.js — in-memory live state for AnnalogTrack.
// The bridge (hardware) and simulator both write through applyRoomEvent();
// the REST endpoints read from here. Postgres is a durable side-log, not the
// serving path, so the live board never depends on DB health.
const state = {
  people: new Map(), // personId -> { personId, name, color, room, enteredAt }
  events: [],        // newest first, capped
  lastFeedAt: 0,
};
const EVENT_CAP = 500;
const COLORS = ['#2743F0', '#E8721C', '#7A2FF0', '#0E8F7A', '#AD1457', '#37474F'];

export function _resetForTests() {
  state.people.clear();
  state.events.length = 0;
  state.lastFeedAt = 0;
}

export function noteFeedAlive() { state.lastFeedAt = Date.now(); }
export function isFeedAlive(windowMs = 20000) { return Date.now() - state.lastFeedAt < windowMs; }

export function applyRoomEvent(evt) {
  const color = COLORS[state.people.size % COLORS.length];
  const existing = state.people.get(evt.personId);
  state.people.set(evt.personId, {
    personId: evt.personId, name: evt.personName,
    color: existing?.color ?? color,
    room: evt.room, enteredAt: evt.enteredAtIso,
  });
  state.events.unshift({
    id: `${evt.personId}-${evt.enteredAtIso}`,
    person_id: evt.personId, person_name: evt.personName,
    room: evt.room, previous_room: evt.previousRoom ?? null,
    previous_room_seconds: evt.previousRoomSeconds ?? null,
    entered_at: evt.enteredAtIso, source: evt.source,
  });
  if (state.events.length > EVENT_CAP) state.events.length = EVENT_CAP;
}

export function getPresence() {
  return [...state.people.values()].map((p) => ({
    personId: p.personId, name: p.name, color: p.color,
    room: p.room, roomId: null, enteredAt: p.enteredAt,
  }));
}

export function getEvents(limit = 50) {
  return state.events.slice(0, limit);
}

export function getSummary(dayISO) {
  const day = dayISO ?? new Date().toISOString().slice(0, 10);
  const byPerson = new Map();
  for (const e of state.events) {
    if (!e.entered_at.startsWith(day) || !e.previous_room || !e.previous_room_seconds) continue;
    if (!byPerson.has(e.person_id)) byPerson.set(e.person_id, { personId: e.person_id, name: e.person_name, rooms: {} });
    const rec = byPerson.get(e.person_id);
    rec.rooms[e.previous_room] = (rec.rooms[e.previous_room] ?? 0) + e.previous_room_seconds;
  }
  return [...byPerson.values()];
}
```

Run: `npm test` — PASS (3 tests).

- [ ] **Step 3: Bridge to annalog-rooms**

```js
// trackBridge.js — WebSocket client into the annalog-rooms hardware server.
// annalog-rooms stays completely untouched; we consume the same messages its
// browser dashboard gets. Reconnects with backoff; multiple feeds supported
// for the future Raspberry-Pi-per-zone deployment.
import WebSocket from 'ws';
import { applyRoomEvent, noteFeedAlive } from './trackState.js';
import { query } from './db.js';

const FEEDS = (process.env.ROOMS_FEED_URLS || 'ws://localhost:3000').split(',');
const TAG_MAP = JSON.parse(process.env.TRACK_TAG_MAP || '{}'); // tagName -> staff uuid
const CARE_SETTING_ID = process.env.TRACK_CARE_SETTING_ID || null;

let warnedDb = false;
async function persistPing(evt) {
  // Best-effort durable log into rtls.position_ping. Requires a real staff
  // uuid (TRACK_TAG_MAP) and TRACK_CARE_SETTING_ID; silently skipped otherwise.
  const subjectId = TAG_MAP[evt.personName];
  if (!subjectId || !CARE_SETTING_ID) return;
  try {
    await query(
      `INSERT INTO rtls.position_ping
         (occurred_at, care_setting_id, subject_kind, subject_id, source, zone)
       VALUES ($1, $2, 'caregiver', $3, 'indoor_rtls', $4)`,
      [evt.enteredAtIso, CARE_SETTING_ID, subjectId, evt.room]
    );
  } catch (err) {
    if (!warnedDb) {
      warnedDb = true;
      console.warn('[track] position_ping insert failed (will keep serving from memory):', err.message);
    }
  }
}

function toEvent(msg) {
  return {
    personId: TAG_MAP[msg.tagName] ?? `tag:${msg.tagName}`,
    personName: msg.tagName,
    room: msg.room,
    enteredAtIso: msg.enteredAtIso,
    previousRoom: msg.previousRoom,
    previousRoomSeconds: msg.previousRoomSeconds,
    source: 'uwb',
  };
}

function connectFeed(url, attempt = 0) {
  const ws = new WebSocket(url);

  ws.on('open', () => {
    attempt = 0;
    console.log(`[track] connected to rooms feed ${url}`);
  });

  ws.on('message', (buf) => {
    let msg;
    try { msg = JSON.parse(buf.toString()); } catch { return; }
    noteFeedAlive();
    if (msg.type === 'room_entered') {
      const evt = toEvent(msg);
      applyRoomEvent(evt);
      persistPing(evt);
    } else if (msg.type === 'init' && msg.people) {
      // Catch-up: seed current positions from the feed's snapshot.
      for (const [tagName, p] of Object.entries(msg.people)) {
        applyRoomEvent(toEvent({ tagName, room: p.room, enteredAtIso: p.enteredAtIso, previousRoom: null, previousRoomSeconds: null }));
      }
    }
  });

  const retry = () => {
    const delay = Math.min(30000, 1000 * 2 ** attempt);
    setTimeout(() => connectFeed(url, attempt + 1), delay);
  };
  ws.on('close', retry);
  ws.on('error', (err) => {
    if (attempt === 0) console.warn(`[track] feed ${url} unreachable (${err.message}); retrying with backoff`);
    ws.close();
  });
}

export function startTrackBridge() {
  for (const url of FEEDS) connectFeed(url.trim());
}
```

- [ ] **Step 4: Backend simulator fallback**

```js
// trackSimulator.js — keeps AnnalogTrack alive when no UWB feed is connected.
// Checks every tick whether real hardware has spoken recently; if so it stays
// quiet, so plugging the tags in takes over seamlessly.
import { applyRoomEvent, isFeedAlive } from './trackState.js';

const SIM_PEOPLE = ['Malia Kahale', 'Keola Silva', 'Ana Reyes', 'Sam Nakoa'];
const SIM_ROOMS = ['Room 101', 'Room 102', 'Room 103', 'Room 104', 'Room 201', 'Room 202'];
const positions = new Map(); // name -> { room, enteredAt }

function tick() {
  if (isFeedAlive()) return; // hardware is live — simulator yields
  const name = SIM_PEOPLE[Math.floor(Math.random() * SIM_PEOPLE.length)];
  const cur = positions.get(name);
  const options = SIM_ROOMS.filter((r) => r !== cur?.room);
  const room = options[Math.floor(Math.random() * options.length)];
  const now = Date.now();
  applyRoomEvent({
    personId: `sim:${name}`, personName: name, room,
    enteredAtIso: new Date(now).toISOString(),
    previousRoom: cur?.room ?? null,
    previousRoomSeconds: cur ? Math.round((now - cur.enteredAt) / 1000) : null,
    source: 'sim',
  });
  positions.set(name, { room, enteredAt: now });
}

export function startTrackSimulator() {
  tick();
  setInterval(tick, 15000);
}
```

- [ ] **Step 5: Endpoints in server.js**

Add imports and routes (before `app.listen`):
```js
import { getPresence as trackPresence, getEvents as trackEvents, getSummary as trackSummary, isFeedAlive } from './trackState.js';
import { startTrackBridge } from './trackBridge.js';
import { startTrackSimulator } from './trackSimulator.js';

app.get('/api/track/presence', (_req, res) => res.json(trackPresence()));
app.get('/api/track/events', (req, res) => res.json(trackEvents(Number(req.query.limit) || 50)));
app.get('/api/track/summary', (req, res) => res.json(trackSummary(req.query.day)));
app.get('/api/track/status', (_req, res) =>
  res.json({ hardware: isFeedAlive() ? 'live' : 'offline', mode: isFeedAlive() ? 'uwb' : 'simulator' }));

startTrackBridge();
startTrackSimulator();
```
And in `package.json`: add dependency `"ws": "^8.17.0"` and script `"test": "node --test"`. Run `npm install`.

- [ ] **Step 6: Verify end-to-end**

Run: `npm test` (backend) — PASS. Then `npm start` and:
- `curl http://localhost:4000/api/track/status` → `{"hardware":"offline","mode":"simulator"}` (no tags plugged in)
- `curl http://localhost:4000/api/track/presence` → simulated people appear within ~15s
- If the annalog-rooms server is running with tags attached: status flips to `"live"` and real events flow.

- [ ] **Step 7: Commit (in AnuAnnalogBackend repo)**

```bash
git add trackState.js trackBridge.js trackSimulator.js server.js package.json package-lock.json trackState.test.js
git commit -m "feat(track): UWB rooms bridge, simulator fallback, /api/track endpoints"
```

---

### Task 6: AnnalogTrack UI — board, people, timeline, insights

**Files:**
- Create: `hooks/useTrackFeed.js`
- Create: `screens/track/TrackBoardScreen.js`
- Create: `screens/track/TrackPeopleScreen.js`
- Create: `screens/track/TrackTimelineScreen.js`
- Create: `screens/track/TrackInsightsScreen.js`
- Create: `utils/duration.js`
- Modify: `App.js` (add `track` route: a tab navigator with the four screens)
- Test: `__tests__/duration.test.js`

**Interfaces:**
- Consumes: `api/trackGateway.js` (Task 4).
- Produces: `useTrackFeed() -> { presence, events, summary, loading, error, stale }` polling every 4s; `fmtDur(seconds) -> '4m 05s'`, `sinceLabel(iso) -> 'since 2:41 PM'` from `utils/duration.js`; root route `'track'` (accent `#2743F0`).

- [ ] **Step 1: Failing duration test**

```js
// __tests__/duration.test.js
import { fmtDur, sinceLabel } from '../utils/duration';

test('formats seconds', () => {
  expect(fmtDur(42)).toBe('42s');
  expect(fmtDur(65)).toBe('1m 05s');
  expect(fmtDur(3700)).toBe('1h 01m');
});

test('since label renders a time', () => {
  expect(sinceLabel('2026-07-10T14:41:00.000Z')).toMatch(/since/);
});
```

Run: `npx jest __tests__/duration.test.js` — FAIL (module not found).

- [ ] **Step 2: Implement utils/duration.js**

```js
// utils/duration.js — human durations for AnnalogTrack.
export function fmtDur(seconds) {
  const s = Math.max(0, Math.round(seconds));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ${String(s % 60).padStart(2, '0')}s`;
  const h = Math.floor(m / 60);
  return `${h}h ${String(m % 60).padStart(2, '0')}m`;
}

export function secondsSince(iso) {
  return Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
}

export function sinceLabel(iso) {
  const t = new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  return `since ${t}`;
}
```

Run: `npx jest __tests__/duration.test.js` — PASS.

- [ ] **Step 3: Polling hook**

```js
// hooks/useTrackFeed.js — single polling loop shared by all Track screens.
// Also starts the mock simulator (no-op when USE_BACKEND is on).
import { useEffect, useRef, useState } from 'react';
import {
  getPresence, getRoomEvents, getDwellSummary,
  startMockTrackFeed,
} from '../api/trackGateway';

const POLL_MS = 4000;

export function useTrackFeed() {
  const [data, setData] = useState({ presence: [], events: [], summary: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [stale, setStale] = useState(false);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    startMockTrackFeed();

    async function poll() {
      try {
        const [presence, events, summary] = await Promise.all([
          getPresence(), getRoomEvents({ limit: 60 }), getDwellSummary({}),
        ]);
        if (!alive.current) return;
        setData({ presence, events, summary });
        setError(null);
        setStale(false);
      } catch (err) {
        if (!alive.current) return;
        // Keep showing last-known data, flag it stale.
        setStale(true);
        setError(err.message);
      } finally {
        if (alive.current) setLoading(false);
      }
    }

    poll();
    const t = setInterval(poll, POLL_MS);
    return () => { alive.current = false; clearInterval(t); };
  }, []);

  return { ...data, loading, error, stale };
}
```

- [ ] **Step 4: Board screen (the live floor board)**

```js
// screens/track/TrackBoardScreen.js — CarePredict-style live floor board.
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Screen, LoadingView, EmptyView } from '../../components/ui';
import { colors, spacing, radius, type, card } from '../../theme';
import { useTrackFeed } from '../../hooks/useTrackFeed';
import { fmtDur, secondsSince, sinceLabel } from '../../utils/duration';

const TRACK_ACCENT = '#2743F0';
const NO_SIGNAL = 'No signal yet';

export default function TrackBoardScreen() {
  const { presence, loading, stale } = useTrackFeed();
  if (loading) return <LoadingView />;
  if (!presence.length) return <EmptyView icon="locate-outline" title="No one on the map yet" hint="Waiting for the first movement event." />;

  const rooms = {};
  for (const p of presence) {
    const key = p.room ?? NO_SIGNAL;
    (rooms[key] ??= []).push(p);
  }
  const roomNames = Object.keys(rooms).sort((a, b) =>
    a === NO_SIGNAL ? 1 : b === NO_SIGNAL ? -1 : a.localeCompare(b));

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.wrap}>
        <View style={styles.statusRow}>
          <View style={[styles.liveDot, stale && styles.staleDot]} />
          <Text style={type.caption}>{stale ? 'Reconnecting — showing last known positions' : 'Live'}</Text>
        </View>
        <View style={styles.grid}>
          {roomNames.map((room) => (
            <View key={room} style={[styles.room, room === NO_SIGNAL && styles.tray]}>
              <Text style={styles.roomName}>{room.toUpperCase()}</Text>
              {rooms[room].map((p) => (
                <View key={p.personId} style={styles.chip}>
                  <View style={[styles.dot, { backgroundColor: p.color ?? TRACK_ACCENT }]} />
                  <Text style={styles.chipName}>{p.name}</Text>
                  {p.enteredAt && (
                    <Text style={styles.chipSince}>
                      {sinceLabel(p.enteredAt)} · {fmtDur(secondsSince(p.enteredAt))}
                    </Text>
                  )}
                </View>
              ))}
            </View>
          ))}
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: spacing.lg, maxWidth: 1000, width: '100%', alignSelf: 'center' },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.md },
  liveDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.green },
  staleDot: { backgroundColor: colors.amber },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.lg },
  room: { ...card, width: 300, minHeight: 150 },
  tray: { backgroundColor: 'transparent', borderStyle: 'dashed' },
  roomName: { fontSize: 12, fontWeight: '700', letterSpacing: 1.4, color: colors.textMuted, marginBottom: spacing.md },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap',
    borderWidth: 1.5, borderColor: colors.text, borderRadius: 999,
    paddingHorizontal: spacing.md, paddingVertical: spacing.sm, marginBottom: spacing.sm,
    backgroundColor: colors.bg,
  },
  dot: { width: 10, height: 10, borderRadius: 5 },
  chipName: { fontWeight: '700', fontSize: 15, color: colors.text },
  chipSince: { fontSize: 12, color: colors.textMuted },
});
```

- [ ] **Step 5: People, Timeline, Insights screens**

```js
// screens/track/TrackPeopleScreen.js — where is each caregiver right now.
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { Screen, LoadingView } from '../../components/ui';
import { colors, spacing, type, card } from '../../theme';
import { useTrackFeed } from '../../hooks/useTrackFeed';
import { fmtDur, secondsSince, sinceLabel } from '../../utils/duration';

export default function TrackPeopleScreen() {
  const { presence, events, loading } = useTrackFeed();
  if (loading) return <LoadingView />;

  const trailFor = (personId) =>
    events.filter((e) => e.person_id === personId).slice(0, 5);

  return (
    <Screen>
      <FlatList
        contentContainerStyle={styles.wrap}
        data={presence}
        keyExtractor={(p) => p.personId}
        renderItem={({ item: p }) => (
          <View style={styles.card}>
            <View style={styles.head}>
              <View style={[styles.dot, { backgroundColor: p.color ?? colors.primary }]} />
              <Text style={type.heading}>{p.name}</Text>
            </View>
            <Text style={type.body}>
              {p.room ? `${p.room} — ${sinceLabel(p.enteredAt)} (${fmtDur(secondsSince(p.enteredAt))})` : 'No signal yet'}
            </Text>
            {trailFor(p.personId).map((e) => (
              <Text key={e.id} style={styles.trail}>
                {new Date(e.entered_at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })} → {e.room}
                {e.previous_room ? `  (left ${e.previous_room} after ${fmtDur(e.previous_room_seconds ?? 0)})` : ''}
              </Text>
            ))}
          </View>
        )}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: spacing.lg, gap: spacing.md, maxWidth: 700, width: '100%', alignSelf: 'center' },
  card: { ...card },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.xs },
  dot: { width: 12, height: 12, borderRadius: 6 },
  trail: { ...type.caption, marginTop: spacing.xs },
});
```

```js
// screens/track/TrackTimelineScreen.js — the movement ledger.
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { Screen, LoadingView, EmptyView } from '../../components/ui';
import { colors, spacing, type } from '../../theme';
import { useTrackFeed } from '../../hooks/useTrackFeed';
import { fmtDur } from '../../utils/duration';

export default function TrackTimelineScreen() {
  const { events, loading } = useTrackFeed();
  if (loading) return <LoadingView />;
  if (!events.length) return <EmptyView icon="time-outline" title="No movement yet" hint="Room entries will appear here as they happen." />;

  return (
    <Screen>
      <FlatList
        contentContainerStyle={styles.wrap}
        data={events}
        keyExtractor={(e) => e.id}
        renderItem={({ item: e }) => (
          <View style={styles.row}>
            <Text style={styles.time}>
              {new Date(e.entered_at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', second: '2-digit' })}
            </Text>
            <Text style={type.body}>
              <Text style={styles.who}>{e.person_name}</Text> entered {e.room}
              {e.previous_room ? ` — left ${e.previous_room} after ${fmtDur(e.previous_room_seconds ?? 0)}` : ''}
            </Text>
          </View>
        )}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: spacing.lg, maxWidth: 700, width: '100%', alignSelf: 'center' },
  row: { flexDirection: 'row', gap: spacing.md, paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border },
  time: { ...type.caption, width: 86, fontVariant: ['tabular-nums'] },
  who: { fontWeight: '700' },
});
```

```js
// screens/track/TrackInsightsScreen.js — time-in-room rollups + coverage gaps.
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Screen, LoadingView, EmptyView, SectionCard } from '../../components/ui';
import { colors, spacing, type } from '../../theme';
import { useTrackFeed } from '../../hooks/useTrackFeed';
import { fmtDur } from '../../utils/duration';

export default function TrackInsightsScreen() {
  const { summary, presence, loading } = useTrackFeed();
  if (loading) return <LoadingView />;

  const withData = summary.filter((s) => Object.keys(s.rooms).length);
  const visitedRooms = new Set(withData.flatMap((s) => Object.keys(s.rooms)));
  const allRooms = new Set(presence.map((p) => p.room).filter(Boolean));
  for (const r of visitedRooms) allRooms.add(r);
  const gaps = [...allRooms].filter((r) => !visitedRooms.has(r));

  if (!withData.length) {
    return <EmptyView icon="bar-chart-outline" title="No dwell data yet today" hint="Once caregivers move between rooms, time-in-room totals build up here." />;
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.wrap}>
        {withData.map((s) => {
          const rooms = Object.entries(s.rooms).sort((a, b) => b[1] - a[1]);
          const max = rooms[0][1];
          return (
            <SectionCard key={s.personId} title={s.name}>
              {rooms.map(([room, secs]) => (
                <View key={room} style={styles.barRow}>
                  <Text style={styles.barLabel}>{room}</Text>
                  <View style={styles.barTrack}>
                    <View style={[styles.bar, { width: `${Math.max(6, (secs / max) * 100)}%` }]} />
                  </View>
                  <Text style={styles.barValue}>{fmtDur(secs)}</Text>
                </View>
              ))}
            </SectionCard>
          );
        })}
        {gaps.length > 0 && (
          <SectionCard title="Coverage gaps today">
            <Text style={type.body}>Not yet visited: {gaps.join(', ')}</Text>
          </SectionCard>
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: spacing.lg, gap: spacing.md, maxWidth: 700, width: '100%', alignSelf: 'center' },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.sm },
  barLabel: { ...type.caption, width: 90 },
  barTrack: { flex: 1, height: 14, borderRadius: 7, backgroundColor: colors.bg, overflow: 'hidden' },
  bar: { height: '100%', borderRadius: 7, backgroundColor: '#2743F0' },
  barValue: { ...type.caption, width: 64, textAlign: 'right', fontVariant: ['tabular-nums'] },
});
```

Note: `SectionCard` exists in `components/ui` — check its exact props (`title`, `children`) before use; if `SectionCard` differs, fall back to a plain `View` with the shared `card` style.

- [ ] **Step 6: Register the track service in App.js**

Add imports and a Track tab navigator, then a root route:
```js
import TrackBoardScreen from './screens/track/TrackBoardScreen';
import TrackPeopleScreen from './screens/track/TrackPeopleScreen';
import TrackTimelineScreen from './screens/track/TrackTimelineScreen';
import TrackInsightsScreen from './screens/track/TrackInsightsScreen';

const TRACK_TABS = [
  ['Board', 'grid', wrap(TrackBoardScreen, 'AnnalogTrack — Live board')],
  ['People', 'people', wrap(TrackPeopleScreen, 'AnnalogTrack — People')],
  ['Timeline', 'time', wrap(TrackTimelineScreen, 'AnnalogTrack — Timeline')],
  ['Insights', 'bar-chart', wrap(TrackInsightsScreen, 'AnnalogTrack — Insights')],
];
const TrackTabs = makeTabs(TRACK_TABS);
```
In `SuiteNavigator`, add:
```js
<RootStack.Screen name="track" component={TrackTabs} />
```

- [ ] **Step 7: Verify**

Run: `npm test` — PASS. `npm run web` → portal → AnnalogTrack → board populates within ~20s (mock simulator), chips move between room cards, timeline fills, insights bars grow. With backend: `EXPO_PUBLIC_USE_BACKEND=1 EXPO_PUBLIC_BACKEND_URL=http://localhost:4000 npm run web` → same UI served by the backend simulator or real UWB feed.

- [ ] **Step 8: Commit**

```bash
git add hooks/useTrackFeed.js screens/track utils/duration.js __tests__/duration.test.js App.js
git commit -m "feat(track): live board, people, timeline, insights screens"
```

---

### Task 7: "You are in Room X" on the caregiver Today screen

**Files:**
- Modify: `screens/caregiver/TodayScreen.js`
- Create: `components/TrackWhereAmI.js`

**Interfaces:**
- Consumes: `useTrackFeed` (Task 6), `useSession` (`session.caregiver.id` — verify against `api/session.js` `getSession()` shape), `sinceLabel`.
- Produces: `<TrackWhereAmI />` — self-contained banner; renders nothing when the signed-in caregiver has no presence data (so mock users not in the feed see no clutter).

- [ ] **Step 1: Component**

```js
// components/TrackWhereAmI.js — small AnnalogTrack presence banner for Today.
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, radius } from '../theme';
import { useSession } from '../contexts/SessionContext';
import { useTrackFeed } from '../hooks/useTrackFeed';
import { sinceLabel } from '../utils/duration';

export default function TrackWhereAmI() {
  const { session } = useSession();
  const { presence } = useTrackFeed();
  const mine = presence.find(
    (p) => p.personId === session?.caregiver?.id || p.name === session?.caregiver?.name
  );
  if (!mine?.room) return null;
  const teammates = presence.filter((p) => p !== mine && p.room);
  return (
    <View style={styles.banner}>
      <Ionicons name="locate" size={16} color="#2743F0" />
      <Text style={styles.text}>
        You are in <Text style={styles.strong}>{mine.room}</Text> {sinceLabel(mine.enteredAt)}
        {teammates.length ? ` · ${teammates.map((t) => `${t.name.split(' ')[0]} in ${t.room}`).join(', ')}` : ''}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
    backgroundColor: '#2743F01A', borderRadius: radius.md,
    paddingHorizontal: spacing.md, paddingVertical: spacing.sm,
    marginBottom: spacing.md,
  },
  text: { fontSize: 13, color: colors.text, flexShrink: 1 },
  strong: { fontWeight: '700' },
});
```

- [ ] **Step 2: Mount it at the top of TodayScreen's scroll content**

In `screens/caregiver/TodayScreen.js`, import and render `<TrackWhereAmI />` as the first child inside the screen's main ScrollView/list header (match the file's existing layout).

- [ ] **Step 3: Verify + commit**

Run: `npm test` — PASS. `npm run web`, sign in as a caregiver: once the simulator has moved that caregiver (mock mode simulates all seeded caregivers, including the signed-in one), the banner shows "You are in Room …".

```bash
git add components/TrackWhereAmI.js screens/caregiver/TodayScreen.js
git commit -m "feat(track): caregiver 'you are here' banner on Today"
```

---

### Task 8: Docs + final verification sweep

**Files:**
- Modify: `AGENTS.md` (brief architecture note) or create `docs/annalog-suite.md`

- [ ] **Step 1: Write `docs/annalog-suite.md`** describing: suite portal routes, the track data flow diagram (rooms server → bridge → trackState → REST → gateway → UI), env vars (`ROOMS_FEED_URLS`, `TRACK_TAG_MAP`, `TRACK_CARE_SETTING_ID`, `EXPO_PUBLIC_USE_BACKEND`, `EXPO_PUBLIC_BACKEND_URL`), and how to run each mode (mock / backend+simulator / backend+hardware).

- [ ] **Step 2: Full verification**

- `npm test` (CaregiverApp) — all PASS
- `npm test` (AnuAnnalogBackend) — all PASS
- Mock demo: `npm run web` → portal, Care, Track all work with simulated movement
- Backend demo: start AnuAnnalogBackend (`npm start`), then `EXPO_PUBLIC_USE_BACKEND=1 npm run web` → Track served by backend simulator; `/api/track/status` reports mode

- [ ] **Step 3: Commit**

```bash
git add docs/annalog-suite.md
git commit -m "docs: annalog suite architecture + run modes"
```

---

## Out of scope (next plans)

- **Care EHR expansion** (Katz ADLs, progress notes, orders/labs, wounds, encounters, contacts/payers, documents, scored assessments) — planned separately after this lands, per spec §3.
- **Care UI overhaul** — sectioned chart navigation, chart header flags (spec §4).
- NATS push for track updates (polling is the baseline; NATS nudge can layer on later).
