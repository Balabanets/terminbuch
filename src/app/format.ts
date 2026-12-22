import type { AppointmentView } from '../core/booking.ts';
import { LOCALE } from '../core/mail.ts';
import { say, type Lang, type Settings } from '../core/settings.ts';
import { clock, toLocal, weekday } from '../core/time.ts';
import type { Dict } from '../i18n/index.ts';
import type { CardData } from './Card.tsx';

export const money = (cents: number, lang: Lang) =>
  new Intl.NumberFormat(LOCALE[lang], { style: 'currency', currency: 'EUR', minimumFractionDigits: cents % 100 ? 2 : 0 }).format(cents / 100);
export const price = (cents: number | null, lang: Lang, d: Dict) => (cents === null ? d.book.askPrice : cents === 0 ? d.book.free : money(cents, lang));

export const when = (ms: number, lang: Lang, tz: string, o: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'long' }) =>
  new Intl.DateTimeFormat(LOCALE[lang], { ...o, timeZone: tz }).format(ms);
export const hour = (ms: number, tz: string) => clock(toLocal(ms, tz).minutes);

export const cardOf = (a: AppointmentView, lang: Lang, d: Dict, s: Settings): CardData => ({
  weekday: weekday(toLocal(a.start_at, s.timezone).date),
  date: when(a.start_at, lang, s.timezone, { day: 'numeric', month: 'short' }),
  time: hour(a.start_at, s.timezone),
  person: s.pickPerson ? a.specialist : undefined,
  service: `${say(a.service, lang)}, ${d.book.minutes.replace('{n}', String(Math.round((a.end_at - a.start_at) / 60_000)))}${a.mode === 'video' ? `, ${d.book.videoShort}` : ''}`,
  state: a.status === 'cancelled' ? 'cancelled' : 'booked',
});
