import { book, cancel, setOutcome, setPaid } from './booking.ts';
import type { Store } from './db.ts';
import { addHolidays, holidays } from './holidays.ts';
import { addAbsence, parseHours, saveService, saveSpecialist } from './manage.ts';
import { saveSettings, settings, type Settings, type Text } from './settings.ts';
import type { Service } from './slots.ts';
import { addDays, DAY, dayStart, toLocal, toUtc, weekday } from './time.ts';

type Demo = {
  settings: Partial<Settings>;
  services: [name: Text, duration: number, buffer: number, cents: number | null, mode?: Service['mode']][];
  people: { name: string; title: Text; does: number[]; week: string[]; video?: string }[];
};

export const DEMOS: Record<string, Demo> = {
  praxis: {
    settings: {
      name: 'Praxis am Kornspeicher', kind: 'practice', stock: 'mint', step: 30, address: 'Beispielstraße 4, 12345 Musterstadt', phone: '01234 567 80', email: 'praxis@example.com',
      about: { de: 'Physiotherapie und Ernährungsberatung', en: 'Physiotherapy and nutrition advice', uk: 'Фізіотерапія та консультації з харчування' },
    },
    services: [
      [{ de: 'Krankengymnastik', en: 'Physiotherapy session', uk: 'Лікувальна гімнастика' }, 30, 0, 3400],
      [{ de: 'Manuelle Therapie', en: 'Manual therapy', uk: 'Мануальна терапія' }, 30, 5, 3900],
      [{ de: 'Lymphdrainage', en: 'Lymphatic drainage', uk: 'Лімфодренаж' }, 45, 10, 5200],
      [{ de: 'Ernährungsberatung, Erstgespräch', en: 'Nutrition advice, first visit', uk: 'Консультація з харчування, перша' }, 60, 10, 8500, 'both'],
      [{ de: 'Ernährungsberatung, Folgetermin', en: 'Nutrition advice, follow-up', uk: 'Консультація з харчування, повторна' }, 30, 5, 4500, 'both'],
    ],
    people: [
      { name: 'Anna Berger', title: { de: 'Physiotherapeutin', en: 'Physiotherapist', uk: 'Фізіотерапевтка' }, does: [0, 1, 2], week: ['8-12:30, 13:30-17', '8-12:30, 13:30-17', '8-13', '10-14, 15-19', '8-13', '', ''] },
      { name: 'Jonas Wirtz', title: { de: 'Physiotherapeut', en: 'Physiotherapist', uk: 'Фізіотерапевт' }, does: [0, 1], week: ['12-19', '8-12, 13-17', '8-12, 13-17', '8-12, 13-17', '8-14', '', ''] },
      { name: 'Olena Marchuk', title: { de: 'Ernährungsberaterin', en: 'Nutritionist', uk: 'Дієтологиня' }, does: [3, 4], week: ['9-13', '', '9-13, 14-18', '14-19', '9-13', '', ''], video: 'https://video.example.com/olena' },
    ],
  },
  salon: {
    settings: {
      name: 'Salon Nordlicht', kind: 'shop', stock: 'rose', address: 'Beispielallee 12, 12345 Musterstadt', phone: '01234 567 81', email: 'salon@example.com', cancelHours: 12, step: 30,
      about: { de: 'Friseur für Damen und Herren', en: 'Hairdresser for women and men', uk: 'Перукарня для жінок і чоловіків' },
    },
    services: [
      [{ de: 'Damenhaarschnitt', en: "Women's haircut", uk: 'Жіноча стрижка' }, 60, 0, 4800],
      [{ de: 'Herrenhaarschnitt', en: "Men's haircut", uk: 'Чоловіча стрижка' }, 30, 0, 2900],
      [{ de: 'Ansatzfarbe und Schnitt', en: 'Root colour and cut', uk: 'Фарбування коренів і стрижка' }, 120, 0, 9800],
      [{ de: 'Bart in Form', en: 'Beard trim', uk: 'Корекція бороди' }, 15, 0, 1500],
    ],
    people: [
      { name: 'Mira', title: { de: 'Inhaberin', en: 'Owner', uk: 'Власниця' }, does: [0, 1, 2], week: ['', '9-18', '9-18', '9-20', '9-18', '9-14', ''] },
      { name: 'Deniz', title: { de: 'Friseur und Barbier', en: 'Hairdresser and barber', uk: 'Перукар і барбер' }, does: [0, 1, 3], week: ['', '10-19', '10-19', '10-20', '10-19', '9-14', ''] },
    ],
  },
  werkstatt: {
    settings: {
      name: 'Werkstatt Kolbe & Tochter', kind: 'shop', stock: 'straw', pickPerson: false, step: 30, address: 'Beispielweg 27, 12345 Musterstadt', phone: '01234 567 82', email: 'werkstatt@example.com',
      about: { de: 'Autowerkstatt für alle Marken', en: 'Car repair for all makes', uk: 'Автосервіс для всіх марок' },
    },
    services: [
      [{ de: 'Reifenwechsel, 4 Räder', en: 'Wheel change, 4 wheels', uk: 'Заміна коліс, 4 шт.' }, 30, 0, 3900],
      [{ de: 'Ölwechsel mit Filter', en: 'Oil and filter change', uk: 'Заміна оливи з фільтром' }, 45, 15, 8900],
      [{ de: 'Bremsen prüfen', en: 'Brake check', uk: 'Перевірка гальм' }, 30, 0, 2500],
      [{ de: 'Inspektion', en: 'Service inspection', uk: 'Технічне обслуговування' }, 120, 15, 19900],
      [{ de: 'Fehlersuche', en: 'Fault diagnosis', uk: 'Діагностика' }, 60, 0, 7500],
    ],
    people: [
      { name: 'Hebebühne 1', title: {}, does: [0, 1, 2, 3, 4], week: [...Array<string>(5).fill('7:30-12, 13-17'), '', ''] },
      { name: 'Hebebühne 2', title: {}, does: [0, 1, 2, 3], week: [...Array<string>(5).fill('7:30-12, 13-17'), '', ''] },
      { name: 'Reifenplatz', title: {}, does: [0, 2], week: [...Array<string>(4).fill('8-12, 13-17'), '8-15', '8-13', ''] },
    ],
  },
};

