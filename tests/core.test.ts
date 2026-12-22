import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createLoginLink, limit, login, openSession, sessionClient, sessionUser, useLoginLink } from '../src/core/auth.ts';
import { book, byId, cancel, eraseClient, exportClient, move, setOutcome, setPaid, type NewBooking } from '../src/core/booking.ts';
import { Store, UserError } from '../src/core/db.ts';
import { clientCalendar, specialistCalendar } from '../src/core/ics.ts';
import { addHolidays, easter, holidays } from '../src/core/holidays.ts';
import { addAbsence, openingHours, parseHours, saveService, saveSpecialist, saveUser } from '../src/core/manage.ts';
import { DEMOS, seed } from '../src/core/seed.ts';
import { saveSettings, settings } from '../src/core/settings.ts';
import { daySlots, freeSlots } from '../src/core/slots.ts';
import { addDays, clock, dayStart, HOUR, isDate, MIN, toLocal, toUtc, weekday } from '../src/core/time.ts';
import { queueReminders } from '../src/core/worker.ts';

const TZ = 'Europe/Berlin';
const NOW = Date.UTC(2027, 0, 4, 7); // Montag, 4. Januar 2027, 8:00 in Berlin
const at = (date: string, time: string) => toUtc(date, Number(time.slice(0, 2)) * 60 + Number(time.slice(3)), TZ)!;
const code = (c: string) => (e: unknown) => e instanceof UserError && e.code === c;

function shop() {
  const db = new Store(':memory:');
  const cut = saveService(db, { id: null, name: { de: 'Schnitt' }, about: {}, duration: 60, buffer: 15, price: 4800, mode: 'onsite', active: true });
  const talk = saveService(db, { id: null, name: { de: 'Beratung' }, about: {}, duration: 30, buffer: 0, price: null, mode: 'both', active: true });
  const week = Array.from({ length: 7 }, (_, i) => parseHours(i < 5 ? '9-12, 13-17' : ''));
  const mira = saveSpecialist(db, { id: null, name: 'Mira', title: {}, video_url: '', active: true, services: [cut, talk], hours: week });
  const deniz = saveSpecialist(db, { id: null, name: 'Deniz', title: {}, video_url: '', active: true, services: [cut], hours: week });
  const web = (over: Partial<NewBooking> = {}): NewBooking => ({
    serviceId: cut, specialistId: mira, start: at('2027-01-05', '09:00'), mode: 'onsite', lang: 'de', source: 'web',
    contact: { name: 'Lena Hoffmann', email: 'lena@example.com', phone: '01234 112345' }, ...over,
  });
  const times = (date: string, serviceId = cut, specialistId: number | null = mira, now = NOW) =>
    freeSlots(db, { serviceId, specialistId, from: date, days: 1, now })[0].slots.map((s) => clock(s.minutes));
  return { db, cut, talk, mira, deniz, web, times };
}
const karim = { name: 'Karim', email: 'k@example.com', phone: '' };

test('Zeitumstellung: Ortszeit bleibt Ortszeit', () => {
  assert.equal(new Date(at('2027-03-27', '09:00')).toISOString(), '2027-03-27T08:00:00.000Z');
  assert.equal(new Date(at('2027-03-28', '09:00')).toISOString(), '2027-03-28T07:00:00.000Z');
  assert.equal(new Date(at('2027-10-31', '09:00')).toISOString(), '2027-10-31T08:00:00.000Z');
  assert.equal(toUtc('2027-03-28', 150, TZ), null, '2:30 Uhr gibt es an diesem Tag nicht');
  for (const d of ['2027-03-28', '2027-10-31', '2027-07-01']) assert.deepEqual(toLocal(dayStart(d, TZ), TZ), { date: d, minutes: 0 });
  assert.equal(weekday('2027-01-04'), 1);
  assert.equal(weekday('2027-01-10'), 7);
  assert.equal(addDays('2027-02-28', 1), '2027-03-01');
  assert.ok(isDate('2028-02-29') && !isDate('2027-02-29') && !isDate('2027-1-1') && !isDate(null));
});

test('Arbeitszeiten lesen', () => {
  assert.deepEqual(parseHours('9–12:30, 14:00 - 18'), [[540, 750], [840, 1080]]);
  assert.deepEqual(parseHours(''), []);
  for (const bad of ['9', '12-9', '9-12, 11-14', '9-25', 'morgens', '9-10-11']) assert.throws(() => parseHours(bad), code('hours'), bad);
});

