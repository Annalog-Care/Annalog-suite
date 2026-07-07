# EHR Plan 1/3: Foundation, Data Layer & Login Portal

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Upgrade to Expo SDK 57, build the simulated Annalog backend (every schema field, real semantics), and the roster → PIN → Face ID → geofence login portal with role routing.

**Architecture:** AsyncStorage-backed store with append-only enforcement; `api/` modules as the single data boundary; auth state in a React context that gates an Auth stack vs. role-selected tab trees.

**Tech Stack:** Expo SDK 57, React Navigation 7, expo-local-authentication, expo-location, expo-secure-store, expo-crypto, AsyncStorage, jest-expo.

## Global Constraints

- Spec: `docs/superpowers/specs/2026-07-07-ehr-mobile-app-design.md`. Contract: `docs/superpowers/plans/2026-07-07-ehr-0-api-contract.md` — signatures are law.
- Expo APIs verified against https://docs.expo.dev/versions/v57.0.0/ only. iOS Face ID does not work in Expo Go — PIN fallback must always be reachable.
- Append-only tables (contract list) must throw on update.
- No SSN / pay-rate fields anywhere.
- Screens import data functions ONLY from `api/`.
- All new UI uses `theme.js` tokens.

---

### Task 1: SDK 57 upgrade, dependencies, jest

**Files:**
- Modify: `package.json`, `app.json`
- Create: `jest.setup.js`, `__tests__/smoke.test.js`

**Interfaces:**
- Produces: SDK 57 project, `npm test` (jest-expo), installed: expo-local-authentication, expo-location, expo-secure-store, expo-crypto, @react-native-async-storage/async-storage, react-native-svg.

- [ ] **Step 1: Upgrade Expo**

```bash
npm install expo@^57.0.0
npx expo install --fix
```
Expected: react/react-native bumped to SDK 57's pinned versions.

- [ ] **Step 2: Install new dependencies**

```bash
npx expo install expo-local-authentication expo-location expo-secure-store expo-crypto @react-native-async-storage/async-storage react-native-svg
npm install --save-dev jest jest-expo @testing-library/react-native
```

- [ ] **Step 3: Configure app.json plugins**

Add inside `"expo"`:
```json
"plugins": [
  ["expo-local-authentication", { "faceIDPermission": "Allow $(PRODUCT_NAME) to use Face ID to sign you in." }],
  ["expo-location", { "locationWhenInUsePermission": "Allow $(PRODUCT_NAME) to verify you are at the facility." }]
]
```

- [ ] **Step 4: Configure jest**

`package.json`:
```json
"scripts": { "start": "expo start", "android": "expo start --android", "ios": "expo start --ios", "web": "expo start --web", "test": "jest" },
"jest": { "preset": "jest-expo", "setupFiles": ["./jest.setup.js"] }
```

`jest.setup.js`:
```js
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);
jest.mock('expo-secure-store', () => {
  const store = new Map();
  return {
    setItemAsync: jest.fn(async (k, v) => { store.set(k, v); }),
    getItemAsync: jest.fn(async (k) => store.get(k) ?? null),
    deleteItemAsync: jest.fn(async (k) => { store.delete(k); }),
    __reset: () => store.clear(),
  };
});
jest.mock('expo-crypto', () => ({
  randomUUID: () => `uuid-${++global.__uuidCounter || (global.__uuidCounter = 1)}`,
  digestStringAsync: jest.fn(async (_alg, data) => `sha256:${data}`),
  CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
}));
jest.mock('expo-local-authentication', () => ({
  hasHardwareAsync: jest.fn(async () => true),
  isEnrolledAsync: jest.fn(async () => true),
  authenticateAsync: jest.fn(async () => ({ success: true })),
}));
jest.mock('expo-location', () => ({
  requestForegroundPermissionsAsync: jest.fn(async () => ({ status: 'granted' })),
  getCurrentPositionAsync: jest.fn(async () => ({
    coords: { latitude: 19.7297, longitude: -155.09, accuracy: 10 }, timestamp: 0,
  })),
  Accuracy: { Balanced: 3 },
}));
```

`__tests__/smoke.test.js`:
```js
test('jest runs', () => { expect(1 + 1).toBe(2); });
```

- [ ] **Step 5: Verify**

Run: `npm test` → PASS. Run: `npx expo-doctor` → no blocking issues. Run: `npx expo start` briefly → bundles.

- [ ] **Step 6: Commit**

```bash
git add package.json package-lock.json app.json jest.setup.js __tests__/smoke.test.js
git commit -m "chore: upgrade to Expo SDK 57, add auth/location/storage deps and jest"
```

---

### Task 2: Theme extension + store with append-only enforcement

**Files:**
- Modify: `theme.js`
- Create: `data/store.js`, `__tests__/store.test.js`
- Create (stub, filled in Tasks 3–4): `data/seed.js`

**Interfaces:**
- Produces: `initStore()`, `all(table)`, `byId(table, id)`, `insert(table, row)`, `update(table, id, patch)`, `resetStore()`, `_setDbForTests(db)`; theme tokens `colors.{danger,warning,success,info}`, `spacing`, `radius`.

- [ ] **Step 1: Extend theme.js**

