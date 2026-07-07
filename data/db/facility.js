// Seed: facility schema — structure, occupancy, presence, geofence, assets/work orders.
import { daysAgo, atTime } from '../dates';

export const CARE_SETTINGS = [
  { id: 'cs1', name: 'Hale Aloha Care Home', kind: 'congregate', capacity: 10, timezone: 'Pacific/Honolulu' },
];

export const UNITS = [
  { id: 'u1', care_setting_id: 'cs1', name: 'Hale A' },
  { id: 'u2', care_setting_id: 'cs1', name: 'Hale B' },
];

export const ROOMS = [
  ...['101', '102', '103', '104'].map((n) => ({ id: `rm${n}`, unit_id: 'u1', number: n })),
  ...['201', '202', '203', '204'].map((n) => ({ id: `rm${n}`, unit_id: 'u2', number: n })),
];

export const BEDS = ROOMS.map((r) => ({ id: `b${r.number}`, room_id: r.id, label: 'A' }));

const RIDS = ['r1', 'r2', 'r3', 'r4', 'r5', 'r6', 'r7', 'r8'];

export const OCCUPANCY = RIDS.map((rid, i) => ({
  id: `occ-${rid}`, resident_id: rid, bed_id: BEDS[i].id,
  moved_in_at: atTime(daysAgo(320 - i * 35), '10:00'), moved_out_at: null,
}));

export const PRESENCE = RIDS.map((rid) => ({
  resident_id: rid, status: rid === 'r7' ? 'away' : 'present',
  effective_at: atTime(daysAgo(rid === 'r7' ? 0 : 5), '08:00'),
  note: rid === 'r7' ? 'Hilo Medical — cardiology follow-up' : null,
}));

export const GEOFENCES = [
  { id: 'gf1', care_setting_id: 'cs1', name: 'Facility grounds', kind: 'exterior', definition: { center: { lat: 19.7297, lng: -155.09 }, radius_m: 150 } },
];

export const ASSETS = [
  { id: 'as1', kind: 'mobility', name: 'Hoyer lift', room_id: 'rm101', serial: 'HL-2231' },
  { id: 'as2', kind: 'appliance', name: 'Kitchen refrigerator', room_id: null, serial: 'KR-8810' },
  { id: 'as3', kind: 'fixture', name: 'Bathroom grab bar (Rm 103)', room_id: 'rm103', serial: null },
];

export const WORK_ORDERS = [
  { id: 'wo1', asset_id: 'as3', opened_by: 'cg1', title: 'Grab bar loose', description: 'Grab bar next to toilet in room 103 wiggles under weight.', status: 'open', priority: 'high', opened_at: atTime(daysAgo(1), '09:40'), closed_at: null },
  { id: 'wo2', asset_id: 'as2', opened_by: 'ad2', title: 'Fridge running warm', description: 'Fridge at 44°F this morning; food safety risk.', status: 'in_progress', priority: 'normal', opened_at: atTime(daysAgo(3), '07:15'), closed_at: null },
  { id: 'wo3', asset_id: null, opened_by: 'ad1', title: 'Repaint hallway scuffs', description: 'Scuffed walls near dining room.', status: 'done', priority: 'low', opened_at: atTime(daysAgo(12), '13:00'), closed_at: atTime(daysAgo(9), '16:30') },
];

export const WORK_ORDER_ASSIGNEES = [
  { id: 'woa1', work_order_id: 'wo2', staff_id: 'cg4', role: 'assignee' },
];

export const MAINTENANCE_NOTES = [
  { id: 'mn1', work_order_id: 'wo2', author_id: 'cg4', body: 'Cleaned coils, monitoring temp overnight.', created_at: atTime(daysAgo(2), '18:20') },
  { id: 'mn2', work_order_id: 'wo2', author_id: 'cg4', body: 'Still 41°F — ordering replacement thermostat.', created_at: atTime(daysAgo(1), '08:05') },
];
