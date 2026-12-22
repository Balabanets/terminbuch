import type { NextRequest } from 'next/server';
import { audit } from '../../../core/auth.ts';
import { between, exportClient } from '../../../core/booking.ts';
import { store } from '../../../core/db.ts';
import { say, settings } from '../../../core/settings.ts';
import { addDays, dayStart, isDate } from '../../../core/time.ts';
import { currentClient, currentUser, mayOpenClient, scope } from '../../server.ts';

export const dynamic = 'force-dynamic';
const file = (body: string, type: string, name: string) =>
  new Response(body, { headers: { 'content-type': `${type}; charset=utf-8`, 'content-disposition': `attachment; filename="${name}"`, 'cache-control': 'no-store' } });
const no = () => new Response('Forbidden', { status: 403 });

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const db = store();
  if (q.get('what') === 'me') {
    const c = await currentClient();
    return c ? file(JSON.stringify(exportClient(db, c.id, false), null, 2), 'application/json', 'meine-daten.json') : no();
  }
  const user = await currentUser();
  if (!user) return no();
  if (q.get('what') === 'client') {
    const id = Number(q.get('id'));
    if (!mayOpenClient(user, id) || !db.get('SELECT 1 FROM clients WHERE id = ?', id)) return no();
    audit(db, user.id, 'export', id);
    return file(JSON.stringify(exportClient(db, id, true), null, 2), 'application/json', `akte-${id}.json`);
  }
  const month = `${q.get('month')}-01`;
  if (!isDate(month)) return no();
  const s = settings(db);
  // Zellen, die mit = + - @ beginnen, würde Excel als Formel ausführen
  const cell = (v: string | number | null) => (typeof v === 'number' ? String(v).replace('.', ',') : `"${(v ?? '').replace(/^(?=[=+\-@\t\r])/, "'").replace(/"/g, '""')}"`);
  const when = (ms: number) => new Date(ms).toLocaleString('de-DE', { timeZone: s.timezone, dateStyle: 'medium', timeStyle: 'short' }).replace(',', '');
  const rows = between(db, dayStart(month, s.timezone), dayStart(addDays(month, 32).slice(0, 8) + '01', s.timezone), scope(user));
  const status = { booked: 'offen', done: 'erschienen', noshow: 'nicht erschienen', cancelled: 'abgesagt' };
  const by = { cash: 'bar', card: 'Karte', transfer: 'Überweisung' };
  const csv = [['Beginn', 'Leistung', 'Person', 'Name', 'Status', 'Preis', 'Bezahlt am', 'Zahlungsart', 'Quelle'],
    ...rows.map((a) => [when(a.start_at), say(a.service, 'de'), a.specialist, a.name, status[a.status], a.price === null ? '' : a.price / 100, a.paid_at ? when(a.paid_at) : '', a.paid_by ? by[a.paid_by] : '', a.source === 'web' ? 'online' : 'Team'])]
    .map((r) => r.map(cell).join(';')).join('\r\n');
  return file('\ufeff' + csv + '\r\n', 'text/csv', `termine-${month.slice(0, 7)}.csv`);
}
