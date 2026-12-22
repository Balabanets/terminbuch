'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import type { Lang } from '../../../../core/settings.ts';
import type { Dict } from '../../../../i18n/index.ts';
import { cancelAction, moveAction } from '../../../actions.ts';
import SlotPicker, { type Picked } from '../../../SlotPicker.tsx';

export default function Manage({ uid, d, lang, days, phone }: { uid: string; d: Pick<Dict, 'appt' | 'book' | 'error'>; lang: Lang; days: number; phone: string }) {
  const [view, setView] = useState<'' | 'move' | 'cancel'>('');
  const [slot, setSlot] = useState<Picked | null>(null);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [busy, begin] = useTransition();
  const router = useRouter();
  const t = d.appt;
  const run = (fn: () => Promise<{ error?: string }>, then: string) => begin(async () => {
    const r = await fn();
    setError(r.error ?? '');
    if (r.error) {
      setSlot(null);
      setRefresh((n) => n + 1);
    } else {
      setView('');
      router.replace(`/${lang}/a/${uid}${then}`);
      router.refresh();
    }
  });

  return (
    <div className="stack" style={{ marginTop: '2rem' }}>
      {error && <p className="notice bad" role="alert">{(d.error as Record<string, string>)[error]}</p>}
      {view === '' && (
        <div className="row">
          <button className="btn plain" onClick={() => setView('move')}>{t.move}</button>
          <button className="btn danger" onClick={() => setView('cancel')}>{t.cancel}</button>
        </div>
      )}
      {view === 'cancel' && (
        <div className="stack">
          <p style={{ fontWeight: 500 }}>{t.cancelAsk}</p>
          <div className="row">
            <button className="btn danger" disabled={busy} onClick={() => run(() => cancelAction(uid), '')}>{t.cancelYes}</button>
            <button className="btn plain" disabled={busy} onClick={() => setView('')}>{t.keep}</button>
          </div>
        </div>
      )}
      {view === 'move' && (
        <div className="stack">
          <h2>{t.newTime}</h2>
          <SlotPicker d={d.book} lang={lang} query={`move=${uid}`} picked={slot} onPick={setSlot} refresh={refresh} days={days} phone={phone} />
          <div className="row">
            <button className="btn" disabled={busy || !slot} onClick={() => run(() => moveAction(uid, slot!.start), '?moved=1')}>{t.moveTo}</button>
            <button className="btn plain" disabled={busy} onClick={() => setView('')}>{t.keep}</button>
          </div>
        </div>
      )}
    </div>
  );
}
