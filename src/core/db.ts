import { DatabaseSync, type SQLInputValue, type StatementSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

/** Fehler, den der Mensch vor dem Bildschirm verstehen und beheben kann. `code` ist ein Schlüssel in den Übersetzungen. */
export class UserError extends Error {
  code: string;
  constructor(code: string) {
    super(code);
    this.name = 'UserError';
    this.code = code;
  }
}
/** Next.js bündelt diese Datei mehrfach, die Klasse gibt es dann mehr als einmal: deshalb am Namen erkennen, nicht mit instanceof */
export const userError = (e: unknown) => (e instanceof Error && e.name === 'UserError' ? (e as UserError).code : null);

const MIGRATIONS = [
  `
  CREATE TABLE settings (id INTEGER PRIMARY KEY CHECK (id = 1), json TEXT NOT NULL);

  CREATE TABLE specialists (
    id INTEGER PRIMARY KEY, name TEXT NOT NULL, title TEXT NOT NULL DEFAULT '{}', video_url TEXT NOT NULL DEFAULT '',
    ical_key TEXT NOT NULL UNIQUE, active INTEGER NOT NULL DEFAULT 1, sort INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE services (
    id INTEGER PRIMARY KEY, name TEXT NOT NULL, about TEXT NOT NULL DEFAULT '{}', duration INTEGER NOT NULL CHECK (duration > 0),
    buffer INTEGER NOT NULL DEFAULT 0 CHECK (buffer >= 0), price INTEGER, mode TEXT NOT NULL DEFAULT 'onsite' CHECK (mode IN ('onsite','video','both')),
    active INTEGER NOT NULL DEFAULT 1, sort INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE offers (
    specialist_id INTEGER NOT NULL REFERENCES specialists(id) ON DELETE CASCADE,
    service_id INTEGER NOT NULL REFERENCES services(id) ON DELETE CASCADE,
    PRIMARY KEY (specialist_id, service_id)
  ) WITHOUT ROWID;
  -- Arbeitszeit in Minuten seit Mitternacht Ortszeit, weekday 1 = Montag
  CREATE TABLE hours (
    id INTEGER PRIMARY KEY, specialist_id INTEGER NOT NULL REFERENCES specialists(id) ON DELETE CASCADE,
    weekday INTEGER NOT NULL CHECK (weekday BETWEEN 1 AND 7), start_min INTEGER NOT NULL, end_min INTEGER NOT NULL CHECK (end_min > start_min AND end_min <= 1440)
  );
  -- specialist_id NULL = der ganze Betrieb ist geschlossen
  CREATE TABLE absences (
    id INTEGER PRIMARY KEY, specialist_id INTEGER REFERENCES specialists(id) ON DELETE CASCADE,
    start_at INTEGER NOT NULL, end_at INTEGER NOT NULL CHECK (end_at > start_at), reason TEXT NOT NULL DEFAULT ''
  );

  CREATE TABLE users (
    id INTEGER PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL, password TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('owner','staff')), specialist_id INTEGER REFERENCES specialists(id), active INTEGER NOT NULL DEFAULT 1,
    CHECK (role = 'owner' OR specialist_id IS NOT NULL)
  );
  CREATE TABLE clients (
    id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT UNIQUE, phone TEXT NOT NULL DEFAULT '', lang TEXT NOT NULL DEFAULT 'de',
    created_at INTEGER NOT NULL, erased_at INTEGER
  );
  CREATE TABLE notes (
    id INTEGER PRIMARY KEY, client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id), text TEXT NOT NULL, created_at INTEGER NOT NULL
  );
  CREATE TABLE appointments (
    id INTEGER PRIMARY KEY, uid TEXT NOT NULL UNIQUE,
    client_id INTEGER NOT NULL REFERENCES clients(id), specialist_id INTEGER NOT NULL REFERENCES specialists(id), service_id INTEGER NOT NULL REFERENCES services(id),
    start_at INTEGER NOT NULL, end_at INTEGER NOT NULL, block_end INTEGER NOT NULL, mode TEXT NOT NULL CHECK (mode IN ('onsite','video')),
    status TEXT NOT NULL DEFAULT 'booked' CHECK (status IN ('booked','done','noshow','cancelled')),
    price INTEGER, paid_at INTEGER, paid_by TEXT CHECK (paid_by IN ('cash','card','transfer')),
    name TEXT NOT NULL, phone TEXT NOT NULL DEFAULT '', message TEXT NOT NULL DEFAULT '', lang TEXT NOT NULL DEFAULT 'de',
    source TEXT NOT NULL CHECK (source IN ('web','staff')), created_at INTEGER NOT NULL, sequence INTEGER NOT NULL DEFAULT 0,
    reminded_at INTEGER, cancelled_at INTEGER, cancelled_by TEXT CHECK (cancelled_by IN ('client','staff')),
    CHECK (end_at > start_at AND block_end >= end_at)
  );
  CREATE INDEX appointments_busy ON appointments (specialist_id, start_at) WHERE status <> 'cancelled';
  CREATE INDEX appointments_time ON appointments (start_at);
  CREATE INDEX appointments_client ON appointments (client_id, start_at);

  -- Doppelbuchungen verhindert die Datenbank selbst, egal welcher Weg zur Buchung führt
  CREATE TRIGGER no_overlap_insert BEFORE INSERT ON appointments WHEN NEW.status <> 'cancelled' BEGIN
    SELECT RAISE(ABORT, 'overlap') WHERE EXISTS (SELECT 1 FROM appointments a WHERE a.specialist_id = NEW.specialist_id
      AND a.status <> 'cancelled' AND a.start_at < NEW.block_end AND a.block_end > NEW.start_at);
  END;
  CREATE TRIGGER no_overlap_update BEFORE UPDATE OF start_at, block_end, specialist_id, status ON appointments WHEN NEW.status <> 'cancelled' BEGIN
    SELECT RAISE(ABORT, 'overlap') WHERE EXISTS (SELECT 1 FROM appointments a WHERE a.specialist_id = NEW.specialist_id AND a.id <> NEW.id
      AND a.status <> 'cancelled' AND a.start_at < NEW.block_end AND a.block_end > NEW.start_at);
  END;

  CREATE TABLE sessions (
    hash TEXT PRIMARY KEY, user_id INTEGER REFERENCES users(id) ON DELETE CASCADE, client_id INTEGER REFERENCES clients(id) ON DELETE CASCADE,
    created_at INTEGER NOT NULL, seen_at INTEGER NOT NULL, CHECK ((user_id IS NULL) <> (client_id IS NULL))
  ) WITHOUT ROWID;
  CREATE TABLE login_links (hash TEXT PRIMARY KEY, client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE, expires_at INTEGER NOT NULL) WITHOUT ROWID;
  CREATE TABLE hits (key TEXT NOT NULL, at INTEGER NOT NULL);
  CREATE INDEX hits_key ON hits (key, at);

  CREATE TABLE outbox (
    id INTEGER PRIMARY KEY, channel TEXT NOT NULL CHECK (channel IN ('email','telegram')), kind TEXT NOT NULL, recipient TEXT NOT NULL,
    subject TEXT NOT NULL DEFAULT '', text TEXT NOT NULL, html TEXT NOT NULL DEFAULT '', ics TEXT, client_id INTEGER REFERENCES clients(id) ON DELETE CASCADE,
    state TEXT NOT NULL DEFAULT 'waiting' CHECK (state IN ('waiting','sent','failed','expired')), attempts INTEGER NOT NULL DEFAULT 0,
    next_at INTEGER NOT NULL, error TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL, sent_at INTEGER
  );
  CREATE INDEX outbox_due ON outbox (state, next_at);
  CREATE TABLE audit (id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), action TEXT NOT NULL, client_id INTEGER, at INTEGER NOT NULL);
  CREATE INDEX audit_client ON audit (client_id, at);
  `,
];

export class Store {
  readonly sql: DatabaseSync;
  #statements = new Map<string, StatementSync>();

  constructor(file: string) {
    if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
    this.sql = new DatabaseSync(file, { timeout: 5000 });
    this.sql.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA secure_delete = ON;');
    this.tx(() => {
      const version = this.get<{ user_version: number }>('PRAGMA user_version')!.user_version;
      MIGRATIONS.slice(version).forEach((m) => this.sql.exec(m));
      this.sql.exec(`PRAGMA user_version = ${MIGRATIONS.length}`);
    });
  }

  #prepare(query: string) {
    let s = this.#statements.get(query);
    if (!s) this.#statements.set(query, (s = this.sql.prepare(query)));
    return s;
  }

  // node:sqlite liefert Objekte ohne Prototyp, React nimmt nur gewöhnliche
  all<T>(query: string, ...p: SQLInputValue[]): T[] {
    return this.#prepare(query).all(...p).map((r) => ({ ...r }) as T);
  }
  get<T>(query: string, ...p: SQLInputValue[]): T | undefined {
    const r = this.#prepare(query).get(...p);
    return r && ({ ...r } as T);
  }
  run(query: string, ...p: SQLInputValue[]) {
    const r = this.#prepare(query).run(...p);
    return { id: Number(r.lastInsertRowid), changes: Number(r.changes) };
  }

  tx<T>(fn: () => T): T {
    if (this.sql.isTransaction) return fn();
    this.sql.exec('BEGIN IMMEDIATE');
    try {
      const out = fn();
      this.sql.exec('COMMIT');
      return out;
    } catch (e) {
      if (this.sql.isTransaction) this.sql.exec('ROLLBACK');
      throw e instanceof Error && e.message.includes('overlap') ? new UserError('taken') : e;
    }
  }
}

export const dataDir = () => process.env.DATA_DIR || path.join(process.cwd(), 'data');

const g = globalThis as { __terminbuch?: Store };
/** Eine Verbindung für den ganzen Prozess, auch wenn der Bundler dieses Modul mehrfach lädt. */
export const store = () => (g.__terminbuch ??= new Store(path.join(dataDir(), 'terminbuch.db')));
