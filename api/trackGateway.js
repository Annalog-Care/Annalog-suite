// trackGateway.js — picks mock vs. real backend for AnnalogTrack.
// Same swap pattern as residentsGateway.js / caregiversGateway.js.
import * as mock from './track';
import * as remote from './track.remote';
import { USE_BACKEND } from './config';

const impl = USE_BACKEND ? remote : mock;

export const getPresence = impl.getPresence;
export const getRoomEvents = impl.getRoomEvents;
export const getDwellSummary = impl.getDwellSummary;
export const startMockTrackFeed = impl.startMockTrackFeed;
export const stopMockTrackFeed = impl.stopMockTrackFeed;
export const roomLabel = mock.roomLabel;
