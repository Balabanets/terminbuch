import Link from 'next/link';
import type { Client } from '../../../core/auth.ts';
import { between, byId } from '../../../core/booking.ts';
import { allServices, allSpecialists, hoursOf } from '../../../core/manage.ts';
import { say } from '../../../core/settings.ts';
import type { Span } from '../../../core/slots.ts';
import { addDays, clock, DAY, dayStart, isDate, MIN, monday, toLocal, weekday } from '../../../core/time.ts';
import Form from '../../Form.tsx';
import { hour, price, when } from '../../format.ts';
import { mayOpenClient, staffPage } from '../../server.ts';
import { changeAppointment, createAppointment } from './actions.ts';
import Column from './Column.tsx';
import Shell, { type Staff } from './Shell.tsx';

type Query = { d?: string; view?: string; p?: string; a?: string; new?: string; c?: string };

export default async function Calendar({ params, searchParams }: { params: Promise<{ lang: string }>; searchParams: Promise<Query> }) {
  const me = await staffPage(params);
  const { lang, d, db, s, only } = me;
  const t = d.admin;
  const q = await searchParams;
  const tz = s.timezone;
  const now = Date.now();
  const today = toLocal(now, tz).date;
  const chosen = q.a ? byId(db, Number(q.a)) : undefined;
  const appt = chosen && (only === null || chosen.specialist_id === only) ? chosen : undefined;
  const date = isDate(q.d) ? q.d : appt ? toLocal(appt.start_at, tz).date : today;
  const week = q.view === 'week';
  const people = allSpecialists(db).filter((p) => (p.active || p.id === appt?.specialist_id) && (only === null || p.id === only));
  const person = people.find((p) => p.id === Number(q.p)) ?? people[0];

  const columns = week && person
    ? Array.from({ length: 7 }, (_, i) => addDays(monday(date), i)).map((day) => ({ day, person, title: when(dayStart(day, tz), lang, tz, { weekday: 'short', day: 'numeric', month: 'numeric' }), sub: '' }))
    : people.map((p) => ({ day: date, person: p, title: p.name, sub: say(p.title, lang) }));
  const data = columns.map((c) => {
    const start = dayStart(c.day, tz);
    const end = dayStart(addDays(c.day, 1), tz);
    const local = (ms: number) => (ms <= start ? 0 : ms >= end ? 1440 : toLocal(ms, tz).minutes);
    return {
      ...c, start, open: hoursOf(db, c.person.id)[weekday(c.day) - 1],
      appts: between(db, start, end, c.person.id).filter((a) => a.status !== 'cancelled').map((a) => ({ a, from: local(a.start_at), to: local(a.end_at) })),
      off: db.all<{ id: number; start_at: number; end_at: number; reason: string }>('SELECT * FROM absences WHERE (specialist_id IS NULL OR specialist_id = ?) AND start_at < ? AND end_at > ?', c.person.id, end, start)
        .map((x) => ({ ...x, from: local(x.start_at), to: local(x.end_at) })),
    };
  });
  const marks = data.flatMap((c) => [...c.open, ...c.appts.map((x): Span => [x.from, x.to])]);
  const first = Math.floor(Math.min(540, ...marks.map((m) => m[0])) / 60) * 60;
  const last = Math.ceil(Math.max(1020, ...marks.map((m) => m[1])) / 60) * 60;
  const pos = (from: number, to: number) => ({ top: `calc(${Math.max(from, first) - first} * var(--px))`, height: `calc(${Math.min(to, last) - Math.max(from, first)} * var(--px))` });

  const href = (o: Query) => {
    const next: Record<string, string | undefined> = { d: date, view: week ? 'week' : undefined, p: week && person ? String(person.id) : undefined, ...o };
    return `/${lang}/admin?${new URLSearchParams(Object.entries(next).filter((e): e is [string, string] => !!e[1]))}`;
  };
  const jump = week ? 7 : 1;
  const panel = appt || q.new !== undefined;

  return (
    <Shell at="" staff={me}>
      <div className="bar">
        <h1>{week ? `${when(dayStart(monday(date), tz), lang, tz, { day: 'numeric', month: 'long' })} – ${when(dayStart(addDays(monday(date), 6), tz), lang, tz, { day: 'numeric', month: 'long' })}` : when(dayStart(date, tz), lang, tz, { weekday: 'long', day: 'numeric', month: 'long' })}</h1>
        <span className="grow" />
        <Link className="btn plain compact" href={href({ d: addDays(date, -jump) })}>{t.prev}</Link>
        <Link className="btn plain compact" href={href({ d: today })}>{t.today}</Link>
        <Link className="btn plain compact" href={href({ d: addDays(date, jump) })}>{t.next}</Link>
        <span className="seg"><Link href={href({ view: undefined, p: undefined })} aria-current={week ? undefined : 'true'}>{t.day}</Link><Link href={href({ view: 'week', p: String(person?.id ?? '') })} aria-current={week ? 'true' : undefined}>{t.week}</Link></span>
        <Link className="btn compact" href={href({ new: '' }) + '&new='}>{t.newAppt}</Link>
      </div>
      {week && people.length > 1 && <div className="bar"><span className="seg">{people.map((p) => <Link key={p.id} href={href({ p: String(p.id) })} aria-current={p.id === person?.id ? 'true' : undefined}>{p.name}</Link>)}</span></div>}

      <div className={`agenda${panel ? ' with-panel' : ''}`}>
        <div className="cal" style={{ '--cols': data.length, '--mins': last - first } as React.CSSProperties}>
          <div className="cal-grid">
            <span />
            {data.map((c) => <div key={c.day + c.person.id} className={`who${week && c.day === today ? ' now' : ''}`}>{week ? <Link href={href({ d: c.day, view: undefined, p: undefined })}>{c.title}</Link> : c.title}{c.sub && <small>{c.sub}</small>}</div>)}
            <div className="cal-hours narrow">{Array.from({ length: (last - first) / 60 }, (_, i) => <span key={i} style={{ top: `calc(${i * 60} * var(--px))` }}>{clock(first + i * 60)}</span>)}</div>
            {data.map((c) => (
              <Column key={c.day + c.person.id} base={href({})} date={c.day} person={c.person.id} first={first} step={s.step}>
                {c.open.map(([a, b]) => <div key={a} className="cal-open" style={pos(a, b)} />)}
                {c.off.map((x) => <div key={x.id} className="cal-off" style={pos(x.from, x.to)}><span>{x.reason || t.absences}</span></div>)}
                {c.day === today && now - c.start < DAY && <div className="cal-now" style={{ top: `calc(${toLocal(now, tz).minutes - first} * var(--px))` }} />}
                {c.appts.map(({ a, from, to }) => (
                  <Link key={a.id} href={href({ a: String(a.id) })} scroll={false} className={`appt ${a.status}`} style={pos(from, to)} aria-current={a.id === appt?.id ? 'true' : undefined}>
                    <span className="narrow">{clock(from)}</span> <b>{a.name}</b>{to - from >= 30 && <br />} {say(a.service, lang)}{a.mode === 'video' && ` (${d.book.videoShort})`}
                  </Link>
                ))}
              </Column>
            ))}
          </div>
        </div>
        {appt && <Details me={me} id={appt.id} close={href({})} />}
        {!appt && q.new !== undefined && <NewAppointment me={me} preset={q.new} clientId={Number(q.c) || 0} close={href({})} date={date} />}
      </div>
    </Shell>
  );
}

