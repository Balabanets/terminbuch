'use client';

import Link from 'next/link';
import { useState, useTransition } from 'react';
import type { Dict } from '../../../../i18n/index.ts';
import { useLink as openLink } from '../../../actions.ts';

/** Erst der Klick löst den Link ein: Virenscanner öffnen Links in E-Mails vorab und würden ihn sonst verbrauchen. */
export default function Enter({ lang, t }: { lang: string; t: Dict['my'] & { rate: string } }) {
  const [error, setError] = useState('');
  const [busy, begin] = useTransition();
  if (error) return <div className="stack" style={{ marginTop: '1rem' }}><p className="notice bad" role="alert">{error === 'rate' ? t.rate : t.bad}</p><Link className="btn" href={`/${lang}/my`}>{t.send}</Link></div>;
  return (
    <div className="stack" style={{ marginTop: '1rem' }}>
      <p>{t.confirmText}</p>
      <button className="btn" disabled={busy} onClick={() => begin(async () => { const r = await openLink(lang, location.hash.slice(1)); if (r?.error) setError(r.error); })}>{t.confirm}</button>
    </div>
  );
}
