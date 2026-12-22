'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { audit, closeSession, login, openSession, type Client } from '../../../core/auth.ts';
import { book, cancel, cleanContact, eraseClient, move, setOutcome, setPaid } from '../../../core/booking.ts';
import { store, UserError } from '../../../core/db.ts';
import { demo, guest } from '../../../core/demo.ts';
import { addHolidays, STATES } from '../../../core/holidays.ts';
import { addAbsence, parseHours, saveService, saveSpecialist, saveUser } from '../../../core/manage.ts';
import { isLang, saveSettings, settings, type Settings } from '../../../core/settings.ts';
import { addDays, dayStart, isDate, parseClock, toUtc } from '../../../core/time.ts';
import { attempt, dropSession, int, ip, mayOpenClient, notInDemo, ownAppointment, setSession, staff, str, text3, type Result } from '../../server.ts';

const langOf = (f: FormData) => (isLang(str(f, 'lang')) ? str(f, 'lang') : 'de');
/** Führt eine Änderung aus und baut danach die Seite neu auf */
const change = (fn: () => Promise<string | void>) => attempt(async () => {
  const r = await fn();
  revalidatePath('/', 'layout');
  return r;
});

export async function signIn(_: Result, f: FormData): Promise<Result> {
  const r = await attempt(async () => setSession('team', await login(store(), str(f, 'email'), String(f.get('password') ?? ''), await ip())));
  if (r.error) return r;
  redirect(`/${langOf(f)}/admin`);
}
/** Nur in der Vorführung: ohne Passwort als Leitung oder als Mitarbeiter hinein */
export async function enterDemo(f: FormData) {
  if (!demo()) return;
  const u = store().get<{ id: number }>('SELECT id FROM users WHERE role = ? ORDER BY id', str(f, 'as') === 'staff' ? 'staff' : 'owner');
  if (u) await setSession('team', openSession(store(), { userId: u.id }));
  redirect(`/${langOf(f)}/admin`);
}
export async function signOut(f: FormData) {
  const token = await dropSession('team');
  if (token) closeSession(store(), token);
  redirect(`/${langOf(f)}/admin/login`);
}

function moment(f: FormData) {
  const date = str(f, 'date');
  const minutes = parseClock(str(f, 'time'));
  const ms = isDate(date) && minutes !== null ? toUtc(date, minutes, settings(store()).timezone) : null;
  if (ms === null) throw new UserError('period');
  return ms;
}

export async function createAppointment(_: Result, f: FormData): Promise<Result> {
  let target = '';
  const r = await change(async () => {
    const { db, user } = await staff();
    const clientId = int(f, 'client') ?? undefined;
    if (clientId && !mayOpenClient(user, clientId)) throw new UserError('forbidden');
    const known = clientId ? db.get<Client>('SELECT * FROM clients WHERE id = ? AND erased_at IS NULL', clientId) : undefined;
    if (clientId && !known) throw new UserError('state');
    const a = book(db, {
      serviceId: int(f, 'service') ?? 0, specialistId: user.role === 'owner' ? int(f, 'person') : user.specialist_id, start: moment(f), mode: str(f, 'mode') === 'video' ? 'video' : 'onsite',
      contact: known ? { name: known.name, email: known.email ?? '', phone: known.phone } : demo() ? guest(db) : { name: str(f, 'name'), email: str(f, 'email'), phone: str(f, 'phone') },
      clientId, message: demo() ? '' : str(f, 'message', 500), lang: isLang(known?.lang) ? known.lang : 'de', source: 'staff',
    });
    target = `/${langOf(f)}/admin?d=${str(f, 'date')}&a=${a.id}`;
  });
  if (r.error) return r;
  redirect(target);
}

/** Ein Knopf, eine Änderung am Termin. `do` sagt, welche. */
export async function changeAppointment(_: Result, f: FormData): Promise<Result> {
  return change(async () => {
    const { db, user } = await staff();
    const a = ownAppointment(user, int(f, 'id') ?? 0);
    const what = str(f, 'do');
    if (what === 'cancel') cancel(db, a.id, 'staff');
    else if (what === 'move') move(db, a.id, moment(f), 'staff', user.role === 'owner' ? int(f, 'person') : null);
    else if (what === 'done' || what === 'noshow' || what === 'booked') setOutcome(db, a.id, what);
    else if (what === 'cash' || what === 'card' || what === 'transfer') setPaid(db, a.id, what);
    else if (what === 'unpaid') setPaid(db, a.id, null);
    else throw new UserError('unknown');
  });
}

async function client(f: FormData) {
  notInDemo();
  const { db, user } = await staff();
  const id = int(f, 'id') ?? 0;
  if (!mayOpenClient(user, id)) throw new UserError('forbidden');
  return { db, user, id };
}
export async function addNote(_: Result, f: FormData): Promise<Result> {
  return change(async () => {
    const { db, user, id } = await client(f);
    const text = str(f, 'text', 5000);
    if (!text || !db.get('SELECT 1 FROM clients WHERE id = ? AND erased_at IS NULL', id)) throw new UserError('unknown');
    db.run('INSERT INTO notes (client_id, user_id, text, created_at) VALUES (?, ?, ?, ?)', id, user.id, text, Date.now());
    audit(db, user.id, 'note', id);
  });
}
export async function editClient(_: Result, f: FormData): Promise<Result> {
  return change(async () => {
    const { db, user, id } = await client(f);
    const c = cleanContact({ name: str(f, 'name'), email: str(f, 'email'), phone: str(f, 'phone') }, false);
    if (c.email && db.get('SELECT 1 FROM clients WHERE email = ? AND id <> ?', c.email, id)) throw new UserError('emailTaken');
    db.run('UPDATE clients SET name = ?, email = ?, phone = ? WHERE id = ? AND erased_at IS NULL', c.name, c.email || null, c.phone, id);
    audit(db, user.id, 'edit', id);
  });
}
export async function removeClient(_: Result, f: FormData): Promise<Result> {
  return change(async () => {
    const { db, user } = await staff(true);
    const id = int(f, 'id') ?? 0;
    eraseClient(db, id);
    audit(db, user.id, 'erase', id);
  });
}

