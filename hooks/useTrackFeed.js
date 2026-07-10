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
