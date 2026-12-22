import type { NextRequest } from 'next/server';
import { byUid } from '../../../core/booking.ts';
import { store, userError } from '../../../core/db.ts';
import { settings } from '../../../core/settings.ts';
import { openDays } from '../../../core/slots.ts';
import { clock, isDate } from '../../../core/time.ts';

export const dynamic = 'force-dynamic';

export function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const db = store();
  const from = q.get('from');
  const uid = q.get('move'); // beim Verlegen: gleiche Leistung, gleiche Person, die eigene Zeit gilt als frei
  const a = uid ? byUid(db, uid) : undefined;
  if (uid && !a) return Response.json({ error: 'state' }, { status: 404 });
  try {
    const { days, more } = openDays(db, {
      serviceId: a?.service_id ?? Number(q.get('service')), specialistId: a?.specialist_id ?? (settings(db).pickPerson ? Number(q.get('person')) || null : null),
      from: isDate(from) ? from : undefined, count: 5, ignore: a?.id,
    });
    // Wer frei ist, geht niemanden etwas an: nach außen nur Uhrzeiten
    return Response.json({ days: days.map((d) => ({ date: d.date, slots: d.slots.map((s) => [s.start, clock(s.minutes)]) })), more }, { headers: { 'cache-control': 'no-store' } });
  } catch (e) {
    const code = userError(e);
    if (code) return Response.json({ error: code }, { status: 400 });
    throw e;
  }
}
