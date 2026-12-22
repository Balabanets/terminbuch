import type { Dict } from '../i18n/index.ts';

export type CardFirm = { name: string; about: string; address: string; phone: string };
export type CardData = { weekday?: number; date?: string; time?: string; person?: string; service?: string; state?: 'booked' | 'cancelled' };

/** Die Terminkarte vom Empfang. Leere Zeilen bleiben leer, bis man wählt; der Wochentag wird eingekreist. */
export default function Card({ d, days, firm, data }: { d: Dict['card']; days: string[]; firm: CardFirm; data: CardData }) {
  const gap = <span className="sr">{d.open}</span>;
  return (
    <section className="card" aria-label={d.title}>
      <header><b>{firm.name}</b><span>{firm.about}</span></header>
      <h2 style={{ fontSize: '1.0625rem' }}>{d.next}</h2>
      <div className="week" aria-hidden="true">
        {days.map((day, i) => (
          <span key={day}>
            {day}
            {data.weekday === i + 1 && (
              <svg viewBox="0 0 50 42" preserveAspectRatio="none"><path pathLength="1" d="M33 4C18 0 4 9 3 21c-1 13 14 18 26 16 13-2 20-11 17-21C43 6 30 2 17 6" /></svg>
            )}
          </span>
        ))}
      </div>
      <dl>
        <div className="date full">
          {d.on ? <dt className="sr">{d.on}</dt> : null}
          <dd>{data.date ?? gap}</dd>
          <dt>{d.at}</dt>
          <dd className="narrow">{data.time ?? gap}</dd>
          {d.clock ? <dt aria-hidden="true">{d.clock}</dt> : null}
        </div>
        {data.person !== undefined && <div className="line"><dt>{d.with}</dt><dd>{data.person || gap}</dd></div>}
        <div className="line"><dt className="sr">{d.what}</dt><dd className="full">{data.service ?? gap}</dd></div>
      </dl>
      <footer><span>{[...firm.address.split(', '), firm.phone].filter(Boolean).map((x) => <span key={x} style={{ display: 'block' }}>{x}</span>)}</span>{data.state && <span className="stamp">{d[data.state]}</span>}</footer>
    </section>
  );
}
