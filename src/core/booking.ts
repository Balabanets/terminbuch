import { randomKey, type Client } from './auth.ts';
import { UserError, type Store } from './db.ts';
import { queueAppointmentMail, queueStaffNotice } from './mail.ts';
import { settings, type Lang } from './settings.ts';
import { freeSlots, type Service } from './slots.ts';
import { HOUR, MIN, toLocal } from './time.ts';

export type Status = 'booked' | 'done' | 'noshow' | 'cancelled';
export type Appointment = {
  id: number; uid: string; client_id: number; specialist_id: number; service_id: number; start_at: number; end_at: number; block_end: number;
  mode: 'onsite' | 'video'; status: Status; price: number | null; paid_at: number | null; paid_by: 'cash' | 'card' | 'transfer' | null;
  name: string; phone: string; message: string; lang: Lang; source: 'web' | 'staff'; created_at: number; sequence: number;
  reminded_at: number | null; cancelled_at: number | null; cancelled_by: 'client' | 'staff' | null;
};
export type AppointmentView = Appointment & { service: string; specialist: string; video_url: string; email: string | null };

const VIEW = `SELECT a.*, s.name service, p.name specialist, p.video_url, c.email
  FROM appointments a JOIN services s ON s.id = a.service_id JOIN specialists p ON p.id = a.specialist_id JOIN clients c ON c.id = a.client_id`;

export const byUid = (db: Store, uid: string) => db.get<AppointmentView>(`${VIEW} WHERE a.uid = ?`, uid);
export const byId = (db: Store, id: number) => db.get<AppointmentView>(`${VIEW} WHERE a.id = ?`, id);
/** Termine im Zeitraum, auf Wunsch nur einer Person */
export const between = (db: Store, from: number, to: number, specialistId: number | null) =>
  db.all<AppointmentView>(`${VIEW} WHERE a.start_at < ? AND a.end_at > ? AND (? IS NULL OR a.specialist_id = ?) ORDER BY a.start_at`, to, from, specialistId, specialistId);
export const ofClient = (db: Store, clientId: number, specialistId: number | null = null) =>
  db.all<AppointmentView>(`${VIEW} WHERE a.client_id = ? AND (? IS NULL OR a.specialist_id = ?) ORDER BY a.start_at DESC`, clientId, specialistId, specialistId);

export type Contact = { name: string; email: string; phone: string };