const FIRST = ['Lena', 'Karim', 'Petra', 'Oleh', 'Sabine', 'Tom', 'Nina', 'Dirk', 'Emine', 'Paul', 'Iryna', 'Markus', 'Julia', 'Ali', 'Heike', 'Stefan', 'Marta', 'Felix', 'Ute', 'Daria', 'Jan', 'Aylin', 'Georg'];
const LAST = ['Hoffmann', 'Yilmaz', 'Schuster', 'Bondarenko', 'Krüger', 'Albrecht', 'Kowalska', 'Baumann', 'Aydin', 'Richter', 'Savchuk', 'Lehmann', 'Brandt', 'Demir', 'Vogt', 'Busch', 'Nowak', 'Arnold', 'Seidel', 'Melnyk', 'Peters', 'Kaya', 'Lindner'];
const PEOPLE = 110;

/** Erfundener Betrieb mit vier Wochen Kalender. Nur für eine leere Datenbank. */
export function seed(db: Store, demo: Demo, now = Date.now()) {
  if (db.get('SELECT 1 FROM services') || db.get('SELECT 1 FROM clients')) throw new Error('Die Datenbank ist nicht leer.');
  db.tx(() => {
    saveSettings(db, demo.settings);
    const tz = settings(db).timezone;
    const services = demo.services.map(([name, duration, buffer, price, mode]) => saveService(db, { id: null, name, about: {}, duration, buffer, price, mode: mode ?? 'onsite', active: true }));
    const people = demo.people.map((p) => saveSpecialist(db, {
      id: null, name: p.name, title: p.title, video_url: p.video ?? '', active: true, services: p.does.map((i) => services[i]), hours: p.week.map(parseHours),
    }));

    let r = 7; // fester Zufall, damit die Vorführung immer gleich aussieht
    const rnd = (n: number) => ((r = (r * 48271) % 2147483647) >>> 3) % n;
    const today = toLocal(now, tz).date;
    const pay = ['card', 'cash', 'transfer'] as const;
    for (let d = -14; d <= 14; d++) {
      const date = addDays(today, d);
      if (holidays(Number(date.slice(0, 4)), 'NW').some(([h]) => h === date)) continue;
      const seen = new Set<number>();
      demo.people.forEach((p, i) => {
        for (const [from, to] of parseHours(p.week[weekday(date) - 1])) {
          for (let m = from; m < to; ) {
            const k = p.does[rnd(p.does.length)];
            const [, duration, buffer, , mode] = demo.services[k];
            if (m + duration > to) break;
            const start = toUtc(date, m, tz)!;
            if (rnd(10) < (d < 0 ? 8 : d < 5 ? 6 : 3)) {
              let c = rnd(PEOPLE);
              while (seen.has(c)) c = (c + 1) % PEOPLE; // niemand kommt zweimal am selben Tag
              seen.add(c);
              const a = book(db, {
                serviceId: services[k], specialistId: people[i], start, mode: mode === 'both' && rnd(2) ? 'video' : 'onsite', lang: 'de', source: 'staff',
                contact: { name: `${FIRST[c % FIRST.length]} ${LAST[(c * 5 + Math.floor(c / FIRST.length)) % LAST.length]}`, email: `kunde${c + 1}@example.com`, phone: `01234 555${c + 100}` },
              }, Math.min(now, start) - (2 + rnd(6)) * DAY);
              if (rnd(5) < 3) db.run("UPDATE appointments SET source = 'web' WHERE id = ?", a.id);
              if (rnd(14) === 0) cancel(db, a.id, 'staff', Math.min(now, start) - DAY);
              else if (a.end_at < now) {
                const came = rnd(15) > 0;
                setOutcome(db, a.id, came ? 'done' : 'noshow', now);
                if (came && rnd(12)) setPaid(db, a.id, pay[rnd(3)], a.end_at);
              }
            }
            m += Math.ceil((duration + buffer) / 15) * 15;
          }
        }
      });
    }
    addHolidays(db, 'NW', now);
    let off = addDays(today, 8);
    while (!parseHours(demo.people[0].week[weekday(off) - 1]).length || holidays(Number(off.slice(0, 4)), 'NW').some(([h]) => h === off)) off = addDays(off, 1);
    addAbsence(db, { specialistId: people[0], start: dayStart(off, tz), end: dayStart(addDays(off, 1), tz), reason: 'Fortbildung' });
    db.run('DELETE FROM outbox'); // Vorführdaten verschicken nichts
  });
}
