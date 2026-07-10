// AsyncStorage-backed store for the simulated Annalog backend.
// Enforces the real database's append-only rules.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { buildSeed } from './seed';

const STORAGE_KEY = 'annalog.db.v2'; // v2: adds room_events (AnnalogTrack)

const APPEND_ONLY = new Set([
  'medication_administrations', 'vitals_observations', 'adl_events',
  'clock_events', 'position_pings', 'health_notes', 'phi_access',
  'room_events',
]);

let db = null;

export async function initStore() {
  if (db) return db;
  const raw = await AsyncStorage.getItem(STORAGE_KEY);
  db = raw ? JSON.parse(raw) : buildSeed();
  if (!raw) await persist();
  return db;
}

async function persist() {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(db));
}

export function all(table) {
  if (!db) throw new Error('store not initialized');
  if (!(table in db)) throw new Error(`unknown table: ${table}`);
  return db[table];
}

export function byId(table, id) {
  return all(table).find((r) => r.id === id) ?? null;
}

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

export async function resetStore() {
  db = buildSeed();
  await persist();
  return db;
}

export function _setDbForTests(next) { db = next; }
