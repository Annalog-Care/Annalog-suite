// Session state: login/logout, inactivity + background re-lock.
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AppState, View } from 'react-native';
import { initStore, all } from '../data/store';
import { login as apiLogin } from '../api/auth';
import { loginWithPassword as apiPasswordLogin, logout as apiLogout } from '../api/authGateway';

const Ctx = createContext(null);

export function SessionProvider({ children }) {
  const [ready, setReady] = useState(false);
  const [session, setSessionState] = useState(null);
  const [locked, setLocked] = useState(false);
  const timer = useRef(null);
  const sessionRef = useRef(null);
  sessionRef.current = session;

  useEffect(() => { initStore().then(() => setReady(true)); }, []);

  const resetIdleTimer = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    if (!sessionRef.current) return;
    const mins = all('app_settings')[0]?.session_timeout_min ?? 15;
    timer.current = setTimeout(() => setLocked(true), mins * 60 * 1000);
  }, []);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'background' && sessionRef.current) setLocked(true);
    });
    resetIdleTimer();
    return () => { sub.remove(); if (timer.current) clearTimeout(timer.current); };
  }, [session, resetIdleTimer]);

  const value = {
    ready, session, locked,
    finishLogin: async (staffId, geofence, opts) => {
      const s = await apiLogin(staffId, geofence, opts);
      setSessionState(s); setLocked(false);
      return s;
    },
    // Email/password sign-in for the suite. When the onboarding default was
    // used, the caller keeps the user on the login screen to set a real
    // password first — so we only activate the session otherwise.
    passwordLogin: async (email, password) => {
      const s = await apiPasswordLogin(email, password);
      if (!s.must_set_password) { setSessionState(s); setLocked(false); }
      return s;
    },
    logout: async () => { await apiLogout(); setSessionState(null); setLocked(false); },
    lock: () => setLocked(true),
    unlock: () => setLocked(false),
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
