// Threaded messaging with per-recipient delivered/read/acknowledged receipts.
import * as Crypto from 'expo-crypto';
import { all, byId, insert } from '../data/store';
import { getSession, isAdmin } from './session';

function myRecipientRow(messageId) {
  const s = getSession();
  return all('message_recipients').find((r) => r.message_id === messageId && r.recipient_id === s.caregiver.id) ?? null;
}

export async function getInbox() {
  const s = getSession();
  const msgs = all('messages').filter((m) => !m.deleted_at);
  const involved = msgs.filter((m) =>
    m.sender_id === s.caregiver.id || myRecipientRow(m.id));
  const roots = [...new Set(involved.map((m) => m.root_id))];
  return roots.map((rootId) => {
    const thread = msgs.filter((m) => m.root_id === rootId)
      .sort((a, b) => a.created_at.localeCompare(b.created_at));
    const root = thread[0];
    const latest = thread[thread.length - 1];
    const unread = thread.some((m) => { const r = myRecipientRow(m.id); return r && !r.read_at; });
    const needsAck = thread.some((m) => {
      const r = myRecipientRow(m.id);
      return m.type === 'escalation' && r && !r.acknowledged_at;
    });
    const participants = [...new Set(thread.map((m) => m.sender_id))]
      .map((id) => byId('staff', id)).filter(Boolean);
    return { root, latest, unread, needsAck, participants };
  }).sort((a, b) => b.latest.created_at.localeCompare(a.latest.created_at));
}

export async function getThread(rootId) {
  const thread = all('messages').filter((m) => m.root_id === rootId && !m.deleted_at)
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
  const now = new Date().toISOString();
  thread.forEach((m) => {
    const r = myRecipientRow(m.id);
    if (r && !r.read_at) r.read_at = now; // receipt timestamps are the whitelisted update
  });
  return thread;
}

export async function sendMessage({ type, body, recipient_ids, parent_id = null }) {
  const s = getSession();
  if (type === 'broadcast' && !isAdmin()) throw new Error('broadcast is admin only');
  const parent = parent_id ? byId('messages', parent_id) : null;
  const id = Crypto.randomUUID();
  const now = new Date().toISOString();
  const msg = {
    id, created_at: now, sender_id: s.caregiver.id, type, body,
    root_id: parent ? parent.root_id : id, parent_id, deleted_at: null,
  };
  await insert('messages', msg);
  const targets = type === 'broadcast'
    ? all('staff').filter((x) => x.active && x.id !== s.caregiver.id).map((x) => x.id)
    : recipient_ids;
  for (const rid of targets) {
    await insert('message_recipients', { message_id: id, recipient_id: rid, delivered_at: now, read_at: null, acknowledged_at: null });
  }
  return msg;
}

export async function acknowledge(messageId) {
  const r = myRecipientRow(messageId);
  if (r) r.acknowledged_at = new Date().toISOString();
  return r;
}

export async function getUnackedEscalations() {
  const s = getSession();
  return all('messages')
    .filter((m) => m.type === 'escalation' && !m.deleted_at)
    .map((m) => ({ message: m, recipient: myRecipientRow(m.id), sender: byId('staff', m.sender_id) }))
    .filter((x) => x.recipient && !x.recipient.acknowledged_at)
    .sort((a, b) => b.message.created_at.localeCompare(a.message.created_at));
}

export async function getReminders() {
  const s = getSession();
  return all('reminders').filter((r) => r.recipient_id === s.caregiver.id)
    .slice().sort((a, b) => a.due_at.localeCompare(b.due_at));
}

export async function acknowledgeReminder(id) {
  const r = byId('reminders', id);
  if (r) r.status = 'acknowledged';
  return r;
}
