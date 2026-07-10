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
