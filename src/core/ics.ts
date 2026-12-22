import type { AppointmentView } from './booking.ts';
import { publicUrl, say, type Settings } from './settings.ts';

const stamp = (ms: number) => new Date(ms).toISOString().replace(/[-:]|\.\d{3}/g, '');
const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1');

/** Zeilen dürfen laut RFC 5545 höchstens 75 Byte lang sein */
function fold(line: string) {
  const out: string[] = [];
  let cur = '';
  let size = 0;
  for (const ch of line) {
    const n = Buffer.byteLength(ch);
    if (size + n > (out.length ? 74 : 75)) {
      out.push(cur);
      cur = '';
      size = 0;
    }
    cur += ch;
    size += n;
  }
  return [...out, cur].join('\r\n ');
}

type Entry = { uid: string; start: number; end: number; sequence: number; cancelled?: boolean; title: string; place: string; text: string; url: string };

function calendar(entries: Entry[], name: string, now: number) {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Terminbuch//DE', 'CALSCALE:GREGORIAN',
    `METHOD:${entries.length === 1 && entries[0].cancelled ? 'CANCEL' : 'PUBLISH'}`, `X-WR-CALNAME:${esc(name)}`];
  for (const e of entries) {
    lines.push('BEGIN:VEVENT', `UID:${e.uid}@terminbuch`, `DTSTAMP:${stamp(now)}`, `SEQUENCE:${e.sequence}`, `DTSTART:${stamp(e.start)}`, `DTEND:${stamp(e.end)}`,
      `SUMMARY:${esc(e.title)}`, `LOCATION:${esc(e.place)}`, `DESCRIPTION:${esc(e.text)}`, `STATUS:${e.cancelled ? 'CANCELLED' : 'CONFIRMED'}`, `URL:${e.url}`, 'END:VEVENT');
  }
  return [...lines, 'END:VCALENDAR', ''].map(fold).join('\r\n');
}

const place = (a: AppointmentView, s: Settings) => (a.mode === 'video' ? a.video_url || 'Video' : [s.name, s.address].filter(Boolean).join(', '));

/** Kalendereintrag für den Kunden */
export function clientCalendar(a: AppointmentView, s: Settings, now = Date.now()) {
  const url = `${publicUrl()}/${a.lang}/a/${a.uid}`;
  return calendar([{
    uid: a.uid, start: a.start_at, end: a.end_at, sequence: a.sequence, cancelled: a.status === 'cancelled',
    title: `${say(a.service, a.lang)}, ${s.name}`, place: place(a, s), text: `${s.pickPerson ? `${a.specialist}\n` : ''}${url}`, url,
  }], s.name, now);
}

/** Kalender-Abo einer Fachkraft. Ohne Namen der Kunden, weil Abos oft bei Google oder Apple landen. */
export const specialistCalendar = (list: AppointmentView[], name: string, s: Settings, now = Date.now()) =>
  calendar(list.filter((a) => a.status !== 'cancelled').map((a) => ({
    uid: a.uid, start: a.start_at, end: a.end_at, sequence: a.sequence, title: say(a.service, 'de'), place: place(a, s), text: '',
    url: `${publicUrl()}/de/admin?a=${a.id}`,
  })), `${s.name}, ${name}`, now);