test('Freie Zeiten: Dauer, Pause danach, Vorlauf', () => {
  const q = { date: '2027-01-05', tz: TZ, step: 30, duration: 60, buffer: 15, hours: [[540, 720]] as [number, number][], earliest: 0, latest: Infinity };
  const list = (busy: [number, number][]) => daySlots({ ...q, busy }).map((s) => clock(toLocal(s, TZ).minutes));
  assert.deepEqual(list([]), ['09:00', '09:30', '10:00', '10:30', '11:00'], 'die Pause darf nach Ladenschluss liegen');
  assert.deepEqual(list([[at('2027-01-05', '10:00'), at('2027-01-05', '10:30')]]), ['10:30', '11:00'], 'um 9 Uhr fehlt der Platz für die Pause');
  const { times } = shop();
  assert.equal(times('2027-01-04')[0], '10:00', 'zwei Stunden Vorlauf');
  assert.deepEqual(times('2027-01-09'), [], 'Samstag geschlossen');
  assert.deepEqual(times('2027-03-22'), [], 'hinter dem Buchungszeitraum');
});

test('Doppelt belegen geht nicht, auch nicht an der Buchung vorbei', () => {
  const { db, web, times, mira, deniz, cut } = shop();
  const a = book(db, web(), NOW);
  assert.ok(!times('2027-01-05').includes('09:00') && !times('2027-01-05').includes('10:00') && times('2027-01-05').includes('10:15'));
  assert.throws(() => book(db, web({ contact: karim }), NOW), code('taken'));
  assert.throws(() => book(db, web({ source: 'staff', start: at('2027-01-05', '10:00') }), NOW), code('taken'), 'Pause zählt auch am Empfang');
  assert.throws(() => db.run(
    `INSERT INTO appointments (uid, client_id, specialist_id, service_id, start_at, end_at, block_end, mode, name, source, created_at) VALUES ('x', 1, ?, ?, ?, ?, ?, 'onsite', 'x', 'web', 0)`,
    mira, cut, a.start_at + MIN, a.end_at, a.end_at), /overlap/);
  assert.equal(book(db, web({ specialistId: null }), NOW).specialist_id, deniz, 'egal bei wem: wer frei ist');
  cancel(db, a.id, 'staff', NOW);
  assert.ok(times('2027-01-05').includes('09:00'), 'abgesagt gibt die Zeit frei');
  book(db, web({ contact: karim }), NOW);
  assert.throws(() => db.tx(() => db.run("UPDATE appointments SET status = 'booked' WHERE id = ?", a.id)), code('taken'), 'Absage zurücknehmen darf nicht überbuchen');
});

test('Online gilt nur, was angeboten wird', () => {
  const { db, web, talk, deniz } = shop();
  assert.throws(() => book(db, web({ start: at('2027-01-05', '12:15') }), NOW), code('taken'), 'Mittagspause');
  assert.throws(() => book(db, web({ start: at('2027-01-05', '09:07') }), NOW), code('taken'), 'nicht im Raster');
  assert.throws(() => book(db, web({ start: at('2027-01-04', '09:00') }), NOW), code('taken'), 'zu kurzfristig');
  assert.throws(() => book(db, web({ start: NaN }), NOW), code('taken'));
  assert.throws(() => book(db, web({ mode: 'video' }), NOW), code('service'), 'Schnitt gibt es nicht per Video');
  assert.throws(() => book(db, web({ serviceId: talk, specialistId: deniz }), NOW), code('taken'), 'Deniz berät nicht');
  const bad = { name: { name: ' ', email: 'a@example.com', phone: '' }, email: { name: 'Lena', email: 'a@b', phone: '' }, phone: { name: 'Lena', email: 'a@example.com', phone: 'abc' } };
  for (const [field, contact] of Object.entries(bad)) assert.throws(() => book(db, web({ contact }), NOW), code(field));
  assert.equal(book(db, web(), NOW).price, 4800, 'Preis kommt aus der Datenbank');
  saveSettings(db, { maxOpen: 1 });
  assert.throws(() => book(db, web({ start: at('2027-01-06', '09:00') }), NOW), code('maxOpen'));
});

test('Abwesenheit sperrt eine Person oder den ganzen Betrieb', () => {
  const { db, times, mira, deniz, cut, web } = shop();
  book(db, web(), NOW);
  const span = { start: at('2027-01-05', '00:00'), end: at('2027-01-05', '12:00'), reason: '' };
  assert.equal(addAbsence(db, { ...span, specialistId: mira }), 1, 'ein Termin liegt darin');
  assert.equal(times('2027-01-05')[0], '13:00');
  assert.equal(times('2027-01-05', cut, deniz)[0], '09:00');
  addAbsence(db, { start: at('2027-01-06', '00:00'), end: at('2027-01-07', '00:00'), specialistId: null, reason: 'Feiertag' });
  assert.deepEqual(times('2027-01-06', cut, null), []);
  assert.throws(() => addAbsence(db, { specialistId: null, start: 2, end: 1, reason: '' }), code('period'));
});

