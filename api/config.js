// config.js — the single on/off switch for the real backend.
//
// By DEFAULT the app runs entirely on its built-in mock data (USE_BACKEND is
// false), so nothing changes unless you opt in. To run against the real
// Annalog backend + Postgres, start Expo with these env vars set, e.g.:
//
//   EXPO_PUBLIC_USE_BACKEND=1 \
//   EXPO_PUBLIC_BACKEND_URL=http://localhost:4000 \
//   npm run web
//
// Expo automatically exposes any env var prefixed with EXPO_PUBLIC_ to the app.
export const USE_BACKEND = process.env.EXPO_PUBLIC_USE_BACKEND === '1';

// Where the backend API lives. On a phone/emulator, "localhost" means the phone
// itself, so use your computer's LAN IP there (e.g. http://192.168.1.20:4000).
// For the web build, http://localhost:4000 is correct.
export const BACKEND_URL =
  process.env.EXPO_PUBLIC_BACKEND_URL || 'http://localhost:4000';