Append to the exported object (keep existing tokens):
```js
export const colors = {
  ...existing,
  danger: '#C62828', warning: '#EF6C00', success: '#2E7D32', info: '#1565C0',
  surface: '#FFFFFF', border: '#E0E0E0',
};
export const spacing = { xs: 4, sm: 8, md: 16, lg: 24 };
export const radius = { sm: 6, md: 10, lg: 16 };
```
(Adjust to match theme.js's actual export style — read it first.)

- [ ] **Step 2: Write failing store test**

`__tests__/store.test.js`:
```js
import { initStore, all, insert, update, resetStore, _setDbForTests } from '../data/store';

beforeEach(async () => { _setDbForTests(null); await initStore(); });

test('initStore seeds tables', async () => {
  expect(all('residents').length).toBeGreaterThan(0);
  expect(all('staff').length).toBeGreaterThan(0);
});

test('insert adds and persists', async () => {
  const n = all('health_notes').length;
  await insert('health_notes', { id: 'x1', resident_id: 'r1', body: 'hi' });
  expect(all('health_notes')).toHaveLength(n + 1);
});

test('update works on mutable tables', async () => {
  const shift = all('shifts')[0];
  await update('shifts', shift.id, { status: 'cancelled' });
  expect(all('shifts')[0].status).toBe('cancelled');
});

test('update throws on append-only tables', async () => {
  await insert('vitals_observations', { id: 'v-x', resident_id: 'r1' });
  await expect(update('vitals_observations', 'v-x', { value_numeric: 1 }))
    .rejects.toThrow(/append-only/);
});

test('unknown table throws', () => {
  expect(() => all('nope')).toThrow(/unknown table/);
});

test('resetStore restores seed', async () => {
  await insert('health_notes', { id: 'x2', resident_id: 'r1', body: 'tmp' });
  await resetStore();
  expect(all('health_notes').find((r) => r.id === 'x2')).toBeUndefined();
});
```

- [ ] **Step 3: Run to verify failure**

Run: `npm test -- store` → FAIL (module not found).

- [ ] **Step 4: Implement data/store.js and a minimal data/seed.js**

`data/store.js`:
```js
import AsyncStorage from '@react-native-async-storage/async-storage';
import { buildSeed } from './seed';

const STORAGE_KEY = 'annalog.db.v1';
const APPEND_ONLY = new Set([
  'medication_administrations', 'vitals_observations', 'adl_events',
  'clock_events', 'position_pings', 'health_notes', 'phi_access',
]);

let db = null;

export async function initStore() {
  if (db) return db;
  const raw = await AsyncStorage.getItem(STORAGE_KEY);
  db = raw ? JSON.parse(raw) : buildSeed();
  if (!raw) await persist();
  return db;
}

async function persist() { await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(db)); }

export function all(table) {
  if (!db) throw new Error('store not initialized');
  if (!(table in db)) throw new Error(`unknown table: ${table}`);
  return db[table];
}

export function byId(table, id) { return all(table).find((r) => r.id === id) ?? null; }

export async function insert(table, row) {
  all(table).push(row);
  await persist();
  return row;
}

export async function update(table, id, patch) {
  if (APPEND_ONLY.has(table)) throw new Error(`${table} is append-only`);
  const row = byId(table, id);
  if (!row) throw new Error(`${table}: no row ${id}`);
  Object.assign(row, patch);
  await persist();
  return row;
}

export async function resetStore() { db = buildSeed(); await persist(); return db; }

export function _setDbForTests(next) { db = next; }
```

`data/seed.js` (minimal now; Tasks 3–4 replace):
```js
export const TABLES = [
  'care_settings','units','rooms','beds','staff','residents','occupancy',
  'presence_status','parties','providers','resident_party_roles','conditions',
  'allergies','immunizations','status_flags','dietary_orders',
  'care_team_memberships','med_orders','medication_administrations',
  'vitals_observations','adl_events','assessments','care_plans',
  'care_plan_goals','health_notes','clinical_documents','shifts',
  'caregiver_assignments','calendar_events','clock_events',
  'admissions_pipeline','messages','message_recipients','reminders',
  'geofences','position_pings','assets','work_orders','work_order_assignees',
  'maintenance_notes','incident_reports','family_updates','phi_access',
  'app_sessions','app_settings',
];

export function buildSeed() {
  const db = Object.fromEntries(TABLES.map((t) => [t, []]));
  db.residents.push({ id: 'r1', given_name: 'Eleanor', family_name: 'Watanabe' });
  db.staff.push({ id: 'cg1', given_name: 'Malia', family_name: 'Kahale', role: 'caregiver' });
  db.shifts.push({ id: 's1', caregiver_id: 'cg1', status: 'scheduled' });
  return db;
}
```

- [ ] **Step 5: Run tests** — `npm test -- store` → PASS.

- [ ] **Step 6: Commit**

```bash
git add theme.js data/store.js data/seed.js __tests__/store.test.js
git commit -m "feat: AsyncStorage-backed store with append-only enforcement"
```

---

### Task 3: Full seed — directory, facility, clinical

**Files:**
- Create: `data/db/directory.js`, `data/db/facility.js`, `data/db/clinical.js`, `data/dates.js`
- Modify: `data/seed.js`
- Test: `__tests__/seed.test.js`

**Interfaces:**
- Consumes: contract table shapes.
- Produces: seed rows for staff (6: `cg1..cg4` caregivers, `ad1..ad2` admins), residents (`r1..r8`), facility tree, occupancy, presence, contacts, conditions, allergies, immunizations, flags, dietary, care teams, med orders (`m1..`), 7 days of administrations, 14 days of vitals, 3 days of ADLs, assessments, care plans + goals, notes, documents. Helper: `data/dates.js` → `daysAgo(n)`, `daysFromNow(n)`, `atTime(dayISO, 'HH:MM')`, `todayISO()`.

- [ ] **Step 1: Write `data/dates.js`**

```js
export function todayISO() { return new Date().toISOString().slice(0, 10); }
export function daysAgo(n) { const d = new Date(); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10); }
export function daysFromNow(n) { return daysAgo(-n); }
export function atTime(dayISO, hhmm) { return new Date(`${dayISO}T${hhmm}:00`).toISOString(); }
```

- [ ] **Step 2: Write `data/db/directory.js`**

Complete rows — staff (photo_color from a fixed palette), 8 residents (keep the 5 existing names/details from `data/mockData.js`, add Ruth Kealoha r6, George Fonseca r7, Betty Oshiro r8 in the same shape), parties (2 per resident: one emergency_contact person, one family/poa), 2 providers, resident_party_roles wiring them. Example shapes (write ALL rows in this style):

```js
import { daysAgo } from '../dates';

export const STAFF = [
  { id: 'ad1', care_setting_id: 'cs1', given_name: 'Noelani', family_name: 'Akana', email: 'noelani@halealoha.example', phone: '808-555-0100', role_title: 'Administrator', hired_on: '2019-02-04', role: 'admin', photo_color: '#6A1B9A', active: true },
  { id: 'ad2', care_setting_id: 'cs1', given_name: 'David', family_name: 'Chun', email: 'david@halealoha.example', phone: '808-555-0101', role_title: 'Assistant Administrator', hired_on: '2021-06-15', role: 'admin', photo_color: '#283593', active: true },
  { id: 'cg1', care_setting_id: 'cs1', given_name: 'Malia', family_name: 'Kahale', email: 'malia@halealoha.example', phone: '808-555-0142', role_title: 'Lead Caregiver', hired_on: '2023-04-17', role: 'caregiver', photo_color: '#00695C', active: true },
  { id: 'cg2', care_setting_id: 'cs1', given_name: 'Keola', family_name: 'Silva', email: 'keola@halealoha.example', phone: '808-555-0143', role_title: 'Caregiver', hired_on: '2024-01-08', role: 'caregiver', photo_color: '#4527A0', active: true },
  { id: 'cg3', care_setting_id: 'cs1', given_name: 'Ana', family_name: 'Reyes', email: 'ana@halealoha.example', phone: '808-555-0144', role_title: 'Caregiver (Float)', hired_on: '2024-09-23', role: 'caregiver', photo_color: '#AD1457', active: true },
  { id: 'cg4', care_setting_id: 'cs1', given_name: 'Sam', family_name: 'Nakoa', email: 'sam@halealoha.example', phone: '808-555-0145', role_title: 'Night Caregiver', hired_on: '2022-11-30', role: 'caregiver', photo_color: '#37474F', active: true },
];

const addr = (line1, city = 'Hilo', postal_code = '96720') => ({ line1, city, state: 'HI', postal_code });

export const RESIDENTS = [
  { id: 'r1', care_setting_id: 'cs1', given_name: 'Eleanor', family_name: 'Watanabe', nickname: 'Ellie', dob: '1941-03-22', sex: 'female', gender: 'female', email: null, phone: '808-555-0101', mailing_address: addr('12 Plumeria Ln'), photo_color: '#8E24AA' },
  { id: 'r2', care_setting_id: 'cs1', given_name: 'Harold', family_name: 'Mendes', nickname: 'Hal', dob: '1938-11-04', sex: 'male', gender: 'male', email: null, phone: null, mailing_address: addr('88 Koa St'), photo_color: '#5D4037' },
  { id: 'r3', care_setting_id: 'cs1', given_name: 'Grace', family_name: 'Alvarez', nickname: null, dob: '1946-07-30', sex: 'female', gender: 'female', email: 'gracea@example.com', phone: '808-555-0134', mailing_address: addr('5 Ohia Ave', 'Keaau', '96749'), photo_color: '#00838F' },
  { id: 'r4', care_setting_id: 'cs1', given_name: 'Thomas', family_name: 'Ikeda', nickname: 'Tom', dob: '1935-01-15', sex: 'male', gender: 'male', email: null, phone: null, mailing_address: addr('210 Banyan Dr'), photo_color: '#455A64' },
  { id: 'r5', care_setting_id: 'cs1', given_name: 'Dorothy', family_name: 'Nakamura', nickname: 'Dot', dob: '1943-09-09', sex: 'female', gender: 'female', email: null, phone: '808-555-0177', mailing_address: addr('47 Lehua St'), photo_color: '#C2185B' },
  { id: 'r6', care_setting_id: 'cs1', given_name: 'Ruth', family_name: 'Kealoha', nickname: null, dob: '1940-05-18', sex: 'female', gender: 'female', email: null, phone: null, mailing_address: addr('9 Naio Pl'), photo_color: '#6A1B9A' },
  { id: 'r7', care_setting_id: 'cs1', given_name: 'George', family_name: 'Fonseca', nickname: null, dob: '1937-08-02', sex: 'male', gender: 'male', email: null, phone: '808-555-0188', mailing_address: addr('301 Kilauea Ave'), photo_color: '#2E7D32' },
  { id: 'r8', care_setting_id: 'cs1', given_name: 'Betty', family_name: 'Oshiro', nickname: 'Bets', dob: '1944-12-25', sex: 'female', gender: 'female', email: null, phone: null, mailing_address: addr('76 Mohouli St'), photo_color: '#EF6C00' },
  // r9 is the admissions-pipeline prospect — no bed/presence/care plan yet (seed test excludes him).
  { id: 'r9', care_setting_id: 'cs1', given_name: 'Walter', family_name: 'Pang', nickname: null, dob: '1942-10-11', sex: 'male', gender: 'male', email: null, phone: '808-555-0199', mailing_address: addr('14 Ainaola Dr'), photo_color: '#1565C0' },
];

// Two people per resident r1..r8: even index = emergency contact, odd = family. 4th element = POA.
const FAMILY = [
  ['r1', 'Susan Watanabe-Lee', 'daughter', true], ['r1', 'Mark Watanabe', 'son', false],
  ['r2', 'Carla Mendes', 'daughter', true], ['r2', 'Rico Mendes', 'son', false],
  ['r3', 'Luis Alvarez', 'son', false], ['r3', 'Maria Alvarez-Kim', 'daughter', false],
  ['r4', 'Jean Ikeda', 'wife', true], ['r4', 'Ken Ikeda', 'son', false],
  ['r5', 'Alan Nakamura', 'son', false], ['r5', 'Joy Nakamura', 'daughter-in-law', false],
  ['r6', 'Pua Kealoha', 'niece', true], ['r6', 'Moke Kealoha', 'nephew', false],
  ['r7', 'Tina Fonseca', 'daughter', false], ['r7', 'Paulo Fonseca', 'son', false],
  ['r8', 'Gail Oshiro-Tam', 'daughter', true], ['r8', 'Roy Oshiro', 'son', false],
];

export const PARTIES = FAMILY.map(([, name, relationship], i) => ({
  id: `p${i + 1}`, kind: 'person', name, relationship,
  phone: `808-555-02${String(10 + i)}`, email: null,
}));

export const PROVIDERS = [
  { id: 'pr1', name: 'Dr. Lisa Kim', npi: '1234567890', specialty: 'Geriatrics', phone: '808-555-0200' },
  { id: 'pr2', name: 'Dr. Ravi Patel', npi: '1098765432', specialty: 'Internal Medicine', phone: '808-555-0201' },
];

export const RESIDENT_PARTY_ROLES = [
  ...FAMILY.map(([rid], i) => ({
    id: `rpr${i + 1}`, resident_id: rid, party_id: `p${i + 1}`,
    role: i % 2 === 0 ? 'emergency_contact' : 'family',
  })),
  ...FAMILY.map(([rid, , , poa], i) =>
    poa ? { id: `rpr-poa-${i + 1}`, resident_id: rid, party_id: `p${i + 1}`, role: 'poa' } : null
  ).filter(Boolean),
  // party_id holds a provider id for preferred_provider rows (api/residents.js resolves it in `providers`).
  ...RESIDENTS.filter((r) => r.id !== 'r9').map((r, i) => ({
    id: `rpr-pp-${r.id}`, resident_id: r.id, party_id: i % 2 === 0 ? 'pr1' : 'pr2', role: 'preferred_provider',
  })),
];
```

- [ ] **Step 3: Write `data/db/facility.js`**

```js
export const CARE_SETTINGS = [{ id: 'cs1', name: 'Hale Aloha Care Home', kind: 'congregate', capacity: 10, timezone: 'Pacific/Honolulu' }];
export const UNITS = [ { id: 'u1', care_setting_id: 'cs1', name: 'Hale A' }, { id: 'u2', care_setting_id: 'cs1', name: 'Hale B' } ];
import { daysAgo, atTime } from '../dates';

export const ROOMS = [
  ...['101', '102', '103', '104'].map((n) => ({ id: `rm${n}`, unit_id: 'u1', number: n })),
  ...['201', '202', '203', '204'].map((n) => ({ id: `rm${n}`, unit_id: 'u2', number: n })),
];
export const BEDS = ROOMS.map((r) => ({ id: `b${r.number}`, room_id: r.id, label: 'A' }));

const RIDS = ['r1', 'r2', 'r3', 'r4', 'r5', 'r6', 'r7', 'r8'];

export const OCCUPANCY = RIDS.map((rid, i) => ({
  id: `occ-${rid}`, resident_id: rid, bed_id: BEDS[i].id,
  moved_in_at: atTime(daysAgo(320 - i * 35), '10:00'), moved_out_at: null,
}));

export const PRESENCE = RIDS.map((rid) => ({
  resident_id: rid, status: rid === 'r7' ? 'away' : 'present',
  effective_at: atTime(daysAgo(rid === 'r7' ? 0 : 5), '08:00'),
  note: rid === 'r7' ? 'Hilo Medical — cardiology follow-up' : null,
}));

export const GEOFENCES = [{ id: 'gf1', care_setting_id: 'cs1', name: 'Facility grounds', kind: 'exterior', definition: { center: { lat: 19.7297, lng: -155.09 }, radius_m: 150 } }];

export const ASSETS = [
  { id: 'as1', kind: 'mobility', name: 'Hoyer lift', room_id: 'rm101', serial: 'HL-2231' },
  { id: 'as2', kind: 'appliance', name: 'Kitchen refrigerator', room_id: null, serial: 'KR-8810' },
  { id: 'as3', kind: 'fixture', name: 'Bathroom grab bar (Rm 103)', room_id: 'rm103', serial: null },
];

export const WORK_ORDERS = [
  { id: 'wo1', asset_id: 'as3', opened_by: 'cg1', title: 'Grab bar loose', description: 'Grab bar next to toilet in room 103 wiggles under weight.', status: 'open', priority: 'high', opened_at: atTime(daysAgo(1), '09:40'), closed_at: null },
  { id: 'wo2', asset_id: 'as2', opened_by: 'ad2', title: 'Fridge running warm', description: 'Fridge at 44°F this morning; food safety risk.', status: 'in_progress', priority: 'normal', opened_at: atTime(daysAgo(3), '07:15'), closed_at: null },
  { id: 'wo3', asset_id: null, opened_by: 'ad1', title: 'Repaint hallway scuffs', description: 'Scuffed walls near dining room.', status: 'done', priority: 'low', opened_at: atTime(daysAgo(12), '13:00'), closed_at: atTime(daysAgo(9), '16:30') },
];

export const WORK_ORDER_ASSIGNEES = [
  { id: 'woa1', work_order_id: 'wo2', staff_id: 'cg4', role: 'assignee' },
];

export const MAINTENANCE_NOTES = [
  { id: 'mn1', work_order_id: 'wo2', author_id: 'cg4', body: 'Cleaned coils, monitoring temp overnight.', created_at: atTime(daysAgo(2), '18:20') },
  { id: 'mn2', work_order_id: 'wo2', author_id: 'cg4', body: 'Still 41°F — ordering replacement thermostat.', created_at: atTime(daysAgo(1), '08:05') },
];
```

- [ ] **Step 4: Write `data/db/clinical.js`**

Static rows (complete):

```js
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
  r8: ['Wellbeing & engagement', ['Encourage daily group activity', 'Weekly family call support', 'Monitor mood changes'], ['Attend 4+ activities weekly', 'PHQ-lite score stable or improved']],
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
```
(Imports at top of the file: `import { daysAgo, daysFromNow, atTime } from '../dates';`)

Generated history (complete code, deterministic — no Math.random):
```js
import { daysAgo, atTime } from '../dates';
import { STAFF } from './directory';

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
  const push = (r, d, code, value, unit, i) => rows.push({
    id: `vo-${r.id}-${d}-${code}`, observed_at: atTime(daysAgo(d), '09:00'),
    resident_id: r.id, code_system: 'loinc', code, value_numeric: value,
    unit, method: 'manual', props: {},
  });
  residents.forEach((r, i) => {
    for (let d = 14; d >= 1; d--) {
      const w = (d * 3 + i * 7) % 10; // deterministic wobble 0-9
      push(r, d, '8480-6', 112 + w * 3, 'mmHg', i);   // systolic
      push(r, d, '8462-4', 68 + w, 'mmHg', i);        // diastolic
      push(r, d, '8867-4', 62 + w * 2, 'bpm', i);     // pulse
      push(r, d, '2708-6', 94 + (w % 5), '%', i);     // SpO2
      push(r, d, '8310-5', 97.4 + w / 10, '°F', i);   // temp
      if (d % 7 === 0) push(r, d, '29463-7', 118 + i * 9 + w, 'lb', i);
      if (r.id === 'r1') push(r, d, '2339-0', 95 + w * 12, 'mg/dL', i); // diabetic — spikes >180 when w>=8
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
          id: `adl-${r.id}-${d}-${kind}`, occurred_at: atTime(daysAgo(d), ['07:30','12:15','16:00','19:30'][j]),
          resident_id: r.id, kind,
          props: kind === 'feeding' ? { meal: 'lunch', intake_pct: 75 } : kind === 'mobility' ? { assist: 'walker' } : {},
          recorded_by: CG_IDS[(i + d) % CG_IDS.length],
        });
      });
    }
  });
  return rows;
}
```

- [ ] **Step 5: Wire into `data/seed.js`**

Replace the stub bodies: import all exports, `buildSeed()` assembles every table (generated + static), sets `app_settings: [{ id: 'settings', session_timeout_min: 15 }]`, keeps runtime tables (`phi_access`, `position_pings`, `app_sessions`) empty. Delete nothing yet — `data/mockData.js` stays until Task 8 removes its last consumer.

- [ ] **Step 6: Write failing integrity test `__tests__/seed.test.js`**

```js
import { buildSeed } from '../data/seed';

const db = buildSeed();
const ids = (t) => new Set(db[t].map((r) => r.id));

test('counts', () => {
  expect(db.residents).toHaveLength(9); // r1..r8 admitted + r9 prospect
  expect(db.staff).toHaveLength(6);
  expect(db.med_orders.length).toBeGreaterThanOrEqual(16);
  expect(db.vitals_observations.length).toBeGreaterThan(400);
  expect(db.medication_administrations.length).toBeGreaterThan(100);
});

test('referential integrity', () => {
  const residentIds = ids('residents'), staffIds = ids('staff'), orderIds = ids('med_orders');
  db.med_orders.forEach((o) => expect(residentIds.has(o.resident_id)).toBe(true));
  db.medication_administrations.forEach((a) => {
    expect(orderIds.has(a.med_order_id)).toBe(true);
    expect(staffIds.has(a.administered_by)).toBe(true);
  });
  db.occupancy.forEach((o) => expect(ids('beds').has(o.bed_id)).toBe(true));
  db.caregiver_assignments.forEach((a) => expect(staffIds.has(a.caregiver_id)).toBe(true));
});

test('every admitted resident has a bed, presence, care plan, dietary order', () => {
  // r9 (Walter Pang) is the admissions-pipeline prospect — not yet admitted.
  db.residents.filter((r) => r.id !== 'r9').forEach((r) => {
    expect(db.occupancy.some((o) => o.resident_id === r.id && !o.moved_out_at)).toBe(true);
    expect(db.presence_status.some((p) => p.resident_id === r.id)).toBe(true);
    expect(db.care_plans.some((c) => c.resident_id === r.id)).toBe(true);
    expect(db.dietary_orders.some((d) => d.resident_id === r.id)).toBe(true);
  });
});

test('active non-prn orders carry a schedule', () => {
  db.med_orders.filter((o) => o.status === 'active' && !o.prn)
    .forEach((o) => expect(o.props.schedule.times.length).toBeGreaterThan(0));
});
```
(Note: caregiver_assignments and scheduling tables land in Task 4 — write those seed arrays in this task as empty imports only if needed to keep tests green; the assignment/shift assertions live in Task 4's test.)

- [ ] **Step 7: Run** `npm test -- seed store` → PASS (fix integrity failures — that's the point of the test).

- [ ] **Step 8: Commit**

```bash
git add data/ __tests__/seed.test.js
git commit -m "feat: full seed data — directory, facility, clinical domains"
```

---

### Task 4: Full seed — scheduling, comms, extensions

**Files:**
- Create: `data/db/scheduling.js`, `data/db/comms.js`, `data/db/extensions.js`
- Modify: `data/seed.js`, `__tests__/seed.test.js`

**Interfaces:**
- Produces: shifts (past 7 + next 7 days: day 06–14 / evening 14–22 / night 22–06 rotating cg1–cg4, past ones 'completed', one 'no_show'), caregiver_assignments (cg1→r1–r4, cg2→r5–r8, cg3→r1–r8, cg4→r1–r8, all valid_to null), clock_events matching completed shifts (in/out ±5 min, geofence_status 'inside', one 'outside'), calendar_events (12: bingo with `rrule: 'FREQ=WEEKLY;BYDAY=WE'`, PT visits, family visits, podiatry appointment), admissions_pipeline (2 rows with outstanding checklists), messages + message_recipients (10: 1 broadcast from ad1 to all, direct thread cg1↔cg2 about r3, 2 escalations to cg1 — one UNACKED — about r2 low SpO2), reminders (6 for cg1/cg2, mixed statuses), incident_reports (2: r4 fall 'submitted' 2 days ago full form; r2 med_error 'closed' with review_notes by ad1), family_updates (6 across r1/r3/r5, visibility 'family').

- [ ] **Step 1: Write the three modules** (complete code):

`data/db/scheduling.js`:
```js
import { daysAgo, daysFromNow, atTime } from '../dates';

const RIDS = ['r1', 'r2', 'r3', 'r4', 'r5', 'r6', 'r7', 'r8'];

export function buildShifts() {
  const defs = [ ['06:00', '14:00', ['cg1', 'cg2']], ['14:00', '22:00', ['cg3']], ['22:00', '06:00', ['cg4']] ];
  const rows = [];
  for (let d = 7; d >= -7; d--) {
    defs.forEach(([start, end, cgs], si) => cgs.forEach((cg) => {
      const day = daysAgo(d);
      rows.push({
        id: `sh-${d}-${si}-${cg}`, caregiver_id: cg,
        starts_at: atTime(day, start),
        ends_at: atTime(si < 2 ? day : daysAgo(d - 1), end), // night shift ends next day
        role_title: 'Caregiver',
        status: d > 0 ? (d === 3 && cg === 'cg2' ? 'no_show' : 'completed') : 'scheduled',
      });
    }));
  }
  return rows;
}

const ASSIGN = { cg1: ['r1', 'r2', 'r3', 'r4'], cg2: ['r5', 'r6', 'r7', 'r8'], cg3: RIDS, cg4: RIDS };

export const CAREGIVER_ASSIGNMENTS = Object.entries(ASSIGN).flatMap(([cg, rids]) =>
  rids.map((rid) => ({
    id: `ca-${cg}-${rid}`, caregiver_id: cg, resident_id: rid,
    valid_from: atTime(daysAgo(60), '00:00'), valid_to: null,
  })));

export function buildClockEvents(shifts) {
  const rows = [];
  shifts.filter((s) => s.status === 'completed').forEach((s, i) => {
    const inAt = new Date(new Date(s.starts_at).getTime() - 4 * 60000).toISOString();
    const outAt = new Date(new Date(s.ends_at).getTime() + 6 * 60000).toISOString();
    rows.push({ id: `ce-in-${s.id}`, occurred_at: inAt, caregiver_id: s.caregiver_id, event_type: 'in', source: 'app', shift_id: s.id, lat: 19.7297, lng: -155.09, accuracy_m: 12, geofence_status: i % 9 === 0 ? 'outside' : 'inside' });
    rows.push({ id: `ce-out-${s.id}`, occurred_at: outAt, caregiver_id: s.caregiver_id, event_type: 'out', source: 'app', shift_id: s.id, lat: 19.7297, lng: -155.09, accuracy_m: 12, geofence_status: 'inside' });
  });
  return rows;
}

export const CALENDAR_EVENTS = [
  { id: 'ev1', kind: 'activity', title: 'Morning stretch circle', starts_at: atTime(daysAgo(0), '09:30'), ends_at: atTime(daysAgo(0), '10:00'), rrule: 'FREQ=DAILY', resident_id: null, caregiver_id: 'cg1', props: {} },
  { id: 'ev2', kind: 'activity', title: 'Bingo afternoon', starts_at: atTime(daysAgo(0), '14:30'), ends_at: atTime(daysAgo(0), '15:30'), rrule: 'FREQ=WEEKLY;BYDAY=WE', resident_id: null, caregiver_id: 'cg3', props: {} },
  { id: 'ev3', kind: 'appointment', title: 'Podiatry — Dorothy', starts_at: atTime(daysFromNow(2), '10:00'), ends_at: atTime(daysFromNow(2), '11:00'), rrule: null, resident_id: 'r5', caregiver_id: 'cg2', props: { location: 'Hilo Foot Clinic' } },
  { id: 'ev4', kind: 'appointment', title: 'Cardiology follow-up — George', starts_at: atTime(daysAgo(0), '11:00'), ends_at: atTime(daysAgo(0), '12:30'), rrule: null, resident_id: 'r7', caregiver_id: 'cg2', props: { location: 'Hilo Medical Center' } },
  { id: 'ev5', kind: 'visit', title: 'Family visit — Watanabe', starts_at: atTime(daysFromNow(1), '13:00'), ends_at: atTime(daysFromNow(1), '15:00'), rrule: null, resident_id: 'r1', caregiver_id: null, props: {} },
  { id: 'ev6', kind: 'visit', title: 'Hospice check-in — Ruth', starts_at: atTime(daysFromNow(3), '09:00'), ends_at: atTime(daysFromNow(3), '10:00'), rrule: 'FREQ=WEEKLY;BYDAY=FR', resident_id: 'r6', caregiver_id: null, props: {} },
  { id: 'ev7', kind: 'care_task', title: 'Weekly weights — all residents', starts_at: atTime(daysFromNow(1), '07:00'), ends_at: atTime(daysFromNow(1), '08:00'), rrule: 'FREQ=WEEKLY;BYDAY=MO', resident_id: null, caregiver_id: 'cg1', props: {} },
  { id: 'ev8', kind: 'care_task', title: 'Shower day — Thomas', starts_at: atTime(daysAgo(0), '16:00'), ends_at: atTime(daysAgo(0), '16:45'), rrule: 'FREQ=WEEKLY;BYDAY=MO,TH', resident_id: 'r4', caregiver_id: 'cg3', props: {} },
  { id: 'ev9', kind: 'activity', title: 'Ukulele hour', starts_at: atTime(daysFromNow(2), '15:00'), ends_at: atTime(daysFromNow(2), '16:00'), rrule: 'FREQ=WEEKLY;BYDAY=TH', resident_id: null, caregiver_id: 'cg3', props: {} },
  { id: 'ev10', kind: 'appointment', title: 'Dental cleaning — Betty', starts_at: atTime(daysFromNow(5), '09:30'), ends_at: atTime(daysFromNow(5), '10:30'), rrule: null, resident_id: 'r8', caregiver_id: 'cg2', props: { location: 'Aloha Dental' } },
  { id: 'ev11', kind: 'visit', title: 'Pre-admission tour — Walter Pang', starts_at: atTime(daysFromNow(1), '10:00'), ends_at: atTime(daysFromNow(1), '11:00'), rrule: null, resident_id: 'r9', caregiver_id: null, props: {} },
  { id: 'ev12', kind: 'care_task', title: 'Med room inventory', starts_at: atTime(daysFromNow(4), '13:00'), ends_at: atTime(daysFromNow(4), '14:00'), rrule: 'FREQ=MONTHLY', resident_id: null, caregiver_id: 'cg1', props: {} },
];

export const ADMISSIONS_PIPELINE = [
  { id: 'ap1', resident_id: 'r8', status: 'moved_in', move_in_date: daysAgo(40), outstanding: [{ item: 'TB clearance', done: true }, { item: 'Physician orders', done: true }, { item: 'Contract signed', done: true }] },
  { id: 'ap2', resident_id: 'r9', status: 'prospective', move_in_date: daysFromNow(14), outstanding: [{ item: 'TB clearance', done: true }, { item: 'Physician orders', done: false }, { item: 'Contract signed', done: false }, { item: 'Deposit received', done: false }] },
];
```

`data/db/comms.js`:
```js
import { daysAgo, daysFromNow, atTime } from '../dates';

export const MESSAGES = [
  { id: 'msg1', created_at: atTime(daysAgo(2), '08:00'), sender_id: 'ad1', type: 'broadcast', body: 'Reminder: fire drill Thursday at 10am. Please review evacuation routes with residents.', root_id: 'msg1', parent_id: null, deleted_at: null },
  { id: 'msg2', created_at: atTime(daysAgo(1), '14:10'), sender_id: 'cg1', type: 'direct', body: 'Grace mentioned her knee is bothering her again after PT.', root_id: 'msg2', parent_id: null, deleted_at: null },
  { id: 'msg3', created_at: atTime(daysAgo(1), '14:25'), sender_id: 'cg2', type: 'direct', body: 'Thanks — I will keep an eye on it during evening rounds.', root_id: 'msg2', parent_id: 'msg2', deleted_at: null },
  { id: 'msg4', created_at: atTime(daysAgo(0), '07:35'), sender_id: 'cg4', type: 'escalation', body: 'Harold SpO2 at 88% this morning — repeated at 90% after rest. Please assess at shift start.', root_id: 'msg4', parent_id: null, deleted_at: null },
  { id: 'msg5', created_at: atTime(daysAgo(3), '16:00'), sender_id: 'cg3', type: 'escalation', body: 'Thomas agitated during dinner, resolved with redirection. FYI for night shift.', root_id: 'msg5', parent_id: null, deleted_at: null },
  { id: 'msg6', created_at: atTime(daysAgo(4), '11:00'), sender_id: 'ad2', type: 'direct', body: 'Malia — new admission paperwork for Walter Pang is in the office.', root_id: 'msg6', parent_id: null, deleted_at: null },
];

export const MESSAGE_RECIPIENTS = [
  ...['ad2', 'cg1', 'cg2', 'cg3', 'cg4'].map((rid) => ({
    message_id: 'msg1', recipient_id: rid,
    delivered_at: atTime(daysAgo(2), '08:00'),
    read_at: rid === 'cg4' ? null : atTime(daysAgo(2), '09:00'), acknowledged_at: null,
  })),
  { message_id: 'msg2', recipient_id: 'cg2', delivered_at: atTime(daysAgo(1), '14:10'), read_at: atTime(daysAgo(1), '14:20'), acknowledged_at: null },
  { message_id: 'msg3', recipient_id: 'cg1', delivered_at: atTime(daysAgo(1), '14:25'), read_at: null, acknowledged_at: null },
  { message_id: 'msg4', recipient_id: 'cg1', delivered_at: atTime(daysAgo(0), '07:35'), read_at: null, acknowledged_at: null }, // the UNACKED escalation
  { message_id: 'msg4', recipient_id: 'ad1', delivered_at: atTime(daysAgo(0), '07:35'), read_at: atTime(daysAgo(0), '08:15'), acknowledged_at: null },
  { message_id: 'msg5', recipient_id: 'cg4', delivered_at: atTime(daysAgo(3), '16:00'), read_at: atTime(daysAgo(3), '21:00'), acknowledged_at: atTime(daysAgo(3), '21:30') },
  { message_id: 'msg6', recipient_id: 'cg1', delivered_at: atTime(daysAgo(4), '11:00'), read_at: atTime(daysAgo(4), '12:00'), acknowledged_at: null },
];

export const REMINDERS = [
  { id: 'rem1', recipient_id: 'cg1', resident_id: 'r1', due_at: atTime(daysAgo(0), '11:30'), body: 'Check Eleanor pre-lunch glucose', status: 'pending' },
  { id: 'rem2', recipient_id: 'cg1', resident_id: 'r2', due_at: atTime(daysAgo(0), '09:00'), body: 'Recheck Harold SpO2 after breakfast', status: 'dispatched' },
  { id: 'rem3', recipient_id: 'cg2', resident_id: 'r5', due_at: atTime(daysFromNow(2), '09:00'), body: 'Prep Dorothy for podiatry appointment', status: 'pending' },
  { id: 'rem4', recipient_id: 'cg3', resident_id: 'r4', due_at: atTime(daysAgo(0), '16:00'), body: 'Shower day — Thomas', status: 'pending' },
  { id: 'rem5', recipient_id: 'cg1', resident_id: 'r6', due_at: atTime(daysAgo(1), '07:00'), body: 'Record Ruth daily weight', status: 'acknowledged' },
  { id: 'rem6', recipient_id: 'cg2', resident_id: 'r7', due_at: atTime(daysAgo(2), '10:00'), body: 'Escort George to cardiology', status: 'cancelled' },
];
```

`data/db/extensions.js`:
```js
import { daysAgo, atTime } from '../dates';

export const INCIDENT_REPORTS = [
  {
    id: 'inc1', resident_id: 'r4', reported_by: 'cg3', occurred_at: atTime(daysAgo(2), '18:40'),
    location: 'Room 104', incident_type: 'fall', severity: 'moderate',
    description: 'Found on floor next to bed after dinner. Alert, oriented ×1 (baseline). Assisted back to bed with two-person lift.',
    witnesses: ['cg3'], injuries: ['Bruise on left forearm'],
    immediate_actions: 'Vitals taken (stable), neuro checks started, bed lowered, fall mat placed.',
    notified: { family: true, physician: true, state: false },
    status: 'submitted', review_notes: null, reviewed_by: null, closed_at: null,
  },
  {
    id: 'inc2', resident_id: 'r2', reported_by: 'cg1', occurred_at: atTime(daysAgo(8), '17:05'),
    location: 'Med room', incident_type: 'medication_error', severity: 'minor',
    description: 'Warfarin evening dose given 55 minutes late due to shift-change handoff gap.',
    witnesses: [], injuries: [],
    immediate_actions: 'Dose given at 17:55, prescriber notified, no adverse effects observed.',
    notified: { family: false, physician: true, state: false },
    status: 'closed', review_notes: 'Handoff checklist updated to include pending med passes.', reviewed_by: 'ad1', closed_at: atTime(daysAgo(6), '10:00'),
  },
];

export const FAMILY_UPDATES = [
  { id: 'fu1', resident_id: 'r1', author_id: 'cg1', body: 'Ellie won bingo twice this afternoon and taught the table her card-shuffling trick.', occurred_at: atTime(daysAgo(1), '16:10'), visibility: 'family', props: { activity: 'bingo' } },
  { id: 'fu2', resident_id: 'r1', author_id: 'cg3', body: 'Great appetite this week — she especially loved the kalua pork night.', occurred_at: atTime(daysAgo(4), '18:30'), visibility: 'family', props: {} },
  { id: 'fu3', resident_id: 'r3', author_id: 'cg2', body: 'Grace walked to the garden and back with her walker today, no knee pain.', occurred_at: atTime(daysAgo(2), '10:45'), visibility: 'family', props: { activity: 'walk' } },
  { id: 'fu4', resident_id: 'r5', author_id: 'cg2', body: 'Dot joined ukulele hour and sang along to every song.', occurred_at: atTime(daysAgo(3), '15:40'), visibility: 'family', props: { activity: 'music' } },
  { id: 'fu5', resident_id: 'r5', author_id: 'cg1', body: 'Reminder: podiatry visit scheduled this week — we will send an update after.', occurred_at: atTime(daysAgo(1), '09:20'), visibility: 'family', props: {} },
  { id: 'fu6', resident_id: 'r3', author_id: 'cg1', body: 'Internal: daughter Maria asked for a call after next PT session.', occurred_at: atTime(daysAgo(1), '11:00'), visibility: 'internal', props: {} },
];
```

- [ ] **Step 2: Extend `__tests__/seed.test.js`** — assignments cover all residents; unacked escalation exists (`message_recipients` row with `acknowledged_at: null` on a type 'escalation' message); one incident with status 'submitted'; clock events reference real shifts.

- [ ] **Step 3: Run** `npm test` → PASS. **Step 4: Commit** `feat: seed scheduling, comms, incidents, family updates`.

---

### Task 5: api/session.js, api/audit.js, api/residents.js

**Files:**
- Create: `api/session.js`, `api/audit.js`, `api/residents.js`
- Test: `__tests__/scoping.test.js`, `__tests__/audit.test.js`

**Interfaces:**
- Consumes: store, seed.
- Produces (exact contract signatures): session get/set; `logAccess`, `getAuditLog`; `getResidents`, `getResidentOverview`. Also `api/_scope.js` → `scopedResidentIds()`.

- [ ] **Step 1: Write failing tests**

`__tests__/scoping.test.js`:
```js
import { initStore, _setDbForTests } from '../data/store';
import { setSession, clearSession } from '../api/session';
import { getResidents } from '../api/residents';

beforeEach(async () => { _setDbForTests(null); await initStore(); clearSession(); });

const asCg2 = () => setSession({ caregiver: { id: 'cg2', given_name: 'Keola' }, role: 'caregiver', care_setting_id: 'cs1', session_id: 't1', location_status: 'inside' });
const asAdmin = () => setSession({ caregiver: { id: 'ad1', given_name: 'Noelani' }, role: 'admin', care_setting_id: 'cs1', session_id: 't2', location_status: 'inside' });

test('caregiver sees only assigned residents', async () => {
  asCg2(); // cg2 → r5..r8
  const rows = await getResidents();
  expect(rows.map((r) => r.id).sort()).toEqual(['r5', 'r6', 'r7', 'r8']);
});

test('includeAll widens to census', async () => {
  asCg2();
  expect(await getResidents({ includeAll: true })).toHaveLength(9); // census includes prospect r9
});

test('admin sees all, rows carry room/presence/flags', async () => {
  asAdmin();
  const rows = await getResidents();
  expect(rows).toHaveLength(9);
  expect(rows[0].room).toBeTruthy(); // sorted by family_name: Alvarez (r3), who has a bed
  expect(rows[0].presence).toBeTruthy();
  expect(Array.isArray(rows[0].flags)).toBe(true);
});

test('no session throws', async () => {
  await expect(getResidents()).rejects.toThrow(/session/);
});
```

`__tests__/audit.test.js`:
```js
import { initStore, all, _setDbForTests } from '../data/store';
import { setSession } from '../api/session';
import { getResidentOverview } from '../api/residents';
import { getAuditLog } from '../api/audit';

beforeEach(async () => { _setDbForTests(null); await initStore(); });

test('reading a chart emits phi_access; audit log is admin-only', async () => {
  setSession({ caregiver: { id: 'cg1' }, role: 'caregiver', care_setting_id: 'cs1', session_id: 't', location_status: 'inside' });
  await getResidentOverview('r1');
  const row = all('phi_access').find((a) => a.subject_resident_id === 'r1');
  expect(row).toMatchObject({ actor: 'cg1', action: 'read', entity: 'resident_overview' });
  await expect(getAuditLog()).rejects.toThrow(/admin/);
  setSession({ caregiver: { id: 'ad1' }, role: 'admin', care_setting_id: 'cs1', session_id: 't2', location_status: 'inside' });
  expect((await getAuditLog({ residentId: 'r1' })).length).toBeGreaterThan(0);
});
```

- [ ] **Step 2: Run** → FAIL (modules missing).

- [ ] **Step 3: Implement**

`api/session.js`:
```js
let current = null;
export function setSession(s) { current = s; }
export function getSession() { if (!current) throw new Error('no active session'); return current; }
export function peekSession() { return current; }
export function clearSession() { current = null; }
export function isAdmin() { return getSession().role === 'admin'; }
```

`api/audit.js`:
```js
import * as Crypto from 'expo-crypto';
import { all, insert } from '../data/store';
import { getSession, isAdmin } from './session';

export async function logAccess(action, entity, subjectResidentId, context = {}) {
  const s = getSession();
  await insert('phi_access', {
    id: Crypto.randomUUID(), event_time: new Date().toISOString(),
    actor: s.caregiver.id, action, entity,
    subject_resident_id: subjectResidentId ?? null, context,
  });
}

export async function getAuditLog({ actor, residentId, entity, from, to } = {}) {
  if (!isAdmin()) throw new Error('admin only');
  return all('phi_access')
    .filter((r) => (!actor || r.actor === actor)
      && (!residentId || r.subject_resident_id === residentId)
      && (!entity || r.entity === entity)
      && (!from || r.event_time >= from) && (!to || r.event_time <= to))
    .slice().sort((a, b) => b.event_time.localeCompare(a.event_time));
}
```

`api/_scope.js`:
```js
import { all } from '../data/store';
import { getSession } from './session';

export function scopedResidentIds({ includeAll = false } = {}) {
  const s = getSession();
  if (s.role === 'admin' || includeAll) return new Set(all('residents').map((r) => r.id));
  const now = new Date().toISOString();
  return new Set(all('caregiver_assignments')
    .filter((a) => a.caregiver_id === s.caregiver.id && a.valid_from <= now && (!a.valid_to || a.valid_to > now))
    .map((a) => a.resident_id));
}
```

`api/residents.js`:
```js
import { all, byId } from '../data/store';
import { scopedResidentIds } from './_scope';
import { logAccess } from './audit';

function decorate(r) {
  const occ = all('occupancy').find((o) => o.resident_id === r.id && !o.moved_out_at);
  const bed = occ ? byId('beds', occ.bed_id) : null;
  const room = bed ? byId('rooms', bed.room_id) : null;
  return {
    ...r,
    room: room ? room.number : null,
    presence: all('presence_status').find((p) => p.resident_id === r.id) ?? null,
    flags: all('status_flags').filter((f) => f.resident_id === r.id),
  };
}

export async function getResidents(opts = {}) {
  const ids = scopedResidentIds(opts);
  await logAccess('read', 'resident_list', null, { count: ids.size });
  return all('residents').filter((r) => ids.has(r.id)).map(decorate)
    .sort((a, b) => a.family_name.localeCompare(b.family_name));
}

export async function getResidentOverview(residentId) {
  const resident = byId('residents', residentId);
  if (!resident) throw new Error(`no resident ${residentId}`);
  await logAccess('read', 'resident_overview', residentId);
  const roles = all('resident_party_roles').filter((x) => x.resident_id === residentId);
  const d = decorate(resident);
  const providerRole = roles.find((x) => x.role === 'preferred_provider');
  return {
    resident: d, room: d.room, bed: null, flags: d.flags, presence: d.presence,
    contacts: roles.filter((x) => x.role !== 'preferred_provider')
      .map((x) => ({ party: byId('parties', x.party_id), role: x.role })),
    provider: providerRole ? byId('providers', providerRole.party_id) : null,
    dietary: all('dietary_orders').find((x) => x.resident_id === residentId) ?? null,
    careTeam: all('care_team_memberships').filter((x) => x.resident_id === residentId)
      .map((x) => ({ ...x, party: byId('parties', x.party_id) })),
  };
}
```
(If the preferred_provider seed row stores a provider id, look up in `providers`; keep seed and code consistent — the test will catch drift.)

- [ ] **Step 4: Run** `npm test` → PASS. **Step 5: Commit** `feat: session, audit logging, scoped resident queries`.

---

### Task 6: api/auth.js — PIN, biometrics, geofence, login

**Files:**
- Create: `api/auth.js`, `utils/geo.js`
- Test: `__tests__/geo.test.js`, `__tests__/auth.test.js`

**Interfaces:**
- Consumes: session, store, expo-secure-store, expo-crypto, expo-local-authentication, expo-location.
- Produces: exact contract signatures (`listRosterStaff` ... `logout`); `utils/geo.js` → `distanceMeters(a, b)` where a/b are `{lat, lng}`.

- [ ] **Step 1: Failing geo test**

```js
import { distanceMeters } from '../utils/geo';

test('haversine known distance', () => {
  // Hilo bayfront → ~1.11 km north
  const d = distanceMeters({ lat: 19.7297, lng: -155.09 }, { lat: 19.7397, lng: -155.09 });
  expect(d).toBeGreaterThan(1050); expect(d).toBeLessThan(1170);
});
test('zero distance', () => {
  expect(distanceMeters({ lat: 19.7, lng: -155 }, { lat: 19.7, lng: -155 })).toBeLessThan(0.001);
});
```

- [ ] **Step 2: Implement `utils/geo.js`**

```js
export function distanceMeters(a, b) {
  const R = 6371000, rad = (x) => (x * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
```

- [ ] **Step 3: Failing auth tests**

```js
import * as SecureStore from 'expo-secure-store';
import { initStore, all, _setDbForTests } from '../data/store';
import { clearSession } from '../api/session';
import { hasPin, setPin, verifyPin, checkGeofence, login, logout, listRosterStaff } from '../api/auth';

beforeEach(async () => {
  _setDbForTests(null); await initStore(); clearSession(); SecureStore.__reset();
  jest.useRealTimers();
});

test('roster lists active staff', async () => {
  const staff = await listRosterStaff();
  expect(staff).toHaveLength(6);
  expect(staff[0].role).toBeTruthy();
});

test('pin set/verify/lockout', async () => {
  expect(await hasPin('cg1')).toBe(false);
  await setPin('cg1', '4321');
  expect(await hasPin('cg1')).toBe(true);
  expect((await verifyPin('cg1', '4321')).ok).toBe(true);
  for (let i = 0; i < 5; i++) await verifyPin('cg1', '0000');
  const locked = await verifyPin('cg1', '4321');
  expect(locked.ok).toBe(false);
  expect(locked.locked).toBe(true);
  expect(locked.lockedForSec).toBeGreaterThan(0);
});

test('geofence inside with mocked coords at facility', async () => {
  const res = await checkGeofence();
  expect(res.status).toBe('inside');
  expect(res.distance_m).toBeLessThan(150);
});

test('geofence unverified when permission denied', async () => {
  const Location = require('expo-location');
  Location.requestForegroundPermissionsAsync.mockResolvedValueOnce({ status: 'denied' });
  expect((await checkGeofence()).status).toBe('unverified');
});

test('login writes session row + position ping; logout stamps end', async () => {
  const session = await login('cg1', { status: 'inside', lat: 19.7297, lng: -155.09, accuracy_m: 10 });
  expect(session.role).toBe('caregiver');
  expect(all('app_sessions')).toHaveLength(1);
  expect(all('position_pings')).toHaveLength(1);
  await logout();
  expect(all('app_sessions')[0].ended_at).toBeTruthy();
});

test('caregiver outside without override needs override; admin does not', async () => {
  await expect(login('cg1', { status: 'outside' })).rejects.toThrow(/override/);
  const s = await login('cg1', { status: 'outside' }, { override: true });
  expect(s.location_status).toBe('outside_override');
  await logout();
  const a = await login('ad1', { status: 'outside' });
  expect(a.location_status).toBe('outside');
});
```

- [ ] **Step 4: Implement `api/auth.js`**

```js
import * as SecureStore from 'expo-secure-store';
import * as Crypto from 'expo-crypto';
import * as LocalAuthentication from 'expo-local-authentication';
import * as Location from 'expo-location';
import { all, byId, insert, update } from '../data/store';
import { setSession, getSession, peekSession, clearSession } from './session';
import { distanceMeters } from '../utils/geo';

const attempts = {}; // staffId -> { count, lockedUntil }
const MAX_ATTEMPTS = 5, LOCK_MS = 30_000;
const pinKey = (id) => `annalog.pin.${id}`;
const bioKey = (id) => `annalog.bio.${id}`;

export async function listRosterStaff() {
  return all('staff').filter((s) => s.active)
    .slice().sort((a, b) => a.given_name.localeCompare(b.given_name));
}

async function hashPin(salt, pin) {
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${salt}:${pin}`);
}

export async function hasPin(staffId) {
  return (await SecureStore.getItemAsync(pinKey(staffId))) !== null;
}

export async function setPin(staffId, pin) {
  const salt = Crypto.randomUUID();
  const hash = await hashPin(salt, pin);
  await SecureStore.setItemAsync(pinKey(staffId), JSON.stringify({ salt, hash }));
  attempts[staffId] = { count: 0, lockedUntil: 0 };
}

export async function verifyPin(staffId, pin) {
  const a = attempts[staffId] ?? (attempts[staffId] = { count: 0, lockedUntil: 0 });
  const now = Date.now();
  if (a.lockedUntil > now) {
    return { ok: false, locked: true, remainingAttempts: 0, lockedForSec: Math.ceil((a.lockedUntil - now) / 1000) };
  }
  const raw = await SecureStore.getItemAsync(pinKey(staffId));
  if (!raw) return { ok: false, locked: false, remainingAttempts: MAX_ATTEMPTS, lockedForSec: 0 };
  const { salt, hash } = JSON.parse(raw);
  if ((await hashPin(salt, pin)) === hash) {
    attempts[staffId] = { count: 0, lockedUntil: 0 };
    return { ok: true, locked: false, remainingAttempts: MAX_ATTEMPTS, lockedForSec: 0 };
  }
  a.count += 1;
  if (a.count >= MAX_ATTEMPTS) { a.lockedUntil = now + LOCK_MS; a.count = 0; }
  return { ok: false, locked: a.lockedUntil > now, remainingAttempts: Math.max(0, MAX_ATTEMPTS - a.count), lockedForSec: a.lockedUntil > now ? LOCK_MS / 1000 : 0 };
}

export async function biometricAvailable() {
  return (await LocalAuthentication.hasHardwareAsync()) && (await LocalAuthentication.isEnrolledAsync());
}
export async function isBiometricEnrolled(staffId) {
  return (await SecureStore.getItemAsync(bioKey(staffId))) === '1';
}
export async function enrollBiometric(staffId) { await SecureStore.setItemAsync(bioKey(staffId), '1'); }
export async function biometricLogin(displayName) {
  const res = await LocalAuthentication.authenticateAsync({
    promptMessage: `Unlock Annalog for ${displayName}`,
    cancelLabel: 'Use PIN', disableDeviceFallback: true,
  });
  return res.success;
}

export async function checkGeofence() {
  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== 'granted') return { status: 'unverified', reason: 'permission_denied' };
  try {
    const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    const fence = all('geofences').find((g) => g.kind === 'exterior');
    const point = { lat: pos.coords.latitude, lng: pos.coords.longitude };
    const distance = distanceMeters(point, fence.definition.center);
    return {
      status: distance <= fence.definition.radius_m ? 'inside' : 'outside',
      lat: point.lat, lng: point.lng,
      accuracy_m: pos.coords.accuracy, distance_m: Math.round(distance),
    };
  } catch (e) {
    return { status: 'unverified', reason: 'unavailable' };
  }
}

