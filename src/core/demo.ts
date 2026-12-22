import type { Contact } from './booking.ts';
import type { Store } from './db.ts';
import { saveUser } from './manage.ts';
import { DEMOS, seed } from './seed.ts';
import { HOUR, MIN } from './time.ts';
import { randomKey } from './auth.ts';

/**
 * Öffentliche Vorführung: DEMO=praxis|salon|werkstatt. Jeder darf ohne Passwort in die Verwaltung, darum
 * wird nichts gespeichert, was ein Besucher über sich eintippt, es geht keine E-Mail hinaus und Texte sind gesperrt.
 */
export const demo = () => (DEMOS[process.env.DEMO ?? ''] ? process.env.DEMO! : null);

export function guest(db: Store): Contact {
  const n = db.get<{ n: number }>('SELECT coalesce(max(id), 0) + 1 n FROM clients')!.n;
  return { name: `Gast ${n}`, email: `gast${n}@example.com`, phone: '' };
}

export async function resetDemo(db: Store, now = Date.now()) {
  const password = randomKey(24); // kennt niemand, der Zugang läuft über die Knöpfe
  db.tx(() => {
    db.sql.exec('PRAGMA defer_foreign_keys = ON');
    for (const { name } of db.all<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")) db.run(`DELETE FROM "${name}"`);
    const { settings, ...rest } = DEMOS[demo()!];
    // Der Betrieb ist erfunden, der Betreiber der Vorführung nicht: seine Angaben gehören in den Fuß
    seed(db, { ...rest, settings: { ...settings, imprintUrl: process.env.DEMO_IMPRINT_URL ?? '', privacyUrl: process.env.DEMO_PRIVACY_URL ?? '' } }, now);
  });
  const p = db.get<{ id: number; name: string }>('SELECT id, name FROM specialists ORDER BY id')!;
  const base = { id: null, active: true, password };
  await saveUser(db, { ...base, email: 'leitung@example.com', name: 'Leitung', role: 'owner', specialistId: null });
  await saveUser(db, { ...base, email: 'team@example.com', name: p.name, role: 'staff', specialistId: p.id });
}

/** Alle drei Stunden von vorn, aber nicht, während gerade jemand ausprobiert; spätestens nach zwölf Stunden */
export function demoReset() {
  let start = 0, touched = 0, changes = -1;
  return async (db: Store, now = Date.now()) => {
    const n = db.get<{ n: number }>('SELECT total_changes() n')!.n;
    if (n !== changes) [changes, touched] = [n, now];
    if (start && now - start < 3 * HOUR) return;
    if (start && now - start < 12 * HOUR && now - touched < 30 * MIN) return;
    await resetDemo(db, now);
    start = now;
  };
}
