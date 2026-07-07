# EHR Plan 3/3: Admin App

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the entire admin experience — `api/admin.js` and `api/reports.js` plus the Dashboard, Staff, Census, Reports, and More tab trees — so an administrator can run the facility end to end.

**Architecture:** Two new admin-only `api/` modules over the Plan 1 store (every function opens with an `isAdmin()` guard); five per-tab native stacks that replace the AdminTabs placeholders in `App.js`; screens consume Plan 1's UI kit / `useApi` and Plan 2's clinical modules (`api/meds`, `api/vitals`, `api/incidents`, `api/schedule`, ...) exactly per the contract.

**Tech Stack:** Expo SDK 57, React Navigation 7 (bottom tabs + native stacks), AsyncStorage-backed simulated backend, expo-secure-store, expo-crypto, jest-expo + React Native Testing Library.

## Global Constraints

- Spec: `docs/superpowers/specs/2026-07-07-ehr-mobile-app-design.md` (§7 Admin app). Contract: `docs/superpowers/plans/2026-07-07-ehr-0-api-contract.md` — signatures are law.
- Expo APIs verified against https://docs.expo.dev/versions/v57.0.0/ only.
- Append-only tables (contract list) must throw on update.
- No SSN / pay-rate fields anywhere.
- Screens import data functions ONLY from `api/`.
- All new UI uses `theme.js` tokens.
- **Only dependencies installed in Plan 1; no new packages.**
- **Every `api/admin.js` and `api/reports.js` function begins with an `isAdmin()` guard that throws 'admin only'.**
- Plans 1 and 2 are already merged: `data/store.js`, the full seed, `api/session|auth|audit|residents|_scope`, `api/clinical|meds|vitals|adls|carePlans|assessments|incidents|family|schedule|clock|messages`, `components/ui`, `hooks/useApi`, `contexts/SessionContext`, and the caregiver tab trees all exist. Consume them; never redefine them.

---

### Task 1: api/admin.js — staff directory, PIN reset, assignments

**Files:**
- Create: `api/admin.js`
- Test: `__tests__/adminStaff.test.js`

**Interfaces:**
- Consumes: `data/store.js` (`all`, `byId`, `insert`, `update`, `initStore`, `resetStore`, `_setDbForTests`), `api/session.js` (`getSession`, `isAdmin`, `setSession`, `clearSession`), `api/audit.js` (`logAccess`), `api/auth.js` (`setPin`, `hasPin` — tests only), expo-secure-store, expo-crypto.
- Produces: `guardAdmin()` (internal helper reused by Tasks 2–3 in this same file), `getStaff()`, `saveStaff(row)`, `getStaffDetail(staffId)` → `{ staff, shifts, clockEvents, assignments }`, `resetStaffPin(staffId)`, `getAssignments(caregiverId)`, `assignResident(caregiverId, residentId)`, `unassignResident(assignmentId)`.

- [ ] **Step 1: Write the failing tests**

`__tests__/adminStaff.test.js`:
```js
import * as SecureStore from 'expo-secure-store';
import { initStore, resetStore, all, byId, _setDbForTests } from '../data/store';
import { setSession, clearSession } from '../api/session';
import { setPin, hasPin } from '../api/auth';
import {
  getStaff, saveStaff, getStaffDetail, resetStaffPin,
  getAssignments, assignResident, unassignResident,
} from '../api/admin';

beforeEach(async () => {
  _setDbForTests(null);
  await initStore();
  await resetStore(); // fresh seed even when AsyncStorage kept an earlier test's writes
  clearSession();
  SecureStore.__reset();
});

const asAdmin = () => setSession({ caregiver: byId('staff', 'ad1'), role: 'admin', care_setting_id: 'cs1', session_id: 't-ad', location_status: 'inside' });
const asCaregiver = () => setSession({ caregiver: byId('staff', 'cg1'), role: 'caregiver', care_setting_id: 'cs1', session_id: 't-cg', location_status: 'inside' });

test('every staff function is admin-only', async () => {
  asCaregiver();
  await expect(getStaff()).rejects.toThrow('admin only');
  await expect(saveStaff({ given_name: 'X' })).rejects.toThrow('admin only');
  await expect(getStaffDetail('cg1')).rejects.toThrow('admin only');
  await expect(resetStaffPin('cg1')).rejects.toThrow('admin only');
  await expect(getAssignments('cg1')).rejects.toThrow('admin only');
  await expect(assignResident('cg1', 'r5')).rejects.toThrow('admin only');
  await expect(unassignResident('any')).rejects.toThrow('admin only');
});

test('getStaff returns all 6 staff sorted by family name', async () => {
  asAdmin();
  const staff = await getStaff();
  expect(staff).toHaveLength(6);
  const names = staff.map((s) => s.family_name);
  expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
});

test('saveStaff creates with defaults and updates by id', async () => {
  asAdmin();
  const created = await saveStaff({
    given_name: 'Iolana', family_name: 'Pahinui', email: 'iolana@halealoha.example',
    phone: '808-555-0199', role_title: 'Caregiver', hired_on: '2026-07-01', role: 'caregiver',
  });
  expect(created.id).toBeTruthy();
  expect(created.active).toBe(true);
  expect(created.care_setting_id).toBe('cs1');
  expect(all('staff')).toHaveLength(7);
  const updated = await saveStaff({ id: created.id, phone: '808-555-0200' });
  expect(updated.phone).toBe('808-555-0200');
  expect(all('staff')).toHaveLength(7);
});

test('saveStaff rejects SSN/pay fields', async () => {
  asAdmin();
  await expect(saveStaff({ given_name: 'X', family_name: 'Y', ssn: '000-00-0000' })).rejects.toThrow(/forbidden/);
  await expect(saveStaff({ id: 'cg1', pay_rate: 25 })).rejects.toThrow(/forbidden/);
});

test('getStaffDetail joins shifts, clock events, active assignments', async () => {
  asAdmin();
  const d = await getStaffDetail('cg1');
  expect(d.staff.given_name).toBe('Malia');
  expect(d.shifts.length).toBeGreaterThan(0);
  expect(d.shifts[0].starts_at >= d.shifts[d.shifts.length - 1].starts_at).toBe(true); // desc
  expect(d.clockEvents.length).toBeGreaterThan(0);
  expect(d.assignments.map((a) => a.resident.id).sort()).toEqual(['r1', 'r2', 'r3', 'r4']);
  await expect(getStaffDetail('nope')).rejects.toThrow(/no staff/);
});

test('resetStaffPin deletes the SecureStore key', async () => {
  asAdmin();
  await setPin('cg2', '2222');
  expect(await hasPin('cg2')).toBe(true);
  await resetStaffPin('cg2');
  expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith('annalog.pin.cg2');
  expect(await hasPin('cg2')).toBe(false);
});

test('assign/unassign drive caregiver scoping rows', async () => {
  asAdmin();
  const a = await assignResident('cg1', 'r5');
  expect(a.valid_to).toBeNull();
  expect(a.valid_from).toBeTruthy();
  const dupe = await assignResident('cg1', 'r5'); // idempotent
  expect(dupe.id).toBe(a.id);
  await unassignResident(a.id);
  expect(byId('caregiver_assignments', a.id).valid_to).toBeTruthy();
  expect((await getAssignments('cg1')).map((x) => x.resident.id)).not.toContain('r5');
  await expect(unassignResident('nope')).rejects.toThrow(/no assignment/);
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- adminStaff`
Expected: FAIL — `Cannot find module '../api/admin'`.

- [ ] **Step 3: Implement `api/admin.js`**

```js
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { all, byId, insert, update } from '../data/store';
import { getSession, isAdmin } from './session';
import { logAccess } from './audit';

export function guardAdmin() {
  if (!isAdmin()) throw new Error('admin only');
}

const FORBIDDEN_FIELDS = ['ssn', 'itin', 'pay_rate'];

function rejectForbidden(row) {
  const hit = FORBIDDEN_FIELDS.find((k) => k in row);
  if (hit) throw new Error(`forbidden field: ${hit}`);
}

const desc = (key) => (a, b) => b[key].localeCompare(a[key]);

// ---------- Staff ----------

export async function getStaff() {
  guardAdmin();
  return all('staff').slice()
    .sort((a, b) => a.family_name.localeCompare(b.family_name));
}

export async function saveStaff(row) {
  guardAdmin();
  rejectForbidden(row);
  if (row.id) return update('staff', row.id, row);
  return insert('staff', {
    role: 'caregiver', role_title: 'Caregiver', photo_color: '#00695C', active: true,
    email: null, phone: null, hired_on: null,
    ...row,
    id: Crypto.randomUUID(),
    care_setting_id: getSession().care_setting_id,
  });
}

export async function getStaffDetail(staffId) {
  guardAdmin();
  const staff = byId('staff', staffId);
  if (!staff) throw new Error(`no staff ${staffId}`);
  const shifts = all('shifts')
    .filter((s) => s.caregiver_id === staffId)
    .slice().sort(desc('starts_at'));
  const clockEvents = all('clock_events')
    .filter((e) => e.caregiver_id === staffId)
    .slice().sort(desc('occurred_at'));
  const assignments = all('caregiver_assignments')
    .filter((a) => a.caregiver_id === staffId && !a.valid_to)
    .map((a) => ({ ...a, resident: byId('residents', a.resident_id) }));
  return { staff, shifts, clockEvents, assignments };
}

export async function resetStaffPin(staffId) {
  guardAdmin();
  await SecureStore.deleteItemAsync(`annalog.pin.${staffId}`);
  await logAccess('write', 'staff_pin_reset', null, { staff_id: staffId });
}

// ---------- Assignments ----------

export async function getAssignments(caregiverId) {
  guardAdmin();
  return all('caregiver_assignments')
    .filter((a) => a.caregiver_id === caregiverId && !a.valid_to)
    .map((a) => ({ ...a, resident: byId('residents', a.resident_id) }));
}

export async function assignResident(caregiverId, residentId) {
  guardAdmin();
  const existing = all('caregiver_assignments')
    .find((a) => a.caregiver_id === caregiverId && a.resident_id === residentId && !a.valid_to);
  if (existing) return existing;
  await logAccess('write', 'caregiver_assignment', residentId, { caregiver_id: caregiverId });
  return insert('caregiver_assignments', {
    id: Crypto.randomUUID(), caregiver_id: caregiverId, resident_id: residentId,
    valid_from: new Date().toISOString(), valid_to: null,
  });
}

export async function unassignResident(assignmentId) {
  guardAdmin();
  const row = byId('caregiver_assignments', assignmentId);
  if (!row) throw new Error(`no assignment ${assignmentId}`);
  await logAccess('write', 'caregiver_assignment', row.resident_id, { unassigned: true });
  return update('caregiver_assignments', assignmentId, { valid_to: new Date().toISOString() });
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test -- adminStaff`
Expected: PASS (7 tests).

- [ ] **Step 5: Commit**

```bash
git add api/admin.js __tests__/adminStaff.test.js
git commit -m "feat(admin): staff CRUD, PIN reset, assignment management"
```

---

### Task 2: api/admin.js — census, occupancy, presence, pipeline, resident editing

**Files:**
- Modify: `api/admin.js` (append below the Assignments section)
- Modify (only if needed, see Step 1): `data/db/facility.js`
- Test: `__tests__/adminCensus.test.js`

**Interfaces:**
- Consumes: Task 1's `guardAdmin()`, `rejectForbidden()`, store, `logAccess`.
- Produces: `getFacilityTree()` → `[{ ...unit, rooms: [{ ...room, beds: [{ ...bed, occupancy, occupant }] }] }]`, `moveIn(residentId, bedId)`, `moveOut(residentId)`, `setPresence(residentId, status, note)`, `PIPELINE_STATUSES`, `getPipeline()` → rows with `.resident` joined, `advancePipeline(id, status)`, `toggleOutstanding(id, index)`, `saveResident(row)`, `saveFlag(residentId, flag_type, value)`, `saveDietary(row)`.

- [ ] **Step 1: Verify presence seed rows carry ids**

`setPresence` upserts via `update('presence_status', row.id, ...)`, which requires an `id` on every seeded row. Open `data/db/facility.js` and check the `PRESENCE` array. Every row must look like:

```js
{ id: 'ps-r1', resident_id: 'r1', status: 'present', effective_at: daysAgo(30), note: null },
```

If Plan 1's rows were seeded without `id`, add `id: 'ps-<residentId>'` to each of the 8 rows now (pure data change; the seed integrity test stays green).

- [ ] **Step 2: Write the failing tests**

`__tests__/adminCensus.test.js`:
```js
import { initStore, resetStore, all, byId, _setDbForTests } from '../data/store';
import { setSession, clearSession } from '../api/session';
import {
  getFacilityTree, moveIn, moveOut, setPresence,
  getPipeline, advancePipeline, toggleOutstanding,
  saveResident, saveFlag, saveDietary,
} from '../api/admin';

beforeEach(async () => {
  _setDbForTests(null);
  await initStore();
  await resetStore();
  clearSession();
});

const asAdmin = () => setSession({ caregiver: byId('staff', 'ad1'), role: 'admin', care_setting_id: 'cs1', session_id: 't-ad', location_status: 'inside' });
const asCaregiver = () => setSession({ caregiver: byId('staff', 'cg1'), role: 'caregiver', care_setting_id: 'cs1', session_id: 't-cg', location_status: 'inside' });

test('census functions are admin-only', async () => {
  asCaregiver();
  await expect(getFacilityTree()).rejects.toThrow('admin only');
  await expect(moveIn('r1', 'b101')).rejects.toThrow('admin only');
  await expect(moveOut('r1')).rejects.toThrow('admin only');
  await expect(setPresence('r1', 'away')).rejects.toThrow('admin only');
  await expect(getPipeline()).rejects.toThrow('admin only');
  await expect(advancePipeline('x', 'moving_in')).rejects.toThrow('admin only');
  await expect(toggleOutstanding('x', 0)).rejects.toThrow('admin only');
  await expect(saveResident({ given_name: 'X' })).rejects.toThrow('admin only');
  await expect(saveFlag('r1', 'dnr', 'yes')).rejects.toThrow('admin only');
  await expect(saveDietary({ resident_id: 'r1' })).rejects.toThrow('admin only');
});

test('facility tree nests units → rooms → beds with occupants', async () => {
  asAdmin();
  const tree = await getFacilityTree();
  expect(tree).toHaveLength(2);
  const beds = tree.flatMap((u) => u.rooms.flatMap((r) => r.beds));
  expect(beds).toHaveLength(8);
  expect(beds.filter((b) => b.occupant)).toHaveLength(8); // seed: everyone bedded
  expect(beds[0].occupancy.moved_out_at).toBeNull();
});

test('moveOut frees the bed; moveIn fills it and closes any prior occupancy', async () => {
  asAdmin();
  const tree = await getFacilityTree();
  const bed = tree[0].rooms[0].beds[0];
  const occupantId = bed.occupant.id;
  await moveOut(occupantId);
  await expect(moveOut(occupantId)).rejects.toThrow(/no bed/);
  const otherId = tree[1].rooms[0].beds[0].occupant.id;
  await moveIn(otherId, bed.id); // moves other resident across the facility
  const after = await getFacilityTree();
  expect(after[0].rooms[0].beds[0].occupant.id).toBe(otherId);
  expect(after[1].rooms[0].beds[0].occupant).toBeNull(); // old occupancy closed
  expect(all('occupancy').filter((o) => o.resident_id === otherId && !o.moved_out_at)).toHaveLength(1);
  expect(all('phi_access').some((a) => a.entity === 'occupancy' && a.subject_resident_id === otherId)).toBe(true);
});

test('moveIn to an occupied bed throws', async () => {
  asAdmin();
  const tree = await getFacilityTree();
  const occupiedBed = tree[0].rooms[1].beds[0];
  await expect(moveIn('r1', occupiedBed.id)).rejects.toThrow('bed occupied');
});

test('setPresence upserts one row per resident', async () => {
  asAdmin();
  const row = await setPresence('r1', 'away', 'Podiatry appointment');
  expect(row.status).toBe('away');
  expect(row.note).toBe('Podiatry appointment');
  expect(row.effective_at).toBeTruthy();
  expect(all('presence_status').filter((p) => p.resident_id === 'r1')).toHaveLength(1);
  const back = await setPresence('r1', 'present', null);
  expect(back.status).toBe('present');
});

test('pipeline advance + outstanding toggle', async () => {
  asAdmin();
  const rows = await getPipeline();
  expect(rows.length).toBeGreaterThanOrEqual(2);
  expect(rows[0].resident).toBeTruthy();
  const p = rows.find((r) => r.outstanding.length > 0);
  const before = p.outstanding[0].done;
  const toggled = await toggleOutstanding(p.id, 0);
  expect(toggled.outstanding[0].done).toBe(!before);
  const adv = await advancePipeline(p.id, 'moving_in');
  expect(adv.status).toBe('moving_in');
  await expect(advancePipeline(p.id, 'bogus')).rejects.toThrow(/bad status/);
});

test('saveResident, saveFlag, saveDietary upsert and audit', async () => {
  asAdmin();
  const updated = await saveResident({ id: 'r1', nickname: 'Ellie' });
  expect(updated.nickname).toBe('Ellie');
  const created = await saveResident({ given_name: 'Moses', family_name: 'Kaleo', dob: '1941-03-19' });
  expect(created.id).toBeTruthy();
  expect(all('residents')).toHaveLength(9);
  await expect(saveResident({ id: 'r1', ssn: 'x' })).rejects.toThrow(/forbidden/);

  const flag = await saveFlag('r1', 'dnr', 'yes');
  expect(flag.value).toBe('yes');
  const again = await saveFlag('r1', 'dnr', 'no');
  expect(again.id).toBe(flag.id); // upsert, not duplicate
  expect(all('status_flags').filter((f) => f.resident_id === 'r1' && f.flag_type === 'dnr')).toHaveLength(1);

  const diet = await saveDietary({ resident_id: 'r1', diet_type: 'diabetic', restrictions: ['no added sugar'], texture: 'regular' });
  expect(diet.diet_type).toBe('diabetic');
  expect(all('dietary_orders').filter((d) => d.resident_id === 'r1')).toHaveLength(1);

  expect(all('phi_access').some((a) => a.entity === 'resident' && a.subject_resident_id === 'r1')).toBe(true);
});
```