export async function login(staffId, geofence, { override = false } = {}) {
  const staff = byId('staff', staffId);
  if (!staff || !staff.active) throw new Error('unknown staff member');
  let locationStatus = geofence.status;
  if (geofence.status === 'outside' && staff.role !== 'admin') {
    if (!override) throw new Error('outside geofence: override required');
    locationStatus = 'outside_override';
  }
  const session = {
    caregiver: staff, role: staff.role, care_setting_id: staff.care_setting_id,
    location_status: locationStatus, started_at: new Date().toISOString(),
    session_id: Crypto.randomUUID(),
  };
  setSession(session);
  await insert('app_sessions', {
    id: session.session_id, caregiver_id: staffId,
    started_at: session.started_at, ended_at: null, location_status: locationStatus,
  });
  if (geofence.lat != null) {
    await insert('position_pings', {
      id: Crypto.randomUUID(), occurred_at: session.started_at,
      subject_kind: 'caregiver', subject_id: staffId, source: 'app_gps',
      lat: geofence.lat, lng: geofence.lng, accuracy_m: geofence.accuracy_m ?? null,
    });
  }
  return session;
}

export async function logout() {
  const s = peekSession();
  if (s) await update('app_sessions', s.session_id, { ended_at: new Date().toISOString() });
  clearSession();
}
```

- [ ] **Step 5: Run** `npm test` → PASS. **Step 6: Commit** `feat: auth api — pin with lockout, biometrics, geofence, sessions`.

---

### Task 7: Shared UI kit + useApi hook

**Files:**
- Create: `components/ui/index.js` (exports all), `components/ui/Screen.js`, `components/ui/LoadingView.js`, `components/ui/ErrorView.js`, `components/ui/EmptyView.js`, `components/ui/SectionCard.js`, `components/ui/Chip.js`, `components/ui/Avatar.js`, `components/ui/PrimaryButton.js`, `components/ui/FormField.js`, `hooks/useApi.js`
- Test: `__tests__/useApi.test.js`, `__tests__/ui.test.js`

**Interfaces:**
- Produces: contract's Shared UI section, exactly. Import style: `import { Screen, LoadingView, Chip } from '../components/ui';`

- [ ] **Step 1: Failing hook test**

```js
import { renderHook, waitFor, act } from '@testing-library/react-native';
import { useApi } from '../hooks/useApi';