function Details({ me, id, close }: { me: Staff; id: number; close: string }) {
  const { lang, d, db, s, only } = me;
  const t = d.admin;
  const a = byId(db, id)!;
  const tz = s.timezone;
  const local = toLocal(a.start_at, tz);
  const act = (what: string, label: string, className = 'btn plain compact') => (
    <Form key={what} action={changeAppointment} texts={d.error} ok="" submit={label} className={className}><input type="hidden" name="id" value={a.id} /><input type="hidden" name="do" value={what} /></Form>
  );
  return (
    <aside className="panel stack">
      <div className="head"><h2>{a.name}</h2><Link href={close} scroll={false}>{t.close}</Link></div>
      <p><b>{when(a.start_at, lang, tz, { weekday: 'long', day: 'numeric', month: 'long' })}, <span className="narrow">{hour(a.start_at, tz)}–{hour(a.end_at, tz)}</span></b><br />{say(a.service, lang)}<br />{a.specialist}{a.mode === 'video' && <>, {d.book.videoShort}</>}</p>
      <p>{a.phone && <><a href={`tel:${a.phone.replace(/[^+\d]/g, '')}`}>{a.phone}</a><br /></>}{a.email && <a href={`mailto:${a.email}`}>{a.email}</a>}</p>
      {a.message && <p className="notice">{a.message}</p>}
      <p className="small soft">{t.status[a.status]}, {a.source === 'web' ? t.web : t.staff}</p>
      <p><Link href={`/${lang}/admin/clients/${a.client_id}`}>{t.clientCard}</Link></p>
      {a.status !== 'cancelled' && (
        <>
          <div className="row">{a.status === 'booked' ? <>{a.start_at <= Date.now() && <>{act('done', t.markDone)}{act('noshow', t.markNoshow)}</>}</> : act('booked', t.markBooked)}</div>
          <div>
            <h3>{price(a.price, lang, d)}: {a.paid_at ? `${t.paid}, ${t[a.paid_by!]}` : t.unpaid}</h3>
            <div className="row" style={{ marginTop: '.5rem' }}>{a.paid_at ? act('unpaid', t.setUnpaid) : (['cash', 'card', 'transfer'] as const).map((k) => act(k, t[k]))}</div>
          </div>
        </>
      )}
      {a.status === 'booked' && (
        <div className="folds">
          <details className="fold">
            <summary><b>{t.moveAppt}</b></summary>
            <Form action={changeAppointment} texts={d.error} ok={t.saved} submit={t.moveAppt} className="btn compact">
              <input type="hidden" name="id" value={a.id} /><input type="hidden" name="do" value="move" />
              <div className="fields">
                <label className="field"><span>{t.date}</span><input type="date" name="date" defaultValue={local.date} required /></label>
                <label className="field"><span>{t.time}</span><input type="time" name="time" defaultValue={clock(local.minutes)} required /></label>
                {only === null && <label className="field wide"><span>{t.person}</span><select name="person" defaultValue={a.specialist_id}>{allSpecialists(db, true).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>}
              </div>
            </Form>
          </details>
          <details className="fold">
            <summary><b>{t.cancelAppt}</b></summary>
            <p className="small" style={{ marginBottom: '.5rem' }}>{a.email && a.start_at > Date.now() ? t.cancelInfo : ''}</p>
            {act('cancel', t.cancelAppt, 'btn danger compact')}
          </details>
        </div>
      )}
    </aside>
  );
}

function NewAppointment({ me, preset, clientId, close, date }: { me: Staff; preset: string; clientId: number; close: string; date: string }) {
  const { lang, d, db, s, only, user } = me;
  const t = d.admin;
  const [day, minutes, person] = preset.split('_');
  const known = clientId && mayOpenClient(user, clientId) ? db.get<Client>('SELECT * FROM clients WHERE id = ? AND erased_at IS NULL', clientId) : undefined;
  const next = Math.ceil((toLocal(Date.now(), s.timezone).minutes * MIN) / (s.step * MIN)) * s.step;
  return (
    <aside className="panel">
      <div className="head"><h2>{t.newAppt}</h2><Link href={close} scroll={false}>{t.close}</Link></div>
      <Form key={preset} action={createAppointment} texts={d.error} ok={t.saved} submit={t.save}>
        <input type="hidden" name="lang" value={lang} />
        <label className="field"><span>{t.service}</span><select name="service">{allServices(db, true).map((v) => <option key={v.id} value={v.id}>{say(v.name, lang)}, {d.book.minutes.replace('{n}', String(v.duration))}</option>)}</select></label>
        {only === null && <label className="field"><span>{t.person}</span><select name="person" defaultValue={person}>{allSpecialists(db, true).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>}
        <div className="fields">
          <label className="field"><span>{t.date}</span><input type="date" name="date" defaultValue={isDate(day) ? day : date} required /></label>
          <label className="field"><span>{t.time}</span><input type="time" name="time" defaultValue={clock(/^\d+$/.test(minutes ?? '') ? Number(minutes) : Math.min(next, 1380))} required /></label>
        </div>
        <label className="field"><span>{t.mode}</span><select name="mode"><option value="onsite">{d.book.onsite}</option><option value="video">{d.book.video}</option></select></label>
        {known ? <p><b>{known.name}</b><br />{known.email}<input type="hidden" name="client" value={known.id} /></p> : (
          <>
            <label className="field"><span>{d.book.name}</span><input name="name" required autoComplete="off" /></label>
            <label className="field"><span>{d.book.email} <span className="soft">({d.book.optional})</span></span><input name="email" type="email" autoComplete="off" /></label>
            <label className="field"><span>{d.book.phone} <span className="soft">({d.book.optional})</span></span><input name="phone" type="tel" autoComplete="off" /></label>
          </>
        )}
        <label className="field"><span>{d.book.message} <span className="soft">({d.book.optional})</span></span><textarea name="message" maxLength={500} rows={2} /></label>
      </Form>
    </aside>
  );
}
