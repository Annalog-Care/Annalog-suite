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
