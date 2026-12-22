'use client';

import { useActionState, type ReactNode } from 'react';
import type { Result } from './server.ts';

/** Formular mit Rückmeldung: Fehler und Erfolg stehen beim Knopf, nicht irgendwo oben */
export default function Form({ action, texts, ok, submit, className = 'btn', children, hideAfter }: {
  action: (prev: Result, f: FormData) => Promise<Result>; texts: Record<string, string>; ok: string; submit: string; className?: string; children?: ReactNode; hideAfter?: boolean;
}) {
  const [state, run, busy] = useActionState(action, {});
  if (hideAfter && state.ok) return <p className="notice" role="status">{ok}</p>;
  const n = state.ok?.startsWith('n:') ? state.ok.slice(2) : '';
  return (
    <form action={run} className="stack">
      {children}
      <div className="row">
        <button className={className} disabled={busy}>{submit}</button>
        <span role="status" aria-live="polite">
          {!busy && state.error && <span className="error">{texts[state.error] ?? texts.unknown}</span>}
          {!busy && state.ok && ok.replace('{n}', n)}
        </span>
      </div>
    </form>
  );
}
