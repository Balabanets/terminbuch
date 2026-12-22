import Link from 'next/link';
import type { Client } from '../../../../core/auth.ts';
import { when } from '../../../format.ts';
import { staffPage } from '../../../server.ts';
import Shell from '../Shell.tsx';

export default async function Clients({ params, searchParams }: { params: Promise<{ lang: string }>; searchParams: Promise<{ q?: string }> }) {
  const me = await staffPage(params);
  const { lang, d, db, s, only } = me;
  const t = d.admin;
  const q = ((await searchParams).q ?? '').trim().slice(0, 100);
  const like = `%${q.replace(/[\\%_]/g, '\\$&')}%`;
  const rows = db.all<Client & { n: number; last: number | null }>(
    `SELECT c.*, count(a.id) n, max(a.start_at) last FROM clients c LEFT JOIN appointments a ON a.client_id = c.id AND (? IS NULL OR a.specialist_id = ?)
     WHERE c.erased_at IS NULL AND (c.name LIKE ? ESCAPE '\\' OR c.email LIKE ? ESCAPE '\\' OR c.phone LIKE ? ESCAPE '\\')
     GROUP BY c.id HAVING ? IS NULL OR n > 0 ORDER BY c.name COLLATE NOCASE LIMIT 200`, only, only, like, like, like, only);
  return (
    <Shell at="/clients" staff={me}>
      <div className="bar">
        <h1>{s.kind === 'practice' ? t.clientsPractice : t.clientsShop}</h1><span className="grow" />
        <form className="row"><input className="inline-input" style={{ width: '18rem', maxWidth: '100%' }} name="q" defaultValue={q} placeholder={t.search} aria-label={t.search} /><button className="btn compact">{t.find}</button></form>
      </div>
      {rows.length === 0 ? <p>{t.noClients}</p> : (
        <div className="scroll"><table className="table">
          <thead><tr><th>{d.book.name}</th><th>{d.book.email}</th><th>{d.book.phone}</th><th className="num">{t.visits}</th><th>{t.lastVisit}</th></tr></thead>
          <tbody>{rows.map((c) => (
            <tr key={c.id}><td><Link href={`/${lang}/admin/clients/${c.id}`}>{c.name}</Link></td><td>{c.email}</td><td className="narrow">{c.phone}</td><td className="num">{c.n}</td><td>{c.last && when(c.last, lang, s.timezone, { day: 'numeric', month: 'short', year: 'numeric' })}</td></tr>
          ))}</tbody>
        </table></div>
      )}
    </Shell>
  );
}