export async function storeService(_: Result, f: FormData): Promise<Result> {
  return change(async () => {
    const { db } = await staff(true);
    const euro = str(f, 'price').replace(',', '.');
    if (euro && !/^\d{1,6}(\.\d{1,2})?$/.test(euro)) throw new UserError('price');
    const mode = str(f, 'mode');
    saveService(db, {
      id: int(f, 'id'), name: text3(f, 'name'), about: text3(f, 'about'), duration: int(f, 'duration') ?? 0, buffer: int(f, 'buffer') ?? 0,
      price: euro ? Math.round(Number(euro) * 100) : null, mode: mode === 'both' || mode === 'video' ? mode : 'onsite', active: f.has('active'),
    });
  });
}
export async function storeSpecialist(_: Result, f: FormData): Promise<Result> {
  return change(async () => {
    const { db } = await staff(true);
    const known = new Set(db.all<{ id: number }>('SELECT id FROM services').map((s) => s.id));
    saveSpecialist(db, {
      id: int(f, 'id'), name: str(f, 'name'), title: text3(f, 'title'), video_url: str(f, 'video', 500), active: f.has('active'),
      services: f.getAll('does').map(Number).filter((n) => known.has(n)), hours: Array.from({ length: 7 }, (_, i) => parseHours(str(f, `h${i + 1}`))),
    });
  });
}
export async function storeAbsence(_: Result, f: FormData): Promise<Result> {
  return change(async () => {
    notInDemo();
    const { db, user } = await staff();
    const from = str(f, 'from');
    const to = str(f, 'to') || from;
    if (!isDate(from) || !isDate(to)) throw new UserError('period');
    const tz = settings(db).timezone;
    const n = addAbsence(db, { specialistId: user.role === 'owner' ? int(f, 'person') : user.specialist_id, start: dayStart(from, tz), end: dayStart(addDays(to, 1), tz), reason: str(f, 'reason') });
    return `n:${n}`;
  });
}
export async function storeHolidays(_: Result, f: FormData): Promise<Result> {
  return change(async () => {
    const { db } = await staff(true);
    if (!STATES[str(f, 'state')]) throw new UserError('unknown');
    return `n:${addHolidays(db, str(f, 'state'))}`;
  });
}
export async function removeAbsence(f: FormData) {
  await change(async () => {
    notInDemo();
    const { db, user } = await staff();
    db.run('DELETE FROM absences WHERE id = ? AND (? IS NULL OR specialist_id = ?)', int(f, 'id'), user.role === 'owner' ? null : user.specialist_id, user.specialist_id);
  });
}
export async function storeUser(_: Result, f: FormData): Promise<Result> {
  return change(async () => {
    const { db, user } = await staff(true);
    const id = int(f, 'id');
    const role = str(f, 'role') === 'owner' ? 'owner' : 'staff';
    await saveUser(db, { id, email: str(f, 'email'), name: str(f, 'name'), role, specialistId: int(f, 'person'), active: !id || f.has('active') || id === user.id, password: String(f.get('password') ?? '') });
  });
}

export async function storeSettings(_: Result, f: FormData): Promise<Result> {
  return change(async () => {
    const { db } = await staff(true);
    const within = (k: string, min: number, max: number) => Math.min(max, Math.max(min, int(f, k) ?? min));
    const link = (k: string) => {
      if (str(f, k, 500) && !/^https?:\/\/\S+$/.test(str(f, k, 500))) throw new UserError('url');
      return str(f, k, 500);
    };
    const mail = (k: string) => {
      if (str(f, k) && !/^\S+@\S+\.\S+$/.test(str(f, k))) throw new UserError('email');
      return str(f, k);
    };
    if (!str(f, 'name')) throw new UserError('name');
    const timezone = str(f, 'timezone');
    try {
      new Intl.DateTimeFormat('de', { timeZone: timezone || 'x' });
    } catch {
      throw new UserError('timezone');
    }
    const stock = str(f, 'stock') as Settings['stock'];
    saveSettings(db, {
      name: str(f, 'name', 80), about: text3(f, 'about'), kind: str(f, 'kind') === 'shop' ? 'shop' : 'practice', stock: ['mint', 'rose', 'sky', 'straw'].includes(stock) ? stock : 'mint',
      address: str(f, 'address'), phone: str(f, 'phone', 40), email: mail('email'), imprintUrl: link('imprint'), privacyUrl: link('privacy'), timezone, pickPerson: f.has('pick'), notifyEmail: mail('notify'),
      step: [5, 10, 15, 20, 30, 60].includes(int(f, 'step') ?? 0) ? int(f, 'step')! : 15, leadHours: within('lead', 0, 720), horizonDays: within('horizon', 1, 365), cancelHours: within('cancel', 0, 720),
      reminderHours: within('remind', 0, 168), maxOpen: within('max', 1, 50),
    });
  });
}
export async function retryMessage(f: FormData) {
  await change(async () => {
    const { db } = await staff(true);
    db.run("UPDATE outbox SET state = 'waiting', attempts = 0, next_at = ?, error = '' WHERE id = ? AND state = 'failed' AND kind <> 'login'", Date.now(), int(f, 'id'));
  });
}