test('Verlegen und absagen: Fristen und Nachrichten', () => {
  const { db, web, deniz } = shop();
  saveSettings(db, { notifyEmail: 'team@example.com' });
  const a = book(db, web({ start: at('2027-01-06', '09:00') }), NOW);
  move(db, a.id, at('2027-01-06', '09:15'), 'client', null, NOW);
  assert.equal(byId(db, a.id)!.sequence, 1, 'die eigene Zeit blockiert das Verlegen nicht');
  assert.throws(() => move(db, a.id, at('2027-01-06', '12:00'), 'client', null, NOW), code('taken'));
  move(db, a.id, at('2027-01-06', '18:00'), 'staff', deniz, NOW);
  assert.equal(byId(db, a.id)!.specialist, 'Deniz');
  const late = at('2027-01-06', '09:00');
  assert.throws(() => cancel(db, a.id, 'client', late), code('late'));
  cancel(db, a.id, 'staff', late);
  assert.throws(() => cancel(db, a.id, 'staff', late), code('state'));
  assert.deepEqual(db.all<{ recipient: string; kind: string }>('SELECT recipient, kind FROM outbox ORDER BY id').map((x) => `${x.recipient.split('@')[0]} ${x.kind}`),
    ['lena booked', 'team staff', 'lena moved', 'team staff', 'lena moved', 'lena cancelled']);
  assert.ok(!db.get("SELECT 1 FROM outbox WHERE kind = 'staff' AND text LIKE '%Lena%'"), 'Teammeldung nennt keinen Namen');
});

test('Erinnerung: einmal, nicht für Kurzentschlossene, nach Verlegung neu', () => {
  const { db, web } = shop();
  const a = book(db, web({ start: at('2027-01-07', '09:00') }), NOW);
  const n = () => db.get<{ n: number }>("SELECT count(*) n FROM outbox WHERE kind = 'reminder'")!.n;
  queueReminders(db, a.start_at - 25 * HOUR);
  assert.equal(n(), 0);
  queueReminders(db, a.start_at - 23 * HOUR);
  queueReminders(db, a.start_at - 22 * HOUR);
  assert.equal(n(), 1);
  move(db, a.id, at('2027-01-08', '09:00'), 'staff', null, a.start_at - 22 * HOUR);
  queueReminders(db, at('2027-01-07', '10:00'));
  assert.equal(n(), 2);
  const late = at('2027-01-08', '08:00');
  book(db, web({ start: at('2027-01-08', '13:00'), contact: karim }), late);
  queueReminders(db, late + HOUR);
  assert.equal(n(), 2);
});

test('Anmeldung: Passwort, Sperre, Sitzung, Link', async () => {
  const { db, web, mira } = shop();
  const chef = { email: 'Chef@Example.com', name: 'Chefin', role: 'owner' as const, specialistId: null, active: true };
  const id = await saveUser(db, { ...chef, id: null, password: 'langes-passwort' });
  await assert.rejects(login(db, 'chef@example.com', 'falsch', '1'), code('login'));
  await assert.rejects(login(db, 'niemand@example.com', 'langes-passwort', '1'), code('login'));
  const token = await login(db, 'chef@example.com', 'langes-passwort', '1');
  assert.equal(sessionUser(db, token)?.role, 'owner');
  assert.equal(sessionUser(db, token, Date.now() + 13 * HOUR), undefined, 'nach 12 Stunden Pause abgemeldet');
  assert.equal(sessionUser(db, token + 'x'), undefined);
  assert.equal(sessionClient(db, token), undefined, 'eine Teamsitzung ist keine Kundensitzung');
  assert.ok(!db.get('SELECT 1 FROM sessions WHERE hash = ?', token), 'Schlüssel liegt nur als Prüfsumme in der Datenbank');
  for (let i = 0; i < 10; i++) await assert.rejects(login(db, 'chef@example.com', 'falsch', String(i)), code('login'));
  await assert.rejects(login(db, 'chef@example.com', 'langes-passwort', '99'), code('rate'), 'Sperre gilt je Konto, nicht nur je Adresse');
  await assert.rejects(saveUser(db, { ...chef, id, active: false, password: '' }), code('lastOwner'));
  await assert.rejects(saveUser(db, { ...chef, id: null, email: 'x@example.com', role: 'staff', specialistId: mira, password: 'kurz' }), code('password'));
  await assert.rejects(saveUser(db, { ...chef, id: null, password: 'langes-passwort' }), code('emailTaken'));
  await saveUser(db, { ...chef, id, password: 'neues-passwort' });
  assert.equal(sessionUser(db, token), undefined, 'neues Passwort beendet alte Sitzungen');

  const a = book(db, web(), NOW);
  const link = createLoginLink(db, a.client_id);
  assert.equal(sessionClient(db, useLoginLink(db, link)!)?.email, 'lena@example.com');
  assert.equal(useLoginLink(db, link), null, 'Link gilt nur einmal');
  assert.equal(useLoginLink(db, createLoginLink(db, a.client_id, Date.now() - HOUR)), null, 'abgelaufen');
  for (let i = 0; i < 3; i++) limit(db, 'k', 3, MIN, NOW);
  assert.throws(() => limit(db, 'k', 3, MIN, NOW), code('rate'));
  limit(db, 'k', 3, MIN, NOW + 2 * MIN);
});