- [ ] **Step 3: Run tests to verify they fail**

Run: `npm test -- adminCensus`
Expected: FAIL — `getFacilityTree is not a function` (module exists, exports don't).

- [ ] **Step 4: Append the implementation to `api/admin.js`**

```js
// ---------- Census & occupancy ----------

export async function getFacilityTree() {
  guardAdmin();
  return all('units').map((u) => ({
    ...u,
    rooms: all('rooms').filter((r) => r.unit_id === u.id).map((r) => ({
      ...r,
      beds: all('beds').filter((b) => b.room_id === r.id).map((b) => {
        const occ = all('occupancy').find((o) => o.bed_id === b.id && !o.moved_out_at) ?? null;
        return { ...b, occupancy: occ, occupant: occ ? byId('residents', occ.resident_id) : null };
      }),
    })),
  }));
}

export async function moveIn(residentId, bedId) {
  guardAdmin();
  if (all('occupancy').some((o) => o.bed_id === bedId && !o.moved_out_at)) {
    throw new Error('bed occupied');
  }
  const now = new Date().toISOString();
  const open = all('occupancy').find((o) => o.resident_id === residentId && !o.moved_out_at);
  if (open) await update('occupancy', open.id, { moved_out_at: now });
  await logAccess('write', 'occupancy', residentId, { moved_in: bedId });
  return insert('occupancy', {
    id: Crypto.randomUUID(), resident_id: residentId, bed_id: bedId,
    moved_in_at: now, moved_out_at: null,
  });
}

export async function moveOut(residentId) {
  guardAdmin();
  const open = all('occupancy').find((o) => o.resident_id === residentId && !o.moved_out_at);
  if (!open) throw new Error('resident has no bed');
  await logAccess('write', 'occupancy', residentId, { moved_out: open.bed_id });
  return update('occupancy', open.id, { moved_out_at: new Date().toISOString() });
}

export async function setPresence(residentId, status, note = null) {
  guardAdmin();
  await logAccess('write', 'presence_status', residentId, { status });
  const patch = { status, effective_at: new Date().toISOString(), note };
  const row = all('presence_status').find((p) => p.resident_id === residentId);
  if (row) return update('presence_status', row.id, patch);
  return insert('presence_status', { id: Crypto.randomUUID(), resident_id: residentId, ...patch });
}

// ---------- Admissions pipeline ----------

export const PIPELINE_STATUSES = ['prospective', 'moving_in', 'moved_in', 'cancelled'];

export async function getPipeline() {
  guardAdmin();
  return all('admissions_pipeline')
    .map((p) => ({ ...p, resident: byId('residents', p.resident_id) }))
    .sort((a, b) => (a.move_in_date ?? '').localeCompare(b.move_in_date ?? ''));
}

export async function advancePipeline(id, status) {
  guardAdmin();
  if (!PIPELINE_STATUSES.includes(status)) throw new Error(`bad status ${status}`);
  return update('admissions_pipeline', id, { status });
}

export async function toggleOutstanding(id, index) {
  guardAdmin();
  const row = byId('admissions_pipeline', id);
  if (!row) throw new Error(`no pipeline row ${id}`);
  const outstanding = row.outstanding.map((item, i) => (i === index ? { ...item, done: !item.done } : item));
  return update('admissions_pipeline', id, { outstanding });
}

// ---------- Resident editing ----------

export async function saveResident(row) {
  guardAdmin();
  rejectForbidden(row);
  if (row.id) {
    await logAccess('write', 'resident', row.id);
    return update('residents', row.id, row);
  }
  const created = await insert('residents', {
    nickname: null, dob: null, sex: null, gender: null, email: null, phone: null,
    mailing_address: { line1: '', city: '', state: 'HI', postal_code: '' },
    photo_color: '#00695C',
    ...row,
    id: Crypto.randomUUID(),
    care_setting_id: getSession().care_setting_id,
  });
  await logAccess('write', 'resident', created.id, { created: true });
  return created;
}

export async function saveFlag(residentId, flag_type, value) {
  guardAdmin();
  await logAccess('write', 'status_flag', residentId, { flag_type });
  const row = all('status_flags').find((f) => f.resident_id === residentId && f.flag_type === flag_type);
  if (row) return update('status_flags', row.id, { value });
  return insert('status_flags', { id: Crypto.randomUUID(), resident_id: residentId, flag_type, value });
}

export async function saveDietary(row) {
  guardAdmin();
  await logAccess('write', 'dietary_order', row.resident_id);
  const existing = all('dietary_orders').find((d) => d.resident_id === row.resident_id);
  if (existing) return update('dietary_orders', existing.id, row);
  return insert('dietary_orders', {
    id: Crypto.randomUUID(), status: 'active', restrictions: [], texture: 'regular', ...row,
  });
}
```

- [ ] **Step 5: Run tests to verify they pass**

Run: `npm test -- adminCensus adminStaff seed`
Expected: PASS (census suite green; staff + seed suites still green).

- [ ] **Step 6: Commit**

```bash
git add api/admin.js data/db/facility.js __tests__/adminCensus.test.js
git commit -m "feat(admin): census tree, occupancy moves, presence, pipeline, resident editing"
```

---

### Task 3: api/admin.js — work orders, geofence, settings, dashboard stats

**Files:**
- Modify: `api/admin.js` (append; add `getDueMeds` import at top)
- Test: `__tests__/adminOps.test.js`

**Interfaces:**
- Consumes: Tasks 1–2 helpers; `api/meds.js` → `getDueMeds()` (Plan 2, contract shape `[{ order, resident, dueTime, overdue }]`).
- Produces: `getWorkOrders({ status? })` → rows with `.asset`, `.assignees` (staff joined), `.notes`; `saveWorkOrder(row)`, `assignWorkOrder(workOrderId, staffId, role)`, `addMaintenanceNote(workOrderId, body)`, `getGeofence()`, `updateGeofenceRadius(radius_m)`, `getSettings()`, `updateSettings(patch)`, `getDashboardStats()` → `{ onShift: [{ staff, clockedIn, locationStatus }], census: { occupied, capacity }, overdueMeds, unackedEscalations, incidentsOpen, workOrdersOpen, pipelineToday }`.

- [ ] **Step 1: Write the failing tests**

`__tests__/adminOps.test.js`:
```js
import { initStore, resetStore, all, byId, insert, _setDbForTests } from '../data/store';
import { setSession, clearSession } from '../api/session';
import {
  getWorkOrders, saveWorkOrder, assignWorkOrder, addMaintenanceNote,
  getGeofence, updateGeofenceRadius, getSettings, updateSettings,
  getDashboardStats,
} from '../api/admin';

beforeEach(async () => {
  _setDbForTests(null);
  await initStore();
  await resetStore();
  clearSession();
});

const asAdmin = () => setSession({ caregiver: byId('staff', 'ad1'), role: 'admin', care_setting_id: 'cs1', session_id: 't-ad', location_status: 'inside' });
const asCaregiver = () => setSession({ caregiver: byId('staff', 'cg1'), role: 'caregiver', care_setting_id: 'cs1', session_id: 't-cg', location_status: 'inside' });

test('ops functions are admin-only', async () => {
  asCaregiver();
  await expect(getWorkOrders()).rejects.toThrow('admin only');
  await expect(saveWorkOrder({ title: 'x' })).rejects.toThrow('admin only');
  await expect(assignWorkOrder('w', 's', 'assignee')).rejects.toThrow('admin only');
  await expect(addMaintenanceNote('w', 'note')).rejects.toThrow('admin only');
  await expect(getGeofence()).rejects.toThrow('admin only');
  await expect(updateGeofenceRadius(200)).rejects.toThrow('admin only');
  await expect(getSettings()).rejects.toThrow('admin only');
  await expect(updateSettings({})).rejects.toThrow('admin only');
  await expect(getDashboardStats()).rejects.toThrow('admin only');
});

test('getWorkOrders joins assets, assignees, notes and filters by status', async () => {
  asAdmin();
  const allOrders = await getWorkOrders();
  expect(allOrders).toHaveLength(3); // seed: open, in_progress, done
  const inProgress = await getWorkOrders({ status: 'in_progress' });
  expect(inProgress).toHaveLength(1);
  expect(inProgress[0].assignees[0].staff.id).toBe('cg4');
  expect(inProgress[0].notes.length).toBeGreaterThanOrEqual(2);
  expect(inProgress[0].asset).toBeTruthy();
});

test('saveWorkOrder creates with defaults and stamps closed_at on done', async () => {
  asAdmin();
  const created = await saveWorkOrder({ title: 'Replace lanai screen', description: 'Torn corner', priority: 'low' });
  expect(created.status).toBe('open');
  expect(created.opened_by).toBe('ad1');
  expect(created.opened_at).toBeTruthy();
  expect(created.closed_at).toBeNull();
  const started = await saveWorkOrder({ id: created.id, status: 'in_progress' });
  expect(started.closed_at).toBeNull();
  const done = await saveWorkOrder({ id: created.id, status: 'done' });
  expect(done.closed_at).toBeTruthy();
});

test('assignWorkOrder adds a row; addMaintenanceNote appends (no edit API exists)', async () => {
  asAdmin();
  const [order] = await getWorkOrders({ status: 'open' });
  await assignWorkOrder(order.id, 'cg2', 'lead');
  const note = await addMaintenanceNote(order.id, 'Ordered replacement bracket.');
  expect(note.author_id).toBe('ad1');
  const [after] = await getWorkOrders({ status: 'open' });
  expect(after.assignees.some((a) => a.staff.id === 'cg2' && a.role === 'lead')).toBe(true);
  expect(after.notes.map((n) => n.body)).toContain('Ordered replacement bracket.');
});

test('geofence read + radius update', async () => {
  asAdmin();
  const fence = await getGeofence();
  expect(fence.definition.radius_m).toBe(150);
  const updated = await updateGeofenceRadius(225);
  expect(updated.definition.radius_m).toBe(225);
  expect(updated.definition.center.lat).toBeCloseTo(19.7297);
});

test('settings read + patch', async () => {
  asAdmin();
  expect((await getSettings()).session_timeout_min).toBe(15);
  await updateSettings({ session_timeout_min: 30 });
  expect((await getSettings()).session_timeout_min).toBe(30);
});

test('dashboard stats match the store', async () => {
  asAdmin();
  const nowMs = Date.now();
  // Deterministic on-shift row regardless of wall-clock time:
  await insert('shifts', {
    id: 'sh-now', caregiver_id: 'cg3',
    starts_at: new Date(nowMs - 3600e3).toISOString(),
    ends_at: new Date(nowMs + 3600e3).toISOString(),
    role_title: 'Caregiver', status: 'started',
  });
  await insert('clock_events', {
    id: 'ce-now', occurred_at: new Date(nowMs - 1700e3).toISOString(),
    caregiver_id: 'cg3', event_type: 'in', source: 'app', shift_id: 'sh-now',
    lat: 19.7297, lng: -155.09, accuracy_m: 8, geofence_status: 'inside',
  });
  await insert('app_sessions', {
    id: 'as-now', caregiver_id: 'cg3',
    started_at: new Date(nowMs - 1800e3).toISOString(), ended_at: null,
    location_status: 'outside_override',
  });
  const stats = await getDashboardStats();
  expect(stats.census).toEqual({ occupied: 8, capacity: 10 });
  expect(stats.workOrdersOpen).toBe(2);
  expect(stats.incidentsOpen).toBeGreaterThanOrEqual(1);
  expect(stats.unackedEscalations).toBeGreaterThanOrEqual(1);
  expect(typeof stats.overdueMeds).toBe('number');
  expect(stats.pipelineToday).toBe(
    all('admissions_pipeline').filter((p) => !['moved_in', 'cancelled'].includes(p.status)).length,
  );
  const cg3 = stats.onShift.find((r) => r.staff.id === 'cg3');
  expect(cg3).toBeTruthy();
  expect(cg3.clockedIn).toBe(true);
  expect(cg3.locationStatus).toBe('outside_override');
  stats.onShift.forEach((row) => {
    expect(row.staff.id).toBeTruthy();
    expect(typeof row.clockedIn).toBe('boolean');
    expect(['inside', 'outside', 'outside_override', 'unverified']).toContain(row.locationStatus);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- adminOps`
Expected: FAIL — `getWorkOrders is not a function`.

- [ ] **Step 3: Append the implementation to `api/admin.js`**

Add to the imports at the top of the file:

```js
import { getDueMeds } from './meds';
```

Append at the bottom:

```js
// ---------- Work orders ----------

export async function getWorkOrders({ status } = {}) {
  guardAdmin();
  return all('work_orders')
    .filter((w) => !status || w.status === status)
    .map((w) => ({
      ...w,
      asset: w.asset_id ? byId('assets', w.asset_id) : null,
      assignees: all('work_order_assignees')
        .filter((a) => a.work_order_id === w.id)
        .map((a) => ({ ...a, staff: byId('staff', a.staff_id) })),
      notes: all('maintenance_notes')
        .filter((n) => n.work_order_id === w.id)
        .slice().sort((a, b) => a.created_at.localeCompare(b.created_at)),
    }))
    .sort(desc('opened_at'));
}

export async function saveWorkOrder(row) {
  guardAdmin();
  if (row.id) {
    const patch = { ...row };
    if (row.status === 'done' && !row.closed_at) patch.closed_at = new Date().toISOString();
    return update('work_orders', row.id, patch);
  }
  return insert('work_orders', {
    asset_id: null, description: '', priority: 'normal', status: 'open',
    ...row,
    id: Crypto.randomUUID(),
    opened_by: getSession().caregiver.id,
    opened_at: new Date().toISOString(),
    closed_at: null,
  });
}

export async function assignWorkOrder(workOrderId, staffId, role = 'assignee') {
  guardAdmin();
  return insert('work_order_assignees', {
    id: Crypto.randomUUID(), work_order_id: workOrderId, staff_id: staffId, role,
  });
}

export async function addMaintenanceNote(workOrderId, body) {
  guardAdmin();
  return insert('maintenance_notes', {
    id: Crypto.randomUUID(), work_order_id: workOrderId,
    author_id: getSession().caregiver.id, body,
    created_at: new Date().toISOString(),
  });
}

// ---------- Geofence & settings ----------

export async function getGeofence() {
  guardAdmin();
  const fence = all('geofences').find((g) => g.kind === 'exterior');
  if (!fence) throw new Error('no exterior geofence');
  return fence;
}

export async function updateGeofenceRadius(radius_m) {
  guardAdmin();
  const fence = await getGeofence();
  return update('geofences', fence.id, { definition: { ...fence.definition, radius_m } });
}

export async function getSettings() {
  guardAdmin();
  return byId('app_settings', 'settings');
}

export async function updateSettings(patch) {
  guardAdmin();
  return update('app_settings', 'settings', patch);
}

// ---------- Dashboard ----------

export async function getDashboardStats() {
  guardAdmin();
  const now = new Date().toISOString();
  const seen = new Set();
  const onShift = all('shifts')
    .filter((s) => s.starts_at <= now && s.ends_at > now && !['cancelled', 'no_show'].includes(s.status))
    .filter((s) => (seen.has(s.caregiver_id) ? false : seen.add(s.caregiver_id)))
    .map((s) => {
      const lastClock = all('clock_events')
        .filter((e) => e.caregiver_id === s.caregiver_id)
        .slice().sort(desc('occurred_at'))[0] ?? null;
      const openSession = all('app_sessions')
        .filter((x) => x.caregiver_id === s.caregiver_id && !x.ended_at)
        .slice().sort(desc('started_at'))[0] ?? null;
      return {
        staff: byId('staff', s.caregiver_id),
        clockedIn: !!lastClock && lastClock.event_type === 'in',
        locationStatus: openSession ? openSession.location_status : 'unverified',
      };
    });
  const setting = byId('care_settings', getSession().care_setting_id);
  const due = await getDueMeds(); // admin session → facility-wide
  const escalationIds = new Set(
    all('messages').filter((m) => m.type === 'escalation' && !m.deleted_at).map((m) => m.id),
  );
  return {
    onShift,
    census: {
      occupied: all('occupancy').filter((o) => !o.moved_out_at).length,
      capacity: setting ? setting.capacity : all('beds').length,
    },
    overdueMeds: due.filter((d) => d.overdue).length,
    unackedEscalations: all('message_recipients')
      .filter((r) => escalationIds.has(r.message_id) && !r.acknowledged_at).length,
    incidentsOpen: all('incident_reports').filter((i) => i.status !== 'closed').length,
    workOrdersOpen: all('work_orders').filter((w) => w.status !== 'done').length,
    pipelineToday: all('admissions_pipeline')
      .filter((p) => !['moved_in', 'cancelled'].includes(p.status)).length,
  };
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test -- adminOps`
Expected: PASS (7 tests).

- [ ] **Step 5: Run the full suite**

Run: `npm test`
Expected: ALL PASS (Plans 1–2 suites untouched).

- [ ] **Step 6: Commit**

```bash
git add api/admin.js __tests__/adminOps.test.js
git commit -m "feat(admin): work orders, geofence, settings, dashboard stats"
```

---

### Task 4: api/reports.js — six report builders + text export

**Files:**
- Create: `api/reports.js`
- Test: `__tests__/reports.test.js`

**Interfaces:**
- Consumes: store; `api/vitals.js` → `VITAL_TYPES`, `isAbnormal(code, value)` (Plan 2); `data/dates.js` → `daysAgo`, `atTime` (tests only).
- Produces (all admin-only, all take/return per contract):
  - `emarExceptions({ from, to })` → one array, desc by `at`, of `{ kind: 'refused'|'held'|'missed', at (ISO), admin (row or null for missed), resident, order }`. Missed = a scheduled time (order `props.schedule.times`) more than 2 h in the past with no administration recorded within ±2 h.
  - `vitalsOutOfRange({ from, to })` → `[{ obs, resident, type }]` desc, abnormality decided by Plan 2's `isAbnormal`.
  - `ADL_KINDS` and `adlCompletion({ from, to })` → `[{ resident, days: [{ day, counts, total }], total }]` sorted by family name.
  - `attendance({ from, to })` → `{ scheduled, clocked, rows: [{ shift, staff, clockIn, clockOut }], noShows, offFence: [{ event, staff }], overrides: [{ session, staff }], unverified: [{ session, staff }] }`.
  - `familyActivity({ from, to })` → `[{ update, resident, author }]` desc.
  - `exportText(report)` where `report = { title, from, to, sections: [{ heading, rows: [string] }] }` → plain-text block for `Share.share`.
- `from`/`to` are full ISO datetime strings everywhere.

- [ ] **Step 1: Write the failing tests**

`__tests__/reports.test.js`:
```js
import { initStore, resetStore, byId, insert, _setDbForTests } from '../data/store';
import { setSession, clearSession } from '../api/session';
import { isAbnormal } from '../api/vitals';
import { daysAgo, atTime } from '../data/dates';
import {
  emarExceptions, vitalsOutOfRange, adlCompletion,
  attendance, familyActivity, exportText,
} from '../api/reports';

beforeEach(async () => {
  _setDbForTests(null);
  await initStore();
  await resetStore();
  clearSession();
});

const asAdmin = () => setSession({ caregiver: byId('staff', 'ad1'), role: 'admin', care_setting_id: 'cs1', session_id: 't-ad', location_status: 'inside' });
const asCaregiver = () => setSession({ caregiver: byId('staff', 'cg1'), role: 'caregiver', care_setting_id: 'cs1', session_id: 't-cg', location_status: 'inside' });

const hoursAgo = (h) => new Date(Date.now() - h * 3600e3).toISOString();
const range7 = () => ({ from: hoursAgo(7 * 24), to: new Date().toISOString() });

test('all report functions are admin-only', async () => {
  asCaregiver();
  const r = range7();
  await expect(emarExceptions(r)).rejects.toThrow('admin only');
  await expect(vitalsOutOfRange(r)).rejects.toThrow('admin only');
  await expect(adlCompletion(r)).rejects.toThrow('admin only');
  await expect(attendance(r)).rejects.toThrow('admin only');
  await expect(familyActivity(r)).rejects.toThrow('admin only');
  await expect(exportText({ title: 'x', from: r.from, to: r.to, sections: [] })).rejects.toThrow('admin only');
});

test('emarExceptions returns refused/held rows and computes missed doses', async () => {
  asAdmin();
  // An order with zero administrations → every scheduled slot yesterday/day-before is missed.
  await insert('med_orders', {
    id: 'm-test', resident_id: 'r1', code_system: 'rxnorm', code: '99999',
    display: 'Testomycin 5 mg tab', dose: '5 mg', route: 'PO', frequency: 'BID',
    prn: false, status: 'active', prescriber_id: 'pr1',
    started_on: daysAgo(3), ended_on: null,
    props: { schedule: { times: ['08:00', '20:00'] } },
  });
  // A known refused administration inside the window.
  await insert('medication_administrations', {
    id: 'ma-test-refused', administered_at: atTime(daysAgo(1), '12:00'),
    resident_id: 'r1', med_order_id: 'm1', status: 'refused',
    dose_given: null, administered_by: 'cg1', note: 'Resident declined',
  });
  const from = atTime(daysAgo(2), '00:00');
  const to = atTime(daysAgo(1), '23:59');
  const rows = await emarExceptions({ from, to });

  const refused = rows.find((r) => r.admin && r.admin.id === 'ma-test-refused');
  expect(refused.kind).toBe('refused');
  expect(refused.resident.id).toBe('r1');
  expect(refused.order.id).toBe('m1');

  const missed = rows.filter((r) => r.kind === 'missed' && r.order.id === 'm-test');
  expect(missed).toHaveLength(4); // 2 days × 2 scheduled times
  expect(missed.every((r) => r.admin === null)).toBe(true);

  // Sorted desc by `at`:
  expect(rows[0].at >= rows[rows.length - 1].at).toBe(true);
});

test('emarExceptions never marks PRN or missed-before-start orders', async () => {
  asAdmin();
  await insert('med_orders', {
    id: 'm-prn-test', resident_id: 'r2', code_system: 'rxnorm', code: '99998',
    display: 'Reliefol PRN', dose: '325 mg', route: 'PO', frequency: 'PRN',
    prn: true, status: 'active', prescriber_id: 'pr1',
    started_on: daysAgo(30), ended_on: null,
    props: { schedule: { times: ['08:00'] } },
  });
  const rows = await emarExceptions({ from: atTime(daysAgo(2), '00:00'), to: atTime(daysAgo(1), '23:59') });
  expect(rows.some((r) => r.order.id === 'm-prn-test')).toBe(false);
});

test('vitalsOutOfRange flags exactly what isAbnormal flags', async () => {
  asAdmin();
  const rows = await vitalsOutOfRange(range7());
  expect(rows.some((r) => r.obs.id === 'vo-abn-1')).toBe(true); // seed SpO2 88%
  expect(rows.some((r) => r.obs.id === 'vo-abn-2')).toBe(true); // seed glucose 214
  rows.forEach((r) => {
    expect(isAbnormal(r.obs.code, r.obs.value_numeric)).toBe(true);
    expect(r.resident).toBeTruthy();
  });
  const spo2 = rows.find((r) => r.obs.id === 'vo-abn-1');
  expect(spo2.type.code).toBe('2708-6');
});

test('adlCompletion buckets counts per resident per day', async () => {
  asAdmin();
  await insert('adl_events', {
    id: 'adl-test-1', occurred_at: hoursAgo(20), resident_id: 'r1',
    kind: 'shower', props: {}, recorded_by: 'cg1',
  });
  const rows = await adlCompletion(range7());
  const r1 = rows.find((r) => r.resident.id === 'r1');
  expect(r1.total).toBeGreaterThan(0);
  const day = r1.days.find((d) => d.day === hoursAgo(20).slice(0, 10));
  expect(day.counts.shower).toBeGreaterThanOrEqual(1);
  expect(day.total).toBe(Object.values(day.counts).reduce((s, n) => s + n, 0));
});

test('attendance: scheduled vs clocked, no-shows, off-fence, overrides, unverified', async () => {
  asAdmin();
  await insert('app_sessions', { id: 'as-ovr', caregiver_id: 'cg1', started_at: hoursAgo(30), ended_at: hoursAgo(22), location_status: 'outside_override' });
  await insert('app_sessions', { id: 'as-unv', caregiver_id: 'cg3', started_at: hoursAgo(28), ended_at: null, location_status: 'unverified' });
  const rep = await attendance(range7());
  expect(rep.scheduled).toBeGreaterThan(0);
  expect(rep.clocked).toBeGreaterThan(0);
  expect(rep.noShows.some((r) => r.shift.status === 'no_show')).toBe(true); // seed no-show (cg2)
  expect(rep.offFence.some((r) => r.event.geofence_status === 'outside')).toBe(true); // seed outside clock-in
  expect(rep.overrides.map((r) => r.session.id)).toContain('as-ovr');
  expect(rep.unverified.map((r) => r.session.id)).toContain('as-unv');
  const clockedRow = rep.rows.find((r) => r.clockIn);
  expect(clockedRow.staff.id).toBe(clockedRow.shift.caregiver_id);
});

test('familyActivity joins resident and author, desc', async () => {
  asAdmin();
  await insert('family_updates', {
    id: 'fu-test', resident_id: 'r3', author_id: 'cg2',
    body: 'Enjoyed ukulele hour on the lanai.', occurred_at: hoursAgo(5),
    visibility: 'family', props: {},
  });
  const rows = await familyActivity(range7());
  const mine = rows.find((r) => r.update.id === 'fu-test');
  expect(mine.resident.id).toBe('r3');
  expect(mine.author.id).toBe('cg2');
  expect(rows[0].update.occurred_at >= rows[rows.length - 1].update.occurred_at).toBe(true);
});

test('exportText renders a readable block', async () => {
  asAdmin();
  const text = await exportText({
    title: 'eMAR exceptions',
    from: '2026-06-30T00:00:00.000Z',
    to: '2026-07-07T23:59:59.000Z',
    sections: [
      { heading: 'Refused', rows: ['Jul 1 08:00 — Eleanor Watanabe — Metformin 500 mg'] },
      { heading: 'Missed', rows: [] },
    ],
  });
  expect(text).toContain('EMAR EXCEPTIONS');
  expect(text).toContain('Range: 2026-06-30 to 2026-07-07');
  expect(text).toContain('== Refused (1) ==');
  expect(text).toContain('- Jul 1 08:00 — Eleanor Watanabe — Metformin 500 mg');
  expect(text).toContain('== Missed (0) ==');
  expect(text).toContain('(none)');
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- reports`
Expected: FAIL — `Cannot find module '../api/reports'`.

- [ ] **Step 3: Implement `api/reports.js`**

```js
import { all, byId } from '../data/store';
import { isAdmin } from './session';
import { VITAL_TYPES, isAbnormal } from './vitals';

function guard() {
  if (!isAdmin()) throw new Error('admin only');
}

const TWO_HOURS_MS = 2 * 60 * 60 * 1000;

const inRange = (iso, from, to) => iso >= from && iso <= to;
const desc = (pick) => (a, b) => pick(b).localeCompare(pick(a));

// Local calendar days covered by [fromISO, toISO], as 'YYYY-MM-DD' strings.
function* daysBetween(fromISO, toISO) {
  const d = new Date(fromISO);
  d.setHours(0, 0, 0, 0);
  const end = new Date(toISO);
  const pad = (n) => String(n).padStart(2, '0');
  while (d <= end) {
    yield `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    d.setDate(d.getDate() + 1);
  }
}

