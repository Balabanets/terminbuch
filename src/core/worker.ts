import { byId, type Appointment } from './booking.ts';
import { store, type Store } from './db.ts';
import { demo, demoReset } from './demo.ts';
import { SESSION_MAX } from './auth.ts';
import { deliver, queueAppointmentMail } from './mail.ts';
import { settings } from './settings.ts';
import { DAY, HOUR } from './time.ts';

export function queueReminders(db: Store, now = Date.now()) {
  const span = settings(db).reminderHours * HOUR;
  if (!span) return;
  // Wer erst kurz vorher bucht, hat gerade eine Bestätigung bekommen und braucht keine Erinnerung
  const due = db.all<Appointment>(
    "SELECT * FROM appointments WHERE status = 'booked' AND reminded_at IS NULL AND start_at > ? AND start_at <= ? AND created_at < start_at - ?",
    now, now + span, span,
  );
  for (const a of due) {
    db.tx(() => {
      db.run('UPDATE appointments SET reminded_at = ? WHERE id = ?', now, a.id);
      queueAppointmentMail(db, 'reminder', byId(db, a.id)!, now);
    });
  }
}

export function cleanUp(db: Store, now = Date.now()) {
  db.run('DELETE FROM hits WHERE at < ?', now - DAY);
  db.run('DELETE FROM login_links WHERE expires_at < ?', now);
  db.run('DELETE FROM sessions WHERE created_at < ?', now - SESSION_MAX);
  db.run('DELETE FROM outbox WHERE created_at < ?', now - 30 * DAY);
  db.run('DELETE FROM audit WHERE at < ?', now - 365 * DAY);
}

const g = globalThis as { __worker?: NodeJS.Timeout };
export function startWorker() {
  if (g.__worker) return;
  let busy = false;
  let cleaned = 0;
  const reset = demo() ? demoReset() : null;
  const run = async () => {
    if (busy) return;
    busy = true;
    try {
      const db = store();
      const now = Date.now();
      if (reset) return await reset(db, now); // in der Vorführung wird nichts verschickt
      queueReminders(db, now);
      await deliver(db, now);
      if (now - cleaned > HOUR) {
        cleanUp(db, now);
        cleaned = now;
      }
    } catch (e) {
      console.error('worker', e);
    } finally {
      busy = false;
    }
  };
  g.__worker = setInterval(run, 10_000);
  void run();
}