test('useApi resolves data', async () => {
  const { result } = renderHook(() => useApi(async () => 'hello', []));
  expect(result.current.loading).toBe(true);
  await waitFor(() => expect(result.current.data).toBe('hello'));
  expect(result.current.error).toBeNull();
});

test('useApi captures error and reload retries', async () => {
  let fail = true;
  const { result } = renderHook(() => useApi(async () => { if (fail) throw new Error('boom'); return 'ok'; }, []));
  await waitFor(() => expect(result.current.error).toBeTruthy());
  fail = false;
  await act(async () => { await result.current.reload(); });
  expect(result.current.data).toBe('ok');
});
```

- [ ] **Step 2: Implement `hooks/useApi.js`**

```js
import { useCallback, useEffect, useState } from 'react';

export function useApi(fn, deps = []) {
  const [state, setState] = useState({ data: null, loading: true, error: null });
  const reload = useCallback(async () => {
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const data = await fn();
      setState({ data, loading: false, error: null });
    } catch (e) {
      setState({ data: null, loading: false, error: e.message ?? String(e) });
    }
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { reload(); }, [reload]);
  return { ...state, reload };
}
```

- [ ] **Step 3: Implement components** (complete code; each is small — pattern shown for three, replicate quality for the rest):

`components/ui/LoadingView.js`:
```js
import { ActivityIndicator, View, StyleSheet } from 'react-native';
import { colors } from '../../theme';

