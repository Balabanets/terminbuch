import { allServices } from '../../../../core/manage.ts';
import { LANGS, say, type Text } from '../../../../core/settings.ts';
import type { Service } from '../../../../core/slots.ts';
import { dict } from '../../../../i18n/index.ts';
import Form from '../../../Form.tsx';
import { price } from '../../../format.ts';
import { staffPage } from '../../../server.ts';
import { storeService } from '../actions.ts';
import Shell from '../Shell.tsx';

export default async function Services({ params }: { params: Promise<{ lang: string }> }) {
  const me = await staffPage(params, true);
  const { lang, d, db } = me;
  const t = d.admin;
  const list = allServices(db);
  const edit = (v?: Service) => {
    const name: Text = v ? JSON.parse(v.name) : {};
    const about: Text = v ? JSON.parse(v.about) : {};
    return (
      <Form key={v ? v.id : `new${list.length}`} action={storeService} texts={d.error} ok={t.saved} submit={v ? t.save : t.add}>
        {v && <input type="hidden" name="id" value={v.id} />}
        <div className="fields">
          {LANGS.map((l) => <label key={l} className="field"><span>{t.nameIn.replace('{lang}', dict[l].langName)}</span><input name={`name-${l}`} lang={l} defaultValue={name[l]} required={l === 'de'} /></label>)}
          {LANGS.map((l) => <label key={l} className="field"><span>{t.about} ({dict[l].langName})</span><input name={`about-${l}`} lang={l} defaultValue={about[l]} /></label>)}
          <label className="field"><span>{t.duration}</span><input name="duration" type="number" min={5} max={720} step={5} defaultValue={v?.duration ?? 30} required /></label>
          <label className="field"><span>{t.buffer}</span><input name="buffer" type="number" min={0} max={240} step={5} defaultValue={v?.buffer ?? 0} required /></label>
          <label className="field"><span>{t.price}</span><input name="price" inputMode="decimal" defaultValue={v?.price != null ? String(v.price / 100).replace('.', ',') : ''} /><small>{t.priceWhy}</small></label>
          <label className="field"><span>{t.mode}</span><select name="mode" defaultValue={v?.mode}><option value="onsite">{d.book.onsite}</option><option value="video">{d.book.video}</option><option value="both">{t.both}</option></select></label>
        </div>
        <label className="check"><input type="checkbox" name="active" defaultChecked={v ? !!v.active : true} />{t.active}</label>
      </Form>
    );
  };
  return (
    <Shell at="/services" staff={me}>
      <h1>{t.services}</h1>
      <div className="folds" style={{ maxWidth: '60rem' }}>
        {list.map((v) => <details key={v.id} className="fold"><summary className={v.active ? '' : 'off'}><b>{say(v.name, lang)}{!v.active && ` (${t.inactive})`}</b><span>{d.book.minutes.replace('{n}', String(v.duration))}</span><span>{price(v.price, lang, d)}</span></summary>{edit(v)}</details>)}
        <details className="fold" open={!list.length}><summary><b style={{ color: 'var(--pen)' }}>{t.newService}</b></summary>{edit()}</details>
      </div>
    </Shell>
  );
}
