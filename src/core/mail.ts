import type { Transporter } from 'nodemailer';
import type { AppointmentView } from './booking.ts';
import type { Store } from './db.ts';
import { clientCalendar } from './ics.ts';
import { publicUrl, say, settings, type Lang } from './settings.ts';
import { DAY, HOUR, MIN } from './time.ts';

export const LOCALE: Record<Lang, string> = { de: 'de-DE', en: 'en-GB', uk: 'uk-UA' };
export const longDate = (ms: number, lang: Lang, tz: string) =>
  new Intl.DateTimeFormat(LOCALE[lang], { timeZone: tz, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(ms);
export const time = (ms: number, tz: string) => new Intl.DateTimeFormat('de-DE', { timeZone: tz, hour: '2-digit', minute: '2-digit' }).format(ms);

type Kind = 'booked' | 'moved' | 'cancelled' | 'reminder';
type Words = {
  subject: Record<Kind, string>; intro: Record<Kind, string>; hello: string; at: string; with: string; place: string; video: string;
  change: string; until: string; again: string; login: { subject: string; intro: string; button: string; ignore: string };
};
const WORDS: Record<Lang, Words> = {
  de: {
    subject: { booked: 'Ihr Termin am {date}', moved: 'Neuer Termin: {date}', cancelled: 'Termin am {date} abgesagt', reminder: 'Erinnerung: Ihr Termin am {date}' },
    intro: { booked: 'Ihr Termin ist gebucht.', moved: 'Ihr Termin wurde verlegt. Es gilt jetzt:', cancelled: 'Dieser Termin ist abgesagt:', reminder: 'Wir freuen uns auf Sie. Ihr Termin:' },
    hello: 'Guten Tag {name},', at: '{date} um {time} Uhr', with: 'bei {who}', place: 'Ort', video: 'Video-Link',
    change: 'Termin ansehen, verlegen oder absagen', until: 'Online absagen oder verlegen können Sie bis {hours} Stunden vorher.', again: 'Neuen Termin buchen',
    login: { subject: 'Ihr Link zur Anmeldung', intro: 'Mit diesem Link sehen Sie Ihre Termine. Er gilt 30 Minuten und nur einmal.', button: 'Anmelden', ignore: 'Sie haben keinen Link angefordert? Dann können Sie diese E-Mail ignorieren.' },
  },
  en: {
    subject: { booked: 'Your appointment on {date}', moved: 'New appointment time: {date}', cancelled: 'Appointment on {date} cancelled', reminder: 'Reminder: your appointment on {date}' },
    intro: { booked: 'Your appointment is booked.', moved: 'Your appointment has been moved. The new time is:', cancelled: 'This appointment is cancelled:', reminder: 'We look forward to seeing you. Your appointment:' },
    hello: 'Hello {name},', at: '{date} at {time}', with: 'with {who}', place: 'Address', video: 'Video link',
    change: 'View, move or cancel the appointment', until: 'You can cancel or move it online up to {hours} hours before.', again: 'Book a new appointment',
    login: { subject: 'Your sign-in link', intro: 'This link shows you your appointments. It works once and expires in 30 minutes.', button: 'Sign in', ignore: 'You did not ask for a link? Then you can ignore this email.' },
  },
  uk: {
    subject: { booked: 'Ваш запис на {date}', moved: 'Новий час запису: {date}', cancelled: 'Запис на {date} скасовано', reminder: 'Нагадування: ваш запис на {date}' },
    intro: { booked: 'Вас записано.', moved: 'Ваш запис перенесено. Новий час:', cancelled: 'Цей запис скасовано:', reminder: 'Чекаємо на вас. Ваш запис:' },
    hello: 'Добрий день, {name}!', at: '{date} о {time}', with: 'спеціаліст: {who}', place: 'Адреса', video: 'Посилання на відеозустріч',
    change: 'Переглянути, перенести або скасувати запис', until: 'Скасувати або перенести онлайн можна не пізніше ніж за {hours} год.', again: 'Записатися знову',
    login: { subject: 'Ваше посилання для входу', intro: 'За цим посиланням ви побачите свої записи. Воно діє 30 хвилин і лише один раз.', button: 'Увійти', ignore: 'Не замовляли посилання? Тоді просто не зважайте на цей лист.' },
  },
};

export const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (all, k) => String(v[k] ?? all));
const html = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const oneLine = (s: string) => s.replace(/[\r\n]+/g, ' ');

function letter(lang: Lang, firm: string, lines: { text: string; strong?: boolean }[], link: { label: string; url: string }, foot: string[]) {
  const text = [...lines.map((l) => l.text), '', `${link.label}:`, link.url, '', ...foot].join('\n');
  const p = (s: string, css: string) => `<p style="margin:0 0 8px;${css}">${html(s).replace(/\n/g, '<br>')}</p>`;
  const page = `<!doctype html><html lang="${lang}"><body style="margin:0;padding:24px;background:#e3e9e8;font:16px/1.5 'Fira Sans',Arial,sans-serif;color:#1d2440">
<div style="max-width:520px;margin:0 auto;padding:28px;background:#fff">${p(firm, 'font-weight:600')}
${lines.map((l) => p(l.text, l.strong ? 'font-size:19px;font-weight:600' : '')).join('\n')}
<p style="margin:20px 0"><a href="${html(link.url)}" style="display:inline-block;padding:12px 18px;background:#2339c0;color:#fff;text-decoration:none">${html(link.label)}</a></p>
${foot.map((l) => p(l, 'font-size:14px;color:#525a75')).join('\n')}</div></body></html>`;
  return { text, html: page };
}

function put(db: Store, m: { channel: 'email' | 'telegram'; kind: string; recipient: string; subject?: string; text: string; html?: string; ics?: string; clientId?: number }, now: number) {
  db.run('INSERT INTO outbox (channel, kind, recipient, subject, text, html, ics, client_id, next_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    m.channel, m.kind, m.recipient, oneLine(m.subject ?? ''), m.text, m.html ?? '', m.ics ?? null, m.clientId ?? null, now, now);
}

export function queueAppointmentMail(db: Store, kind: Kind, a: AppointmentView, now = Date.now()) {
  if (!a.email) return;
  const s = settings(db);
  const w = WORDS[a.lang];
  const date = longDate(a.start_at, a.lang, s.timezone);
  const off = kind === 'cancelled';
  const { text, html: page } = letter(a.lang, s.name, [
    { text: fill(w.hello, { name: a.name }) },
    { text: w.intro[kind] },
    { text: fill(w.at, { date, time: time(a.start_at, s.timezone) }), strong: true },
    { text: say(a.service, a.lang) + (s.pickPerson ? `\n${fill(w.with, { who: a.specialist })}` : '') },
    ...(off ? [] : a.mode === 'video' ? (a.video_url ? [{ text: `${w.video}: ${a.video_url}` }] : []) : s.address ? [{ text: `${w.place}: ${s.address}` }] : []),
  ], off ? { label: w.again, url: `${publicUrl()}/${a.lang}` } : { label: w.change, url: `${publicUrl()}/${a.lang}/a/${a.uid}` },
  [...(off || !s.cancelHours ? [] : [fill(w.until, { hours: s.cancelHours })]), [s.name, s.address, s.phone].filter(Boolean).join('\n')]);
  put(db, { channel: 'email', kind, recipient: a.email, subject: fill(w.subject[kind], { date }), text, html: page, ics: clientCalendar(a, s, now), clientId: a.client_id }, now);
}

export function queueLoginMail(db: Store, c: { id: number; email: string }, token: string, lang: Lang, now = Date.now()) {
  const s = settings(db);
  const w = WORDS[lang].login;
  const { text, html: page } = letter(lang, s.name, [{ text: w.intro }], { label: w.button, url: `${publicUrl()}/${lang}/my/login#${token}` }, [w.ignore]);
  put(db, { channel: 'email', kind: 'login', recipient: c.email, subject: `${w.subject}, ${s.name}`, text, html: page, clientId: c.id }, now);
}

/** Kurze Meldung ans Team. Ohne Namen: E-Mail und Telegram sind kein Ort für Kundendaten. */
export function queueStaffNotice(db: Store, kind: Exclude<Kind, 'reminder'>, a: AppointmentView, now = Date.now()) {
  const s = settings(db);
  const what = { booked: 'Neuer Termin', moved: 'Termin verlegt', cancelled: 'Termin abgesagt' }[kind];
  const text = `${what}: ${longDate(a.start_at, 'de', s.timezone)}, ${time(a.start_at, s.timezone)} Uhr\n${say(a.service, 'de')}, ${a.specialist}\n${publicUrl()}/de/admin?a=${a.id}`;
  if (s.notifyEmail) put(db, { channel: 'email', kind: 'staff', recipient: s.notifyEmail, subject: `${what}: ${longDate(a.start_at, 'de', s.timezone)}`, text }, now);
  if (telegramReady()) put(db, { channel: 'telegram', kind: 'staff', recipient: process.env.TELEGRAM_CHAT_ID!, text }, now);
}

export const mailReady = () => !!process.env.SMTP_HOST && !!process.env.MAIL_FROM;
export const telegramReady = () => !!process.env.TELEGRAM_BOT_TOKEN && !!process.env.TELEGRAM_CHAT_ID;

let transport: Transporter | undefined;
async function sendEmail(m: Message) {
  if (!transport) {
    const { createTransport } = await import('nodemailer');
    const port = Number(process.env.SMTP_PORT || 587);
    transport = createTransport({
      host: process.env.SMTP_HOST, port, secure: port === 465, requireTLS: process.env.SMTP_INSECURE !== '1', ignoreTLS: process.env.SMTP_INSECURE === '1',
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD } : undefined,
      connectionTimeout: 15_000, socketTimeout: 30_000,
    });
  }
  await transport.sendMail({
    from: process.env.MAIL_FROM, to: m.recipient, subject: m.subject, text: m.text, html: m.html || undefined,
    attachments: m.ics ? [{ filename: 'termin.ics', content: m.ics, contentType: 'text/calendar; charset=utf-8' }] : [],
  });
}
async function sendTelegram(m: Message) {
  const r = await fetch(`${process.env.TELEGRAM_API || 'https://api.telegram.org'}/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(15_000),
    body: JSON.stringify({ chat_id: m.recipient, text: m.text, link_preview_options: { is_disabled: true } }),
  });
  if (!r.ok) throw new Error(`Telegram ${r.status}`); // die Adresse enthält den Schlüssel, deshalb nie mitschreiben
}

export type Message = {
  id: number; channel: 'email' | 'telegram'; kind: string; recipient: string; subject: string; text: string; html: string; ics: string | null;
  state: 'waiting' | 'sent' | 'failed' | 'expired'; attempts: number; next_at: number; error: string; created_at: number; sent_at: number | null;
};
const RETRY = [MIN, 5 * MIN, 30 * MIN, 2 * HOUR, 6 * HOUR];

/** Verschickt, was fällig ist. Ohne eingerichteten Versand bleibt die Nachricht sichtbar liegen, statt als „gesendet“ zu gelten. */
export async function deliver(db: Store, now = Date.now()) {
  db.run("UPDATE outbox SET state = 'expired' WHERE state = 'waiting' AND created_at < ?", now - DAY);
  db.run("UPDATE outbox SET state = 'expired' WHERE state = 'waiting' AND kind = 'login' AND created_at < ?", now - 30 * MIN);
  for (const m of db.all<Message>("SELECT * FROM outbox WHERE state = 'waiting' AND next_at <= ? ORDER BY id LIMIT 20", now)) {
    if (!(m.channel === 'email' ? mailReady() : telegramReady())) continue;
    try {
      await (m.channel === 'email' ? sendEmail(m) : sendTelegram(m));
      db.run("UPDATE outbox SET state = 'sent', sent_at = ?, error = '' WHERE id = ?", Date.now(), m.id);
    } catch (e) {
      const wait = RETRY[m.attempts];
      const error = (e instanceof Error ? e.message : String(e)).slice(0, 200);
      db.run('UPDATE outbox SET state = ?, attempts = attempts + 1, next_at = ?, error = ? WHERE id = ?', wait ? 'waiting' : 'failed', now + (wait ?? 0), error, m.id);
    }
  }
}
