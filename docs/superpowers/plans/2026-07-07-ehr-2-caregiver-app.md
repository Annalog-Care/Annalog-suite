# EHR Plan 2/3: Caregiver App

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the entire caregiver experience — the clinical/scheduling/comms `api/` modules and the four real tabs (Today, Residents with a full 10-section resident chart, Schedule, Messages) — on top of Plan 1's store, auth, and UI kit.

**Architecture:** Each `api/` module wraps `data/store.js`, reads the session from `api/session.js`, scopes reads via `api/_scope.js`, and emits `phi_access` rows via `logAccess` on every resident-touching call. Screens consume only `api/` + `components/ui` + `hooks/useApi`; the final task swaps the Plan 1 placeholder tabs for real stacks.

**Tech Stack:** Expo SDK 57, React Navigation 7 (bottom tabs + native stacks), react-native-svg (TrendChart), AsyncStorage-backed simulated backend, jest-expo + @testing-library/react-native.

## Global Constraints

- Spec: `docs/superpowers/specs/2026-07-07-ehr-mobile-app-design.md`. Contract: `docs/superpowers/plans/2026-07-07-ehr-0-api-contract.md` — signatures are law.
- Expo APIs verified against https://docs.expo.dev/versions/v57.0.0/ only. iOS Face ID does not work in Expo Go — PIN fallback must always be reachable.
- Append-only tables (contract list) must throw on update.
- No SSN / pay-rate fields anywhere.
- Screens import data functions ONLY from `api/`. Screens never import from `data/`.
- All new UI uses `theme.js` tokens (`colors`, `spacing`, `radius`, `type`, `card`) — no inline hex except `#fff` on primary buttons, matching Plan 1.
- Only dependencies installed in Plan 1; no new packages.

**Conventions used throughout this plan** (match Plan 1 exactly):
- Tests: `beforeEach(async () => { _setDbForTests(null); await initStore(); clearSession(); ... })`, sessions set with the same literal shape Plan 1 uses.
- IDs `Crypto.randomUUID()`, timestamps `new Date().toISOString()`.
- Every task ends with `npm test` green and one conventional commit.
- Seed facts relied on below (from Plan 1 Tasks 3–4): staff `cg1..cg4`, `ad1..ad2`; residents `r1..r8`; cg1→r1–r4, cg2→r5–r8, cg3/cg4→all; r1 Eleanor Watanabe is diabetic with a metformin order `{times:['08:00','20:00']}`; 2 escalations to cg1 about r2 (one unacked); incident `r4` fall `submitted`; abnormal seeds `vo-abn-1` (r2 SpO2 88) and `vo-abn-2` (r1 glucose 214) observed today.

---

### Task 1: api/clinical.js + api/family.js

**Files:**
- Create: `api/clinical.js`, `api/family.js`
- Modify: `api/client.js` (add barrel lines)
- Test: `__tests__/clinical.test.js`, `__tests__/family.test.js`

**Interfaces:**
- Consumes: `all/byId/insert` from `data/store.js`; `getSession` from `api/session.js`; `logAccess` from `api/audit.js` (Plan 1).
- Produces (contract-exact):
  - `getConditions(residentId)`, `getAllergies(residentId)`, `getImmunizations(residentId)`
  - `getNotes(residentId)` → desc by occurred_at; `addNote(residentId, body)` → inserted row
  - `getDocuments(residentId)` → desc by created_at
  - `getFamilyUpdates(residentId)` → desc; `postFamilyUpdate({ resident_id, body, visibility, props })` → inserted row (visibility defaults `'family'`)

- [ ] **Step 1: Write the failing tests**

`__tests__/clinical.test.js`:
```js
import { initStore, all, _setDbForTests } from '../data/store';
import { setSession, clearSession } from '../api/session';
import {
  getConditions, getAllergies, getImmunizations, getNotes, addNote, getDocuments,
} from '../api/clinical';

const asCg1 = () => setSession({ caregiver: { id: 'cg1', given_name: 'Malia' }, role: 'caregiver', care_setting_id: 'cs1', session_id: 't1', location_status: 'inside' });

beforeEach(async () => { _setDbForTests(null); await initStore(); clearSession(); asCg1(); });

test('getConditions returns only that resident and audits the read', async () => {
  const rows = await getConditions('r1');
  expect(rows.length).toBeGreaterThan(0);
  rows.forEach((c) => expect(c.resident_id).toBe('r1'));
  const audit = all('phi_access').find((a) => a.entity === 'conditions' && a.subject_resident_id === 'r1');
  expect(audit).toMatchObject({ actor: 'cg1', action: 'read' });
});

test('getAllergies and getImmunizations return resident rows', async () => {
  (await getAllergies('r1')).forEach((a) => expect(a.resident_id).toBe('r1'));
  const imms = await getImmunizations('r1');
  expect(imms.length).toBeGreaterThan(0);
  for (let i = 1; i < imms.length; i++) {
    expect(imms[i - 1].administered_on >= imms[i].administered_on).toBe(true);
  }
});

test('getNotes newest first; addNote appends with session author', async () => {
  const before = await getNotes('r1');
  for (let i = 1; i < before.length; i++) {
    expect(before[i - 1].occurred_at >= before[i].occurred_at).toBe(true);
  }
  const row = await addNote('r1', 'Resident enjoyed the garden this morning.');
  expect(row).toMatchObject({ resident_id: 'r1', author_id: 'cg1', body: 'Resident enjoyed the garden this morning.' });
  const after = await getNotes('r1');
  expect(after[0].id).toBe(row.id);
  expect(all('phi_access').some((a) => a.entity === 'health_notes' && a.action === 'write')).toBe(true);
});

test('getDocuments returns pointer rows', async () => {
  const docs = await getDocuments('r1');
  docs.forEach((d) => expect(d.object_key).toBeTruthy());
});

test('no session throws', async () => {
  clearSession();
  await expect(getConditions('r1')).rejects.toThrow(/session/);
});
```

