import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { UserError, type Store } from './db.ts';
import { DAY, HOUR, MIN } from './time.ts';

export const randomKey = (bytes = 24) => randomBytes(bytes).toString('base64url');
const sha = (s: string) => createHash('sha256').update(s).digest('base64url');

const COST = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const derive = (password: string, salt: Buffer) =>
  new Promise<Buffer>((ok, fail) => scrypt(password.normalize('NFKC'), salt, 32, COST, (e, key) => (e ? fail(e) : ok(key))));

export const MIN_PASSWORD = 10;
export async function hashPassword(password: string) {
  if (password.length < MIN_PASSWORD || password.length > 200) throw new UserError('password');
  const salt = randomBytes(16);
  return `${salt.toString('base64url')}.${(await derive(password, salt)).toString('base64url')}`;
}
const DUMMY = `${randomKey(16)}.${randomKey(32)}`;
async function checkPassword(password: string, stored: string) {
  const [salt, key] = stored.split('.').map((x) => Buffer.from(x, 'base64url'));
  return timingSafeEqual(await derive(password.slice(0, 200), salt), key);
}

/** Zählt Versuche je Schlüssel und bricht ab, wenn es in der Zeitspanne zu viele werden. */
export function limit(db: Store, key: string, max: number, span: number, now = Date.now()) {
  db.tx(() => {
    const n = db.get<{ n: number }>('SELECT count(*) n FROM hits WHERE key = ? AND at > ?', key, now - span)!.n;
    if (n >= max) throw new UserError('rate');
    db.run('INSERT INTO hits (key, at) VALUES (?, ?)', key, now);
  });
}

export type User = { id: number; email: string; name: string; role: 'owner' | 'staff'; specialist_id: number | null; active: number };
export type Client = { id: number; name: string; email: string | null; phone: string; lang: string; created_at: number; erased_at: number | null };

export async function login(db: Store, email: string, password: string, ip: string) {
  const mail = email.trim().toLowerCase();
  limit(db, `login-ip:${ip}`, 30, 15 * MIN);
  limit(db, `login:${sha(mail)}`, 10, 15 * MIN);
  const user = db.get<User & { password: string }>('SELECT * FROM users WHERE email = ? AND active = 1', mail);
  // auch ohne Konto rechnen, damit die Antwortzeit nichts verrät
  if (!(await checkPassword(password, user?.password ?? DUMMY)) || !user) throw new UserError('login');
  db.run('DELETE FROM hits WHERE key = ?', `login:${sha(mail)}`);
  return openSession(db, { userId: user.id });
}

const IDLE = { user: 12 * HOUR, client: 30 * DAY };
export const SESSION_MAX = 30 * DAY;

export function openSession(db: Store, who: { userId: number } | { clientId: number }, now = Date.now()) {
  const token = randomKey(32);
  db.run('INSERT INTO sessions (hash, user_id, client_id, created_at, seen_at) VALUES (?, ?, ?, ?, ?)',
    sha(token), 'userId' in who ? who.userId : null, 'clientId' in who ? who.clientId : null, now, now);
  return token;
}
export const closeSession = (db: Store, token: string) => void db.run('DELETE FROM sessions WHERE hash = ?', sha(token));

function touch(db: Store, token: string, idle: number, now: number) {
  const s = db.get<{ user_id: number | null; client_id: number | null; created_at: number; seen_at: number }>('SELECT * FROM sessions WHERE hash = ?', sha(token));
  if (!s || s.seen_at < now - idle || s.created_at < now - SESSION_MAX) return undefined;
  if (s.seen_at < now - 5 * MIN) db.run('UPDATE sessions SET seen_at = ? WHERE hash = ?', now, sha(token));
  return s;
}
export function sessionUser(db: Store, token: string | undefined, now = Date.now()): User | undefined {
  const s = token && touch(db, token, IDLE.user, now);
  return s && s.user_id
    ? db.get<User>('SELECT id, email, name, role, specialist_id, active FROM users WHERE id = ? AND active = 1', s.user_id)
    : undefined;
}
export function sessionClient(db: Store, token: string | undefined, now = Date.now()): Client | undefined {
  const s = token && touch(db, token, IDLE.client, now);
  return s && s.client_id ? db.get<Client>('SELECT * FROM clients WHERE id = ? AND erased_at IS NULL', s.client_id) : undefined;
}

/** Einmaliger Anmeldelink für Kunden, gültig 30 Minuten */
export function createLoginLink(db: Store, clientId: number, now = Date.now()) {
  const token = randomKey(32);
  db.run('INSERT INTO login_links (hash, client_id, expires_at) VALUES (?, ?, ?)', sha(token), clientId, now + 30 * MIN);
  return token;
}
export function useLoginLink(db: Store, token: string, now = Date.now()) {
  return db.tx(() => {
    const link = db.get<{ client_id: number; expires_at: number }>('SELECT * FROM login_links WHERE hash = ?', sha(token));
    db.run('DELETE FROM login_links WHERE hash = ?', sha(token));
    if (!link || link.expires_at < now) return null; // null statt Fehler: sonst nähme die Transaktion das Löschen zurück
    return openSession(db, { clientId: link.client_id }, now);
  });
}

export function audit(db: Store, userId: number, action: string, clientId: number | null, now = Date.now()) {
  db.run('INSERT INTO audit (user_id, action, client_id, at) VALUES (?, ?, ?, ?)', userId, action, clientId, now);
}
