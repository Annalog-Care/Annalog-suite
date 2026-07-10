// authGateway.js — picks mock vs. real backend for email/password auth.
// Same swap pattern as residentsGateway.js. Only the password functions are
// swapped; PIN/biometric/geofence helpers stay mock-only (device-local).
import * as mock from './auth';
import * as remote from './auth.remote';
import { USE_BACKEND } from './config';

export const loginWithPassword = USE_BACKEND
  ? remote.loginWithPassword
  : mock.loginWithPassword;
export const setPassword = USE_BACKEND ? remote.setPassword : mock.setPassword;
export const logout = USE_BACKEND ? remote.logout : mock.logout;