export async function emarExceptions({ from, to }) {
  guard();
  const rows = [];
  for (const a of all('medication_administrations')) {
    if (a.status === 'given' || !inRange(a.administered_at, from, to)) continue;
    rows.push({
      kind: a.status, // 'refused' | 'held'
      at: a.administered_at,
      admin: a,
      resident: byId('residents', a.resident_id),
      order: byId('med_orders', a.med_order_id),
    });
  }
  const nowMs = Date.now();
  const admins = all('medication_administrations');
  for (const order of all('med_orders')) {
    if (order.prn || order.status !== 'active') continue;
    const times = (order.props && order.props.schedule && order.props.schedule.times) || [];
    for (const day of daysBetween(from, to)) {
      if (order.started_on && day < order.started_on) continue;
      if (order.ended_on && day > order.ended_on) continue;
      for (const t of times) {
        const sched = new Date(`${day}T${t}:00`);
        const schedISO = sched.toISOString();
        if (!inRange(schedISO, from, to)) continue;
        if (nowMs - sched.getTime() < TWO_HOURS_MS) continue; // not missed yet
        const covered = admins.some((a) => a.med_order_id === order.id
          && Math.abs(new Date(a.administered_at).getTime() - sched.getTime()) <= TWO_HOURS_MS);
        if (!covered) {
          rows.push({
            kind: 'missed', at: schedISO, admin: null,
            resident: byId('residents', order.resident_id), order,
          });
        }
      }
    }
  }
  return rows.sort(desc((r) => r.at));
}

export async function vitalsOutOfRange({ from, to }) {
  guard();
  return all('vitals_observations')
    .filter((o) => inRange(o.observed_at, from, to) && isAbnormal(o.code, o.value_numeric))
    .map((o) => ({
      obs: o,
      resident: byId('residents', o.resident_id),
      type: VITAL_TYPES.find((t) => t.code === o.code) ?? null,
    }))
    .sort(desc((r) => r.obs.observed_at));
}

export const ADL_KINDS = ['toileting', 'shower', 'feeding', 'mobility', 'other'];

