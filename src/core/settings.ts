import type { Store } from './db.ts';

export const LANGS = ['de', 'en', 'uk'] as const;
export type Lang = (typeof LANGS)[number];
/** Ein Text in mehreren Sprachen. Fehlt eine Sprache, gilt die erste vorhandene. */
export type Text = Partial<Record<Lang, string>>;
export const isLang = (s: unknown): s is Lang => LANGS.includes(s as Lang);
export const say = (t: Text | string, lang: Lang): string => {
  const v: Text = typeof t === 'string' ? JSON.parse(t) : t;
  return v[lang] || LANGS.map((l) => v[l]).find(Boolean) || '';
};

export type Settings = {
  name: string;
  about: Text;
  /** Bestimmt die Anrede: Patienten oder Kunden */
  kind: 'practice' | 'shop';
  /** Darf man online wählen, bei wem? In einer Werkstatt meist nicht. */
  pickPerson: boolean;
  /** Farbe der Terminkarte */
  stock: 'mint' | 'rose' | 'sky' | 'straw';
  address: string;
  phone: string;
  email: string;
  imprintUrl: string;
  privacyUrl: string;
  timezone: string;
  /** Raster der Uhrzeiten in Minuten */
  step: number;
  /** Frühestens so viele Stunden vor dem Termin buchbar */
  leadHours: number;
  horizonDays: number;
  /** Bis so viele Stunden vorher darf online abgesagt oder verlegt werden */
  cancelHours: number;
  /** Erinnerung so viele Stunden vorher, 0 = keine */
  reminderHours: number;
  /** So viele offene Termine darf eine Person online haben */
  maxOpen: number;
  notifyEmail: string;
};

export const DEFAULTS: Settings = {
  name: 'Terminbuch', about: {}, kind: 'practice', pickPerson: true, stock: 'mint', address: '', phone: '', email: '', imprintUrl: '', privacyUrl: '',
  timezone: 'Europe/Berlin', step: 15, leadHours: 2, horizonDays: 60, cancelHours: 24, reminderHours: 24, maxOpen: 4, notifyEmail: '',
};

export function settings(db: Store): Settings {
  const row = db.get<{ json: string }>('SELECT json FROM settings WHERE id = 1');
  return { ...DEFAULTS, ...(row ? JSON.parse(row.json) : {}) };
}
export function saveSettings(db: Store, patch: Partial<Settings>) {
  db.run('INSERT INTO settings (id, json) VALUES (1, ?) ON CONFLICT (id) DO UPDATE SET json = excluded.json', JSON.stringify({ ...settings(db), ...patch }));
}

export const publicUrl = () => (process.env.PUBLIC_URL || 'http://localhost:3040').replace(/\/+$/, '');
