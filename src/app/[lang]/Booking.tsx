'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState, useTransition, type FormEvent, type ReactNode } from 'react';
import type { Lang } from '../../core/settings.ts';
import type { Dict } from '../../i18n/index.ts';
import { bookAction } from '../actions.ts';
import Card, { type CardFirm } from '../Card.tsx';
import SlotPicker, { dateText, type Picked } from '../SlotPicker.tsx';

export type ServiceOption = { id: number; name: string; about: string; duration: number; price: string; mode: 'onsite' | 'video' | 'both'; people: { id: number; name: string; title: string }[] };

export default function Booking({ d, lang, services, firm, pickPerson, practice, privacyUrl, rule, days, places, start, at, demo }: {
  d: Pick<Dict, 'book' | 'card' | 'error' | 'days'>; lang: Lang; services: ServiceOption[]; firm: CardFirm; pickPerson: boolean; practice: boolean; privacyUrl: string; rule: string; days: number; places: ReactNode;
  start: number | null; at: Picked | null; demo: boolean;
}) {
  const t = d.book;
  const router = useRouter();
  const [serviceId, setServiceId] = useState<number | null>(start);
  const [mode, setMode] = useState<'onsite' | 'video'>('onsite');
  const [person, setPerson] = useState<number | null>(null);
  const [slot, setSlot] = useState<Picked | null>(at);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [busy, begin] = useTransition();
  const form = useRef<HTMLFormElement>(null);
  const when = useRef<HTMLHeadingElement>(null);

  const service = services.find((s) => s.id === serviceId);
  const people = service?.people ?? [];
  const chosen = people.find((p) => p.id === person) ?? (people.length === 1 ? people[0] : null);

  const pickService = (s: ServiceOption) => {
    setServiceId(s.id);
    setMode(s.mode === 'video' ? 'video' : 'onsite');
    if (!s.people.some((p) => p.id === person)) setPerson(null);
    setSlot(null);
    setError('');
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!service || !slot) return;
    const f = new FormData(form.current!);
    const v = (k: string) => String(f.get(k) ?? '');
    setError('');
    begin(async () => {
      const r = await bookAction({ lang, serviceId: service.id, specialistId: person, mode, start: slot.start, contact: { name: v('name'), email: v('email'), phone: v('phone') }, message: v('message'), trap: v('website') });
      if (r.ok) return router.push(`/${lang}/a/${r.ok}?new=1`);
      setError(r.error!);
      if (r.error === 'taken') {
        setSlot(null);
        setRefresh((n) => n + 1);
        when.current?.focus();
      } else {
        form.current?.querySelector<HTMLElement>(`[name="${r.error}"]`)?.focus();
      }
    });
  };
  const messages = d.error as Record<string, string>;
  const wrong = (name: string) => (error === name ? { 'aria-invalid': true as const, 'aria-describedby': `${name}-error` } : {});
  const why = (name: string, hint?: string) => (error === name ? <small className="error" id={`${name}-error`}>{messages[name]}</small> : hint ? <small>{hint}</small> : null);

  return (
    <>
      <main className="sheet">
        <h1>{t.title}</h1>
        {services.length === 0 && <p style={{ marginTop: '1.5rem' }}>{t.empty}</p>}
        {services.length > 0 && (
          <section aria-labelledby="what">
            <h2 id="what">{t.what}</h2>
            <div className="prices" role="radiogroup" aria-labelledby="what">
              {services.map((s) => (
                <label key={s.id}>
                  <input type="radio" name="service" checked={s.id === serviceId} onChange={() => pickService(s)} />
                  <span className="name">{s.name}</span>
                  <span className="len">{t.minutes.replace('{n}', String(s.duration))}</span>
                  <span className="cost">{s.price}</span>
                  {s.about && <span className="about">{s.about}</span>}
                </label>
              ))}
            </div>
          </section>
        )}

        {service?.mode === 'both' && (
          <section aria-labelledby="where">
            <h2 id="where">{t.where}</h2>
            <div className="choice" role="radiogroup" aria-labelledby="where">
              {(['onsite', 'video'] as const).map((m) => <label key={m}><input type="radio" name="mode" checked={mode === m} onChange={() => setMode(m)} />{t[m]}</label>)}
            </div>
          </section>
        )}

        {service && pickPerson && people.length > 1 && (
          <section aria-labelledby="who">
            <h2 id="who">{t.who}</h2>
            <div className="choice" role="radiogroup" aria-labelledby="who">
              <label><input type="radio" name="person" checked={person === null} onChange={() => { setPerson(null); setSlot(null); }} />{t.anyone}</label>
              {people.map((p) => (
                <label key={p.id}><input type="radio" name="person" checked={person === p.id} onChange={() => { setPerson(p.id); setSlot(null); }} /><span>{p.name}{p.title && <small>{p.title}</small>}</span></label>
              ))}
            </div>
          </section>
        )}

        {service && (
          <section aria-labelledby="when">
            <h2 id="when" ref={when} tabIndex={-1}>{t.when}</h2>
            {(error === 'taken' || error === 'service') && <p className="notice bad" role="alert" style={{ marginTop: '.75rem' }}>{messages[error]}</p>}
            <SlotPicker d={t} lang={lang} query={`service=${service.id}${person ? `&person=${person}` : ''}`} picked={slot} onPick={(p) => { setSlot(p); setError(''); }} refresh={refresh} days={days} phone={firm.phone} />
          </section>
        )}

        {service && slot && (
          <section className="you" aria-labelledby="you">
            <h2 id="you">{t.you}</h2>
            <form ref={form} onSubmit={submit} className="stack" style={{ marginTop: '1rem' }} noValidate>
              <div className="fields">
                <label className="field"><span>{t.name}</span><input name="name" defaultValue={demo ? 'Gast' : undefined} autoComplete="name" required {...wrong('name')} />{why('name')}</label>
                <label className="field"><span>{t.email}</span><input name="email" type="email" defaultValue={demo ? 'gast@example.com' : undefined} autoComplete="email" required {...wrong('email')} />{why('email', t.emailWhy)}</label>
                <label className="field"><span>{t.phone} <span className="soft">({t.optional})</span></span><input name="phone" type="tel" autoComplete="tel" {...wrong('phone')} />{why('phone', t.phoneWhy)}</label>
                <label className="field wide"><span>{t.message} <span className="soft">({t.optional})</span></span><textarea name="message" maxLength={500} rows={3} /><small>{practice ? t.messageWhyPractice : t.messageWhyShop}</small></label>
              </div>
              <label className="trap" aria-hidden="true">Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
              <p className="small soft">{rule} {t.privacy} {privacyUrl && <a href={privacyUrl}>{t.privacyLink}</a>}</p>
              {['maxOpen', 'rate', 'unknown'].includes(error) && <p className="notice bad" role="alert">{messages[error]}</p>}
              <button className="btn" disabled={busy}>{busy ? t.sending : t.submit}</button>
            </form>
          </section>
        )}
      </main>
      <aside className="counter">
        <div className="counter-in" aria-live="polite">
          <Card d={d.card} days={d.days} firm={firm} data={{
            weekday: slot ? new Date(slot.date + 'T00:00:00Z').getUTCDay() || 7 : undefined,
            date: slot ? dateText(slot.date, lang, { day: 'numeric', month: 'short' }) : undefined,
            time: slot?.time, service: service && `${service.name}, ${t.minutes.replace('{n}', String(service.duration))}${mode === 'video' ? `, ${t.videoShort}` : ''}`,
            person: pickPerson ? (chosen?.name ?? (service ? t.anyone : '')) : undefined,
          }} />
          {places}
        </div>
      </aside>
    </>
  );
}
