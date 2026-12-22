import 'server-only';
import { cookies, headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { SESSION_MAX, sessionClient, sessionUser, type User } from '../core/auth.ts';
import { byId, type AppointmentView } from '../core/booking.ts';
import { store, userError, UserError } from '../core/db.ts';
import { demo } from '../core/demo.ts';
import { isLang, publicUrl, settings, type Lang, type Text } from '../core/settings.ts';
import { dict } from '../i18n/index.ts';

const secure = () => publicUrl().startsWith('https');
const jar = (who: 'team' | 'client') => `${secure() ? '__Host-' : ''}tb-${who}`;

export async function setSession(who: 'team' | 'client', token: string) {
  (await cookies()).set(jar(who), token, { httpOnly: true, secure: secure(), sameSite: 'lax', path: '/', maxAge: SESSION_MAX / 1000 });
}
export async function dropSession(who: 'team' | 'client') {
  const c = await cookies();
  const token = c.get(jar(who))?.value;
  c.delete({ name: jar(who), path: '/', secure: secure() });
  return token;
}
export const currentUser = async () => sessionUser(store(), (await cookies()).get(jar('team'))?.value);
export const currentClient = async () => sessionClient(store(), (await cookies()).get(jar('client'))?.value);

/** Für Seiten der Verwaltung: ohne Anmeldung geht es zum Login */
export async function staffPage(params: Promise<{ lang: string }>, ownerOnly = false) {
  const { lang } = await page(params);
  const user = await currentUser();
  if (!user) redirect(`/${lang}/admin/login`);
  if (ownerOnly && user.role !== 'owner') notFound();
  const db = store();
  return { lang, d: dict[lang], db, user, s: settings(db), only: scope(user) };
}
/** Für Aktionen: prüft jedes Mal selbst, denn Aktionen sind auch ohne die Seite erreichbar */
export async function staff(ownerOnly = false) {
  const user = await currentUser();
  if (!user || (ownerOnly && user.role !== 'owner')) throw new UserError('forbidden');
  if (ownerOnly) notInDemo();
  return { db: store(), user };
}
/** Alles, womit ein Besucher der Vorführung Texte oder Einstellungen für andere hinterlassen könnte */
export function notInDemo() {
  if (demo()) throw new UserError('demo');
}
/** Mitarbeitende sehen nur ihre eigenen Termine, der Inhaber alles */
export const scope = (u: User) => (u.role === 'owner' ? null : u.specialist_id!);
export function ownAppointment(u: User, id: number): AppointmentView {
  const a = byId(store(), id);
  if (!a || (u.role !== 'owner' && a.specialist_id !== u.specialist_id)) throw new UserError('forbidden');
  return a;
}
export const mayOpenClient = (u: User, clientId: number) =>
  u.role === 'owner' || !!store().get('SELECT 1 FROM appointments WHERE client_id = ? AND specialist_id = ?', clientId, u.specialist_id);

export async function page(params: Promise<{ lang: string }>) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  return { lang: lang as Lang, d: dict[lang as Lang], db: store(), s: settings(store()) };
}

/**
 * Adresse des Besuchers für die Begrenzung von Versuchen. Hinter Cloudflare CLIENT_IP_HEADER=cf-connecting-ip setzen,
 * sonst gilt der letzte Eintrag von x-forwarded-for, den der eigene Proxy schreibt.
 */
export async function ip() {
  const h = await headers();
  return h.get(process.env.CLIENT_IP_HEADER || 'x-forwarded-for')?.split(',').at(-1)?.trim() || 'local';
}

export type Result = { error?: string; ok?: string };
/** Verständliche Fehler gehen an die Oberfläche, alles andere ins Protokoll */
export async function attempt(fn: () => Promise<string | void> | string | void): Promise<Result> {
  try {
    return { ok: (await fn()) || 'saved' };
  } catch (e) {
    const code = userError(e);
    if (code) return { error: code };
    if (e && typeof e === 'object' && 'digest' in e) throw e; // redirect() von Next.js
    console.error(e);
    return { error: 'unknown' };
  }
}

// Formularfelder lesen
export const str = (f: FormData, k: string, max = 200) => String(f.get(k) ?? '').trim().slice(0, max);
export const int = (f: FormData, k: string) => (/^\d{1,15}$/.test(str(f, k)) ? Number(str(f, k)) : null);
export const text3 = (f: FormData, k: string): Text => ({ de: str(f, `${k}-de`, 300), en: str(f, `${k}-en`, 300), uk: str(f, `${k}-uk`, 300) });
