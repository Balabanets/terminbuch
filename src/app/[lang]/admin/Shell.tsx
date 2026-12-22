import Link from 'next/link';
import type { ReactNode } from 'react';
import type { User } from '../../../core/auth.ts';
import type { Store } from '../../../core/db.ts';
import { demo } from '../../../core/demo.ts';
import { mailReady } from '../../../core/mail.ts';
import type { Lang, Settings } from '../../../core/settings.ts';
import type { Dict } from '../../../i18n/index.ts';
import { signOut } from './actions.ts';

export type Staff = { lang: Lang; d: Dict; db: Store; user: User; s: Settings; only: number | null };

export default function Shell({ at, staff, children }: { at: string; staff: Staff; children: ReactNode }) {
  const { lang, d, user, s, db } = staff;
  const t = d.admin;
  const people = s.kind === 'practice' ? t.clientsPractice : t.clientsShop;
  const links: [path: string, label: string][] = [['', t.calendar], ['/clients', people], ['/team', t.team], ['/report', t.report],
    ...(user.role === 'owner' ? ([['/services', t.services], ['/messages', t.messages], ['/settings', t.settings]] as [string, string][]) : [])];
  const waiting = mailReady() || demo() ? 0 : db.get<{ n: number }>("SELECT count(*) n FROM outbox WHERE channel = 'email' AND state = 'waiting'")!.n;
  return (
    <div className={`stock-${s.stock}`}>
      <nav className="admin-top">
        <b>{s.name}</b>
        {links.map(([path, label]) => <Link key={path} href={`/${lang}/admin${path}`} aria-current={at === path ? 'page' : undefined}>{label}</Link>)}
        <form className="end" action={signOut}><input type="hidden" name="lang" value={lang} /><span>{user.name}</span><button className="link">{t.out}</button></form>
      </nav>
      <main className="admin">
        {waiting > 0 && user.role === 'owner' && <p className="notice" style={{ marginBottom: '1.25rem' }}>{t.mailOff.replace('{n}', String(waiting))}</p>}
        {children}
      </main>
    </div>
  );
}