`__tests__/family.test.js`:
```js
import { initStore, all, _setDbForTests } from '../data/store';
import { setSession, clearSession } from '../api/session';
import { getFamilyUpdates, postFamilyUpdate } from '../api/family';

beforeEach(async () => {
  _setDbForTests(null); await initStore(); clearSession();
  setSession({ caregiver: { id: 'cg1', given_name: 'Malia' }, role: 'caregiver', care_setting_id: 'cs1', session_id: 't1', location_status: 'inside' });
});

test('getFamilyUpdates newest first', async () => {
  const rows = await getFamilyUpdates('r1');
  expect(rows.length).toBeGreaterThan(0);
  for (let i = 1; i < rows.length; i++) {
    expect(rows[i - 1].occurred_at >= rows[i].occurred_at).toBe(true);
  }
});

test('postFamilyUpdate appends with author + default visibility', async () => {
  const row = await postFamilyUpdate({ resident_id: 'r1', body: 'Great appetite at lunch today!' });
  expect(row).toMatchObject({ resident_id: 'r1', author_id: 'cg1', visibility: 'family', props: {} });
  const rows = await getFamilyUpdates('r1');
  expect(rows[0].id).toBe(row.id);
  expect(all('phi_access').some((a) => a.entity === 'family_updates' && a.action === 'write' && a.subject_resident_id === 'r1')).toBe(true);
});

test('internal visibility is preserved', async () => {
  const row = await postFamilyUpdate({ resident_id: 'r2', body: 'Care conference notes', visibility: 'internal' });
  expect(row.visibility).toBe('internal');
});
```

- [ ] **Step 2: Run tests to verify failure**

Run: `npm test -- clinical family`
Expected: FAIL — `Cannot find module '../api/clinical'` (and `../api/family`).

- [ ] **Step 3: Implement `api/clinical.js`**

```js
import * as Crypto from 'expo-crypto';
import { all, insert } from '../data/store';
import { getSession } from './session';
import { logAccess } from './audit';

const forResident = (table, residentId) => all(table).filter((r) => r.resident_id === residentId);
const desc = (field) => (a, b) => b[field].localeCompare(a[field]);

export async function getConditions(residentId) {
  await logAccess('read', 'conditions', residentId);
  return forResident('conditions', residentId);
}

export async function getAllergies(residentId) {
  await logAccess('read', 'allergies', residentId);
  return forResident('allergies', residentId);
}

export async function getImmunizations(residentId) {
  await logAccess('read', 'immunizations', residentId);
  return forResident('immunizations', residentId).slice().sort(desc('administered_on'));
}

export async function getNotes(residentId) {
  await logAccess('read', 'health_notes', residentId);
  return forResident('health_notes', residentId).slice().sort(desc('occurred_at'));
}

export async function addNote(residentId, body) {
  const s = getSession();
  await logAccess('write', 'health_notes', residentId);
  return insert('health_notes', {
    id: Crypto.randomUUID(), resident_id: residentId, author_id: s.caregiver.id,
    body, occurred_at: new Date().toISOString(),
  });
}

export async function getDocuments(residentId) {
  await logAccess('read', 'clinical_documents', residentId);
  return forResident('clinical_documents', residentId).slice().sort(desc('created_at'));
}
```

- [ ] **Step 4: Implement `api/family.js`**

```js
import * as Crypto from 'expo-crypto';
import { all, insert } from '../data/store';
import { getSession } from './session';
import { logAccess } from './audit';

export async function getFamilyUpdates(residentId) {
  await logAccess('read', 'family_updates', residentId);
  return all('family_updates').filter((r) => r.resident_id === residentId)
    .slice().sort((a, b) => b.occurred_at.localeCompare(a.occurred_at));
}

export async function postFamilyUpdate({ resident_id, body, visibility = 'family', props = {} }) {
  if (!['family', 'internal'].includes(visibility)) throw new Error(`invalid visibility: ${visibility}`);
  const s = getSession();
  await logAccess('write', 'family_updates', resident_id);
  return insert('family_updates', {
    id: Crypto.randomUUID(), resident_id, author_id: s.caregiver.id,
    body, occurred_at: new Date().toISOString(), visibility, props,
  });
}
```

- [ ] **Step 5: Add barrel lines to `api/client.js`**

Append:
```js
export * from './clinical';
export * from './family';
```

- [ ] **Step 6: Run tests**

Run: `npm test -- clinical family`
Expected: PASS. Then `npm test` — full suite PASS.

- [ ] **Step 7: Commit**

```bash
git add api/clinical.js api/family.js api/client.js __tests__/clinical.test.js __tests__/family.test.js
git commit -m "feat: clinical reads, health notes, documents, and family-update api"
```

---
