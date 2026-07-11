// caregiversGateway.js — picks mock vs. real backend for the caregiver list.
//
// Same swap pattern as residentsGateway.js. When USE_BACKEND is on, the admin
// Staff screen's data comes from Postgres via the backend; when off, it uses the
// built-in mock data. Only the two "read the list/detail" functions are swapped;
// everything else in admin.js (saving, assignments, etc.) stays as-is.
import * as mock from './admin';
import * as remote from './caregivers.remote';
import { USE_BACKEND } from './config';

export const getStaff = USE_BACKEND ? remote.getStaff : mock.getStaff;
export const getStaffDetail = USE_BACKEND
  ? remote.getStaffDetail
  : mock.getStaffDetail;
