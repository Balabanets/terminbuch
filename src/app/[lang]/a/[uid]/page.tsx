import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { byUid, changeable } from '../../../../core/booking.ts';
import { longDate } from '../../../../core/mail.ts';
import { say } from '../../../../core/settings.ts';
import Card from '../../../Card.tsx';
import { cardOf, hour, price } from '../../../format.ts';
import { firmCard, Split } from '../../../parts.tsx';
import { page } from '../../../server.ts';
import Manage from './Manage.tsx';

export const metadata: Metadata = { robots: { index: false } };

export default async function Appointment({ params, searchParams }: { params: Promise<{ lang: string; uid: string }>; searchParams: Promise<{ new?: string; moved?: string }> }) {
  const { lang, d, db, s } = await page(params);
  const { uid } = await params;
  const q = await searchParams;
  const a = byUid(db, uid);
  if (!a) notFound();
  const t = d.appt;
  const off = a.status === 'cancelled';
  const past = !off && (a.status !== 'booked' || a.end_at < Date.now());
  const can = changeable(db, a);
  return (
    <Split lang={lang} d={d} s={s} path={`/a/${uid}`} card={<Card d={d.card} days={d.days} firm={firmCard({ lang, s })} data={cardOf(a, lang, d, s)} />}>
      <h1>{off ? t.cancelledTitle : past ? t.pastTitle : q.new ? t.done : t.title}</h1>
      {!off && !past && q.new && a.email && <p style={{ marginTop: '.75rem' }}>{t.doneMail.replace('{email}', a.email)}</p>}
      {!off && !past && q.moved && <p className="notice" role="status" style={{ marginTop: '1rem' }}>{t.moved}</p>}
      <dl className="facts">
        <dt>{t.service}</dt><dd>{say(a.service, lang)}{s.pickPerson && <><br /><span className="soft">{d.card.with} {a.specialist}</span></>}</dd>
        <dt>{d.admin.date}</dt><dd>{longDate(a.start_at, lang, s.timezone)}, <span className="narrow">{hour(a.start_at, s.timezone)}–{hour(a.end_at, s.timezone)}</span></dd>
        <dt>{t.price}</dt><dd>{price(a.price, lang, d)}</dd>
        {a.mode === 'onsite' && s.address && <><dt>{t.address}</dt><dd>{s.address}</dd></>}
      </dl>
      {!off && !past && (
        <>
          {a.mode === 'video' && (a.video_url ? <p style={{ marginTop: '1.5rem' }}><a className="btn" href={a.video_url} rel="noreferrer">{t.join}</a></p> : <p style={{ marginTop: '1.5rem' }}>{t.joinLater}</p>)}
          <p style={{ marginTop: '1.5rem' }}><a href={`/api/ics/termin-${uid}.ics`}>{t.calendar}</a></p>
          {can ? <Manage uid={uid} d={{ appt: d.appt, book: d.book, error: d.error }} lang={lang} days={s.horizonDays} phone={s.phone} />
            : <p className="notice" style={{ marginTop: '1.5rem' }}>{t.late.replace('{hours}', String(s.cancelHours)).replace('{phone}', s.phone)}</p>}
        </>
      )}
      {(off || past) && <p style={{ marginTop: '2rem' }}><Link className="btn" href={`/${lang}?service=${a.service_id}`}>{t.again}</Link></p>}
    </Split>
  );
}
