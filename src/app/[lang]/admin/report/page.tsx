import Link from 'next/link';
import { between } from '../../../../core/booking.ts';
import { allSpecialists } from '../../../../core/manage.ts';
import { addDays, dayStart, isDate, toLocal } from '../../../../core/time.ts';
import { money, when } from '../../../format.ts';
import { staffPage } from '../../../server.ts';
import Shell from '../Shell.tsx';

export default async function Report({ params, searchParams }: { params: Promise<{ lang: string }>; searchParams: Promise<{ month?: string }> }) {
  const me = await staffPage(params);
  const { lang, d, db, s, only } = me;
  const t = d.admin;
  const wanted = `${(await searchParams).month}-01`;
  const first = isDate(wanted) ? wanted : toLocal(Date.now(), s.timezone).date.slice(0, 8) + '01';
  const next = addDays(first, 32).slice(0, 8) + '01';
  const all = between(db, dayStart(first, s.timezone), dayStart(next, s.timezone), only);
  const sum = (list: typeof all) => {
    const kept = list.filter((a) => a.status !== 'cancelled');
    return {
      count: kept.length, online: kept.filter((a) => a.source === 'web').length, noshow: kept.filter((a) => a.status === 'noshow').length, cancelled: list.length - kept.length,
      paid: kept.reduce((n, a) => n + (a.paid_at ? (a.price ?? 0) : 0), 0),
      open: kept.reduce((n, a) => n + (!a.paid_at && a.status !== 'noshow' && a.end_at < Date.now() ? (a.price ?? 0) : 0), 0),
    };
  };
  const rows = [...allSpecialists(db).map((p) => ({ name: p.name, ...sum(all.filter((a) => a.specialist_id === p.id)) })).filter((r) => r.count || r.cancelled), ...(only === null ? [{ name: t.total, ...sum(all) }] : [])];
  return (
    <Shell at="/report" staff={me}>
      <div className="bar">
        <h1>{when(dayStart(first, s.timezone), lang, s.timezone, { month: 'long', year: 'numeric' })}</h1><span className="grow" />
        <Link className="btn plain compact" href={`?month=${addDays(first, -1).slice(0, 7)}`}>{t.prev}</Link><Link className="btn plain compact" href={`?month=${next.slice(0, 7)}`}>{t.next}</Link>
        <a className="btn compact" href={`/api/export?month=${first.slice(0, 7)}`}>{t.csv}</a>
      </div>
      <div className="scroll"><table className="table">
        <thead><tr><th>{t.person}</th>{[t.count, t.online, t.noshow, t.cancelled, t.revenue, t.openMoney].map((h) => <th key={h} className="num">{h}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => (
          <tr key={r.name} style={only === null && i === rows.length - 1 ? { fontWeight: 600 } : undefined}><td>{r.name}</td><td className="num">{r.count}</td><td className="num">{r.online}</td><td className="num">{r.noshow}</td><td className="num">{r.cancelled}</td><td className="num">{money(r.paid, lang)}</td><td className="num">{money(r.open, lang)}</td></tr>
        ))}</tbody>
      </table></div>
    </Shell>
  );
}
