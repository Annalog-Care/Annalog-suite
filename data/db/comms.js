// Seed: comms schema — messages with per-recipient receipts, reminders.
import { daysAgo, daysFromNow, atTime } from '../dates';

export const MESSAGES = [
  { id: 'msg1', created_at: atTime(daysAgo(2), '08:00'), sender_id: 'ad1', type: 'broadcast', body: 'Reminder: fire drill Thursday at 10am. Please review evacuation routes with residents.', root_id: 'msg1', parent_id: null, deleted_at: null },
  { id: 'msg2', created_at: atTime(daysAgo(1), '14:10'), sender_id: 'cg1', type: 'direct', body: 'Grace mentioned her knee is bothering her again after PT.', root_id: 'msg2', parent_id: null, deleted_at: null },
  { id: 'msg3', created_at: atTime(daysAgo(1), '14:25'), sender_id: 'cg2', type: 'direct', body: 'Thanks — I will keep an eye on it during evening rounds.', root_id: 'msg2', parent_id: 'msg2', deleted_at: null },
  { id: 'msg4', created_at: atTime(daysAgo(0), '07:35'), sender_id: 'cg4', type: 'escalation', body: 'Harold SpO2 at 88% this morning — repeated at 90% after rest. Please assess at shift start.', root_id: 'msg4', parent_id: null, deleted_at: null },
  { id: 'msg5', created_at: atTime(daysAgo(3), '16:00'), sender_id: 'cg3', type: 'escalation', body: 'Thomas agitated during dinner, resolved with redirection. FYI for night shift.', root_id: 'msg5', parent_id: null, deleted_at: null },
  { id: 'msg6', created_at: atTime(daysAgo(4), '11:00'), sender_id: 'ad2', type: 'direct', body: 'Malia — new admission paperwork for Walter Pang is in the office.', root_id: 'msg6', parent_id: null, deleted_at: null },
];

export const MESSAGE_RECIPIENTS = [
  ...['ad2', 'cg1', 'cg2', 'cg3', 'cg4'].map((rid) => ({
    message_id: 'msg1', recipient_id: rid,
    delivered_at: atTime(daysAgo(2), '08:00'),
    read_at: rid === 'cg4' ? null : atTime(daysAgo(2), '09:00'), acknowledged_at: null,
  })),
  { message_id: 'msg2', recipient_id: 'cg2', delivered_at: atTime(daysAgo(1), '14:10'), read_at: atTime(daysAgo(1), '14:20'), acknowledged_at: null },
  { message_id: 'msg3', recipient_id: 'cg1', delivered_at: atTime(daysAgo(1), '14:25'), read_at: null, acknowledged_at: null },
  { message_id: 'msg4', recipient_id: 'cg1', delivered_at: atTime(daysAgo(0), '07:35'), read_at: null, acknowledged_at: null }, // the UNACKED escalation
  { message_id: 'msg4', recipient_id: 'ad1', delivered_at: atTime(daysAgo(0), '07:35'), read_at: atTime(daysAgo(0), '08:15'), acknowledged_at: null },
  { message_id: 'msg5', recipient_id: 'cg4', delivered_at: atTime(daysAgo(3), '16:00'), read_at: atTime(daysAgo(3), '21:00'), acknowledged_at: atTime(daysAgo(3), '21:30') },
  { message_id: 'msg6', recipient_id: 'cg1', delivered_at: atTime(daysAgo(4), '11:00'), read_at: atTime(daysAgo(4), '12:00'), acknowledged_at: null },
];

export const REMINDERS = [
  { id: 'rem1', recipient_id: 'cg1', resident_id: 'r1', due_at: atTime(daysAgo(0), '11:30'), body: 'Check Eleanor pre-lunch glucose', status: 'pending' },
  { id: 'rem2', recipient_id: 'cg1', resident_id: 'r2', due_at: atTime(daysAgo(0), '09:00'), body: 'Recheck Harold SpO2 after breakfast', status: 'dispatched' },
  { id: 'rem3', recipient_id: 'cg2', resident_id: 'r5', due_at: atTime(daysFromNow(2), '09:00'), body: 'Prep Dorothy for podiatry appointment', status: 'pending' },
  { id: 'rem4', recipient_id: 'cg3', resident_id: 'r4', due_at: atTime(daysAgo(0), '16:00'), body: 'Shower day — Thomas', status: 'pending' },
  { id: 'rem5', recipient_id: 'cg1', resident_id: 'r6', due_at: atTime(daysAgo(1), '07:00'), body: 'Record Ruth daily weight', status: 'acknowledged' },
  { id: 'rem6', recipient_id: 'cg2', resident_id: 'r7', due_at: atTime(daysAgo(2), '10:00'), body: 'Escort George to cardiology', status: 'cancelled' },
];