export async function adlCompletion({ from, to }) {
  guard();
  const events = all('adl_events').filter((e) => inRange(e.occurred_at, from, to));
  return all('residents').map((resident) => {
    const byDay = new Map();
    for (const e of events) {
      if (e.resident_id !== resident.id) continue;
      const day = e.occurred_at.slice(0, 10);
      if (!byDay.has(day)) byDay.set(day, Object.fromEntries(ADL_KINDS.map((k) => [k, 0])));
      const counts = byDay.get(day);
      counts[e.kind] = (counts[e.kind] ?? 0) + 1;
    }
    const days = [...byDay.entries()]
      .map(([day, counts]) => ({
        day, counts, total: Object.values(counts).reduce((s, n) => s + n, 0),
      }))
      .sort((a, b) => b.day.localeCompare(a.day));
    return { resident, days, total: days.reduce((s, d) => s + d.total, 0) };
  }).sort((a, b) => a.resident.family_name.localeCompare(b.resident.family_name));
}

export async function attendance({ from, to }) {
  guard();
  const shifts = all('shifts').filter((s) => inRange(s.starts_at, from, to));
  const events = all('clock_events');
  const rows = shifts.map((shift) => ({
    shift,
    staff: byId('staff', shift.caregiver_id),
    clockIn: events.find((e) => e.shift_id === shift.id && e.event_type === 'in') ?? null,
    clockOut: events.find((e) => e.shift_id === shift.id && e.event_type === 'out') ?? null,
  })).sort(desc((r) => r.shift.starts_at));
  const sessions = all('app_sessions').filter((s) => inRange(s.started_at, from, to));
  const withStaff = (list, key, idKey) => list.map((x) => ({ [key]: x, staff: byId('staff', x[idKey]) }));
  return {
    scheduled: shifts.filter((s) => s.status !== 'cancelled').length,
    clocked: rows.filter((r) => r.clockIn).length,
    rows,
    noShows: rows.filter((r) => r.shift.status === 'no_show'),
    offFence: withStaff(
      events.filter((e) => inRange(e.occurred_at, from, to) && e.geofence_status === 'outside'),
      'event', 'caregiver_id',
    ),
    overrides: withStaff(sessions.filter((s) => s.location_status === 'outside_override'), 'session', 'caregiver_id'),
    unverified: withStaff(sessions.filter((s) => s.location_status === 'unverified'), 'session', 'caregiver_id'),
  };
}

export async function familyActivity({ from, to }) {
  guard();
  return all('family_updates')
    .filter((u) => inRange(u.occurred_at, from, to))
    .map((u) => ({
      update: u,
      resident: byId('residents', u.resident_id),
      author: byId('staff', u.author_id),
    }))
    .sort(desc((r) => r.update.occurred_at));
}

export async function exportText(report) {
  guard();
  const lines = [
    report.title.toUpperCase(),
    `Range: ${report.from.slice(0, 10)} to ${report.to.slice(0, 10)}`,
    `Generated: ${new Date().toISOString()}`,
    '',
  ];
  for (const section of report.sections) {
    lines.push(`== ${section.heading} (${section.rows.length}) ==`);
    if (section.rows.length === 0) lines.push('(none)');
    for (const row of section.rows) lines.push(`- ${row}`);
    lines.push('');
  }
  return lines.join('\n');
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test -- reports`
Expected: PASS (8 tests).

- [ ] **Step 5: Commit**

```bash
git add api/reports.js __tests__/reports.test.js
git commit -m "feat(reports): emar exceptions, vitals, adl, attendance, family activity, text export"
```

---

### Task 5: Dashboard tab — stat tiles + on-shift board

**Files:**
- Create: `screens/admin/stackOptions.js`, `components/format.js`, `screens/admin/DashboardScreen.js`, `screens/admin/DashboardStack.js`
- Test: `__tests__/adminDashboardScreen.test.js`

**Interfaces:**
- Consumes: `getDashboardStats` (Task 3), `components/ui`, `hooks/useApi`.
- Produces: `adminStackOptions` (header style shared by every admin stack, Tasks 6–11), `components/format.js` → `dayLabel(iso)`, `timeLabel(iso)`, `dateTimeLabel(iso)` (used by Tasks 6–11), `DashboardStack` default export (wired into App.js in Task 12). Dashboard tiles deep-link with `navigation.navigate(tabName, { screen })`.

- [ ] **Step 1: Write shared helpers**

`screens/admin/stackOptions.js`:
```js
import { colors } from '../../theme';

export const adminStackOptions = {
  headerStyle: { backgroundColor: colors.primary },
  headerTintColor: '#fff',
  headerTitleStyle: { fontWeight: '700' },
};
```

`components/format.js` (lives in `components/` so screens can import it under the "screens import only from api/, components/, hooks/, contexts/" rule):
```js
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const pad = (n) => String(n).padStart(2, '0');

export function dayLabel(iso) {
  const d = new Date(iso);
  return `${MONTHS[d.getMonth()]} ${d.getDate()}`;
}

export function timeLabel(iso) {
  const d = new Date(iso);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function dateTimeLabel(iso) {
  return `${dayLabel(iso)} · ${timeLabel(iso)}`;
}
```

- [ ] **Step 2: Write the failing screen test**

`__tests__/adminDashboardScreen.test.js`:
```js
import { render } from '@testing-library/react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { initStore, resetStore, byId, _setDbForTests } from '../data/store';
import { setSession, clearSession } from '../api/session';
import DashboardScreen from '../screens/admin/DashboardScreen';

const Stack = createNativeStackNavigator();
const wrap = (Component) => (
  <NavigationContainer>
    <Stack.Navigator>
      <Stack.Screen name="Test" component={Component} />
    </Stack.Navigator>
  </NavigationContainer>
);

beforeEach(async () => {
  _setDbForTests(null);
  await initStore();
  await resetStore();
  clearSession();
  setSession({ caregiver: byId('staff', 'ad1'), role: 'admin', care_setting_id: 'cs1', session_id: 't-dash', location_status: 'inside' });
});

test('dashboard renders stat tiles and the on-shift board', async () => {
  const { findByText, getByText } = render(wrap(DashboardScreen));
  await findByText('Census');
  getByText('8/10');
  getByText('Overdue meds');
  getByText('Unacked escalations');
  getByText('Incidents to review');
  getByText('Open work orders');
  getByText('Pipeline');
  getByText('On shift now');
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npm test -- adminDashboardScreen`
Expected: FAIL — `Cannot find module '../screens/admin/DashboardScreen'`.

- [ ] **Step 4: Implement `screens/admin/DashboardScreen.js`**

```js
import { useCallback, useState } from 'react';
import { ScrollView, View, Text, Pressable, RefreshControl, StyleSheet } from 'react-native';
import { Screen, LoadingView, ErrorView, SectionCard, Chip, Avatar } from '../../components/ui';
import { useApi } from '../../hooks/useApi';
import { getDashboardStats } from '../../api/admin';
import { colors, spacing, radius, type } from '../../theme';

const LOCATION_TONES = { inside: 'success', outside: 'warning', outside_override: 'warning', unverified: 'default' };
const LOCATION_LABELS = { inside: 'On-site', outside: 'Off-site', outside_override: 'Override', unverified: 'Unverified' };

export default function DashboardScreen({ navigation }) {
  const { data, loading, error, reload } = useApi(getDashboardStats, []);
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  }, [reload]);

  if (loading && !refreshing) return <LoadingView />;
  if (error) return <ErrorView message={error} onRetry={reload} />;

  const tiles = [
    { key: 'census', label: 'Census', value: `${data.census.occupied}/${data.census.capacity}`, to: ['Census'] },
    { key: 'meds', label: 'Overdue meds', value: data.overdueMeds, alert: data.overdueMeds > 0, to: ['Reports', { screen: 'EmarExceptions' }] },
    { key: 'esc', label: 'Unacked escalations', value: data.unackedEscalations, alert: data.unackedEscalations > 0, to: ['Staff'] },
    { key: 'inc', label: 'Incidents to review', value: data.incidentsOpen, alert: data.incidentsOpen > 0, to: ['Reports', { screen: 'IncidentQueue' }] },
    { key: 'wo', label: 'Open work orders', value: data.workOrdersOpen, to: ['More', { screen: 'WorkOrders' }] },
    { key: 'pipe', label: 'Pipeline', value: data.pipelineToday, to: ['Census', { screen: 'Pipeline' }] },
  ];

  return (
    <Screen>
      <ScrollView
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        contentContainerStyle={styles.content}
      >
        <View style={styles.grid}>
          {tiles.map((t) => (
            <Pressable key={t.key} style={styles.tile} onPress={() => navigation.navigate(...t.to)}>
              <Text style={[styles.tileValue, t.alert && styles.tileAlert]}>{String(t.value)}</Text>
              <Text style={styles.tileLabel}>{t.label}</Text>
            </Pressable>
          ))}
        </View>
        <SectionCard title="On shift now">
          {data.onShift.length === 0 && (
            <Text style={type.caption}>No one is scheduled right now.</Text>
          )}
          {data.onShift.map((row) => (
            <View key={row.staff.id} style={styles.staffRow}>
              <Avatar name={`${row.staff.given_name} ${row.staff.family_name}`} color={row.staff.photo_color} size={36} />
              <View style={styles.staffInfo}>
                <Text style={type.body}>{row.staff.given_name} {row.staff.family_name}</Text>
                <Text style={type.caption}>{row.clockedIn ? 'Clocked in' : 'Not clocked in'}</Text>
              </View>
              <Chip label={LOCATION_LABELS[row.locationStatus]} tone={LOCATION_TONES[row.locationStatus]} />
            </View>
          ))}
        </SectionCard>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: spacing.md },
  tile: {
    width: '48%', margin: '1%', backgroundColor: colors.card,
    borderRadius: radius.md, borderWidth: 1, borderColor: colors.border,
    padding: spacing.md, alignItems: 'center',
  },
  tileValue: { fontSize: 26, fontWeight: '700', color: colors.text },
  tileAlert: { color: colors.danger },
  tileLabel: { ...type.caption, marginTop: spacing.xs, textAlign: 'center' },
  staffRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.sm },
  staffInfo: { flex: 1, marginLeft: spacing.sm },
});
```

- [ ] **Step 5: Implement `screens/admin/DashboardStack.js`**

```js
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import DashboardScreen from './DashboardScreen';
import { adminStackOptions } from './stackOptions';

const Stack = createNativeStackNavigator();

export default function DashboardStack() {
  return (
    <Stack.Navigator screenOptions={adminStackOptions}>
      <Stack.Screen name="DashboardHome" component={DashboardScreen} options={{ title: 'Dashboard' }} />
    </Stack.Navigator>
  );
}
```

- [ ] **Step 6: Run test to verify it passes**

Run: `npm test -- adminDashboardScreen`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add screens/admin/stackOptions.js screens/admin/DashboardScreen.js screens/admin/DashboardStack.js components/format.js __tests__/adminDashboardScreen.test.js
git commit -m "feat(admin-ui): dashboard stat tiles and on-shift board"
```

---

### Task 6: Staff tab — directory, detail, form, shift manager

**Files:**
- Create: `components/PickerModal.js`, `screens/admin/staff/StaffStack.js`, `screens/admin/staff/StaffListScreen.js`, `screens/admin/staff/StaffDetailScreen.js`, `screens/admin/staff/StaffFormScreen.js`, `screens/admin/staff/ShiftManagerScreen.js`
- Test: `__tests__/adminStaffScreens.test.js`

**Interfaces:**
- Consumes: Task 1 staff/assignment functions; `api/residents.js` → `getResidents({ includeAll })`; `api/schedule.js` (Plan 2) → `getShifts({ caregiverId?, from?, to? })`, `createShift({ caregiver_id, starts_at, ends_at, role_title })`, `updateShiftStatus(shiftId, status)`; `adminStackOptions`, `components/format.js`, ui kit.
- Produces: `<PickerModal visible title options=[{ id, label, sublabel? }] onSelect(id) onClose />` (reused by Tasks 7, 8, 10), `StaffStack` default export with routes `StaffList`, `StaffDetail { staffId }`, `StaffForm { staff? }`, `ShiftManager`.

- [ ] **Step 1: Implement `components/PickerModal.js`**

```js
import { Modal, View, Text, FlatList, Pressable, StyleSheet } from 'react-native';
import { colors, spacing, radius, type } from '../theme';

export default function PickerModal({ visible, title, options, onSelect, onClose }) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <Text style={styles.title}>{title}</Text>
          <FlatList
            data={options}
            keyExtractor={(o) => o.id}
            ListEmptyComponent={<Text style={styles.empty}>Nothing to pick.</Text>}
            renderItem={({ item }) => (
              <Pressable style={styles.row} onPress={() => onSelect(item.id)}>
                <Text style={type.body}>{item.label}</Text>
                {item.sublabel ? <Text style={type.caption}>{item.sublabel}</Text> : null}
              </Pressable>
            )}
          />
          <Pressable style={styles.cancel} onPress={onClose}>
            <Text style={styles.cancelText}>Cancel</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.card, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg,
    padding: spacing.lg, maxHeight: '70%',
  },
  title: { ...type.heading, marginBottom: spacing.sm },
  row: { paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border },
  empty: { ...type.caption, paddingVertical: spacing.md },
  cancel: { paddingVertical: spacing.md, alignItems: 'center' },
  cancelText: { color: colors.primary, fontWeight: '600' },
});
```

- [ ] **Step 2: Implement `screens/admin/staff/StaffListScreen.js`**

```js
import { useCallback } from 'react';
import { FlatList, View, Text, Pressable, StyleSheet } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Screen, LoadingView, ErrorView, EmptyView, Chip, Avatar, PrimaryButton } from '../../../components/ui';
import { useApi } from '../../../hooks/useApi';
import { getStaff } from '../../../api/admin';
import { colors, spacing, radius, type } from '../../../theme';

export default function StaffListScreen({ navigation }) {
  const { data, loading, error, reload } = useApi(getStaff, []);
  useFocusEffect(useCallback(() => { reload(); }, [reload]));

  if (loading) return <LoadingView />;
  if (error) return <ErrorView message={error} onRetry={reload} />;

  return (
    <Screen>
      <View style={styles.actions}>
        <View style={styles.actionItem}>
          <PrimaryButton title="Manage shifts" onPress={() => navigation.navigate('ShiftManager')} />
        </View>
        <View style={styles.actionItem}>
          <PrimaryButton title="Add staff" onPress={() => navigation.navigate('StaffForm', {})} />
        </View>
      </View>
      <FlatList
        data={data}
        keyExtractor={(s) => s.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={<EmptyView icon="id-card-outline" title="No staff" hint="Add your first staff member." />}
        renderItem={({ item }) => (
          <Pressable style={styles.row} onPress={() => navigation.navigate('StaffDetail', { staffId: item.id })}>
            <Avatar name={`${item.given_name} ${item.family_name}`} color={item.photo_color} />
            <View style={styles.info}>
              <Text style={type.body}>{item.given_name} {item.family_name}</Text>
              <Text style={type.caption}>{item.role_title}</Text>
            </View>
            <Chip label={item.role === 'admin' ? 'Admin' : 'Caregiver'} tone={item.role === 'admin' ? 'info' : 'default'} />
            {!item.active && <Chip label="Inactive" tone="warning" />}
          </Pressable>
        )}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', padding: spacing.md, gap: spacing.sm },
  actionItem: { flex: 1 },
  list: { paddingHorizontal: spacing.md, paddingBottom: spacing.lg },
  row: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card,
    borderRadius: radius.md, borderWidth: 1, borderColor: colors.border,
    padding: spacing.md, marginBottom: spacing.sm,
  },
  info: { flex: 1, marginLeft: spacing.sm },
});
```

- [ ] **Step 3: Implement `screens/admin/staff/StaffDetailScreen.js`**

