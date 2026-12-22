'use server';

import { redirect } from 'next/navigation';
import { closeSession, createLoginLink, limit, useLoginLink, type Client } from '../core/auth.ts';
import { book, byUid, cancel, changeable, cleanContact, move, type Contact } from '../core/booking.ts';
import { store, UserError } from '../core/db.ts';
import { queueLoginMail } from '../core/mail.ts';
import { isLang, settings, type Lang } from '../core/settings.ts';
import { HOUR, MIN } from '../core/time.ts';
import { attempt, currentClient, dropSession, ip, setSession, str, type Result } from './server.ts';

const lang = (l: unknown): Lang => (isLang(l) ? l : 'de');

export type BookingInput = { lang: string; serviceId: number; specialistId: number | null; mode: 'onsite' | 'video'; start: number; contact: Contact; message: string; trap: string };

export async function bookAction(b: BookingInput): Promise<Result> {
  return attempt(async () => {
    if (b.trap) throw new UserError('unknown'); // unsichtbares Feld, das nur Programme ausfüllen
    const db = store();
    limit(db, `book:${await ip()}`, 12, HOUR);
    const contact = { name: String(b.contact?.name ?? ''), email: String(b.contact?.email ?? ''), phone: String(b.contact?.phone ?? '') };
    return book(db, {
      serviceId: Number(b.serviceId), specialistId: settings(db).pickPerson && b.specialistId ? Number(b.specialistId) : null, start: Number(b.start),
      mode: b.mode === 'video' ? 'video' : 'onsite', lang: lang(b.lang), source: 'web', contact, message: String(b.message ?? ''),
    }).uid;
  });
}

/** Der geheime Link in der E-Mail genügt als Nachweis, ein Konto braucht es nicht */
const byLink = (uid: string) => {
  const a = byUid(store(), String(uid));
  if (!a) throw new UserError('state');
  return a;
};
export async function cancelAction(uid: string): Promise<Result> {
  return attempt(() => cancel(store(), byLink(uid).id, 'client'));
}
export async function moveAction(uid: string, start: number): Promise<Result> {
  return attempt(() => {
    const a = byLink(uid);
    if (!changeable(store(), a)) throw new UserError('late');
    move(store(), a.id, Number(start), 'client');
  });
}

export async function requestLink(_: Result, f: FormData): Promise<Result> {
  return attempt(async () => {
    const db = store();
    const email = str(f, 'email').toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(email)) throw new UserError('email');
    limit(db, `link-ip:${await ip()}`, 10, HOUR);
    limit(db, `link:${email}`, 4, 30 * MIN);
    const c = db.get<Client & { email: string }>('SELECT * FROM clients WHERE email = ? AND erased_at IS NULL', email);
    if (c) queueLoginMail(db, c, createLoginLink(db, c.id), lang(str(f, 'lang')));
    // immer dieselbe Antwort: sonst könnte man herausfinden, wer hier in Behandlung ist
  });
}
export async function useLink(l: string, token: string): Promise<Result> {
  const r = await attempt(async () => {
    limit(store(), `use:${await ip()}`, 20, HOUR);
    const session = useLoginLink(store(), String(token));
    if (!session) throw new UserError('badLink');
    await setSession('client', session);
  });
  if (r.error) return r;
  redirect(`/${lang(l)}/my`);
}
export async function clientSignOut(f: FormData) {
  const token = await dropSession('client');
  if (token) closeSession(store(), token);
  redirect(`/${lang(str(f, 'lang'))}/my`);
}
export async function saveMyData(_: Result, f: FormData): Promise<Result> {
  return attempt(async () => {
    const c = await currentClient();
    if (!c) throw new UserError('forbidden');
    const { name, phone } = cleanContact({ name: str(f, 'name'), email: c.email ?? '', phone: str(f, 'phone') }, false);
    store().run('UPDATE clients SET name = ?, phone = ? WHERE id = ?', name, phone, c.id);
  });
}
