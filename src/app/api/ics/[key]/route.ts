import { between, byUid } from '../../../../core/booking.ts';
import { store } from '../../../../core/db.ts';
import { clientCalendar, specialistCalendar } from '../../../../core/ics.ts';
import { settings } from '../../../../core/settings.ts';
import type { Specialist } from '../../../../core/slots.ts';
import { DAY } from '../../../../core/time.ts';

export const dynamic = 'force-dynamic';

/** `termin-…` ist die Datei eines Kunden, `team-…` das Abo einer Fachkraft. Beide Schlüssel sind geheim. */
export async function GET(_: Request, { params }: { params: Promise<{ key: string }> }) {
  const db = store();
  const [, kind, key] = /^(termin|team)-([\w-]{20,})\.ics$/.exec((await params).key) ?? [];
  let body: string | undefined;
  if (kind === 'termin') {
    const a = byUid(db, key);
    if (a) body = clientCalendar(a, settings(db));
  } else if (kind === 'team') {
    const p = db.get<Specialist>('SELECT * FROM specialists WHERE ical_key = ? AND active = 1', key);
    if (p) body = specialistCalendar(between(db, Date.now() - 30 * DAY, Date.now() + 400 * DAY, p.id), p.name, settings(db));
  }
  if (!body) return new Response('Not found', { status: 404 });
  return new Response(body, { headers: { 'content-type': 'text/calendar; charset=utf-8', 'cache-control': 'no-store', 'content-disposition': `attachment; filename="${kind}.ics"` } });
}
