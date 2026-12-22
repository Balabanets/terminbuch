import type { Store } from './db.ts';
import { settings } from './settings.ts';
import { addDays, dayStart, toLocal, weekday } from './time.ts';

export const STATES: Record<string, string> = {
  BW: 'Baden-Württemberg', BY: 'Bayern', BE: 'Berlin', BB: 'Brandenburg', HB: 'Bremen', HH: 'Hamburg', HE: 'Hessen', MV: 'Mecklenburg-Vorpommern', NI: 'Niedersachsen',
  NW: 'Nordrhein-Westfalen', RP: 'Rheinland-Pfalz', SL: 'Saarland', SN: 'Sachsen', ST: 'Sachsen-Anhalt', SH: 'Schleswig-Holstein', TH: 'Thüringen',
};

/** Ostersonntag nach dem gregorianischen Kalender (Verfahren von Meeus) */
export function easter(y: number) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100;
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const n = h + l - 7 * Math.floor((a + 11 * h + 22 * l) / 451) + 114;
  return `${y}-${String(Math.floor(n / 31)).padStart(2, '0')}-${String((n % 31) + 1).padStart(2, '0')}`;
}

/** Gesetzliche Feiertage eines Bundeslands. Regelungen einzelner Gemeinden (Augsburg, Teile von Bayern, Sachsen, Thüringen) fehlen bewusst. */
export function holidays(year: number, state: string): [date: string, name: string][] {
  const e = easter(year);
  const only = (list: string, date: string, name: string): [string, string][] => (list.split(' ').includes(state) ? [[date, name]] : []);
  const repent = Array.from({ length: 7 }, (_, i) => `${year}-11-${16 + i}`).find((d) => weekday(d) === 3)!;
  return ([
    [`${year}-01-01`, 'Neujahr'], [addDays(e, -2), 'Karfreitag'], [addDays(e, 1), 'Ostermontag'], [`${year}-05-01`, 'Tag der Arbeit'], [addDays(e, 39), 'Christi Himmelfahrt'],
    [addDays(e, 50), 'Pfingstmontag'], [`${year}-10-03`, 'Tag der Deutschen Einheit'], [`${year}-12-25`, '1. Weihnachtstag'], [`${year}-12-26`, '2. Weihnachtstag'],
    ...only('BW BY ST', `${year}-01-06`, 'Heilige Drei Könige'), ...only('BE MV', `${year}-03-08`, 'Frauentag'), ...only('BW BY HE NW RP SL', addDays(e, 60), 'Fronleichnam'),
    ...only('SL', `${year}-08-15`, 'Mariä Himmelfahrt'), ...only('TH', `${year}-09-20`, 'Weltkindertag'), ...only('BB HB HH MV NI SN ST SH TH', `${year}-10-31`, 'Reformationstag'),
    ...only('BW BY NW RP SL', `${year}-11-01`, 'Allerheiligen'), ...only('SN', repent, 'Buß- und Bettag'),
  ] as [string, string][]).sort((x, y) => x[0].localeCompare(y[0]));
}

/** Trägt die Feiertage der nächsten zwölf Monate als Schließtage ein, schon vorhandene nur einmal */
export function addHolidays(db: Store, state: string, now = Date.now()) {
  const tz = settings(db).timezone;
  const today = toLocal(now, tz).date;
  const year = Number(today.slice(0, 4));
  const list = [...holidays(year, state), ...holidays(year + 1, state)].filter(([d]) => d >= today && d <= addDays(today, 365));
  return db.tx(() => list.reduce((n, [date, name]) => {
    const start = dayStart(date, tz);
    if (db.get('SELECT 1 FROM absences WHERE specialist_id IS NULL AND start_at <= ? AND end_at > ?', start, start)) return n;
    db.run('INSERT INTO absences (specialist_id, start_at, end_at, reason) VALUES (NULL, ?, ?, ?)', start, dayStart(addDays(date, 1), tz), name);
    return n + 1;
  }, 0));
}