export function cleanContact(c: Contact, needEmail: boolean): Contact {
  const name = c.name.replace(/\s+/g, ' ').trim();
  const email = c.email.trim().toLowerCase();
  const phone = c.phone.trim();
  if (name.length < 2 || name.length > 100) throw new UserError('name');
  if (email ? !/^[^\s@<>",;]+@[^\s@<>",;]+\.[^\s@<>",;.]{2,}$/.test(email) || email.length > 200 : needEmail) throw new UserError('email');
  if (phone && !/^\+?[\d\s()/.-]{5,30}$/.test(phone)) throw new UserError('phone');
  return { name, email, phone };
}

function findOrCreateClient(db: Store, c: Contact, lang: Lang, now: number) {
  const known = c.email && db.get<Client>('SELECT * FROM clients WHERE email = ?', c.email);
  if (known) return known.id;
  return db.run('INSERT INTO clients (name, email, phone, lang, created_at) VALUES (?, ?, ?, ?, ?)', c.name, c.email || null, c.phone, lang, now).id;
}

export type NewBooking = {
  serviceId: number; specialistId: number | null; start: number; mode: 'onsite' | 'video'; contact: Contact; clientId?: number;
  message?: string; lang: Lang; source: 'web' | 'staff';
};

const offers = (db: Store, serviceId: number, specialistId: number) =>
  !!db.get('SELECT 1 FROM offers o JOIN specialists p ON p.id = o.specialist_id WHERE o.service_id = ? AND o.specialist_id = ? AND p.active = 1', serviceId, specialistId);

/**
 * Bucht einen Termin. Online gelten Arbeitszeiten, Vorlauf und Obergrenze, und die Uhrzeit muss wirklich angeboten sein.
 * Am Empfang darf man außerhalb der Arbeitszeiten eintragen, doppelt belegen darf niemand.
 */
export function book(db: Store, b: NewBooking, now = Date.now()): AppointmentView {
  const contact = cleanContact(b.contact, b.source === 'web');
  const message = (b.message ?? '').trim().slice(0, 500);
  return db.tx(() => {
    const s = settings(db);
    const service = db.get<Service>('SELECT * FROM services WHERE id = ? AND active = 1', b.serviceId);
    if (!service || (service.mode !== 'both' && service.mode !== b.mode)) throw new UserError('service');
    if (!Number.isSafeInteger(b.start)) throw new UserError('taken');

    let specialistId = b.specialistId;
    if (b.source === 'web') {
      const { date } = toLocal(b.start, s.timezone);
      const slot = freeSlots(db, { serviceId: service.id, specialistId, from: date, days: 1, now })[0].slots.find((x) => x.start === b.start);
      if (!slot) throw new UserError('taken');
      // „Egal bei wem“: wer rund um diesen Tag am wenigsten Termine hat
      specialistId ??= slot.specialists
        .map((id) => ({ id, n: between(db, b.start - 12 * HOUR, b.start + 12 * HOUR, id).filter((a) => a.status !== 'cancelled').length }))
        .sort((x, y) => x.n - y.n)[0].id;
    } else if (!specialistId || !offers(db, service.id, specialistId)) {
      throw new UserError('service');
    }

    const clientId = b.clientId ?? findOrCreateClient(db, contact, b.lang, now);
    if (b.source === 'web') {
      const open = db.get<{ n: number }>("SELECT count(*) n FROM appointments WHERE client_id = ? AND status = 'booked' AND start_at > ?", clientId, now)!.n;
      if (open >= s.maxOpen) throw new UserError('maxOpen');
    }
    const end = b.start + service.duration * MIN;
    const { id } = db.run(
      `INSERT INTO appointments (uid, client_id, specialist_id, service_id, start_at, end_at, block_end, mode, price, name, phone, message, lang, source, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      randomKey(), clientId, specialistId, service.id, b.start, end, end + service.buffer * MIN, b.mode, service.price, contact.name, contact.phone, message, b.lang, b.source, now,
    );
    const a = byId(db, id)!;
    if (b.start > now) queueAppointmentMail(db, 'booked', a, now);
    if (b.source === 'web') queueStaffNotice(db, 'booked', a, now);
    return a;
  });
}

/** Darf der Kunde diesen Termin noch selbst ändern? */
export const changeable = (db: Store, a: Appointment, now = Date.now()) =>
  a.status === 'booked' && a.start_at > now && a.start_at - now >= settings(db).cancelHours * HOUR;

export function cancel(db: Store, id: number, by: 'client' | 'staff', now = Date.now()) {
  db.tx(() => {
    const a = byId(db, id);
    if (!a || a.status !== 'booked') throw new UserError('state');
    if (by === 'client' && !changeable(db, a, now)) throw new UserError('late');
    db.run("UPDATE appointments SET status = 'cancelled', cancelled_at = ?, cancelled_by = ?, sequence = sequence + 1 WHERE id = ?", now, by, id);
    const after = byId(db, id)!;
    if (a.start_at > now) queueAppointmentMail(db, 'cancelled', after, now);
    if (by === 'client') queueStaffNotice(db, 'cancelled', after, now);
  });
}

export function move(db: Store, id: number, start: number, by: 'client' | 'staff', specialistId: number | null = null, now = Date.now()) {
  db.tx(() => {
    const a = byId(db, id);
    if (!a || a.status !== 'booked') throw new UserError('state');
    if (!Number.isSafeInteger(start)) throw new UserError('taken');
    if (by === 'client') {
      if (!changeable(db, a, now)) throw new UserError('late');
      const { date } = toLocal(start, settings(db).timezone);
      const [day] = freeSlots(db, { serviceId: a.service_id, specialistId: a.specialist_id, from: date, days: 1, ignore: id, now });
      if (!day.slots.some((x) => x.start === start)) throw new UserError('taken');
    }
    const who = (by === 'staff' && specialistId) || a.specialist_id;
    if (who !== a.specialist_id && !offers(db, a.service_id, who)) throw new UserError('service');
    if (start === a.start_at && who === a.specialist_id) return;
    db.run('UPDATE appointments SET start_at = ?, end_at = ?, block_end = ?, specialist_id = ?, sequence = sequence + 1, reminded_at = NULL WHERE id = ?',
      start, start + a.end_at - a.start_at, start + a.block_end - a.start_at, who, id);
    const after = byId(db, id)!;
    if (start > now) queueAppointmentMail(db, 'moved', after, now);
    if (by === 'client') queueStaffNotice(db, 'moved', after, now);
  });
}

/** Nach dem Termin: erschienen, nicht erschienen oder zurück auf offen */
/** Erschienen oder nicht steht erst fest, wenn der Termin begonnen hat */
export function setOutcome(db: Store, id: number, status: 'booked' | 'done' | 'noshow', now = Date.now()) {
  if (!db.run("UPDATE appointments SET status = ? WHERE id = ? AND status <> 'cancelled' AND (? = 'booked' OR start_at <= ?)", status, id, status, now).changes) throw new UserError('state');
}

export function setPaid(db: Store, id: number, by: Appointment['paid_by'], now = Date.now()) {
  if (!db.run("UPDATE appointments SET paid_by = ?, paid_at = ? WHERE id = ? AND status <> 'cancelled'", by, by ? now : null, id).changes) throw new UserError('state');
}

/** Alle Daten einer Person (Auskunft nach Art. 15 DSGVO) */
export function exportClient(db: Store, id: number, withNotes: boolean) {
  const tz = settings(db).timezone;
  const when = (ms: number | null) => (ms === null ? null : new Date(ms).toLocaleString('sv-SE', { timeZone: tz }).slice(0, 16));
  const c = db.get<Client>('SELECT * FROM clients WHERE id = ?', id)!;
  return {
    name: c.name, email: c.email, phone: c.phone, language: c.lang, since: when(c.created_at),
    appointments: ofClient(db, id).map((a) => ({
      start: when(a.start_at), end: when(a.end_at), service: JSON.parse(a.service), with: a.specialist, mode: a.mode, status: a.status,
      price: a.price === null ? null : a.price / 100, paid: when(a.paid_at), name: a.name, phone: a.phone, message: a.message, booked: when(a.created_at),
    })),
    ...(withNotes && {
      notes: db.all<{ text: string; created_at: number }>('SELECT text, created_at FROM notes WHERE client_id = ? ORDER BY created_at', id)
        .map((n) => ({ date: when(n.created_at), text: n.text })),
    }),
  };
}

/** Löscht alles Persönliche. Termine bleiben ohne Namen stehen, damit Belegung und Umsatz stimmen. */
export function eraseClient(db: Store, id: number, now = Date.now()) {
  db.tx(() => {
    if (db.get("SELECT 1 FROM appointments WHERE client_id = ? AND status = 'booked' AND start_at > ?", id, now)) throw new UserError('hasOpen');
    db.run("UPDATE clients SET name = '–', email = NULL, phone = '', erased_at = ? WHERE id = ?", now, id);
    db.run("UPDATE appointments SET name = '–', phone = '', message = '' WHERE client_id = ?", id);
    for (const t of ['notes', 'outbox', 'sessions', 'login_links']) db.run(`DELETE FROM ${t} WHERE client_id = ?`, id);
  });
}
