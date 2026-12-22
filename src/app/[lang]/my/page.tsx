import type { Metadata } from 'next';
import Link from 'next/link';
import { ofClient } from '../../../core/booking.ts';
import { demo } from '../../../core/demo.ts';
import { say } from '../../../core/settings.ts';
import { clientSignOut, enterDemoClient, requestLink, saveMyData } from '../../actions.ts';
import Card from '../../Card.tsx';
import Form from '../../Form.tsx';
import { cardOf, hour, when } from '../../format.ts';
import { firmCard, Split } from '../../parts.tsx';
import { currentClient, page } from '../../server.ts';

export const metadata: Metadata = { robots: { index: false } };

export default async function My({ params }: { params: Promise<{ lang: string }> }) {
  const { lang, d, db, s } = await page(params);
  const t = d.my;
  const me = await currentClient();
  const firm = firmCard({ lang, s });
  if (!me) {
    return (
      <Split lang={lang} d={d} s={s} path="/my" card={<Card d={d.card} days={d.days} firm={firm} data={{ person: s.pickPerson ? '' : undefined }} />}>
        <h1>{t.title}</h1>
        {demo() ? <form action={enterDemoClient} style={{ marginTop: '1.5rem' }}><input type="hidden" name="lang" value={lang} /><button className="btn">{d.demo.client}</button></form> : <>
        <p style={{ margin: '1rem 0 1.5rem' }}>{t.intro}</p>
        <Form action={requestLink} texts={d.error} ok={t.sent} submit={t.send} hideAfter>
          <input type="hidden" name="lang" value={lang} />
          <label className="field" style={{ maxWidth: '26rem' }}><span>{d.book.email}</span><input name="email" type="email" autoComplete="email" required /></label>
        </Form></>}
      </Split>
    );
  }
  const all = ofClient(db, me.id);
  const now = Date.now();
  const next = all.filter((a) => a.status === 'booked' && a.end_at > now).reverse();
  const past = all.filter((a) => !next.includes(a));
  const line = (a: (typeof all)[number]) => (
    <li key={a.id}>
      <Link href={`/${lang}/a/${a.uid}`}>{say(a.service, lang)}</Link>
      <span>{when(a.start_at, lang, s.timezone, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })}, <span className="narrow">{hour(a.start_at, s.timezone)}</span>{a.status === 'cancelled' && <span className="soft"> ({d.card.cancelled})</span>}</span>
    </li>
  );
  return (
    <Split lang={lang} d={d} s={s} path="/my" card={<Card d={d.card} days={d.days} firm={firm} data={next[0] ? cardOf(next[0], lang, d, s) : { person: s.pickPerson ? '' : undefined }} />}>
      <h1>{t.title}</h1>
      <section><h2>{t.upcoming}</h2>{next.length ? <ul className="list">{next.map(line)}</ul> : <p style={{ margin: '.75rem 0 1.25rem' }}>{t.none}</p>}
        <p style={{ marginTop: '1.25rem' }}><Link className="btn" href={`/${lang}`}>{d.appt.again}</Link></p></section>
      {past.length > 0 && <section><h2>{t.past}</h2><ul className="list">{past.slice(0, 20).map(line)}</ul></section>}
      <section>
        <h2 style={{ marginBottom: '1rem' }}>{t.data}</h2>
        <Form action={saveMyData} texts={d.error} ok={t.saved} submit={t.save} className="btn plain">
          <div className="fields">
            <label className="field"><span>{d.book.name}</span><input name="name" defaultValue={me.name} autoComplete="name" required /></label>
            <label className="field"><span>{d.book.phone}</span><input name="phone" type="tel" defaultValue={me.phone} autoComplete="tel" /></label>
          </div>
        </Form>
        <p style={{ marginTop: '1.5rem' }}><a href="/api/export?what=me">{t.download}</a></p>
        {s.email && <p className="small soft">{t.eraseHint.replace('{email}', s.email)}</p>}
        <form action={clientSignOut} style={{ marginTop: '1.5rem' }}><input type="hidden" name="lang" value={lang} /><button className="link">{t.signOut}</button></form>
      </section>
    </Split>
  );
}