```js
import { useCallback, useState } from 'react';
import { ScrollView, View, Text, Pressable, Alert, StyleSheet } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Screen, LoadingView, ErrorView, SectionCard, Chip, Avatar, PrimaryButton } from '../../../components/ui';
import PickerModal from '../../../components/PickerModal';
import { useApi } from '../../../hooks/useApi';
import { getStaffDetail, assignResident, unassignResident, resetStaffPin } from '../../../api/admin';
import { getResidents } from '../../../api/residents';
import { dateTimeLabel, timeLabel } from '../../../components/format';
import { colors, spacing, type } from '../../../theme';

const SHIFT_TONES = { scheduled: 'info', started: 'success', completed: 'default', no_show: 'danger', cancelled: 'warning' };

export default function StaffDetailScreen({ route, navigation }) {
  const { staffId } = route.params;
  const { data, loading, error, reload } = useApi(() => getStaffDetail(staffId), [staffId]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [candidates, setCandidates] = useState([]);
  useFocusEffect(useCallback(() => { reload(); }, [reload]));

  const openAssignPicker = async () => {
    const residents = await getResidents({ includeAll: true });
    const assignedIds = new Set(data.assignments.map((a) => a.resident_id));
    setCandidates(residents
      .filter((r) => !assignedIds.has(r.id))
      .map((r) => ({ id: r.id, label: `${r.given_name} ${r.family_name}`, sublabel: r.room ? `Room ${r.room}` : null })));
    setPickerOpen(true);
  };

  const onAssign = async (residentId) => {
    setPickerOpen(false);
    await assignResident(staffId, residentId);
    reload();
  };

  const onUnassign = (assignment) => {
    Alert.alert(
      'Unassign resident',
      `Remove ${assignment.resident.given_name} ${assignment.resident.family_name} from this caregiver?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Unassign', style: 'destructive', onPress: async () => { await unassignResident(assignment.id); reload(); } },
      ],
    );
  };

  const onResetPin = () => {
    Alert.alert('Reset PIN', 'This staff member will create a new PIN at next login.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Reset PIN', style: 'destructive', onPress: async () => { await resetStaffPin(staffId); } },
    ]);
  };

  if (loading) return <LoadingView />;
  if (error) return <ErrorView message={error} onRetry={reload} />;
  const { staff, shifts, clockEvents, assignments } = data;

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Avatar name={`${staff.given_name} ${staff.family_name}`} color={staff.photo_color} size={56} />
          <View style={styles.headerInfo}>
            <Text style={type.title}>{staff.given_name} {staff.family_name}</Text>
            <Text style={type.caption}>{staff.role_title} · hired {staff.hired_on}</Text>
          </View>
        </View>
        <SectionCard title="Contact">
          <Text style={type.body}>{staff.email}</Text>
          <Text style={type.body}>{staff.phone}</Text>
          <View style={styles.chipRow}>
            <Chip label={staff.role === 'admin' ? 'Admin' : 'Caregiver'} tone={staff.role === 'admin' ? 'info' : 'default'} />
            <Chip label={staff.active ? 'Active' : 'Inactive'} tone={staff.active ? 'success' : 'warning'} />
          </View>
        </SectionCard>
        <SectionCard
          title="Assigned residents"
          rightAction={(
            <Pressable onPress={openAssignPicker}>
              <Text style={styles.link}>Assign</Text>
            </Pressable>
          )}
        >
          {assignments.length === 0 && <Text style={type.caption}>No residents assigned.</Text>}
          {assignments.map((a) => (
            <View key={a.id} style={styles.rowBetween}>
              <Text style={type.body}>{a.resident.given_name} {a.resident.family_name}</Text>
              <Pressable onPress={() => onUnassign(a)}>
                <Text style={styles.remove}>Unassign</Text>
              </Pressable>
            </View>
          ))}
        </SectionCard>
        <SectionCard title="Recent shifts">
          {shifts.length === 0 && <Text style={type.caption}>No shifts.</Text>}
          {shifts.slice(0, 10).map((s) => (
            <View key={s.id} style={styles.rowBetween}>
              <Text style={type.body}>{dateTimeLabel(s.starts_at)} → {timeLabel(s.ends_at)}</Text>
              <Chip label={s.status} tone={SHIFT_TONES[s.status] ?? 'default'} />
            </View>
          ))}
        </SectionCard>
        <SectionCard title="Clock history">
          {clockEvents.length === 0 && <Text style={type.caption}>No clock events.</Text>}
          {clockEvents.slice(0, 10).map((e) => (
            <View key={e.id} style={styles.rowBetween}>
              <Text style={type.body}>{e.event_type === 'in' ? 'In' : 'Out'} · {dateTimeLabel(e.occurred_at)}</Text>
              <Chip label={e.geofence_status} tone={e.geofence_status === 'inside' ? 'success' : 'warning'} />
            </View>
          ))}
        </SectionCard>
        <View style={styles.buttons}>
          <PrimaryButton title="Edit details" onPress={() => navigation.navigate('StaffForm', { staff })} />
          <PrimaryButton title="Reset PIN" tone="danger" onPress={onResetPin} />
        </View>
      </ScrollView>
      <PickerModal
        visible={pickerOpen}
        title="Assign a resident"
        options={candidates}
        onSelect={onAssign}
        onClose={() => setPickerOpen(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, paddingBottom: spacing.xl },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.md },
  headerInfo: { marginLeft: spacing.md, flex: 1 },
  chipRow: { flexDirection: 'row', marginTop: spacing.sm },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: spacing.xs },
  link: { color: colors.primary, fontWeight: '600' },
  remove: { color: colors.danger, fontWeight: '600' },
  buttons: { marginTop: spacing.md, gap: spacing.sm },
});
```

- [ ] **Step 4: Implement `screens/admin/staff/StaffFormScreen.js`**

```js
import { useState } from 'react';
import { ScrollView, View, Text, TextInput, Pressable, StyleSheet } from 'react-native';
import { Screen, FormField, PrimaryButton } from '../../../components/ui';
import { saveStaff } from '../../../api/admin';
import { colors, spacing, radius, type } from '../../../theme';

const today = () => new Date().toISOString().slice(0, 10);

export default function StaffFormScreen({ route, navigation }) {
  const existing = route.params?.staff ?? null;
  const [form, setForm] = useState(existing ?? {
    given_name: '', family_name: '', email: '', phone: '',
    role_title: 'Caregiver', hired_on: today(), role: 'caregiver', active: true,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));

  const onSave = async () => {
    if (!form.given_name.trim() || !form.family_name.trim()) {
      setError('First and last name are required.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await saveStaff(form);
      navigation.goBack();
    } catch (e) {
      setError(e.message);
      setSaving(false);
    }
  };

  const toggle = (key, choices, labels) => (
    <View style={styles.toggleRow}>
      {choices.map((c, i) => (
        <Pressable
          key={String(c)}
          style={[styles.toggle, form[key] === c && styles.toggleOn]}
          onPress={() => set(key)(c)}
        >
          <Text style={[styles.toggleText, form[key] === c && styles.toggleTextOn]}>{labels[i]}</Text>
        </Pressable>
      ))}
    </View>
  );

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <FormField label="First name">
          <TextInput style={styles.input} value={form.given_name} onChangeText={set('given_name')} />
        </FormField>
        <FormField label="Last name">
          <TextInput style={styles.input} value={form.family_name} onChangeText={set('family_name')} />
        </FormField>
        <FormField label="Email">
          <TextInput style={styles.input} value={form.email ?? ''} onChangeText={set('email')} keyboardType="email-address" autoCapitalize="none" />
        </FormField>
        <FormField label="Phone">
          <TextInput style={styles.input} value={form.phone ?? ''} onChangeText={set('phone')} keyboardType="phone-pad" />
        </FormField>
        <FormField label="Role title">
          <TextInput style={styles.input} value={form.role_title} onChangeText={set('role_title')} />
        </FormField>
        <FormField label="Hired on (YYYY-MM-DD)">
          <TextInput style={styles.input} value={form.hired_on ?? ''} onChangeText={set('hired_on')} placeholder="YYYY-MM-DD" />
        </FormField>
        <FormField label="App role">
          {toggle('role', ['caregiver', 'admin'], ['Caregiver', 'Admin'])}
        </FormField>
        {existing && (
          <FormField label="Status">
            {toggle('active', [true, false], ['Active', 'Inactive'])}
          </FormField>
        )}
        {error && <Text style={styles.error}>{error}</Text>}
        <PrimaryButton title={existing ? 'Save changes' : 'Add staff member'} onPress={onSave} disabled={saving} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, paddingBottom: spacing.xl },
  input: {
    backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border,
    borderRadius: radius.sm, padding: spacing.sm, ...type.body,
  },
  toggleRow: { flexDirection: 'row', gap: spacing.sm },
  toggle: {
    flex: 1, alignItems: 'center', paddingVertical: spacing.sm,
    borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, backgroundColor: colors.card,
  },
  toggleOn: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  toggleText: { ...type.body, color: colors.textMuted },
  toggleTextOn: { color: colors.primary, fontWeight: '700' },
  error: { color: colors.danger, marginBottom: spacing.sm },
});
```

- [ ] **Step 5: Implement `screens/admin/staff/ShiftManagerScreen.js`**

No datetime-picker dependency: day chips (today + next 6 days) and three preset shift windows.

```js
import { useMemo, useState } from 'react';
import { ScrollView, View, Text, Pressable, Alert, StyleSheet } from 'react-native';
import { Screen, LoadingView, ErrorView, SectionCard, Chip, PrimaryButton } from '../../../components/ui';
import PickerModal from '../../../components/PickerModal';
import { useApi } from '../../../hooks/useApi';
import { getStaff } from '../../../api/admin';
import { getShifts, createShift, updateShiftStatus } from '../../../api/schedule';
import { dayLabel, timeLabel } from '../../../components/format';
import { colors, spacing, radius, type } from '../../../theme';

const SHIFT_PRESETS = [
  { label: 'Day 06–14', start: '06:00', end: '14:00' },
  { label: 'Eve 14–22', start: '14:00', end: '22:00' },
  { label: 'Night 22–06', start: '22:00', end: '06:00' },
];
const SHIFT_TONES = { scheduled: 'info', started: 'success', completed: 'default', no_show: 'danger', cancelled: 'warning' };

const pad = (n) => String(n).padStart(2, '0');
function localDate(offset) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
function chipLabel(offset) {
  if (offset === 0) return 'Today';
  if (offset === 1) return 'Tomorrow';
  return dayLabel(`${localDate(offset)}T12:00:00`);
}

export default function ShiftManagerScreen() {
  const [dayOffset, setDayOffset] = useState(0);
  const [preset, setPreset] = useState(SHIFT_PRESETS[0]);
  const [caregiver, setCaregiver] = useState(null); // { id, label }
  const [pickerOpen, setPickerOpen] = useState(false);
  const staffQ = useApi(getStaff, []);
  const dayISO = localDate(dayOffset);
  const range = useMemo(() => ({
    from: new Date(`${dayISO}T00:00:00`).toISOString(),
    to: new Date(`${dayISO}T23:59:59`).toISOString(),
  }), [dayISO]);
  const shiftsQ = useApi(() => getShifts({ from: range.from, to: range.to }), [range]);

  const staffName = (id) => {
    const s = (staffQ.data ?? []).find((x) => x.id === id);
    return s ? `${s.given_name} ${s.family_name}` : id;
  };

  const onCreate = async () => {
    if (!caregiver) {
      setPickerOpen(true);
      return;
    }
    const starts = new Date(`${dayISO}T${preset.start}:00`);
    const ends = new Date(`${dayISO}T${preset.end}:00`);
    if (ends <= starts) ends.setDate(ends.getDate() + 1); // night shift crosses midnight
    await createShift({
      caregiver_id: caregiver.id,
      starts_at: starts.toISOString(),
      ends_at: ends.toISOString(),
      role_title: 'Caregiver',
    });
    shiftsQ.reload();
  };

  const onStatus = (shift, status) => {
    Alert.alert(`Mark ${status.replace('_', '-')}`, 'Update this shift?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Confirm', style: 'destructive', onPress: async () => { await updateShiftStatus(shift.id, status); shiftsQ.reload(); } },
    ]);
  };

  if (staffQ.loading || shiftsQ.loading) return <LoadingView />;
  if (staffQ.error) return <ErrorView message={staffQ.error} onRetry={staffQ.reload} />;
  if (shiftsQ.error) return <ErrorView message={shiftsQ.error} onRetry={shiftsQ.reload} />;

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.dayRow}>
          {[0, 1, 2, 3, 4, 5, 6].map((offset) => (
            <Pressable
              key={offset}
              style={[styles.dayChip, dayOffset === offset && styles.dayChipOn]}
              onPress={() => setDayOffset(offset)}
            >
              <Text style={[styles.dayChipText, dayOffset === offset && styles.dayChipTextOn]}>{chipLabel(offset)}</Text>
            </Pressable>
          ))}
        </ScrollView>
        <SectionCard title={`Shifts · ${chipLabel(dayOffset)}`}>
          {shiftsQ.data.length === 0 && <Text style={type.caption}>No shifts this day.</Text>}
          {shiftsQ.data.map((s) => (
            <View key={s.id} style={styles.shiftRow}>
              <View style={styles.shiftInfo}>
                <Text style={type.body}>{staffName(s.caregiver_id)}</Text>
                <Text style={type.caption}>{timeLabel(s.starts_at)}–{timeLabel(s.ends_at)}</Text>
              </View>
              <Chip label={s.status} tone={SHIFT_TONES[s.status] ?? 'default'} />
              {s.status === 'scheduled' && (
                <View style={styles.shiftActions}>
                  <Pressable onPress={() => onStatus(s, 'no_show')}>
                    <Text style={styles.actionDanger}>No-show</Text>
                  </Pressable>
                  <Pressable onPress={() => onStatus(s, 'cancelled')}>
                    <Text style={styles.actionMuted}>Cancel</Text>
                  </Pressable>
                </View>
              )}
            </View>
          ))}
        </SectionCard>
        <SectionCard title="New shift">
          <Pressable style={styles.selectRow} onPress={() => setPickerOpen(true)}>
            <Text style={type.body}>{caregiver ? caregiver.label : 'Choose caregiver…'}</Text>
          </Pressable>
          <View style={styles.presetRow}>
            {SHIFT_PRESETS.map((p) => (
              <Pressable
                key={p.label}
                style={[styles.preset, preset.label === p.label && styles.presetOn]}
                onPress={() => setPreset(p)}
              >
                <Text style={[styles.presetText, preset.label === p.label && styles.presetTextOn]}>{p.label}</Text>
              </Pressable>
            ))}
          </View>
          <PrimaryButton title="Create shift" onPress={onCreate} />
        </SectionCard>
      </ScrollView>
      <PickerModal
        visible={pickerOpen}
        title="Choose a caregiver"
        options={(staffQ.data ?? [])
          .filter((s) => s.active)
          .map((s) => ({ id: s.id, label: `${s.given_name} ${s.family_name}`, sublabel: s.role_title }))}
        onSelect={(id) => {
          const s = staffQ.data.find((x) => x.id === id);
          setCaregiver({ id, label: `${s.given_name} ${s.family_name}` });
          setPickerOpen(false);
        }}
        onClose={() => setPickerOpen(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, paddingBottom: spacing.xl },
  dayRow: { marginBottom: spacing.md, flexGrow: 0 },
  dayChip: {
    paddingHorizontal: spacing.md, paddingVertical: spacing.sm, marginRight: spacing.sm,
    borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card,
  },
  dayChipOn: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  dayChipText: { ...type.caption },
  dayChipTextOn: { color: colors.primary, fontWeight: '700' },
  shiftRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.sm },
  shiftInfo: { flex: 1 },
  shiftActions: { marginLeft: spacing.sm, gap: spacing.xs },
  actionDanger: { color: colors.danger, fontWeight: '600' },
  actionMuted: { color: colors.textMuted, fontWeight: '600' },
  selectRow: {
    borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm,
    padding: spacing.sm, marginBottom: spacing.sm, backgroundColor: colors.card,
  },
  presetRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md },
  preset: {
    flex: 1, alignItems: 'center', paddingVertical: spacing.sm,
    borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, backgroundColor: colors.card,
  },
  presetOn: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  presetText: { ...type.caption },
  presetTextOn: { color: colors.primary, fontWeight: '700' },
});
```

- [ ] **Step 6: Implement `screens/admin/staff/StaffStack.js`**

```js
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { adminStackOptions } from '../stackOptions';
import StaffListScreen from './StaffListScreen';
import StaffDetailScreen from './StaffDetailScreen';
import StaffFormScreen from './StaffFormScreen';
import ShiftManagerScreen from './ShiftManagerScreen';