export default function LoadingView() {
  return (
    <View style={styles.wrap}><ActivityIndicator size="large" color={colors.primary} /></View>
  );
}
const styles = StyleSheet.create({ wrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 } });
```

`components/ui/ErrorView.js`:
```js
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { colors, spacing, radius } from '../../theme';

export default function ErrorView({ message, onRetry }) {
  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>Something went wrong</Text>
      <Text style={styles.msg}>{message}</Text>
      {onRetry && (
        <Pressable onPress={onRetry} style={styles.btn}><Text style={styles.btnText}>Try again</Text></Pressable>
      )}
    </View>
  );
}
const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
  title: { fontWeight: '700', fontSize: 16, marginBottom: spacing.xs },
  msg: { color: colors.textMuted, textAlign: 'center', marginBottom: spacing.md },
  btn: { backgroundColor: colors.primary, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, borderRadius: radius.md },
  btnText: { color: '#fff', fontWeight: '600' },
});
```

`components/ui/Chip.js`:
```js
import { View, Text, StyleSheet } from 'react-native';
import { colors, radius, spacing } from '../../theme';

const TONES = {
  default: { bg: '#ECEFF1', fg: '#37474F' },
  info: { bg: '#E3F2FD', fg: colors.info },
  warning: { bg: '#FFF3E0', fg: colors.warning },
  danger: { bg: '#FFEBEE', fg: colors.danger },
  success: { bg: '#E8F5E9', fg: colors.success },
};

