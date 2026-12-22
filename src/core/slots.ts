import { UserError, type Store } from './db.ts';
import { settings } from './settings.ts';
import { addDays, DAY, dayStart, HOUR, MIN, toLocal, toUtc, weekday } from './time.ts';

export type Service = {
  id: number; name: string; about: string; duration: number; buffer: number; price: number | null; mode: 'onsite' | 'video' | 'both'; active: number; sort: number;
};
export type Specialist = { id: number; name: string; title: string; video_url: string; ical_key: string; active: number; sort: number };
export type Span = [start: number, end: number];

/** Freie Anfangszeiten eines Tages für eine Person. Reine Rechnung ohne Datenbank. */
export function daySlots(q: {
  date: string; tz: string; step: number; duration: number; buffer: number; hours: Span[]; busy: Span[]; earliest: number; latest: number;
}): number[] {
  const out: number[] = [];
  for (const [open, close] of q.hours) {
    for (let m = open; m + q.duration <= close; m += q.step) {
      const start = toUtc(q.date, m, q.tz);
      if (start === null || start < q.earliest || start > q.latest) continue;
      const end = start + (q.duration + q.buffer) * MIN; // die Pause danach darf in den Feierabend ragen, aber nicht in den nächsten Termin
      if (!q.busy.some(([s, e]) => s < end && e > start)) out.push(start);
    }
  }
  return [...new Set(out)].sort((a, b) => a - b);
}

export type Slot = { start: number; minutes: number; specialists: number[] };

export function freeSlots(
  db: Store,
  q: { serviceId: number; specialistId?: number | null; from: string; days: number; ignore?: number; now?: number },
): { date: string; slots: Slot[] }[] {
  const s = settings(db);
  const now = q.now ?? Date.now();
  const service = db.get<Service>('SELECT * FROM services WHERE id = ? AND active = 1', q.serviceId);
  if (!service) throw new UserError('service');
  const people = db
    .all<{ id: number }>('SELECT s.id FROM specialists s JOIN offers o ON o.specialist_id = s.id WHERE o.service_id = ? AND s.active = 1', service.id)
    .map((p) => p.id)
    .filter((id) => !q.specialistId || id === q.specialistId);

  const from = dayStart(q.from, s.timezone);
  const to = from + (q.days + 1) * DAY;
  const busy = db.all<{ specialist_id: number | null; s: number; e: number }>(
    `SELECT specialist_id, start_at s, block_end e FROM appointments WHERE status <> 'cancelled' AND id <> ? AND start_at < ? AND block_end > ?
     UNION ALL SELECT specialist_id, start_at, end_at FROM absences WHERE start_at < ? AND end_at > ?`,
    q.ignore ?? 0, to, from - DAY, to, from - DAY,
  );
  const hours = db.all<{ specialist_id: number; weekday: number; start_min: number; end_min: number }>('SELECT * FROM hours ORDER BY start_min');
  const earliest = now + s.leadHours * HOUR;
  const latest = dayStart(addDays(toLocal(now, s.timezone).date, s.horizonDays + 1), s.timezone) - 1;

  return Array.from({ length: q.days }, (_, i) => {
    const date = addDays(q.from, i);
    const found = new Map<number, Slot>();
    for (const id of people) {
      const starts = daySlots({
        date, tz: s.timezone, step: s.step, duration: service.duration, buffer: service.buffer, earliest, latest,
        hours: hours.filter((h) => h.specialist_id === id && h.weekday === weekday(date)).map((h) => [h.start_min, h.end_min]),
        busy: busy.filter((b) => b.specialist_id === id || b.specialist_id === null).map((b) => [b.s, b.e]),
      });
      for (const start of starts) {
        const slot = found.get(start) ?? { start, minutes: toLocal(start, s.timezone).minutes, specialists: [] };
        slot.specialists.push(id);
        found.set(start, slot);
      }
    }
    return { date, slots: [...found.values()].sort((a, b) => a.start - b.start) };
  });
}

/** Die nächsten `count` Tage, an denen etwas frei ist, und ab wo es weitergeht */
export function openDays(db: Store, q: { serviceId: number; specialistId?: number | null; from?: string; count: number; ignore?: number; now?: number }) {
  const s = settings(db);
  const today = toLocal(q.now ?? Date.now(), s.timezone).date;
  const last = addDays(today, s.horizonDays);
  const found: { date: string; slots: Slot[] }[] = [];
  for (let from = q.from && q.from > today ? q.from : today; from <= last && found.length <= q.count; from = addDays(from, 14)) {
    found.push(...freeSlots(db, { ...q, from, days: 14 }).filter((d) => d.slots.length));
  }
  return { days: found.slice(0, q.count), more: found[q.count]?.date ?? null };
}