const Stack = createNativeStackNavigator();

export default function StaffStack() {
  return (
    <Stack.Navigator screenOptions={adminStackOptions}>
      <Stack.Screen name="StaffList" component={StaffListScreen} options={{ title: 'Staff' }} />
      <Stack.Screen name="StaffDetail" component={StaffDetailScreen} options={{ title: 'Staff member' }} />
      <Stack.Screen name="StaffForm" component={StaffFormScreen} options={{ title: 'Staff details' }} />
      <Stack.Screen name="ShiftManager" component={ShiftManagerScreen} options={{ title: 'Shifts' }} />
    </Stack.Navigator>
  );
}
```

- [ ] **Step 7: Write the component tests**

`__tests__/adminStaffScreens.test.js`:
```js
import { Alert } from 'react-native';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { NavigationContainer } from '@react-navigation/native';
import { initStore, resetStore, all, byId, _setDbForTests } from '../data/store';
import { setSession, clearSession } from '../api/session';
import StaffStack from '../screens/admin/staff/StaffStack';

beforeEach(async () => {
  _setDbForTests(null);
  await initStore();
  await resetStore();
  clearSession();
  setSession({ caregiver: byId('staff', 'ad1'), role: 'admin', care_setting_id: 'cs1', session_id: 't-st', location_status: 'inside' });
});

const wrap = () => (
  <NavigationContainer>
    <StaffStack />
  </NavigationContainer>
);

test('staff list shows the roster with role chips', async () => {
  const { findByText, getAllByText } = render(wrap());
  await findByText('Malia Kahale');
  await findByText('Noelani Akana');
  expect(getAllByText('Admin').length).toBeGreaterThanOrEqual(2); // ad1, ad2
});

test('staff detail shows contact info and supports assigning a resident', async () => {
  const { findByText, getByText } = render(wrap());
  fireEvent.press(await findByText('Malia Kahale'));
  await findByText('malia@halealoha.example');
  getByText('Assigned residents');
  fireEvent.press(getByText('Assign'));
  // cg1 has r1–r4; picker offers the rest, e.g. r5's name from the seed
  const candidate = await findByText(/Kealoha|Fonseca|Oshiro/);
  fireEvent.press(candidate);
  await waitFor(() => {
    expect(all('caregiver_assignments').filter((a) => a.caregiver_id === 'cg1' && !a.valid_to).length).toBe(5);
  });
});

test('reset PIN asks for confirmation', async () => {
  const spy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  const { findByText, getByText } = render(wrap());
  fireEvent.press(await findByText('Keola Silva'));
  fireEvent.press(await findByText('Reset PIN'));
  expect(spy).toHaveBeenCalledWith('Reset PIN', expect.any(String), expect.any(Array));
  spy.mockRestore();
});
```

- [ ] **Step 8: Run tests**

Run: `npm test -- adminStaffScreens`
Expected: PASS (3 tests).

- [ ] **Step 9: Commit**

```bash
git add components/PickerModal.js screens/admin/staff/ __tests__/adminStaffScreens.test.js
git commit -m "feat(admin-ui): staff directory, detail, form, shift manager"
```

---

### Task 7: Census tab — facility tree, presence board, pipeline, resident editor

**Files:**
- Create: `screens/admin/census/CensusStack.js`, `screens/admin/census/FacilityTreeScreen.js`, `screens/admin/census/PresenceBoardScreen.js`, `screens/admin/census/PipelineScreen.js`, `screens/admin/census/ResidentEditScreen.js`
- Test: `__tests__/adminCensusScreens.test.js`

**Interfaces:**
- Consumes: Task 2 census/pipeline/resident functions, `getResidents`/`getResidentOverview` (Plan 1), `PickerModal` (Task 6), Plan 2's resident chart screen from `screens/residents/` (consumed, never rebuilt).
- Produces: `CensusStack` default export with routes `FacilityTree`, `PresenceBoard`, `Pipeline`, `ResidentEdit { residentId }`, `ResidentChart { residentId }` (Plan 2's screen registered in this stack so admins open the same chart caregivers use).

- [ ] **Step 1: Implement `screens/admin/census/FacilityTreeScreen.js`**

```js
import { useCallback, useState } from 'react';
import { ScrollView, View, Text, Pressable, Alert, StyleSheet } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Screen, LoadingView, ErrorView, SectionCard, Avatar, PrimaryButton } from '../../../components/ui';
import PickerModal from '../../../components/PickerModal';
import { useApi } from '../../../hooks/useApi';
import { getFacilityTree, moveIn, moveOut } from '../../../api/admin';
import { getResidents } from '../../../api/residents';
import { colors, spacing, radius, type } from '../../../theme';

export default function FacilityTreeScreen({ navigation }) {
  const { data, loading, error, reload } = useApi(getFacilityTree, []);
  const [picker, setPicker] = useState(null); // { bed, options }
  useFocusEffect(useCallback(() => { reload(); }, [reload]));

  const openMoveIn = async (bed) => {
    const residents = await getResidents({ includeAll: true });
    const beddedIds = new Set(
      data.flatMap((u) => u.rooms.flatMap((r) => r.beds)).filter((b) => b.occupant).map((b) => b.occupant.id),
    );
    setPicker({
      bed,
      options: residents
        .filter((r) => !beddedIds.has(r.id))
        .map((r) => ({ id: r.id, label: `${r.given_name} ${r.family_name}` })),
    });
  };

  const onMoveIn = async (residentId) => {
    const bedId = picker.bed.id;
    setPicker(null);
    await moveIn(residentId, bedId);
    reload();
  };

  const onOccupantPress = (room, bed) => {
    Alert.alert(
      `${bed.occupant.given_name} ${bed.occupant.family_name}`,
      `Room ${room.number} · bed ${bed.label}`,
      [
        { text: 'Open chart', onPress: () => navigation.navigate('ResidentChart', { residentId: bed.occupant.id }) },
        { text: 'Edit resident', onPress: () => navigation.navigate('ResidentEdit', { residentId: bed.occupant.id }) },
        { text: 'Cancel', style: 'cancel' },
        { text: 'Move out', style: 'destructive', onPress: async () => { await moveOut(bed.occupant.id); reload(); } },
      ],
    );
  };

  if (loading) return <LoadingView />;
  if (error) return <ErrorView message={error} onRetry={reload} />;

  return (
    <Screen>
      <View style={styles.linksRow}>
        <View style={styles.linkItem}>
          <PrimaryButton title="Presence board" onPress={() => navigation.navigate('PresenceBoard')} />
        </View>
        <View style={styles.linkItem}>
          <PrimaryButton title="Admissions" onPress={() => navigation.navigate('Pipeline')} />
        </View>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        {data.map((unit) => (
          <SectionCard key={unit.id} title={unit.name}>
            {unit.rooms.map((room) => (
              <View key={room.id} style={styles.roomRow}>
                <Text style={styles.roomNumber}>Room {room.number}</Text>
                <View style={styles.bedList}>
                  {room.beds.map((bed) => (bed.occupant ? (
                    <Pressable key={bed.id} style={styles.bedOccupied} onPress={() => onOccupantPress(room, bed)}>
                      <Avatar
                        name={`${bed.occupant.given_name} ${bed.occupant.family_name}`}
                        color={bed.occupant.photo_color}
                        size={28}
                      />
                      <Text style={styles.bedText}>{bed.occupant.given_name} {bed.occupant.family_name}</Text>
                    </Pressable>
                  ) : (
                    <Pressable key={bed.id} style={styles.bedEmpty} onPress={() => openMoveIn(bed)}>
                      <Text style={styles.bedEmptyText}>Bed {bed.label} — Empty · tap to move in</Text>
                    </Pressable>
                  )))}
                </View>
              </View>
            ))}
          </SectionCard>
        ))}
      </ScrollView>
      <PickerModal
        visible={!!picker}
        title={picker ? `Move into bed ${picker.bed.label}` : ''}
        options={picker ? picker.options : []}
        onSelect={onMoveIn}
        onClose={() => setPicker(null)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  linksRow: { flexDirection: 'row', padding: spacing.md, gap: spacing.sm },
  linkItem: { flex: 1 },
  content: { paddingHorizontal: spacing.md, paddingBottom: spacing.xl },
  roomRow: { paddingVertical: spacing.sm },
  roomNumber: { ...type.caption, fontWeight: '700', marginBottom: spacing.xs },
  bedList: { gap: spacing.xs },
  bedOccupied: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
    backgroundColor: colors.primarySoft, borderRadius: radius.sm, padding: spacing.sm,
  },
  bedText: { ...type.body },
  bedEmpty: {
    borderWidth: 1, borderStyle: 'dashed', borderColor: colors.border,
    borderRadius: radius.sm, padding: spacing.sm,
  },
  bedEmptyText: { ...type.caption },
});
```

- [ ] **Step 2: Implement `screens/admin/census/PresenceBoardScreen.js`**

```js
import { useState } from 'react';
import { FlatList, View, Text, TextInput, Pressable, StyleSheet } from 'react-native';
import { Screen, LoadingView, ErrorView, Chip, Avatar, PrimaryButton } from '../../../components/ui';
import { useApi } from '../../../hooks/useApi';
import { getResidents } from '../../../api/residents';
import { setPresence } from '../../../api/admin';
import { colors, spacing, radius, type } from '../../../theme';

const STATUSES = ['present', 'away', 'deceased'];
const PRESENCE_TONES = { present: 'success', away: 'warning', deceased: 'default' };

export default function PresenceBoardScreen() {
  const { data, loading, error, reload } = useApi(() => getResidents({ includeAll: true }), []);
  const [editingId, setEditingId] = useState(null);
  const [editStatus, setEditStatus] = useState('present');
  const [note, setNote] = useState('');

  const cycle = async (resident) => {
    const current = resident.presence ? resident.presence.status : 'present';
    const next = current === 'present' ? 'away' : 'present';
    await setPresence(resident.id, next, resident.presence ? resident.presence.note : null);
    reload();
  };

  const openEditor = (resident) => {
    setEditingId(resident.id);
    setEditStatus(resident.presence ? resident.presence.status : 'present');
    setNote(resident.presence && resident.presence.note ? resident.presence.note : '');
  };

  const saveEditor = async () => {
    await setPresence(editingId, editStatus, note.trim() || null);
    setEditingId(null);
    setNote('');
    reload();
  };

  if (loading) return <LoadingView />;
  if (error) return <ErrorView message={error} onRetry={reload} />;

  return (
    <Screen>
      <FlatList
        data={data}
        keyExtractor={(r) => r.id}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={styles.row}>
              <Avatar name={`${item.given_name} ${item.family_name}`} color={item.photo_color} size={36} />
              <View style={styles.info}>
                <Text style={type.body}>{item.given_name} {item.family_name}</Text>
                {item.presence && item.presence.note
                  ? <Text style={type.caption}>{item.presence.note}</Text>
                  : null}
              </View>
              <Pressable onPress={() => cycle(item)}>
                <Chip
                  label={item.presence ? item.presence.status : 'present'}
                  tone={PRESENCE_TONES[item.presence ? item.presence.status : 'present']}
                />
              </Pressable>
              <Pressable onPress={() => openEditor(item)}>
                <Text style={styles.edit}>Edit</Text>
              </Pressable>
            </View>
            {editingId === item.id && (
              <View style={styles.editor}>
                <View style={styles.statusRow}>
                  {STATUSES.map((s) => (
                    <Pressable
                      key={s}
                      style={[styles.statusBtn, editStatus === s && styles.statusBtnOn]}
                      onPress={() => setEditStatus(s)}
                    >
                      <Text style={[styles.statusText, editStatus === s && styles.statusTextOn]}>{s}</Text>
                    </Pressable>
                  ))}
                </View>
                <TextInput
                  style={styles.input}
                  value={note}
                  onChangeText={setNote}
                  placeholder="Note (e.g. Hilo Medical — cardiology f/u)"
                />
                <PrimaryButton title="Save presence" onPress={saveEditor} />
              </View>
            )}
          </View>
        )}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { padding: spacing.md },
  card: {
    backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1,
    borderColor: colors.border, padding: spacing.md, marginBottom: spacing.sm,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  info: { flex: 1 },
  edit: { color: colors.primary, fontWeight: '600', marginLeft: spacing.sm },
  editor: { marginTop: spacing.md, gap: spacing.sm },
  statusRow: { flexDirection: 'row', gap: spacing.sm },
  statusBtn: {
    flex: 1, alignItems: 'center', paddingVertical: spacing.sm,
    borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm,
  },
  statusBtnOn: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  statusText: { ...type.caption },
  statusTextOn: { color: colors.primary, fontWeight: '700' },
  input: {
    borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm,
    padding: spacing.sm, ...type.body,
  },
});
```

- [ ] **Step 3: Implement `screens/admin/census/PipelineScreen.js`**

```js
import { useCallback, useState } from 'react';
import { ScrollView, View, Text, Pressable, Alert, StyleSheet } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { Screen, LoadingView, ErrorView, SectionCard, PrimaryButton } from '../../../components/ui';
import PickerModal from '../../../components/PickerModal';
import { useApi } from '../../../hooks/useApi';
import { getPipeline, advancePipeline, toggleOutstanding, getFacilityTree, moveIn } from '../../../api/admin';
import { colors, spacing, type } from '../../../theme';

const COLUMNS = [
  { status: 'prospective', title: 'Prospective', next: 'moving_in', nextLabel: 'Start move-in' },
  { status: 'moving_in', title: 'Moving in', next: 'moved_in', nextLabel: 'Complete move-in' },
  { status: 'moved_in', title: 'Moved in' },
  { status: 'cancelled', title: 'Cancelled' },
];

