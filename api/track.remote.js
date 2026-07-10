// track.remote.js — AnnalogTrack over HTTP from AnuAnnalogBackend.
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
