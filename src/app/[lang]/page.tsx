import { demo } from '../../core/demo.ts';
import { allServices, allSpecialists } from '../../core/manage.ts';
import { say } from '../../core/settings.ts';
import { price } from '../format.ts';
import { firmCard, Places, Split } from '../parts.tsx';
import { page } from '../server.ts';
import Booking from './Booking.tsx';

export default async function Home({ params, searchParams }: { params: Promise<{ lang: string }>; searchParams: Promise<{ service?: string }> }) {
  const { lang, d, db, s } = await page(params);
  const people = allSpecialists(db, true);
  const offers = db.all<{ specialist_id: number; service_id: number }>('SELECT * FROM offers');
  const services = allServices(db, true).map((v) => ({
    id: v.id, name: say(v.name, lang), about: say(v.about, lang), duration: v.duration, price: price(v.price, lang, d), mode: v.mode,
    people: people.filter((p) => offers.some((o) => o.service_id === v.id && o.specialist_id === p.id)).map((p) => ({ id: p.id, name: p.name, title: say(p.title, lang) })),
  })).filter((v) => v.people.length);
  const wanted = Number((await searchParams).service);
  return (
    <Split lang={lang} d={d} s={s} path="" booking>
      <Booking d={{ book: d.book, card: d.card, error: d.error, days: d.days }} lang={lang} services={services} firm={firmCard({ lang, s })} pickPerson={s.pickPerson} practice={s.kind === 'practice'}
        privacyUrl={s.privacyUrl} rule={s.cancelHours ? d.book.cancelRule.replace('{hours}', String(s.cancelHours)) : d.book.cancelNone} days={s.horizonDays}
        places={<Places d={d} />} demo={!!demo()} start={services.some((v) => v.id === wanted) ? wanted : null} />
    </Split>
  );
}