export default function PipelineScreen() {
  const { data, loading, error, reload } = useApi(getPipeline, []);
  const [bedPicker, setBedPicker] = useState(null); // { row, options }
  useFocusEffect(useCallback(() => { reload(); }, [reload]));

  const advance = async (row, next) => {
    if (next === 'moved_in') {
      const tree = await getFacilityTree();
      const options = tree.flatMap((u) => u.rooms.flatMap((r) => r.beds
        .filter((b) => !b.occupant)
        .map((b) => ({ id: b.id, label: `${u.name} · Room ${r.number} · Bed ${b.label}` }))));
      setBedPicker({ row, options });
      return;
    }
    await advancePipeline(row.id, next);
    reload();
  };

  const onBedChosen = async (bedId) => {
    const { row } = bedPicker;
    setBedPicker(null);
    await moveIn(row.resident_id, bedId);
    await advancePipeline(row.id, 'moved_in');
    reload();
  };

  const onCancel = (row) => {
    Alert.alert('Cancel admission', `Cancel ${row.resident.given_name} ${row.resident.family_name}'s admission?`, [
      { text: 'Back', style: 'cancel' },
      { text: 'Cancel admission', style: 'destructive', onPress: async () => { await advancePipeline(row.id, 'cancelled'); reload(); } },
    ]);
  };

  const toggle = async (row, index) => {
    await toggleOutstanding(row.id, index);
    reload();
  };

  if (loading) return <LoadingView />;
  if (error) return <ErrorView message={error} onRetry={reload} />;

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        {COLUMNS.map((col) => {
          const rows = data.filter((p) => p.status === col.status);
          return (
            <SectionCard key={col.status} title={`${col.title} (${rows.length})`}>
              {rows.length === 0 && <Text style={type.caption}>Empty.</Text>}
              {rows.map((row) => (
                <View key={row.id} style={styles.pipelineRow}>
                  <Text style={type.body}>{row.resident.given_name} {row.resident.family_name}</Text>
                  {row.move_in_date ? <Text style={type.caption}>Move-in: {row.move_in_date}</Text> : null}
                  {row.outstanding.map((item, index) => (
                    <Pressable key={item.item} style={styles.checkRow} onPress={() => toggle(row, index)}>
                      <Ionicons
                        name={item.done ? 'checkbox' : 'square-outline'}
                        size={18}
                        color={item.done ? colors.green : colors.textMuted}
                      />
                      <Text style={[type.caption, item.done && styles.done]}>{item.item}</Text>
                    </Pressable>
                  ))}
                  {col.next && (
                    <View style={styles.actions}>
                      <PrimaryButton title={col.nextLabel} onPress={() => advance(row, col.next)} />
                      <Pressable onPress={() => onCancel(row)}>
                        <Text style={styles.cancelLink}>Cancel admission</Text>
                      </Pressable>
                    </View>
                  )}
                </View>
              ))}
            </SectionCard>
          );
        })}
      </ScrollView>
      <PickerModal
        visible={!!bedPicker}
        title="Choose a bed"
        options={bedPicker ? bedPicker.options : []}
        onSelect={onBedChosen}
        onClose={() => setBedPicker(null)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, paddingBottom: spacing.xl },
  pipelineRow: { paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xs },
  done: { textDecorationLine: 'line-through' },
  actions: { marginTop: spacing.sm, gap: spacing.sm, alignItems: 'flex-start' },
  cancelLink: { color: colors.danger, fontWeight: '600' },
});
```

- [ ] **Step 4: Implement `screens/admin/census/ResidentEditScreen.js`**

Demographics + contact info live on the resident row (`saveResident`); flags and dietary have their own upserts.

```js
import { useEffect, useState } from 'react';
import { ScrollView, View, Text, TextInput, Pressable, StyleSheet } from 'react-native';
import { Screen, LoadingView, ErrorView, SectionCard, FormField, PrimaryButton } from '../../../components/ui';
import { useApi } from '../../../hooks/useApi';
import { getResidentOverview } from '../../../api/residents';
import { saveResident, saveFlag, saveDietary } from '../../../api/admin';
import { colors, spacing, radius, type } from '../../../theme';

const FLAG_CHOICES = {
  care_level: ['1', '2', '3'],
  dnr: ['yes', 'no'],
  dementia: ['yes', 'no'],
  ambulatory: ['yes', 'no'],
  respite: ['yes', 'no'],
  admission_type: ['private', 'medicaid', 'respite'],
};

export default function ResidentEditScreen({ route }) {
  const { residentId } = route.params;
  const { data, loading, error, reload } = useApi(() => getResidentOverview(residentId), [residentId]);
  const [form, setForm] = useState(null);
  const [diet, setDiet] = useState(null);
  const [savedMsg, setSavedMsg] = useState(null);

  useEffect(() => {
    if (!data) return;
    const r = data.resident;
    setForm({
      given_name: r.given_name, family_name: r.family_name, nickname: r.nickname ?? '',
      dob: r.dob ?? '', phone: r.phone ?? '', email: r.email ?? '',
      line1: r.mailing_address ? r.mailing_address.line1 : '',
      city: r.mailing_address ? r.mailing_address.city : '',
    });
    setDiet({
      diet_type: data.dietary ? data.dietary.diet_type : '',
      texture: data.dietary ? data.dietary.texture : 'regular',
      restrictions: data.dietary ? (data.dietary.restrictions ?? []).join(', ') : '',
    });
  }, [data]);

  if (loading || !form || !diet) return <LoadingView />;
  if (error) return <ErrorView message={error} onRetry={reload} />;

  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));
  const flagValue = (flagType) => {
    const f = data.flags.find((x) => x.flag_type === flagType);
    return f ? String(f.value) : null;
  };

  const onSaveDemographics = async () => {
    await saveResident({
      id: residentId,
      given_name: form.given_name, family_name: form.family_name,
      nickname: form.nickname || null, dob: form.dob || null,
      phone: form.phone || null, email: form.email || null,
      mailing_address: {
        ...(data.resident.mailing_address ?? {}),
        line1: form.line1, city: form.city,
      },
    });
    setSavedMsg('Demographics saved.');
    reload();
  };

  const onFlag = async (flagType, value) => {
    await saveFlag(residentId, flagType, value);
    reload();
  };

  const onSaveDietary = async () => {
    await saveDietary({
      resident_id: residentId,
      diet_type: diet.diet_type,
      texture: diet.texture,
      restrictions: diet.restrictions.split(',').map((s) => s.trim()).filter(Boolean),
      status: 'active',
    });
    setSavedMsg('Dietary order saved.');
    reload();
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <SectionCard title="Demographics & contact">
          <FormField label="First name">
            <TextInput style={styles.input} value={form.given_name} onChangeText={set('given_name')} />
          </FormField>
          <FormField label="Last name">
            <TextInput style={styles.input} value={form.family_name} onChangeText={set('family_name')} />
          </FormField>
          <FormField label="Nickname">
            <TextInput style={styles.input} value={form.nickname} onChangeText={set('nickname')} />
          </FormField>
          <FormField label="Date of birth (YYYY-MM-DD)">
            <TextInput style={styles.input} value={form.dob} onChangeText={set('dob')} placeholder="YYYY-MM-DD" />
          </FormField>
          <FormField label="Phone">
            <TextInput style={styles.input} value={form.phone} onChangeText={set('phone')} keyboardType="phone-pad" />
          </FormField>
          <FormField label="Email">
            <TextInput style={styles.input} value={form.email} onChangeText={set('email')} autoCapitalize="none" />
          </FormField>
          <FormField label="Street address">
            <TextInput style={styles.input} value={form.line1} onChangeText={set('line1')} />
          </FormField>
          <FormField label="City">
            <TextInput style={styles.input} value={form.city} onChangeText={set('city')} />
          </FormField>
          <PrimaryButton title="Save demographics" onPress={onSaveDemographics} />
        </SectionCard>
        <SectionCard title="Status flags">
          {Object.entries(FLAG_CHOICES).map(([flagType, choices]) => (
            <View key={flagType} style={styles.flagRow}>
              <Text style={styles.flagLabel}>{flagType.replace('_', ' ')}</Text>
              <View style={styles.flagChoices}>
                {choices.map((c) => (
                  <Pressable
                    key={c}
                    style={[styles.choice, flagValue(flagType) === c && styles.choiceOn]}
                    onPress={() => onFlag(flagType, c)}
                  >
                    <Text style={[styles.choiceText, flagValue(flagType) === c && styles.choiceTextOn]}>{c}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ))}
        </SectionCard>
        <SectionCard title="Dietary order">
          <FormField label="Diet type">
            <TextInput style={styles.input} value={diet.diet_type} onChangeText={(v) => setDiet((d) => ({ ...d, diet_type: v }))} />
          </FormField>
          <FormField label="Texture">
            <TextInput style={styles.input} value={diet.texture} onChangeText={(v) => setDiet((d) => ({ ...d, texture: v }))} />
          </FormField>
          <FormField label="Restrictions (comma-separated)">
            <TextInput style={styles.input} value={diet.restrictions} onChangeText={(v) => setDiet((d) => ({ ...d, restrictions: v }))} />
          </FormField>
          <PrimaryButton title="Save dietary order" onPress={onSaveDietary} />
        </SectionCard>
        {savedMsg && <Text style={styles.saved}>{savedMsg}</Text>}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, paddingBottom: spacing.xl },
  input: {
    backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border,
    borderRadius: radius.sm, padding: spacing.sm, ...type.body,
  },
  flagRow: { paddingVertical: spacing.sm },
  flagLabel: { ...type.caption, fontWeight: '700', marginBottom: spacing.xs, textTransform: 'capitalize' },
  flagChoices: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  choice: {
    paddingHorizontal: spacing.md, paddingVertical: spacing.xs,
    borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, backgroundColor: colors.card,
  },
  choiceOn: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  choiceText: { ...type.caption },
  choiceTextOn: { color: colors.primary, fontWeight: '700' },
  saved: { color: colors.green, fontWeight: '600', textAlign: 'center', marginTop: spacing.sm },
});
```

- [ ] **Step 5: Implement `screens/admin/census/CensusStack.js`**

Plan 2 built the caregiver resident chart under `screens/residents/`. Import its chart screen here — do not rebuild it. Open Plan 2's `screens/residents/` stack file first and mirror into this stack **every route the chart navigates to** (its section screens), using the same route names and components, so chart navigation works identically inside the Census stack.

```js
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { adminStackOptions } from '../stackOptions';
import FacilityTreeScreen from './FacilityTreeScreen';
import PresenceBoardScreen from './PresenceBoardScreen';
import PipelineScreen from './PipelineScreen';
import ResidentEditScreen from './ResidentEditScreen';
import ResidentChartScreen from '../../residents/ResidentChartScreen';

const Stack = createNativeStackNavigator();

export default function CensusStack() {
  return (
    <Stack.Navigator screenOptions={adminStackOptions}>
      <Stack.Screen name="FacilityTree" component={FacilityTreeScreen} options={{ title: 'Census' }} />
      <Stack.Screen name="PresenceBoard" component={PresenceBoardScreen} options={{ title: 'Presence' }} />
      <Stack.Screen name="Pipeline" component={PipelineScreen} options={{ title: 'Admissions' }} />
      <Stack.Screen name="ResidentEdit" component={ResidentEditScreen} options={{ title: 'Edit resident' }} />
      <Stack.Screen name="ResidentChart" component={ResidentChartScreen} options={{ title: 'Chart' }} />
      {/* + the chart's section routes copied from screens/residents/ (see note above) */}
    </Stack.Navigator>
  );
}
```

If Plan 2's chart screen reads a differently-named route param, keep `ResidentChart` as the route name here and pass the param name that `ResidentChartScreen` actually reads (check its `route.params` destructuring; `residentId` is the contract-style name).

- [ ] **Step 6: Write the component tests**

`__tests__/adminCensusScreens.test.js`:
```js
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { initStore, resetStore, all, byId, _setDbForTests } from '../data/store';
import { setSession, clearSession } from '../api/session';
import FacilityTreeScreen from '../screens/admin/census/FacilityTreeScreen';
import PresenceBoardScreen from '../screens/admin/census/PresenceBoardScreen';
import PipelineScreen from '../screens/admin/census/PipelineScreen';

const Stack = createNativeStackNavigator();
const wrap = (Component) => (
  <NavigationContainer>
    <Stack.Navigator>
      <Stack.Screen name="Test" component={Component} />
    </Stack.Navigator>
  </NavigationContainer>
);

beforeEach(async () => {
  _setDbForTests(null);
  await initStore();
  await resetStore();
  clearSession();
  setSession({ caregiver: byId('staff', 'ad1'), role: 'admin', care_setting_id: 'cs1', session_id: 't-cn', location_status: 'inside' });
});

test('facility tree renders units, rooms, and occupants', async () => {
  const { findByText, getByText } = render(wrap(FacilityTreeScreen));
  await findByText('Hale A');
  getByText('Hale B');
  getByText('Eleanor Watanabe'); // r1 occupies a bed in the seed
});

test('presence board cycles present → away on chip tap', async () => {
  const { findAllByText, findByText } = render(wrap(PresenceBoardScreen));
  const chips = await findAllByText('present');
  fireEvent.press(chips[0]);
  await findByText('away');
  expect(all('presence_status').some((p) => p.status === 'away' && p.resident_id !== 'r7')).toBe(true);
});

test('pipeline toggles an outstanding checklist item', async () => {
  const target = all('admissions_pipeline').find((p) => p.outstanding.length > 0);
  const before = target.outstanding[0].done;
  const { findByText } = render(wrap(PipelineScreen));
  fireEvent.press(await findByText(target.outstanding[0].item));
  await waitFor(() => {
    expect(byId('admissions_pipeline', target.id).outstanding[0].done).toBe(!before);
  });
});
```

- [ ] **Step 7: Run tests**

Run: `npm test -- adminCensusScreens`
Expected: PASS (3 tests). Note: the seed marks r7 'away' already, so the presence test asserts a *different* resident flipped.

- [ ] **Step 8: Commit**

```bash
git add screens/admin/census/ __tests__/adminCensusScreens.test.js
git commit -m "feat(admin-ui): facility tree, presence board, admissions pipeline, resident editor"
```

---

### Task 8: Reports tab scaffold — ReportShell, report picker, incident review queue

**Files:**
- Create: `components/ReportShell.js`, `screens/admin/reports/ReportsStack.js`, `screens/admin/reports/ReportsHomeScreen.js`, `screens/admin/reports/IncidentQueueScreen.js`, `screens/admin/reports/IncidentReviewScreen.js`
- Test: `__tests__/reportShell.test.js`, `__tests__/incidentQueueScreens.test.js`

**Interfaces:**
- Consumes: `api/reports.js` → `exportText`; `api/incidents.js` (Plan 2) → `getIncidents({ residentId?, status? })`, `reviewIncident(id, { status, review_notes })`; `getResidents`, `getStaff`; ui kit, `PickerModal` not needed here.
- Produces: `<ReportShell title load(range) keyExtractor? renderItem? renderContent? buildExport(data) emptyTitle emptyHint />` — date presets 7/30/90 days, Share button (`Share.share({ message: exportText(...) })`), list or scroll body. Used by all five Task 9 screens. `ReportsStack` with routes `ReportsHome`, `IncidentQueue`, `IncidentReview { incidentId }` (Task 9 appends five more routes).

- [ ] **Step 1: Implement `components/ReportShell.js`**

```js
import { useMemo, useState } from 'react';
import { View, Text, FlatList, ScrollView, Pressable, Share, StyleSheet } from 'react-native';
import { Screen, LoadingView, ErrorView, EmptyView } from './ui';
import { useApi } from '../hooks/useApi';
import { exportText } from '../api/reports';
import { colors, spacing, radius, type } from '../theme';

const PRESETS = [
  { label: '7 days', days: 7 },
  { label: '30 days', days: 30 },
  { label: '90 days', days: 90 },
];

export default function ReportShell({
  title, load, keyExtractor, renderItem, renderContent, buildExport, emptyTitle, emptyHint,
}) {
  const [days, setDays] = useState(7);
  const range = useMemo(() => ({
    from: new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString(),
    to: new Date().toISOString(),
  }), [days]);
  const { data, loading, error, reload } = useApi(() => load(range), [range]);

  const onShare = async () => {
    const text = await exportText({ title, from: range.from, to: range.to, sections: buildExport(data) });
    await Share.share({ message: text });
  };

  const header = (
    <View style={styles.header}>
      <View style={styles.presets}>
        {PRESETS.map((p) => (
          <Pressable
            key={p.days}
            style={[styles.preset, days === p.days && styles.presetOn]}
            onPress={() => setDays(p.days)}
          >
            <Text style={[styles.presetText, days === p.days && styles.presetTextOn]}>{p.label}</Text>
          </Pressable>
        ))}
      </View>
      <Pressable style={styles.share} onPress={onShare} disabled={!data}>
        <Text style={styles.shareText}>Share</Text>
      </Pressable>
    </View>
  );

  if (loading) return <Screen>{header}<LoadingView /></Screen>;
  if (error) return <Screen>{header}<ErrorView message={error} onRetry={reload} /></Screen>;

  return (
    <Screen>
      {header}
      {renderItem ? (
        <FlatList
          data={data}
          keyExtractor={keyExtractor}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
          ListEmptyComponent={<EmptyView icon="document-text-outline" title={emptyTitle} hint={emptyHint} />}
        />
      ) : (
        <ScrollView contentContainerStyle={styles.list}>{renderContent(data)}</ScrollView>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row', alignItems: 'center', padding: spacing.md, gap: spacing.sm,
  },
  presets: { flex: 1, flexDirection: 'row', gap: spacing.sm },
  preset: {
    paddingHorizontal: spacing.md, paddingVertical: spacing.xs,
    borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, backgroundColor: colors.card,
  },
  presetOn: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  presetText: { ...type.caption },
  presetTextOn: { color: colors.primary, fontWeight: '700' },
  share: {
    backgroundColor: colors.primary, paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs, borderRadius: radius.sm,
  },
  shareText: { color: '#fff', fontWeight: '600' },
  list: { paddingHorizontal: spacing.md, paddingBottom: spacing.xl },
});
```

- [ ] **Step 2: Implement `screens/admin/reports/ReportsHomeScreen.js`**

```js
import { FlatList, View, Text, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../../../components/ui';
import { colors, spacing, radius, type } from '../../../theme';

const REPORTS = [
  { route: 'IncidentQueue', title: 'Incident review queue', hint: 'Triage, review, and close incident reports', icon: 'warning-outline' },
  { route: 'EmarExceptions', title: 'eMAR exceptions', hint: 'Refused, held, and missed doses', icon: 'medkit-outline' },
  { route: 'VitalsRange', title: 'Vitals out of range', hint: 'Readings outside reference ranges', icon: 'pulse-outline' },
  { route: 'AdlCompletion', title: 'ADL completion', hint: 'Care activity per resident per day', icon: 'checkbox-outline' },
  { route: 'Attendance', title: 'Shift & attendance', hint: 'Scheduled vs clocked, no-shows, geofence', icon: 'time-outline' },
  { route: 'FamilyActivity', title: 'Family engagement', hint: 'Family-visible updates posted', icon: 'people-outline' },
];

export default function ReportsHomeScreen({ navigation }) {
  return (
    <Screen>
      <FlatList
        data={REPORTS}
        keyExtractor={(r) => r.route}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <Pressable style={styles.row} onPress={() => navigation.navigate(item.route)}>
            <Ionicons name={item.icon} size={22} color={colors.primary} />
            <View style={styles.info}>
              <Text style={type.body}>{item.title}</Text>
              <Text style={type.caption}>{item.hint}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </Pressable>
        )}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { padding: spacing.md },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md,
    backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1,
    borderColor: colors.border, padding: spacing.md, marginBottom: spacing.sm,
  },
  info: { flex: 1 },
});
```

- [ ] **Step 3: Implement `screens/admin/reports/IncidentQueueScreen.js`**

```js
import { useCallback, useState } from 'react';
import { FlatList, View, Text, Pressable, StyleSheet } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Screen, LoadingView, ErrorView, EmptyView, Chip } from '../../../components/ui';
import { useApi } from '../../../hooks/useApi';
import { getIncidents } from '../../../api/incidents';
import { getResidents } from '../../../api/residents';
import { dateTimeLabel } from '../../../components/format';
import { colors, spacing, radius, type } from '../../../theme';

