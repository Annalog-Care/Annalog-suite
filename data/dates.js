// Tiny date helpers shared by seed data and api modules. All ISO strings.
export function todayISO() { return new Date().toISOString().slice(0, 10); }
export function daysAgo(n) { const d = new Date(); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10); }
export function daysFromNow(n) { return daysAgo(-n); }
export function atTime(dayISO, hhmm) { return new Date(`${dayISO}T${hhmm}:00`).toISOString(); }
