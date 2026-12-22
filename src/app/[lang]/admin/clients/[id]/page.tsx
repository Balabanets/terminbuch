import Link from 'next/link';
import { notFound } from 'next/navigation';
import { audit, type Client } from '../../../../../core/auth.ts';
import { ofClient } from '../../../../../core/booking.ts';
import { say } from '../../../../../core/settings.ts';
import { HOUR } from '../../../../../core/time.ts';
import Form from '../../../../Form.tsx';
import { hour, price, when } from '../../../../format.ts';
import { mayOpenClient, staffPage } from '../../../../server.ts';
import { addNote, editClient, removeClient } from '../../actions.ts';
import Shell from '../../Shell.tsx';

export default async function ClientCard({ params }: { params: Promise<{ lang: string; id: string }> }) {
  const me = await staffPage(params);
  const { lang, d, db, s, user, only } = me;
  const t = d.admin;
  const id = Number((await params).id);
  const c = db.get<Client>('SELECT * FROM clients WHERE id = ? AND erased_at IS NULL', id);
  if (!c || !mayOpenClient(user, id)) notFound();
  // wer die Akte öffnet, steht im Protokoll, höchstens einmal je Stunde
  if (!db.get("SELECT 1 FROM audit WHERE user_id = ? AND client_id = ? AND action = 'view' AND at > ?", user.id, id, Date.now() - HOUR)) audit(db, user.id, 'view', id);
  const full = { day: 'numeric', month: 'short', year: 'numeric' } as const;
  const notes = db.all<{ id: number; text: string; created_at: number; author: string }>('SELECT n.*, u.name author FROM notes n JOIN users u ON u.id = n.user_id WHERE client_id = ? ORDER BY created_at DESC', id);
  const log = user.role === 'owner' ? db.all<{ id: number; action: keyof typeof t.acts; at: number; name: string }>('SELECT a.*, u.name FROM audit a JOIN users u ON u.id = a.user_id WHERE client_id = ? ORDER BY at DESC LIMIT 30', id) : [];
  const key = <input type="hidden" name="id" value={id} />;
  return (
    <Shell at="/clients" staff={me}>
      <div className="bar"><h1>{c.name}</h1><span className="soft">{t.since} {when(c.created_at, lang, s.timezone, full)}</span><span className="grow" /><Link className="btn compact" href={`/${lang}/admin?new=&c=${id}`}>{t.newAppt}</Link></div>
      <div className="cols-2">
        <section>
          <h2>{t.visits}</h2>
          <ul className="list">{ofClient(db, id, only).map((a) => (
            <li key={a.id}><span><Link href={`/${lang}/admin?a=${a.id}`}>{when(a.start_at, lang, s.timezone, full)}, <span className="narrow">{hour(a.start_at, s.timezone)}</span></Link><br /><span className="small">{say(a.service, lang)}, {a.specialist}</span></span>
              <span className="small" style={{ textAlign: 'right' }}>{t.status[a.status]}<br />{a.status !== 'cancelled' && `${price(a.price, lang, d)}, ${a.paid_at ? t.paid : t.unpaid}`}</span></li>
          ))}</ul>
        </section>
        <section>
          <h2>{t.notes}</h2>
          <p className="small soft" style={{ marginBottom: '.75rem' }}>{t.noteWhy}</p>
          <Form key={notes.length} action={addNote} texts={d.error} ok={t.saved} submit={t.addNote} className="btn compact">{key}<label className="field"><span className="sr">{t.notes}</span><textarea name="text" rows={3} maxLength={5000} required /></label></Form>
          {notes.length > 0 ? <ul className="list" style={{ marginTop: '1.25rem' }}>{notes.map((n) => <li key={n.id} style={{ display: 'block' }}><span className="small soft">{when(n.created_at, lang, s.timezone, full)}, {n.author}</span><p style={{ whiteSpace: 'pre-wrap' }}>{n.text}</p></li>)}</ul> : <p style={{ marginTop: '1rem' }} className="soft">{t.noNotes}</p>}
        </section>
        <section>
          <h2 style={{ marginBottom: '1rem' }}>{t.contact}</h2>
          <Form action={editClient} texts={d.error} ok={t.saved} submit={t.save} className="btn plain compact">{key}
            <label className="field"><span>{d.book.name}</span><input name="name" defaultValue={c.name} required /></label>
            <label className="field"><span>{d.book.email}</span><input name="email" type="email" defaultValue={c.email ?? ''} /></label>
            <label className="field"><span>{d.book.phone}</span><input name="phone" type="tel" defaultValue={c.phone} /></label>
          </Form>
          <p style={{ marginTop: '1.5rem' }}><a href={`/api/export?what=client&id=${id}`}>{t.export}</a></p>
        </section>
        {user.role === 'owner' && (
          <section>
            <h2>{t.history}</h2>
            <ul className="list small">{log.map((l) => <li key={l.id}><span>{t.acts[l.action]}</span><span>{l.name}, {when(l.at, lang, s.timezone, full)} <span className="narrow">{hour(l.at, s.timezone)}</span></span></li>)}</ul>
            <div className="folds"><details className="fold"><summary><b>{t.erase}</b></summary><p style={{ marginBottom: '1rem' }}>{t.eraseAsk}</p><Form action={removeClient} texts={d.error} ok={t.saved} submit={t.eraseYes} className="btn danger compact">{key}</Form></details></div>
          </section>
        )}
      </div>
    </Shell>
  );
}
