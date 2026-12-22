import { LANGS } from '../../../../core/settings.ts';
import { dict } from '../../../../i18n/index.ts';
import Form from '../../../Form.tsx';
import { staffPage } from '../../../server.ts';
import { storeSettings } from '../actions.ts';
import Shell from '../Shell.tsx';

export default async function SettingsPage({ params }: { params: Promise<{ lang: string }> }) {
  const me = await staffPage(params, true);
  const { d, s } = me;
  const t = d.admin.set;
  const number = (name: string, label: string, value: number, min: number, max: number) => <label className="field"><span>{label}</span><input name={name} type="number" min={min} max={max} defaultValue={value} required /></label>;
  return (
    <Shell at="/settings" staff={me}>
      <h1>{d.admin.settings}</h1>
      <div style={{ maxWidth: '60rem', marginTop: '1.5rem' }}>
        <Form action={storeSettings} texts={d.error} ok={d.admin.saved} submit={d.admin.save}>
          <h2>{t.firm}</h2>
          <div className="fields">
            <label className="field"><span>{t.name}</span><input name="name" defaultValue={s.name} maxLength={80} required /></label>
            {LANGS.map((l) => <label key={l} className="field"><span>{t.about.replace('{lang}', dict[l].langName)}</span><input name={`about-${l}`} lang={l} defaultValue={s.about[l]} /></label>)}
            <label className="field"><span>{t.address}</span><input name="address" defaultValue={s.address} /></label>
            <label className="field"><span>{t.phone}</span><input name="phone" type="tel" defaultValue={s.phone} /></label>
            <label className="field"><span>{t.email}</span><input name="email" type="email" defaultValue={s.email} /></label>
            <label className="field"><span>{t.kind}</span><select name="kind" defaultValue={s.kind}><option value="practice">{t.practice}</option><option value="shop">{t.shop}</option></select></label>
            <label className="field"><span>{t.stock}</span><select name="stock" defaultValue={s.stock}>{(Object.keys(t.stocks) as (keyof typeof t.stocks)[]).map((k) => <option key={k} value={k}>{t.stocks[k]}</option>)}</select></label>
            <label className="field"><span>{t.imprint}</span><input name="imprint" type="url" defaultValue={s.imprintUrl} placeholder="https://" /></label>
            <label className="field"><span>{t.privacy}</span><input name="privacy" type="url" defaultValue={s.privacyUrl} placeholder="https://" /></label>
          </div>
          <h2 style={{ marginTop: '2.5rem' }}>{t.rules}</h2>
          <div className="fields">
            <label className="field"><span>{t.step}</span><select name="step" defaultValue={s.step}>{[5, 10, 15, 20, 30, 60].map((n) => <option key={n}>{n}</option>)}</select></label>
            {number('lead', t.lead, s.leadHours, 0, 720)}{number('horizon', t.horizon, s.horizonDays, 1, 365)}{number('cancel', t.cancel, s.cancelHours, 0, 720)}{number('remind', t.remind, s.reminderHours, 0, 168)}{number('max', t.max, s.maxOpen, 1, 50)}
            <label className="field"><span>{t.notify}</span><input name="notify" type="email" defaultValue={s.notifyEmail} placeholder="team@…" /></label>
            <label className="field"><span>{t.timezone}</span><input name="timezone" defaultValue={s.timezone} required /></label>
          </div>
          <label className="check"><input type="checkbox" name="pick" defaultChecked={s.pickPerson} />{t.pick}</label>
        </Form>
      </div>
    </Shell>
  );
}