export default function Chip({ label, tone = 'default' }) {
  const t = TONES[tone] ?? TONES.default;
  return (
    <View style={[styles.chip, { backgroundColor: t.bg }]}>
      <Text style={[styles.text, { color: t.fg }]}>{label}</Text>
    </View>
  );
}
const styles = StyleSheet.create({
  chip: { borderRadius: radius.lg, paddingHorizontal: spacing.sm, paddingVertical: 3, marginRight: spacing.xs, marginBottom: spacing.xs, alignSelf: 'flex-start' },
  text: { fontSize: 12, fontWeight: '600' },
});
```

Remaining (same conventions): `Screen` (SafeAreaView + flex:1 + background), `EmptyView({icon, title, hint})` (Ionicons + texts, centered), `SectionCard({title, rightAction, children})` (surface card, title row), `Avatar({name, color, size=48})` (initials circle), `PrimaryButton({title, onPress, disabled, tone='primary'})`, `FormField({label, children})`. `components/ui/index.js` re-exports all + `useApi` re-export is NOT here (hooks stay in hooks/).

- [ ] **Step 4: `__tests__/ui.test.js`** — render Chip label, ErrorView retry fires callback, Avatar shows initials 'EW' for Eleanor Watanabe:

```js
import { render, fireEvent } from '@testing-library/react-native';
import Chip from '../components/ui/Chip';
import ErrorView from '../components/ui/ErrorView';
import Avatar from '../components/ui/Avatar';