const FILTERS = ['submitted', 'under_review', 'closed', 'all'];
const SEVERITY_TONES = { minor: 'default', moderate: 'warning', severe: 'danger', critical: 'danger' };

export default function IncidentQueueScreen({ navigation }) {
  const [filter, setFilter] = useState('submitted');
  const { data, loading, error, reload } = useApi(async () => {
    const incidents = await getIncidents(filter === 'all' ? {} : { status: filter });
    const residents = await getResidents({ includeAll: true });
    const names = new Map(residents.map((r) => [r.id, `${r.given_name} ${r.family_name}`]));
    return incidents.map((i) => ({ ...i, residentName: names.get(i.resident_id) ?? i.resident_id }));
  }, [filter]);
  useFocusEffect(useCallback(() => { reload(); }, [reload]));

  if (loading) return <LoadingView />;
  if (error) return <ErrorView message={error} onRetry={reload} />;

  return (
    <Screen>
      <View style={styles.filters}>
        {FILTERS.map((f) => (
          <Pressable key={f} style={[styles.filter, filter === f && styles.filterOn]} onPress={() => setFilter(f)}>
            <Text style={[styles.filterText, filter === f && styles.filterTextOn]}>{f.replace('_', ' ')}</Text>
          </Pressable>
        ))}
      </View>
      <FlatList
        data={data}
        keyExtractor={(i) => i.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={<EmptyView icon="shield-checkmark-outline" title="No incidents" hint="Nothing in this queue." />}
        renderItem={({ item }) => (
          <Pressable style={styles.row} onPress={() => navigation.navigate('IncidentReview', { incidentId: item.id })}>
            <View style={styles.info}>
              <Text style={type.body}>{item.residentName} · {item.incident_type}</Text>
              <Text style={type.caption}>{dateTimeLabel(item.occurred_at)} · {item.location}</Text>
            </View>
            <Chip label={item.severity} tone={SEVERITY_TONES[item.severity]} />
          </Pressable>
        )}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  filters: { flexDirection: 'row', gap: spacing.sm, padding: spacing.md },
  filter: {
    paddingHorizontal: spacing.md, paddingVertical: spacing.xs,
    borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, backgroundColor: colors.card,
  },
  filterOn: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  filterText: { ...type.caption },
  filterTextOn: { color: colors.primary, fontWeight: '700' },
  list: { paddingHorizontal: spacing.md, paddingBottom: spacing.xl },
  row: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card,
    borderRadius: radius.md, borderWidth: 1, borderColor: colors.border,
    padding: spacing.md, marginBottom: spacing.sm,
  },
  info: { flex: 1 },
});
```

- [ ] **Step 4: Implement `screens/admin/reports/IncidentReviewScreen.js`**

```js
import { useState } from 'react';
import { ScrollView, View, Text, TextInput, Pressable, Alert, Share, StyleSheet } from 'react-native';
import { Screen, LoadingView, ErrorView, SectionCard, Chip, PrimaryButton } from '../../../components/ui';
import { useApi } from '../../../hooks/useApi';
import { getIncidents, reviewIncident } from '../../../api/incidents';
import { getResidents } from '../../../api/residents';
import { getStaff } from '../../../api/admin';
import { exportText } from '../../../api/reports';
import { dateTimeLabel } from '../../../components/format';
import { colors, spacing, radius, type } from '../../../theme';

const SEVERITY_TONES = { minor: 'default', moderate: 'warning', severe: 'danger', critical: 'danger' };
const STATUS_TONES = { submitted: 'warning', under_review: 'info', closed: 'success' };

export default function IncidentReviewScreen({ route, navigation }) {
  const { incidentId } = route.params;
  const { data, loading, error, reload } = useApi(async () => {
    const incidents = await getIncidents({});
    const incident = incidents.find((i) => i.id === incidentId);
    if (!incident) throw new Error('incident not found');
    const residents = await getResidents({ includeAll: true });
    const staff = await getStaff();
    return {
      incident,
      resident: residents.find((r) => r.id === incident.resident_id) ?? null,
      reporter: staff.find((s) => s.id === incident.reported_by) ?? null,
    };
  }, [incidentId]);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  if (loading) return <LoadingView />;
  if (error) return <ErrorView message={error} onRetry={reload} />;
  const { incident, resident, reporter } = data;

  const act = (status) => {
    Alert.alert(
      status === 'closed' ? 'Close incident' : 'Mark under review',
      'Apply this review status?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Confirm',
          style: 'destructive',
          onPress: async () => {
            setSaving(true);
            await reviewIncident(incidentId, {
              status,
              review_notes: notes.trim() || incident.review_notes || null,
            });
            navigation.goBack();
          },
        },
      ],
    );
  };

  const onShare = async () => {
    const who = resident ? `${resident.given_name} ${resident.family_name}` : incident.resident_id;
    const text = await exportText({
      title: `Incident report — ${who}`,
      from: incident.occurred_at,
      to: incident.occurred_at,
      sections: [
        {
          heading: 'Details',
          rows: [
            `Type: ${incident.incident_type}`,
            `Severity: ${incident.severity}`,
            `When: ${dateTimeLabel(incident.occurred_at)}`,
            `Where: ${incident.location}`,
            `Status: ${incident.status}`,
            `Reported by: ${reporter ? `${reporter.given_name} ${reporter.family_name}` : incident.reported_by}`,
          ],
        },
        { heading: 'Description', rows: [incident.description] },
        { heading: 'Witnesses', rows: incident.witnesses ?? [] },
        { heading: 'Injuries', rows: incident.injuries ?? [] },
        { heading: 'Immediate actions', rows: incident.immediate_actions ? [incident.immediate_actions] : [] },
        { heading: 'Review notes', rows: incident.review_notes ? [incident.review_notes] : [] },
      ],
    });
    await Share.share({ message: text });
  };

  const notified = incident.notified ?? {};

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.chipRow}>
          <Chip label={incident.incident_type} tone="info" />
          <Chip label={incident.severity} tone={SEVERITY_TONES[incident.severity]} />
          <Chip label={incident.status.replace('_', ' ')} tone={STATUS_TONES[incident.status]} />
        </View>
        <SectionCard title="Details">
          <Text style={type.body}>{resident ? `${resident.given_name} ${resident.family_name}` : incident.resident_id}</Text>
          <Text style={type.caption}>{dateTimeLabel(incident.occurred_at)} · {incident.location}</Text>
          <Text style={type.caption}>
            Reported by {reporter ? `${reporter.given_name} ${reporter.family_name}` : incident.reported_by}
          </Text>
        </SectionCard>
        <SectionCard title="Description">
          <Text style={type.body}>{incident.description}</Text>
          {incident.immediate_actions ? (
            <Text style={[type.caption, styles.spaced]}>Immediate actions: {incident.immediate_actions}</Text>
          ) : null}
        </SectionCard>
        <SectionCard title="Notifications">
          <View style={styles.chipRow}>
            <Chip label={`Family: ${notified.family ? 'yes' : 'no'}`} tone={notified.family ? 'success' : 'default'} />
            <Chip label={`Physician: ${notified.physician ? 'yes' : 'no'}`} tone={notified.physician ? 'success' : 'default'} />
            <Chip label={`State: ${notified.state ? 'yes' : 'no'}`} tone={notified.state ? 'success' : 'default'} />
          </View>
        </SectionCard>
        <SectionCard title="Review">
          {incident.review_notes ? <Text style={type.caption}>Previous notes: {incident.review_notes}</Text> : null}
          <TextInput
            style={styles.input}
            value={notes}
            onChangeText={setNotes}
            placeholder="Add review notes"
            multiline
          />
          <View style={styles.buttons}>
            {incident.status === 'submitted' && (
              <PrimaryButton title="Mark under review" onPress={() => act('under_review')} disabled={saving} />
            )}
            {incident.status !== 'closed' && (
              <PrimaryButton title="Close incident" tone="danger" onPress={() => act('closed')} disabled={saving} />
            )}
          </View>
        </SectionCard>
        <Pressable style={styles.shareRow} onPress={onShare}>
          <Text style={styles.shareText}>Share this report</Text>
        </Pressable>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, paddingBottom: spacing.xl },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: spacing.sm },
  spaced: { marginTop: spacing.sm },
  input: {
    borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm,
    padding: spacing.sm, minHeight: 72, textAlignVertical: 'top',
    marginTop: spacing.sm, ...type.body,
  },
  buttons: { marginTop: spacing.md, gap: spacing.sm },
  shareRow: { alignItems: 'center', padding: spacing.md },
  shareText: { color: colors.primary, fontWeight: '600' },
});
```

- [ ] **Step 5: Implement `screens/admin/reports/ReportsStack.js`**

```js
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { adminStackOptions } from '../stackOptions';
import ReportsHomeScreen from './ReportsHomeScreen';
import IncidentQueueScreen from './IncidentQueueScreen';
import IncidentReviewScreen from './IncidentReviewScreen';

const Stack = createNativeStackNavigator();

export default function ReportsStack() {
  return (
    <Stack.Navigator screenOptions={adminStackOptions}>
      <Stack.Screen name="ReportsHome" component={ReportsHomeScreen} options={{ title: 'Reports' }} />
      <Stack.Screen name="IncidentQueue" component={IncidentQueueScreen} options={{ title: 'Incident queue' }} />
      <Stack.Screen name="IncidentReview" component={IncidentReviewScreen} options={{ title: 'Incident' }} />
    </Stack.Navigator>
  );
}
```

(Task 9 adds the five report routes to this navigator.)

- [ ] **Step 6: Write the tests**

`__tests__/reportShell.test.js`:
```js
import { Share, Text } from 'react-native';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { initStore, resetStore, byId, _setDbForTests } from '../data/store';
import { setSession, clearSession } from '../api/session';
import ReportShell from '../components/ReportShell';

beforeEach(async () => {
  _setDbForTests(null);
  await initStore();
  await resetStore();
  clearSession();
  setSession({ caregiver: byId('staff', 'ad1'), role: 'admin', care_setting_id: 'cs1', session_id: 't-rs', location_status: 'inside' });
});

test('shell loads with 7-day default, widens on preset press, shares export text', async () => {
  const seenRanges = [];
  const load = jest.fn(async (range) => { seenRanges.push(range); return ['row-a']; });
  const shareSpy = jest.spyOn(Share, 'share').mockResolvedValue({});
  const { findByText, getByText } = render(
    <ReportShell
      title="Test report"
      load={load}
      keyExtractor={(x) => x}
      renderItem={({ item }) => <Text>{item}</Text>}
      buildExport={(data) => [{ heading: 'Rows', rows: data }]}
      emptyTitle="Empty"
      emptyHint="Nothing"
    />,
  );
  await findByText('row-a');
  const firstSpan = new Date(seenRanges[0].to) - new Date(seenRanges[0].from);
  expect(Math.round(firstSpan / 86400e3)).toBe(7);

  fireEvent.press(getByText('30 days'));
  await waitFor(() => expect(seenRanges.length).toBeGreaterThanOrEqual(2));
  const lastSpan = new Date(seenRanges[seenRanges.length - 1].to) - new Date(seenRanges[seenRanges.length - 1].from);
  expect(Math.round(lastSpan / 86400e3)).toBe(30);

  fireEvent.press(getByText('Share'));
  await waitFor(() => expect(shareSpy).toHaveBeenCalled());
  expect(shareSpy.mock.calls[0][0].message).toContain('TEST REPORT');
  expect(shareSpy.mock.calls[0][0].message).toContain('- row-a');
  shareSpy.mockRestore();
});
```

`__tests__/incidentQueueScreens.test.js`:
```js
import { Alert } from 'react-native';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { NavigationContainer } from '@react-navigation/native';
import { initStore, resetStore, all, byId, _setDbForTests } from '../data/store';
import { setSession, clearSession } from '../api/session';
import ReportsStack from '../screens/admin/reports/ReportsStack';

beforeEach(async () => {
  _setDbForTests(null);
  await initStore();
  await resetStore();
  clearSession();
  setSession({ caregiver: byId('staff', 'ad1'), role: 'admin', care_setting_id: 'cs1', session_id: 't-iq', location_status: 'inside' });
  jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons = []) => {
    const pick = buttons.find((b) => b.style === 'destructive')
      ?? [...buttons].reverse().find((b) => b.style !== 'cancel');
    if (pick && pick.onPress) pick.onPress();
  });
});
afterEach(() => jest.restoreAllMocks());

test('queue shows the seeded submitted incident and closes it with notes', async () => {
  const { findByText, findByPlaceholderText, getByText } = render(
    <NavigationContainer><ReportsStack /></NavigationContainer>,
  );
  fireEvent.press(await findByText('Incident review queue'));
  fireEvent.press(await findByText(/fall/)); // seed: r4 fall, status submitted
  fireEvent.changeText(await findByPlaceholderText('Add review notes'), 'Reviewed; care plan updated.');
  fireEvent.press(getByText('Close incident')); // Alert auto-confirms
  await waitFor(() => {
    const row = all('incident_reports').find((i) => i.incident_type === 'fall' && i.resident_id === 'r4');
    expect(row.status).toBe('closed');
    expect(row.review_notes).toMatch(/care plan updated/);
  });
});
```

- [ ] **Step 7: Run tests**

Run: `npm test -- reportShell incidentQueueScreens`
Expected: PASS (2 suites).

- [ ] **Step 8: Commit**

```bash
git add components/ReportShell.js screens/admin/reports/ __tests__/reportShell.test.js __tests__/incidentQueueScreens.test.js
git commit -m "feat(admin-ui): report shell with date presets and share, incident review queue"
```

---
