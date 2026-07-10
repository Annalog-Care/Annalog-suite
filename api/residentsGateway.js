// residentsGateway.js — picks mock vs. real backend at load time.
//
// This is the swap point. api/client.js imports the residents API from HERE
// instead of directly from './residents'. Depending on the USE_BACKEND flag,
// each function is wired to either the mock implementation or the HTTP one.
// Both sides share identical function names and return shapes.
import * as mock from './residents';
import * as remote from './residents.remote';
import { USE_BACKEND } from './config';

// decorateResident is a pure helper used only by the mock path; always re-export
// the mock version so any internal callers keep working.
export const decorateResident = mock.decorateResident;

// Banner data (flags/allergies/room) lives in the mock store in both modes
// until the backend grows a matching endpoint.
export const getChartBanner = mock.getChartBanner;

export const getResidents = USE_BACKEND ? remote.getResidents : mock.getResidents;
export const getResidentOverview = USE_BACKEND
  ? remote.getResidentOverview
  : mock.getResidentOverview;