test('chip renders label', () => {
  const { getByText } = render(<Chip label="DNR" tone="danger" />);
  getByText('DNR');
});
test('error view retry', () => {
  const onRetry = jest.fn();
  const { getByText } = render(<ErrorView message="boom" onRetry={onRetry} />);
  fireEvent.press(getByText('Try again'));
  expect(onRetry).toHaveBeenCalled();
});
test('avatar initials', () => {
  const { getByText } = render(<Avatar name="Eleanor Watanabe" color="#333" />);
  getByText('EW');
});
```

- [ ] **Step 5: Run** `npm test` → PASS. **Step 6: Commit** `feat: shared UI kit and useApi hook`.

---

### Task 8: Session context, login screens, role-routed shell

**Files:**
- Create: `contexts/SessionContext.js`, `screens/auth/RosterScreen.js`, `screens/auth/PinScreen.js`, `screens/auth/GeofenceScreen.js`, `screens/auth/LockScreen.js`
- Modify: `App.js` (full rewrite), `screens/PlaceholderScreen.js` (keep), delete `data/mockData.js` + old `api/client.js` contents (client.js becomes re-export barrel: `export * from './auth'; export * from './residents'; export * from './session'; export * from './audit';`)
- Test: `__tests__/loginFlow.test.js`

**Interfaces:**
- Consumes: api/auth, api/session, ui kit.
- Produces: `useSession()` → `{ session, locked, startLogin, finishLogin, logout, lock, unlock }`; App shows AuthStack when no session, `CaregiverTabs` (Today/Residents/Schedule/Messages placeholders) or `AdminTabs` (Dashboard/Staff/Census/Reports/More placeholders) by `session.role`; inactivity (app_settings.session_timeout_min) or backgrounding → `locked` → LockScreen (Face ID with PIN fallback).

- [ ] **Step 1: `contexts/SessionContext.js`**

```js
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AppState, View } from 'react-native';
import { initStore, all } from '../data/store';
import { login as apiLogin, logout as apiLogout } from '../api/auth';

const Ctx = createContext(null);

export function SessionProvider({ children }) {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState(null);
  const [locked, setLocked] = useState(false);
  const timer = useRef(null);

  useEffect(() => { initStore().then(() => setReady(true)); }, []);

  const resetIdleTimer = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    if (!session) return;
    const mins = all('app_settings')[0]?.session_timeout_min ?? 15;
    timer.current = setTimeout(() => setLocked(true), mins * 60 * 1000);
  }, [session]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'background' && session) setLocked(true);
    });
    resetIdleTimer();
    return () => { sub.remove(); if (timer.current) clearTimeout(timer.current); };
  }, [session, resetIdleTimer]);

  const value = {
    ready, session, locked,
    finishLogin: async (staffId, geofence, opts) => {
      const s = await apiLogin(staffId, geofence, opts);
      setSession(s); setLocked(false);
      return s;
    },
    logout: async () => { await apiLogout(); setSession(null); setLocked(false); },
    lock: () => setLocked(true),
    unlock: () => { setLocked(false); },
  };

  return (
    <Ctx.Provider value={value}>
      <View style={{ flex: 1 }} onStartShouldSetResponderCapture={() => { resetIdleTimer(); return false; }}>
        {children}
      </View>
    </Ctx.Provider>
  );
}

export function useSession() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useSession outside SessionProvider');
  return v;
}
```

- [ ] **Step 2: Auth screens** (complete code; also create `screens/auth/PinPad.js`, shared by PinScreen and LockScreen)

`screens/auth/PinPad.js`:
```js
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, radius } from '../../theme';

const KEYS = [['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9'], [null, '0', 'back']];

