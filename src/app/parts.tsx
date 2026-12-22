import Link from 'next/link';
import type { ReactNode } from 'react';
import { formatHours, openingHours } from '../core/manage.ts';
import { store } from '../core/db.ts';
import { LANGS, say, type Lang, type Settings } from '../core/settings.ts';
import { dict, type Dict } from '../i18n/index.ts';

type P = { lang: Lang; d: Dict; s: Settings };

/** Gerüst der öffentlichen Seiten: links Inhalt, rechts die Theke mit der Karte */
export function Split({ lang, d, s, path, booking, children, card }: P & { path: string; booking?: boolean; children: ReactNode; card?: ReactNode }) {
  return (
    <div className={`split stock-${s.stock}${booking ? ' booking' : ''}`}>
      <div className="brand"><Link href={`/${lang}`}>{s.name}</Link></div>
      <nav className="topnav" aria-label={d.my.link}>
        <Link href={`/${lang}/my`}>{d.my.link}</Link>
        <span className="langs">
          {LANGS.map((l) => <Link key={l} href={`/${l}${path}`} hrefLang={l} lang={l} title={dict[l].langName} aria-current={l === lang ? 'true' : undefined}>{l === 'uk' ? 'UA' : l.toUpperCase()}</Link>)}
        </span>
      </nav>
      {booking ? children : <main className="sheet">{children}</main>}
      {!booking && <aside className="counter"><div className="counter-in">{card}<Places d={d} /></div></aside>}
      <footer className="foot">
        {s.imprintUrl && <a href={s.imprintUrl}>{d.foot.imprint}</a>}
        {s.privacyUrl && <a href={s.privacyUrl}>{d.foot.privacy}</a>}
        <Link href={`/${lang}/admin`} prefetch={false}>{d.foot.team}</Link>
      </footer>
    </div>
  );
}

export function Places({ d }: { d: Dict }) {
  const week = openingHours(store());
  return (
    <div className="places">
      <table>
        <caption className="sr">{d.book.hours}</caption>
        <tbody>{week.map((h, i) => <tr key={d.days[i]}><th scope="row">{d.days[i]}</th><td className="narrow">{h.length ? formatHours(h) : d.book.closed}</td></tr>)}</tbody>
      </table>
    </div>
  );
}

export const firmCard = ({ lang, s }: Pick<P, 'lang' | 's'>) => ({ name: s.name, about: say(s.about, lang), address: s.address, phone: s.phone });
