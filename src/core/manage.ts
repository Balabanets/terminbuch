import { hashPassword, randomKey, type User } from './auth.ts';
import { UserError, type Store } from './db.ts';
import type { Text } from './settings.ts';
import type { Service, Span, Specialist } from './slots.ts';
import { clock, DAY, parseClock } from './time.ts';

/** „9:00–12:30, 14:00–18:00“ → Minuten. Leer = frei. */
export function parseHours(text: string): Span[] {
  const spans = text.split(/[,;]/).map((x) => x.trim()).filter(Boolean).map((part): Span => {
    const [a, b, ...rest] = part.split(/\s*(?:-|–|—|bis)\s*/).map((x) => parseClock(/^\d{1,2}$/.test(x) ? `${x}:00` : x));
    if (rest.length || a == null || b == null || a >= b) throw new UserError('hours');
    return [a, b];
  }).sort((x, y) => x[0] - y[0]);
  if (spans.some((s, i) => i > 0 && s[0] < spans[i - 1][1])) throw new UserError('hours');
  return spans;
}
export const formatHours = (spans: Span[]) => spans.map(([a, b]) => `${clock(a)}–${clock(b)}`).join(', ');

const cleanText = (t: Text) =>
  JSON.stringify(Object.fromEntries(Object.entries(t).map(([k, v]) => [k, (v ?? '').trim().slice(0, 300)]).filter(([, v]) => v)));

export type SpecialistForm = { id: number | null; name: string; title: Text; video_url: string; active: boolean; services: number[]; hours: Span[][] };
export function saveSpecialist(db: Store, f: SpecialistForm) {
  const name = f.name.trim();
  if (!name || name.length > 100) throw new UserError('name');
  if (f.video_url && !/^https:\/\/\S+$/.test(f.video_url)) throw new UserError('url');
  return db.tx(() => {
    const row = [name, cleanText(f.title), f.video_url, f.active ? 1 : 0] as const;
    const id = f.id ?? db.run('INSERT INTO specialists (name, title, video_url, active, ical_key, sort) VALUES (?, ?, ?, ?, ?, (SELECT coalesce(max(sort), 0) + 1 FROM specialists))', ...row, randomKey()).id;
    if (f.id) db.run('UPDATE specialists SET name = ?, title = ?, video_url = ?, active = ? WHERE id = ?', ...row, id);
    db.run('DELETE FROM offers WHERE specialist_id = ?', id);
    for (const s of new Set(f.services)) db.run('INSERT INTO offers (specialist_id, service_id) VALUES (?, ?)', id, s);
    db.run('DELETE FROM hours WHERE specialist_id = ?', id);
    f.hours.slice(0, 7).forEach((spans, i) => spans.forEach(([a, b]) => db.run('INSERT INTO hours (specialist_id, weekday, start_min, end_min) VALUES (?, ?, ?, ?)', id, i + 1, a, b)));
    return id;
  });
}

export type ServiceForm = { id: number | null; name: Text; about: Text; duration: number; buffer: number; price: number | null; mode: Service['mode']; active: boolean };
export function saveService(db: Store, f: ServiceForm) {
  const name = cleanText(f.name);
  if (name === '{}') throw new UserError('name');
  if (!(f.duration >= 5 && f.duration <= 720) || !(f.buffer >= 0 && f.buffer <= 240)) throw new UserError('duration');
  if (f.price !== null && !(Number.isInteger(f.price) && f.price >= 0 && f.price < 10_000_000)) throw new UserError('price');
  const row = [name, cleanText(f.about), f.duration, f.buffer, f.price, f.mode, f.active ? 1 : 0] as const;
  if (f.id) {
    db.run('UPDATE services SET name = ?, about = ?, duration = ?, buffer = ?, price = ?, mode = ?, active = ? WHERE id = ?', ...row, f.id);
    return f.id;
  }
  return db.run('INSERT INTO services (name, about, duration, buffer, price, mode, active, sort) VALUES (?, ?, ?, ?, ?, ?, ?, (SELECT coalesce(max(sort), 0) + 1 FROM services))', ...row).id;
}