test('Datenschutz: Auskunft und Löschen', () => {
  const { db, web } = shop();
  const a = book(db, web({ message: 'Allergie' }), NOW);
  setPaid(db, a.id, 'card', NOW);
  const data = exportClient(db, a.client_id, true);
  assert.equal(data.appointments[0].start, '2027-01-05 09:00');
  assert.equal(data.appointments[0].price, 48);
  assert.throws(() => eraseClient(db, a.client_id, NOW), code('hasOpen'));
  assert.throws(() => setOutcome(db, a.id, 'done', NOW), code('state'), 'der Termin war noch nicht');
  setOutcome(db, a.id, 'done', a.end_at);
  const s = openSession(db, { clientId: a.client_id });
  eraseClient(db, a.client_id, a.end_at);
  assert.equal(sessionClient(db, s), undefined);
  const rest = JSON.stringify(['appointments', 'clients', 'outbox', 'notes'].map((t) => db.all(`SELECT * FROM ${t}`)));
  for (const secret of ['Lena', 'lena@', '112345', 'Allergie']) assert.ok(!rest.includes(secret), secret);
  assert.equal(byId(db, a.id)!.price, 4800, 'Umsatz bleibt');
  assert.notEqual(book(db, web({ start: at('2027-01-11', '09:00') }), a.end_at).client_id, a.client_id, 'neue Buchung, neue Akte');
});

test('Feiertage', () => {
  assert.deepEqual([2025, 2026, 2027, 2028, 2038].map(easter), ['2025-04-20', '2026-04-05', '2027-03-28', '2028-04-16', '2038-04-25']);
  const nw = Object.fromEntries(holidays(2027, 'NW').map(([d, n]) => [n, d]));
  assert.equal(Object.keys(nw).length, 11);
  assert.deepEqual([nw.Karfreitag, nw['Christi Himmelfahrt'], nw.Pfingstmontag, nw.Fronleichnam], ['2027-03-26', '2027-05-06', '2027-05-17', '2027-05-27']);
  assert.equal(holidays(2027, 'SN').find(([, n]) => n === 'Buß- und Bettag')![0], '2027-11-17');
  assert.equal(holidays(2027, 'BY').length, 12);
  const { db, times } = shop();
  assert.equal(addHolidays(db, 'NW', NOW), 11);
  assert.equal(addHolidays(db, 'NW', NOW), 0, 'nicht doppelt');
  saveSettings(db, { horizonDays: 365 });
  assert.deepEqual(times('2027-05-06'), []);
  assert.ok(times('2027-05-07').length);
});

test('Kalenderdatei', () => {
  const { db, web } = shop();
  saveSettings(db, { name: 'Müller; Söhne, Friseur mit einem wirklich sehr langen Namen für den Zeilenumbruch', address: 'Weg 1' });
  const a = book(db, web(), NOW);
  const ics = clientCalendar(a, settings(db), NOW);
  assert.match(ics, /DTSTART:20270105T080000Z\r\nDTEND:20270105T090000Z/);
  assert.ok(ics.split('\r\n').every((l) => Buffer.byteLength(l) <= 75));
  assert.ok(ics.replace(/\r\n /g, '').includes('Müller\\; Söhne\\, Friseur'));
  cancel(db, a.id, 'client', NOW);
  const off = clientCalendar(byId(db, a.id)!, settings(db), NOW);
  for (const x of ['METHOD:CANCEL', 'SEQUENCE:1', 'STATUS:CANCELLED']) assert.ok(off.includes(x), x);
  assert.ok(!specialistCalendar([a], 'Mira', settings(db), NOW).includes('Lena'), 'Abo ohne Kundennamen');
});

for (const [name, demo] of Object.entries(DEMOS)) {
  test(`Vorführbetrieb ${name}`, () => {
    const db = new Store(':memory:');
    seed(db, demo, NOW);
    assert.ok(db.get<{ n: number }>('SELECT count(*) n FROM appointments')!.n > 40);
    assert.equal(db.get<{ n: number }>('SELECT count(*) n FROM outbox')!.n, 0);
    assert.ok(openingHours(db)[1].length > 0);
    assert.throws(() => seed(db, demo, NOW), /nicht leer/);
  });
}
