import type { User } from '../../../../core/auth.ts';
import { STATES } from '../../../../core/holidays.ts';
import { allServices, allSpecialists, formatHours, hoursOf } from '../../../../core/manage.ts';
import { LANGS, publicUrl, say, type Text } from '../../../../core/settings.ts';
import type { Specialist } from '../../../../core/slots.ts';
import { dict } from '../../../../i18n/index.ts';
import Form from '../../../Form.tsx';
import { when } from '../../../format.ts';
import { staffPage } from '../../../server.ts';
import { removeAbsence, storeAbsence, storeHolidays, storeSpecialist, storeUser } from '../actions.ts';
import Shell from '../Shell.tsx';

export default async function Team({ params }: { params: Promise<{ lang: string }> }) {
  const me = await staffPage(params);
  const { lang, d, db, s, user, only } = me;
  const t = d.admin;
  const owner = user.role === 'owner';
  const people = allSpecialists(db).filter((p) => only === null || p.id === only);
  const services = allServices(db, true);
  const offers = db.all<{ specialist_id: number; service_id: number }>('SELECT * FROM offers');
  const absences = db.all<{ id: number; specialist_id: number | null; start_at: number; end_at: number; reason: string; name: string | null }>(
    'SELECT a.*, p.name FROM absences a LEFT JOIN specialists p ON p.id = a.specialist_id WHERE end_at > ? AND (? IS NULL OR specialist_id = ? OR specialist_id IS NULL) ORDER BY start_at', Date.now(), only, only);
  const feed = (p: Specialist) => <div><span className="label">{t.ical}</span><a className="mono-link" href={`/api/ics/team-${p.ical_key}.ics`}>{publicUrl()}/api/ics/team-{p.ical_key}.ics</a><span className="hint">{t.icalWhy}</span></div>;

  const editPerson = (p?: Specialist) => {
    const title: Text = p ? JSON.parse(p.title) : {};
    const hours = p ? hoursOf(db, p.id) : [];
    return (
      <Form key={p ? p.id : `new${people.length}`} action={storeSpecialist} texts={d.error} ok={t.saved} submit={p ? t.save : t.add}>
        {p && <input type="hidden" name="id" value={p.id} />}
        <div className="fields">
          <label className="field"><span>{d.book.name}</span><input name="name" defaultValue={p?.name} required /></label>
          {LANGS.map((l) => <label key={l} className="field"><span>{t.titleIn.replace('{lang}', dict[l].langName)}</span><input name={`title-${l}`} lang={l} defaultValue={title[l]} /></label>)}
          <label className="field"><span>{t.videoUrl} <span className="soft">({d.book.optional})</span></span><input name="video" type="url" defaultValue={p?.video_url} placeholder="https://" /></label>
        </div>
        <div className="cols-2">
          <fieldset style={{ border: 0 }}><legend className="label">{t.hours}</legend>
            <div className="hours-edit">{d.days.map((day, i) => <span key={day} style={{ display: 'contents' }}><label htmlFor={`h${p?.id ?? 0}-${i}`}>{day}</label><input id={`h${p?.id ?? 0}-${i}`} className="inline-input narrow" name={`h${i + 1}`} defaultValue={formatHours(hours[i] ?? [])} /></span>)}</div>
            <span className="hint">{t.hoursWhy}</span>
          </fieldset>
          <fieldset style={{ border: 0 }}><legend className="label">{t.does}</legend>
            {services.map((v) => <label key={v.id} className="check" style={{ marginBottom: '.5rem' }}><input type="checkbox" name="does" value={v.id} defaultChecked={!p || offers.some((o) => o.specialist_id === p.id && o.service_id === v.id)} />{say(v.name, lang)}</label>)}
          </fieldset>
        </div>
        {p && feed(p)}
        <label className="check"><input type="checkbox" name="active" defaultChecked={p ? !!p.active : true} />{t.active}</label>
      </Form>
    );
  };

  const users = owner ? db.all<User>('SELECT id, email, name, role, specialist_id, active FROM users ORDER BY role, name') : [];
  const editUser = (u?: User) => (
    <Form key={u ? u.id : `new${users.length}`} action={storeUser} texts={d.error} ok={t.saved} submit={u ? t.save : t.add}>
      {u && <input type="hidden" name="id" value={u.id} />}
      <div className="fields">
        <label className="field"><span>{d.book.name}</span><input name="name" defaultValue={u?.name} required autoComplete="off" /></label>
        <label className="field"><span>{d.book.email}</span><input name="email" type="email" defaultValue={u?.email} required autoComplete="off" /></label>
        <label className="field"><span>{t.role}</span><select name="role" defaultValue={u?.role ?? 'staff'}><option value="staff">{t.staffRole}</option><option value="owner">{t.owner}</option></select></label>
        <label className="field"><span>{t.person}</span><select name="person" defaultValue={u?.specialist_id ?? ''}><option value="">–</option>{people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        <label className="field"><span>{u ? t.newPassword : t.password}</span><input name="password" type="password" minLength={10} required={!u} autoComplete="new-password" />{u && <small>{t.keepPassword}</small>}</label>
      </div>
      {u && u.id !== user.id && <label className="check"><input type="checkbox" name="active" defaultChecked={!!u.active} />{t.active}</label>}
    </Form>
  );

  return (
    <Shell at="/team" staff={me}>
      <h1>{t.team}</h1>
      <div style={{ maxWidth: '64rem' }}>
        {owner ? (
          <div className="folds">
            {people.map((p) => <details key={p.id} className="fold"><summary className={p.active ? '' : 'off'}><b>{p.name}{!p.active && ` (${t.inactive})`}</b><span>{say(p.title, lang)}</span></summary>{editPerson(p)}</details>)}
            <details className="fold" open={!people.length}><summary><b style={{ color: 'var(--pen)' }}>{t.newPersonTeam}</b></summary>{editPerson()}</details>
          </div>
        ) : people.map((p) => <div key={p.id} style={{ marginTop: '1rem' }}>{feed(p)}</div>)}

        <section style={{ marginTop: '3rem' }}>
          <h2>{t.absences}</h2>
          {absences.length > 0 && <ul className="list">{absences.map((a) => {
            const last = a.end_at - 1;
            const one = { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' } as const;
            const from = when(a.start_at, lang, s.timezone, one);
            const to = when(last, lang, s.timezone, one);
            return <li key={a.id}><span><b style={{ fontWeight: 500 }}>{a.name ?? t.whole}</b>{a.reason && `, ${a.reason}`}</span><span>{from === to ? from : `${from} – ${to}`} {(owner || a.specialist_id === only) && <form action={removeAbsence} style={{ display: 'inline', marginLeft: '1rem' }}><input type="hidden" name="id" value={a.id} /><button className="link">{t.delete}</button></form>}</span></li>;
          })}</ul>}
          <div style={{ marginTop: '1.25rem' }}>
            <Form key={absences.length} action={storeAbsence} texts={d.error} ok={t.absenceHit} submit={t.add} className="btn plain">
              <div className="fields">
                {owner && <label className="field"><span>{t.person}</span><select name="person"><option value="">{t.whole}</option>{people.filter((p) => p.active).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>}
                <label className="field"><span>{t.from}</span><input type="date" name="from" required /></label>
                <label className="field"><span>{t.to}</span><input type="date" name="to" /></label>
                <label className="field"><span>{t.reason} <span className="soft">({d.book.optional})</span></span><input name="reason" maxLength={100} /></label>
              </div>
            </Form>
          </div>
          {owner && <div style={{ marginTop: '2rem' }}><Form action={storeHolidays} texts={d.error} ok={t.holidayDone} submit={t.holidayAdd} className="btn plain"><label className="field" style={{ maxWidth: '20rem' }}><span>{t.holidayFor}</span><select name="state" defaultValue="NW">{Object.entries(STATES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label></Form></div>}
        </section>

        {owner && (
          <section style={{ marginTop: '3rem' }}>
            <h2>{t.accounts}</h2>
            <div className="folds">
              {users.map((u) => <details key={u.id} className="fold"><summary className={u.active ? '' : 'off'}><b>{u.name}{!u.active && ` (${t.inactive})`}</b><span>{u.email}</span></summary>{editUser(u)}</details>)}
              <details className="fold"><summary><b style={{ color: 'var(--pen)' }}>{t.newAccount}</b></summary>{editUser()}</details>
            </div>
          </section>
        )}
      </div>
    </Shell>
  );
}
