'use client';

import { useEffect, useState } from 'react';
import type { Lang } from '../core/settings.ts';
import type { Dict } from '../i18n/index.ts';

export type Picked = { start: number; date: string; time: string };
type Reply = { days: { date: string; slots: [start: number, time: string][] }[]; more: string | null };

const LOCALE = { de: 'de-DE', en: 'en-GB', uk: 'uk-UA' };
export const dateText = (date: string, lang: Lang, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(LOCALE[lang], { ...o, timeZone: 'UTC' }).format(new Date(date + 'T00:00:00Z'));
const SHORT = 8;

/** Zeigt die nächsten fünf Tage, an denen etwas frei ist. `query` bestimmt Leistung und Person, `refresh` lädt neu. */
export default function SlotPicker({ d, lang, query, picked, onPick, refresh = 0, days, phone }: {
  d: Dict['book']; lang: Lang; query: string; picked: Picked | null; onPick: (p: Picked | null) => void; refresh?: number; days: number; phone: string;
}) {
  const [trail, setTrail] = useState<string[]>(picked ? [picked.date] : []); // Anfangstage der schon geblätterten Seiten
  const [data, setData] = useState<Reply | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [open, setOpen] = useState<string[]>(picked ? [picked.date] : []);
  const from = trail.at(-1) ?? '';

  const [asked, setAsked] = useState(query);
  if (asked !== query) { // andere Leistung oder Person: wieder von vorn
    setAsked(query);
    setTrail([]);
    setData(null);
  }
  useEffect(() => {
    const stop = new AbortController();
    setState('loading');
    fetch(`/api/slots?${query}&from=${from}`, { signal: stop.signal })
      .then(async (r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((r: Reply) => { setData(r); setState('ready'); })
      .catch(() => { if (!stop.signal.aborted) setState('failed'); });
    return () => stop.abort();
  }, [query, from, refresh]);

  if (state === 'failed') return <p className="slots error" role="alert">{d.noSlots}</p>;
  if (!data) return <p className="slots soft" role="status">{d.loading}</p>;
  if (!data.days.length && !trail.length) return <p className="slots">{d.nothing.replace('{days}', String(days)).replace('{phone}', phone)}</p>;

  return (
    <div className={`slots${state === 'loading' ? ' loading' : ''}`} aria-busy={state === 'loading'}>
      <div className="pager">
        <span>{trail.length > 0 && <button type="button" className="link" onClick={() => setTrail(trail.slice(0, -1))}>{d.earlier}</button>}</span>
        <span>{data.more && <button type="button" className="link" onClick={() => setTrail([...trail, data.more!])}>{d.later}</button>}</span>
      </div>
      <div className="cols">
        {data.days.map(({ date, slots }) => {
          const all = open.includes(date) || slots.length <= SHORT + 1;
          return (
            <div key={date}>
              <h3 aria-label={dateText(date, lang, { weekday: 'long', day: 'numeric', month: 'long' })}>
                {dateText(date, lang, { weekday: 'short' })}<span className="narrow">{dateText(date, lang, { day: 'numeric', month: 'short' })}</span>
              </h3>
              <div className="times narrow">
                {(all ? slots : slots.slice(0, SHORT)).map(([start, time]) => (
                  <button key={start} type="button" aria-pressed={picked?.start === start} onClick={() => onPick(picked?.start === start ? null : { start, date, time })}>{time}</button>
                ))}
                {!all && <button type="button" className="more" onClick={() => setOpen([...open, date])}>+{slots.length - SHORT}</button>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