/** Trägt eine Abwesenheit ein und sagt, wie viele gebuchte Termine darin liegen. Abgesagt wird nichts von allein. */
export function addAbsence(db: Store, a: { specialistId: number | null; start: number; end: number; reason: string }) {
  if (!(a.end > a.start) || a.end - a.start > 400 * DAY) throw new UserError('period');
  db.run('INSERT INTO absences (specialist_id, start_at, end_at, reason) VALUES (?, ?, ?, ?)', a.specialistId, a.start, a.end, a.reason.trim().slice(0, 100));
  return db.get<{ n: number }>("SELECT count(*) n FROM appointments WHERE status = 'booked' AND start_at < ? AND end_at > ? AND (? IS NULL OR specialist_id = ?)", a.end, a.start, a.specialistId, a.specialistId)!.n;
}

export async function saveUser(db: Store, f: { id: number | null; email: string; name: string; role: User['role']; specialistId: number | null; active: boolean; password: string }) {
  const email = f.email.trim().toLowerCase();
  const name = f.name.trim();
  if (!/^\S+@\S+\.\S+$/.test(email)) throw new UserError('email');
  if (!name) throw new UserError('name');
  if (f.role === 'staff' && !f.specialistId) throw new UserError('person');
  const password = f.password || !f.id ? await hashPassword(f.password) : null;
  return db.tx(() => {
    if (db.get('SELECT 1 FROM users WHERE email = ? AND id <> ?', email, f.id ?? 0)) throw new UserError('emailTaken');
    let id = f.id;
    if (id) {
      db.run('UPDATE users SET email = ?, name = ?, role = ?, specialist_id = ?, active = ?, password = coalesce(?, password) WHERE id = ?', email, name, f.role, f.specialistId, f.active ? 1 : 0, password, id);
      if (password || !f.active) db.run('DELETE FROM sessions WHERE user_id = ?', id); // neues Passwort oder gesperrt: überall abmelden
    } else {
      id = db.run('INSERT INTO users (email, name, role, specialist_id, password) VALUES (?, ?, ?, ?, ?)', email, name, f.role, f.specialistId, password).id;
    }
    // ohne aktiven Inhaber käme niemand mehr in die Verwaltung
    if (!db.get("SELECT 1 FROM users WHERE role = 'owner' AND active = 1")) throw new UserError('lastOwner');
    return id;
  });
}

export const allServices = (db: Store, onlyActive = false) => db.all<Service>(`SELECT * FROM services ${onlyActive ? 'WHERE active = 1' : ''} ORDER BY active DESC, sort, id`);
export const allSpecialists = (db: Store, onlyActive = false) => db.all<Specialist>(`SELECT * FROM specialists ${onlyActive ? 'WHERE active = 1' : ''} ORDER BY active DESC, sort, id`);
type HourRow = { weekday: number; start_min: number; end_min: number };
export const hoursOf = (db: Store, id: number): Span[][] => {
  const rows = db.all<HourRow>('SELECT * FROM hours WHERE specialist_id = ? ORDER BY weekday, start_min', id);
  return Array.from({ length: 7 }, (_, i) => rows.filter((r) => r.weekday === i + 1).map((r) => [r.start_min, r.end_min] as Span));
};
/** Öffnungszeiten des Betriebs: alle Arbeitszeiten zusammengelegt */
export function openingHours(db: Store): Span[][] {
  const rows = db.all<HourRow>('SELECT h.* FROM hours h JOIN specialists s ON s.id = h.specialist_id WHERE s.active = 1 ORDER BY weekday, start_min');
  return Array.from({ length: 7 }, (_, i) => rows.filter((r) => r.weekday === i + 1).reduce<Span[]>((out, r) => {
    const last = out.at(-1);
    if (last && r.start_min <= last[1]) last[1] = Math.max(last[1], r.end_min);
    else out.push([r.start_min, r.end_min]);
    return out;
  }, []));
}
