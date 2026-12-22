/** Alle Zeitpunkte liegen als UTC-Millisekunden in der Datenbank, Arbeitszeiten als Minuten Ortszeit. Hier wird umgerechnet. */

export const MIN = 60_000;
export const HOUR = 60 * MIN;
export const DAY = 24 * HOUR;

const formats = new Map<string, Intl.DateTimeFormat>();
function parts(ms: number, tz: string) {
  let f = formats.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric',
    });
    formats.set(tz, f);
  }
  const p: Record<string, number> = {};
  for (const x of f.formatToParts(ms)) if (x.type !== 'literal') p[x.type] = Number(x.value);
  return p;
}

function offset(ms: number, tz: string) {
  const p = parts(ms, tz);
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(ms / 1000) * 1000;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Ortszeit → UTC. In der Lücke der Zeitumstellung gibt es die Uhrzeit nicht: null. */
export function toUtc(date: string, minutes: number, tz: string): number | null {
  const [y, m, d] = date.split('-').map(Number);
  const wall = Date.UTC(y, m - 1, d, 0, minutes);
  let ms = wall - offset(wall, tz);
  ms = wall - offset(ms, tz);
  return ms + offset(ms, tz) === wall ? ms : null;
}

/** Beginn des Kalendertags in Ortszeit */
export const dayStart = (date: string, tz: string) => toUtc(date, 0, tz) ?? toUtc(date, 60, tz)!;

export function toLocal(ms: number, tz: string) {
  const p = parts(ms, tz);
  return { date: `${p.year}-${pad(p.month)}-${pad(p.day)}`, minutes: p.hour * 60 + p.minute };
}

export const addDays = (date: string, n: number) => new Date(Date.parse(date + 'T00:00:00Z') + n * DAY).toISOString().slice(0, 10);
/** 1 = Montag … 7 = Sonntag */
export const weekday = (date: string) => new Date(date + 'T00:00:00Z').getUTCDay() || 7;
export const monday = (date: string) => addDays(date, 1 - weekday(date));
export const isDate = (s: unknown): s is string =>
  typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && !Number.isNaN(Date.parse(s + 'T00:00:00Z')) && addDays(s, 0) === s;

export const clock = (minutes: number) => `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
export function parseClock(s: string): number | null {
  const m = /^(\d{1,2}):(\d\d)$/.exec(s.trim());
  if (!m) return null;
  const v = Number(m[1]) * 60 + Number(m[2]);
  return Number(m[2]) < 60 && v <= 1440 ? v : null;
}