export default function PinPad({ value, onChange, disabled = false }) {
  const press = (k) => {
    if (disabled) return;
    if (k === 'back') onChange(value.slice(0, -1));
    else if (value.length < 4) onChange(value + k);
  };
  return (
    <View>
      <View style={styles.dots}>
        {[0, 1, 2, 3].map((i) => (
          <View key={i} style={[styles.dot, i < value.length && styles.dotFilled]} />
        ))}
      </View>
      {KEYS.map((row, ri) => (
        <View key={ri} style={styles.row}>
          {row.map((k, ki) => k === null ? (
            <View key={ki} style={styles.key} />
          ) : (
            <Pressable
              key={ki}
              onPress={() => press(k)}
              style={({ pressed }) => [styles.key, styles.keyReal, pressed && styles.keyPressed, disabled && styles.keyDisabled]}
            >
              {k === 'back'
                ? <Ionicons name="backspace-outline" size={26} color={colors.textMuted} />
                : <Text style={styles.keyText}>{k}</Text>}
            </Pressable>
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  dots: { flexDirection: 'row', justifyContent: 'center', marginVertical: spacing.lg },
  dot: { width: 16, height: 16, borderRadius: 8, borderWidth: 2, borderColor: colors.primary, marginHorizontal: spacing.sm },
  dotFilled: { backgroundColor: colors.primary },
  row: { flexDirection: 'row', justifyContent: 'center' },
  key: { width: 76, height: 64, margin: spacing.xs, alignItems: 'center', justifyContent: 'center' },
  keyReal: { backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border },
  keyPressed: { backgroundColor: colors.border },
  keyDisabled: { opacity: 0.4 },
  keyText: { fontSize: 24, fontWeight: '600' },
});
```

`screens/auth/RosterScreen.js`:
```js
import { useState } from 'react';
import { FlatList, Pressable, Text, TextInput, StyleSheet } from 'react-native';
import { listRosterStaff } from '../../api/auth';
import { useApi } from '../../hooks/useApi';
import { Screen, LoadingView, ErrorView, EmptyView, Avatar, Chip } from '../../components/ui';
import { colors, spacing, radius } from '../../theme';

export default function RosterScreen({ navigation }) {
  const { data, loading, error, reload } = useApi(listRosterStaff, []);
  const [q, setQ] = useState('');
  if (loading) return <LoadingView />;
  if (error) return <ErrorView message={error} onRetry={reload} />;
  const staff = data.filter((s) =>
    `${s.given_name} ${s.family_name}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <Screen>
      <TextInput
        style={styles.search} placeholder="Search staff…"
        value={q} onChangeText={setQ} autoCapitalize="none"
      />
      <FlatList
        data={staff}
        keyExtractor={(s) => s.id}
        numColumns={2}
        columnWrapperStyle={styles.rowWrap}
        ListEmptyComponent={<EmptyView icon="people-outline" title="No staff found" hint="Try a different search." />}
        renderItem={({ item }) => (
          <Pressable
            style={styles.card}
            onPress={() => navigation.navigate('Pin', {
              staffId: item.id, role: item.role,
              name: `${item.given_name} ${item.family_name}`,
            })}
          >
            <Avatar name={`${item.given_name} ${item.family_name}`} color={item.photo_color} size={64} />
            <Text style={styles.name}>{item.given_name} {item.family_name}</Text>
            <Text style={styles.role}>{item.role_title}</Text>
            {item.role === 'admin' && <Chip label="Admin" tone="info" />}
          </Pressable>
        )}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  search: { margin: spacing.md, padding: spacing.sm, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, backgroundColor: colors.surface },
  rowWrap: { paddingHorizontal: spacing.sm },
  card: { flex: 1, alignItems: 'center', backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: spacing.md, margin: spacing.sm },
  name: { fontWeight: '700', fontSize: 15, marginTop: spacing.sm, textAlign: 'center' },
  role: { color: colors.textMuted, fontSize: 12, marginBottom: spacing.xs, textAlign: 'center' },
});
```

`screens/auth/PinScreen.js`:
```js
import { useEffect, useState } from 'react';
import { Alert, Text, StyleSheet } from 'react-native';
import { hasPin, setPin, verifyPin, biometricAvailable, isBiometricEnrolled, enrollBiometric } from '../../api/auth';
import { Screen, LoadingView } from '../../components/ui';
import PinPad from './PinPad';
import { colors, spacing } from '../../theme';

const TITLES = {
  setup1: 'Create a 4-digit PIN',
  setup2: 'Enter it once more',
  verify: 'Enter your PIN',
};

export default function PinScreen({ route, navigation }) {
  const { staffId, name, role } = route.params;
  const [mode, setMode] = useState(null);
  const [first, setFirst] = useState('');
  const [pin, setPinValue] = useState('');
  const [msg, setMsg] = useState(null);
  const [lockSec, setLockSec] = useState(0);

  useEffect(() => { hasPin(staffId).then((h) => setMode(h ? 'verify' : 'setup1')); }, [staffId]);

  useEffect(() => {
    if (lockSec <= 0) return undefined;
    const t = setTimeout(() => setLockSec((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [lockSec]);

  const proceed = async () => {
    const next = () => navigation.navigate('Geofence', { staffId, role });
    if ((await biometricAvailable()) && !(await isBiometricEnrolled(staffId))) {
      Alert.alert('Enable Face ID?', 'Use Face ID to unlock the app next time.', [
        { text: 'Not now', onPress: next },
        { text: 'Enable', onPress: async () => { await enrollBiometric(staffId); next(); } },
      ]);
    } else next();
  };

  const onChange = async (v) => {
    setPinValue(v); setMsg(null);
    if (v.length < 4) return;
    if (mode === 'setup1') { setFirst(v); setPinValue(''); setMode('setup2'); return; }
    if (mode === 'setup2') {
      if (v === first) { await setPin(staffId, v); await proceed(); }
      else { setMsg('PINs did not match — start over.'); setFirst(''); setPinValue(''); setMode('setup1'); }
      return;
    }
    const res = await verifyPin(staffId, v);
    if (res.ok) { await proceed(); return; }
    setPinValue('');
    if (res.locked) setLockSec(res.lockedForSec);
    else setMsg(`Wrong PIN — ${res.remainingAttempts} attempts left.`);
  };

  if (!mode) return <LoadingView />;
  return (
    <Screen>
      <Text style={styles.name}>{name}</Text>
      <Text style={styles.title}>{lockSec > 0 ? `Too many attempts — wait ${lockSec}s` : TITLES[mode]}</Text>
      {msg && <Text style={styles.error}>{msg}</Text>}
      <PinPad value={pin} onChange={onChange} disabled={lockSec > 0} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  name: { textAlign: 'center', fontSize: 20, fontWeight: '700', marginTop: spacing.lg },
  title: { textAlign: 'center', color: colors.textMuted, marginTop: spacing.sm },
  error: { textAlign: 'center', color: colors.danger, marginTop: spacing.sm, fontWeight: '600' },
});
```

`screens/auth/GeofenceScreen.js`:
```js
import { useEffect, useState } from 'react';
import { Text, View, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { checkGeofence } from '../../api/auth';
import { useSession } from '../../contexts/SessionContext';
import { Screen, LoadingView, ErrorView, PrimaryButton } from '../../components/ui';
import { colors, spacing } from '../../theme';

export default function GeofenceScreen({ route, navigation }) {
  const { staffId, role } = route.params;
  const { finishLogin } = useSession();
  const [result, setResult] = useState(null);
  const [err, setErr] = useState(null);

  const complete = async (opts) => {
    try { await finishLogin(staffId, result, opts); }
    catch (e) { setErr(e.message); }
  };

  useEffect(() => { checkGeofence().then(setResult); }, []);

  useEffect(() => {
    if (result?.status !== 'inside') return undefined;
    const t = setTimeout(() => { complete(); }, 600);
    return () => clearTimeout(t);
  }, [result]); // eslint-disable-line react-hooks/exhaustive-deps

  if (err) return <ErrorView message={err} onRetry={() => navigation.popToTop()} />;
  if (!result) return <LoadingView />;

  return (
    <Screen>
      <View style={styles.center}>
        {result.status === 'inside' && (
          <>
            <Ionicons name="checkmark-circle" size={72} color={colors.success} />
            <Text style={styles.title}>You're at the facility</Text>
            <Text style={styles.sub}>Signing you in…</Text>
          </>
        )}
        {result.status === 'outside' && (
          <>
            <Ionicons name="warning" size={72} color={colors.warning} />
            <Text style={styles.title}>Outside the facility geofence</Text>
            <Text style={styles.sub}>You appear to be {result.distance_m} m from Hale Aloha.</Text>
            {role === 'admin'
              ? <PrimaryButton title="Continue" onPress={() => complete()} />
              : <PrimaryButton title="Request override & continue" onPress={() => complete({ override: true })} />}
          </>
        )}
        {result.status === 'unverified' && (
          <>
            <Ionicons name="help-circle" size={72} color={colors.info} />
            <Text style={styles.title}>Location unavailable</Text>
            <Text style={styles.sub}>Your session will be flagged as location-unverified.</Text>
            <PrimaryButton title="Continue" onPress={() => complete()} />
          </>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
  title: { fontSize: 18, fontWeight: '700', marginTop: spacing.md, textAlign: 'center' },
  sub: { color: colors.textMuted, marginVertical: spacing.md, textAlign: 'center' },
});
```

`screens/auth/LockScreen.js` (overlay, not a route):
```js
import { useEffect, useState } from 'react';
import { Text, View, Pressable, StyleSheet } from 'react-native';
import { biometricLogin, isBiometricEnrolled, verifyPin } from '../../api/auth';
import { useSession } from '../../contexts/SessionContext';
import { Avatar } from '../../components/ui';
import PinPad from './PinPad';
import { colors, spacing } from '../../theme';

export default function LockScreen() {
  const { session, unlock, logout } = useSession();
  const name = `${session.caregiver.given_name} ${session.caregiver.family_name}`;
  const [showPin, setShowPin] = useState(false);
  const [pin, setPin] = useState('');
  const [msg, setMsg] = useState(null);

  useEffect(() => {
    (async () => {
      if (await isBiometricEnrolled(session.caregiver.id)) {
        if (await biometricLogin(name)) { unlock(); return; }
      }
      setShowPin(true);
    })();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const onChange = async (v) => {
    setPin(v); setMsg(null);
    if (v.length < 4) return;
    const res = await verifyPin(session.caregiver.id, v);
    if (res.ok) { unlock(); return; }
    setPin('');
    setMsg(res.locked ? `Locked — try again in ${res.lockedForSec}s` : `Wrong PIN — ${res.remainingAttempts} left.`);
  };

  return (
    <View style={styles.overlay}>
      <Avatar name={name} color={session.caregiver.photo_color} size={72} />
      <Text style={styles.name}>{name}</Text>
      <Text style={styles.sub}>Session locked</Text>
      {msg && <Text style={styles.error}>{msg}</Text>}
      {showPin
        ? <PinPad value={pin} onChange={onChange} />
        : <Pressable onPress={() => setShowPin(true)}><Text style={styles.link}>Use PIN</Text></Pressable>}
      <Pressable onPress={logout}><Text style={styles.link}>Sign out</Text></Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFillObject, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
  name: { fontSize: 20, fontWeight: '700', marginTop: spacing.md },
  sub: { color: colors.textMuted, marginBottom: spacing.md },
  error: { color: colors.danger, fontWeight: '600', marginBottom: spacing.sm },
  link: { color: colors.primary, fontWeight: '600', padding: spacing.md },
});
```

- [ ] **Step 3: Rewrite `App.js`**

```js
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { colors } from './theme';
import { SessionProvider, useSession } from './contexts/SessionContext';
import RosterScreen from './screens/auth/RosterScreen';
import PinScreen from './screens/auth/PinScreen';
import GeofenceScreen from './screens/auth/GeofenceScreen';
import LockScreen from './screens/auth/LockScreen';
import PlaceholderScreen from './screens/PlaceholderScreen';
import LoadingView from './components/ui/LoadingView';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

const stackScreenOptions = {
  headerStyle: { backgroundColor: colors.primary },
  headerTintColor: '#fff',
  headerTitleStyle: { fontWeight: '700' },
};

function AuthStack() {
  return (
    <Stack.Navigator screenOptions={stackScreenOptions}>
      <Stack.Screen name="Roster" component={RosterScreen} options={{ title: 'Who are you?' }} />
      <Stack.Screen name="Pin" component={PinScreen} options={{ title: 'PIN' }} />
      <Stack.Screen name="Geofence" component={GeofenceScreen} options={{ title: 'Location check' }} />
    </Stack.Navigator>
  );
}

const CAREGIVER_TABS = { Today: 'today', Residents: 'people', Schedule: 'calendar', Messages: 'chatbubbles' };
const ADMIN_TABS = { Dashboard: 'speedometer', Staff: 'id-card', Census: 'bed', Reports: 'document-text', More: 'ellipsis-horizontal' };

function makeTabs(defs) {
  return function Tabs() {
    return (
      <Tab.Navigator
        screenOptions={({ route }) => ({
          headerStyle: stackScreenOptions.headerStyle,
          headerTintColor: '#fff',
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.textMuted,
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? defs[route.name] : `${defs[route.name]}-outline`} size={size} color={color} />
          ),
        })}
      >
        {Object.keys(defs).map((name) => (
          <Tab.Screen key={name} name={name} component={PlaceholderScreen} />
        ))}
      </Tab.Navigator>
    );
  };
}

const CaregiverTabs = makeTabs(CAREGIVER_TABS);
const AdminTabs = makeTabs(ADMIN_TABS);

function Root() {
  const { ready, session, locked } = useSession();
  if (!ready) return <LoadingView />;
  return (
    <NavigationContainer>
      <StatusBar style="light" />
      {!session ? <AuthStack /> : session.role === 'admin' ? <AdminTabs /> : <CaregiverTabs />}
      {session && locked && <LockScreen />}
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <SessionProvider>
      <Root />
    </SessionProvider>
  );
}
```
(Plans 2 and 3 replace `PlaceholderScreen` per tab with real stacks — keep `makeTabs` trivially replaceable: each Tab.Screen's `component` swaps to a stack component.)

- [ ] **Step 4: Convert `api/client.js` to barrel, delete `data/mockData.js`, delete `screens/PatientListScreen.js` + `components/PatientCard.js`** (superseded; Plan 2 rebuilds Residents against the new api). Update/remove their tests if any.

- [ ] **Step 5: `__tests__/loginFlow.test.js`**

```js
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import App from '../App';

test('roster → pin setup → geofence → caregiver tabs', async () => {
  const { getByText, findByText, getAllByText } = render(<App />);
  fireEvent.press(await findByText('Malia Kahale'));
  // setup: enter 1111 twice
  for (const round of [0, 1]) {
    for (const d of ['1', '1', '1', '1']) fireEvent.press(getAllByText(d)[0]);
  }
  // geofence auto-continues (mock coords are inside); lands on tabs
  await waitFor(() => getByText('Today'), { timeout: 4000 });
});
```
(If Alert for biometric enrollment blocks the flow in tests, mock `Alert.alert` in this test to invoke the 'Not now' button.)

- [ ] **Step 6: Run** `npm test` → ALL PASS. Then `npx expo start` and manually run the flow in Expo Go/emulator: roster shows 6 staff, PIN setup, geofence screen resolves, tabs render for both an admin and a caregiver login, backgrounding the app locks it, PIN unlock works (Face ID path requires a dev build — verify fallback text appears).

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "feat: login portal (roster/PIN/FaceID/geofence), session lock, role-routed shell"
```

---

## Verification (whole plan)

- `npm test` — all suites green.
- `npx expo-doctor` — clean.
- Manual: login as cg2 → only r5–r8 will appear once Plan 2's Residents tab lands (verify now via a temporary console log or the scoping test).
- `git log --oneline` shows one commit per task.
