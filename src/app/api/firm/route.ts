import { store } from '../../../core/db.ts';
import { allServices, formatHours, openingHours } from '../../../core/manage.ts';
import { settings } from '../../../core/settings.ts';

export const dynamic = 'force-dynamic';

/** Öffentliche Angaben für die Website des Betriebs: Preise und Zeiten werden nur hier gepflegt */
export function GET() {
  const db = store();
  const s = settings(db);
  return Response.json({
    name: s.name, about: s.about, address: s.address, phone: s.phone, email: s.email, timezone: s.timezone, cancelHours: s.cancelHours,
    hours: openingHours(db).map(formatHours),
    services: allServices(db, true).map(({ id, name, about, duration, price, mode }) => ({ id, name: JSON.parse(name), about: JSON.parse(about), duration, price, mode })),
    closed: db.all<{ start_at: number; end_at: number; reason: string }>('SELECT start_at, end_at, reason FROM absences WHERE specialist_id IS NULL AND end_at > ? AND start_at < ? ORDER BY start_at', Date.now(), Date.now() + 60 * 864e5),
  }, { headers: { 'cache-control': 'public, max-age=60' } });
}
