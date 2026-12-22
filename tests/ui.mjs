// Prüft die fertige Anwendung im echten Browser: npm run build && node tests/ui.mjs [Vorführbetrieb]
// Startet einen eigenen Server mit frischer Datenbank und ein Postfach, das die E-Mails auffängt.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { simpleParser } from 'mailparser';
import { chromium } from 'playwright-core';
import { SMTPServer } from 'smtp-server';

const demo = process.argv[2] ?? 'praxis';
const root = path.join(import.meta.dirname, '..');
const shots = path.join(root, 'shots');
const data = path.join(root, 'data', `test-${process.pid}`);
const PORT = 3047;
const base = `http://localhost:${PORT}`;
const password = `test-${Math.random().toString(36).slice(2)}-${process.pid}`;
const env = {
  ...process.env, DATA_DIR: data, PORT: String(PORT), HOSTNAME: '127.0.0.1', PUBLIC_URL: base, SMTP_HOST: '127.0.0.1', SMTP_PORT: '2526', SMTP_INSECURE: '1', MAIL_FROM: 'Test <test@example.com>',
  TERMINBUCH_PASSWORD: password, NODE_ENV: 'production',
};
fs.mkdirSync(shots, { recursive: true });
const cli = (...a) => { const r = spawnSync('node', ['src/core/cli.ts', ...a], { cwd: root, env, encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); };
cli('seed', demo);
cli('owner', 'chef@example.com', 'Chefin');

const mails = [];
const smtp = new SMTPServer({ authOptional: true, disabledCommands: ['STARTTLS'], onData: (s, _, done) => { simpleParser(s).then((m) => { mails.push(m); done(); }); } });
smtp.listen(2526, '127.0.0.1');
const mail = async (to, subject) => {
  for (let i = 0; i < 120; i++) {
    const at = mails.findIndex((m) => m.to.text === to && subject.test(m.subject));
    if (at >= 0) return mails.splice(at, 1)[0];
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Keine E-Mail „${subject}“ an ${to}`);
};

fs.cpSync(path.join(root, '.next/static'), path.join(root, '.next/standalone/.next/static'), { recursive: true });
const server = spawn('node', ['.next/standalone/server.js'], { cwd: root, env, stdio: ['ignore', 'pipe', 'pipe'] });
let log = '';
server.stdout.on('data', (d) => (log += d));
server.stderr.on('data', (d) => (log += d));
for (let i = 0; i < 60; i++) { try { if ((await fetch(`${base}/api/health`)).ok) break; } catch {} await new Promise((r) => setTimeout(r, 250)); }

const browser = await chromium.launch({ channel: 'chrome' });
const problems = [];
const axe = fs.readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
async function visitor(size = { width: 1360, height: 900 }, mobile = false) {
  const ctx = await browser.newContext({ viewport: size, locale: 'de-DE', timezoneId: 'America/New_York', isMobile: mobile, hasTouch: mobile, reducedMotion: 'reduce' });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => problems.push(`JS: ${e.message}`));
  p.on('console', (m) => { if (m.type() === 'error' && !/40[034]/.test(m.text())) problems.push(`Konsole: ${m.text()}`); });
  return p;
}
async function look(p, name, { full = true } = {}) {
  await p.waitForLoadState('networkidle');
  await p.screenshot({ path: path.join(shots, `${demo}-${name}.png`), fullPage: full });
  const wide = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  if (wide > 0) problems.push(`${name}: ${wide}px zu breit`);
  await p.evaluate(axe);
  const found = await p.evaluate(() => globalThis.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] }).then((r) => r.violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`)));
  problems.push(...found.map((f) => `${name}: Barrierefreiheit ${f}`));
}
const step = (s) => console.log('✓', s);
const service = { praxis: 'Ernährungsberatung, Erstgespräch', salon: 'Herrenhaarschnitt', werkstatt: 'Reifenwechsel, 4 Räder' }[demo];
const slotButtons = (p) => p.locator('.times button:not(.more)');
// von hinten gezählt: die ersten Zeiten liegen im Zeitraum, in dem man online nicht mehr absagen darf
const fromEnd = async (p, n) => { await slotButtons(p).first().waitFor(); return slotButtons(p).nth(await slotButtons(p).count() - n); };

try {
  // ---------- Buchen ----------
  const p = await visitor();
  await p.goto(base);
  assert.equal(new URL(p.url()).pathname, '/de', 'Sprache des Browsers');
  await look(p, '1-start');
  await p.getByRole('radio', { name: new RegExp(service) }).check();
  if (demo === 'praxis') await p.getByRole('radio', { name: 'Per Video' }).check();
  await (await fromEnd(p, 3)).click();
  await look(p, '2-buchen');
  await p.getByLabel('Name').fill('Lena Probst');
  await p.getByLabel('E-Mail').fill('falsch');
  await p.getByRole('button', { name: 'Termin verbindlich buchen' }).click();
  await p.getByText('Bitte prüfen Sie die E-Mail-Adresse.').waitFor();
  await p.getByLabel('E-Mail').fill('lena.probst@example.com');
  await p.getByLabel('Telefon').fill('01234 998877');
  await p.getByLabel('Nachricht').fill('<b>Klingel</b> links');
  await p.getByRole('button', { name: 'Termin verbindlich buchen' }).click();
  await p.getByRole('heading', { name: 'Ihr Termin steht.' }).waitFor();
  await look(p, '3-gebucht');
  const link = p.url().split('?')[0];
  const first = await mail('lena.probst@example.com', /^Ihr Termin am/);
  assert.ok(first.text.includes(link) && first.html.includes(link), 'Link in der E-Mail');
  assert.equal(first.attachments[0].filename, 'termin.ics');
  assert.match(first.attachments[0].content.toString(), /BEGIN:VEVENT[\s\S]*STATUS:CONFIRMED/);
  fs.writeFileSync(path.join(shots, `${demo}-mail.html`), first.html);
  step('Buchung mit Bestätigung und Kalenderdatei');

  // ---------- Verlegen ----------
  await p.getByRole('button', { name: 'Termin verlegen' }).click();
  await (await fromEnd(p, 5)).click();
  await p.getByRole('button', { name: 'Auf diese Zeit verlegen' }).click();
  await p.getByText('Der Termin ist verlegt.').waitFor();
  await mail('lena.probst@example.com', /^Neuer Termin/);
  step('Verlegen');

  // ---------- Zwei Leute, eine Uhrzeit ----------
  const rivals = await Promise.all([visitor(), visitor()]);
  await Promise.all(rivals.map(async (r, i) => {
    await r.goto(`${base}/de`);
    await r.getByRole('radio', { name: new RegExp(service) }).check();
    if (demo === 'praxis') await r.getByRole('radio', { name: 'Per Video' }).check();
    if (demo === 'salon') await r.getByRole('radio', { name: /Mira/ }).check();
    await slotButtons(r).first().waitFor();
    await slotButtons(r).last().click();
    await r.getByLabel('Name').fill(`Person ${i}`);
    await r.getByLabel('E-Mail').fill(`rival${i}@example.com`);
  }));
  if (demo !== 'werkstatt') { // dort gibt es drei Plätze, beide dürfen buchen
    await Promise.all(rivals.map((r) => r.getByRole('button', { name: 'Termin verbindlich buchen' }).click()));
    const result = await Promise.all(rivals.map((r) => Promise.race([r.getByRole('heading', { name: 'Ihr Termin steht.' }).waitFor().then(() => 'ja'), r.getByText('Diese Zeit ist gerade vergeben worden').waitFor().then(() => 'nein')])));
    assert.deepEqual(result.sort(), ['ja', 'nein']);
    step('Gleichzeitig gebucht: einer bekommt den Termin, der andere eine Erklärung');
  }

  // ---------- Meine Termine ----------
  await p.goto(`${base}/de/my`);
  await p.getByLabel('E-Mail').fill('niemand@example.com');
  await p.getByRole('button', { name: 'Link schicken' }).click();
  const answer = () => p.locator('p.notice[role=status]').textContent();
  const same = await answer();
  await p.goto(`${base}/de/my`);
  await p.getByLabel('E-Mail').fill('lena.probst@example.com');
  await p.getByRole('button', { name: 'Link schicken' }).click();
  assert.equal(await answer(), same, 'Antwort verrät nicht, wer Kunde ist');
  const login = (await mail('lena.probst@example.com', /Link zur Anmeldung/)).text.match(/http\S+#\S+/)[0];
  await p.goto(login);
  await p.getByRole('button', { name: 'Anmelden' }).click();
  await p.getByRole('heading', { name: 'Kommende Termine' }).waitFor();
  await look(p, '4-meine-termine');
  const mine = await (await p.request.get(`${base}/api/export?what=me`)).json();
  assert.equal(mine.appointments.length, 1);
  assert.equal(mine.notes, undefined);
  const again = await visitor();
  await again.goto(login);
  await again.getByRole('button', { name: 'Anmelden' }).click();
  await again.getByText('schon benutzt').waitFor();
  step('Anmeldelink gilt einmal, eigene Daten herunterladen');

  // ---------- Absagen ----------
  await p.goto(link);
  await p.getByRole('button', { name: 'Termin absagen' }).click();
  await p.getByRole('button', { name: 'Ja, absagen' }).click();
  await p.getByRole('heading', { name: 'Dieser Termin ist abgesagt' }).waitFor();
  await look(p, '5-abgesagt');
  assert.match((await mail('lena.probst@example.com', /abgesagt/)).attachments[0].content.toString(), /METHOD:CANCEL/);
  step('Absagen');

  // ---------- Ohne Anmeldung ----------
  for (const x of ['?month=2026-12', '?what=client&id=1', '?what=me']) assert.equal((await fetch(`${base}/api/export${x}`)).status, 403, x);
  for (const x of ['', '/clients', '/clients/1', '/team', '/settings', '/messages', '/report', '/services']) {
    const r = await fetch(`${base}/de/admin${x}`, { redirect: 'manual' });
    const body = await r.text();
    assert.ok(r.status === 307 || /login/.test(body), `${x} ${r.status}`);
    assert.ok(!/kunde\d+@|Hoffmann/.test(body), `${x} verrät Daten`);
  }
  const slots = await (await fetch(`${base}/api/slots?service=1`)).text();
  assert.ok(!/name|specialist|@/i.test(slots));
  assert.equal((await fetch(`${base}/api/slots?service=999`)).status, 400);
  assert.equal((await fetch(`${base}/de/a/${'x'.repeat(32)}`)).status, 404);
  assert.equal((await fetch(`${base}/fr`, { redirect: 'manual' })).status, 307);
  step('Ohne Anmeldung kommt nichts Persönliches heraus');

  // ---------- Verwaltung ----------
  const a = await visitor({ width: 1440, height: 900 });
  await a.goto(`${base}/de/admin`);
  await a.getByLabel('E-Mail').fill('chef@example.com');
  await a.getByLabel('Passwort').fill('ganz-falsches-passwort');
  await a.getByRole('button', { name: 'Anmelden' }).click();
  await a.getByText('E-Mail oder Passwort stimmt nicht.').waitFor();
  await look(a, '6-login');
  await a.getByLabel('E-Mail').fill('chef@example.com');
  await a.getByLabel('Passwort').fill(password);
  await a.getByRole('button', { name: 'Anmelden' }).click();
  await a.locator('.cal').waitFor();
  const cookie = (await a.context().cookies()).find((c) => c.name.includes('tb-team'));
  assert.ok(cookie.httpOnly && cookie.sameSite === 'Lax');
  const monday = new Date(Date.now() + ((8 - (new Date().getDay() || 7)) % 7 || 7) * 864e5).toISOString().slice(0, 10);
  await a.goto(`${base}/de/admin?d=${monday}`);
  const tuesday = new Date(Date.parse(monday) + 864e5).toISOString().slice(0, 10);
  if (demo === 'salon') await a.goto(`${base}/de/admin?d=${tuesday}`);
  await look(a, '7-kalender');
  await a.locator('.appt').first().click();
  await a.locator('.panel').waitFor();
  assert.equal(await a.getByRole('button', { name: 'Erschienen', exact: true }).count(), 0, 'was noch kommt, kann nicht erledigt sein');
  await look(a, '8-termin');
  const past = new Date(Date.parse(tuesday) - 14 * 864e5).toISOString().slice(0, 10);
  await a.goto(`${base}/de/admin?d=${past}`, { waitUntil: 'networkidle' });
  await a.locator('.appt').first().click();
  await a.getByRole('button', { name: 'Zurück auf gebucht' }).click();
  await a.getByRole('button', { name: 'Erschienen', exact: true }).click();
  await a.getByRole('button', { name: 'Zurück auf gebucht' }).waitFor();
  const unpaid = a.getByRole('button', { name: 'Doch nicht bezahlt' });
  if (await unpaid.count()) await unpaid.click();
  await a.getByRole('button', { name: 'Karte' }).click();
  await a.getByText('bezahlt, Karte').waitFor();
  await a.getByRole('link', { name: 'Akte öffnen' }).click();
  await a.getByRole('heading', { name: 'Notizen' }).waitFor();
  await a.locator('textarea[name=text]').fill('Kommt lieber vormittags.');
  await a.getByRole('button', { name: 'Notiz speichern' }).click();
  await a.getByText('Kommt lieber vormittags.', { exact: true }).last().waitFor();
  await look(a, '9-akte');
  step('Kalender, Termin, Zahlung, Akte, Notiz');

  // Neuer Termin per Klick in eine Lücke am Sonntag in drei Wochen: außerhalb der Arbeitszeit erlaubt, doppelt nicht
  const sunday = new Date(Date.parse(monday) + 20 * 864e5).toISOString().slice(0, 10);
  const enter = async (name, y, time) => {
    await a.goto(`${base}/de/admin?d=${sunday}`, { waitUntil: 'networkidle' });
    await a.locator('.cal-col').first().click({ position: { x: 60, y } });
    await a.locator('.panel input[name=name]').fill(name);
    if (time) await a.locator('.panel input[name=time]').fill(time);
    await a.locator('.panel').getByRole('button', { name: 'Speichern' }).click();
  };
  await enter('Notfall Eins', 80);
  await a.locator('.panel h2', { hasText: 'Notfall Eins' }).waitFor();
  const taken = (await a.locator('.appt').first().textContent()).slice(0, 5);
  await enter('Notfall Zwei', 400, taken);
  await a.getByText('Diese Zeit ist gerade vergeben worden').waitFor();
  step('Eintrag am Empfang, doppelt geht nicht');

  for (const [path_, name] of [[`?d=${tuesday}&view=week&p=1`, '10-woche'], ['/clients', '11-kunden'], ['/services', '12-leistungen'], ['/team', '13-team'], ['/report', '14-auswertung'], ['/messages', '15-nachrichten'], ['/settings', '16-einstellungen']]) {
    await a.goto(`${base}/de/admin${path_}`);
    if (name === '13-team' || name === '12-leistungen') await a.locator('.fold summary').first().click();
    await look(a, name);
  }
  const csv = await (await a.request.get(`${base}/api/export?month=${new Date().toISOString().slice(0, 7)}`)).text();
  assert.ok(csv.startsWith('\ufeffBeginn') === false && csv.includes('"Beginn";"Leistung"'));
  step('Alle Seiten der Verwaltung, Tabelle');

  // ---------- Mitarbeitende sehen nur Eigenes ----------
  await a.goto(`${base}/de/admin/team`);
  const accounts = a.locator('section', { has: a.getByRole('heading', { name: 'Zugänge' }) });
  await accounts.getByText('Neuer Zugang').click();
  const form = accounts.locator('details').last();
  await form.locator('[name=name]').fill('Aushilfe');
  await form.locator('[name=email]').fill('aushilfe@example.com');
  await form.locator('[name=person]').selectOption({ index: 1 });
  await form.locator('[name=password]').fill(password);
  await form.getByRole('button', { name: 'Anlegen' }).click();
  await accounts.getByText('aushilfe@example.com').waitFor();
  const m = await visitor();
  await m.goto(`${base}/de/admin/login`);
  await m.getByLabel('E-Mail').fill('aushilfe@example.com');
  await m.getByLabel('Passwort').fill(password);
  await m.getByRole('button', { name: 'Anmelden' }).click();
  await m.locator('.cal').waitFor();
  assert.equal(await m.locator('.cal-col').count(), 1, 'nur der eigene Kalender');
  for (const x of ['/settings', '/services', '/messages']) assert.equal((await m.goto(`${base}/de/admin${x}`)).status(), 404, x);
  const all = await a.request.get(`${base}/de/admin/clients`).then((r) => r.text());
  await m.goto(`${base}/de/admin/clients`);
  const seen = await m.locator('tbody a').evaluateAll((l) => l.map((x) => x.href.split('/').at(-1)));
  const hidden = [...all.matchAll(/admin\/clients\/(\d+)/g)].map((x) => x[1]).find((id) => !seen.includes(id));
  if (hidden) {
    assert.equal((await m.goto(`${base}/de/admin/clients/${hidden}`)).status(), 404);
    assert.equal((await m.request.get(`${base}/api/export?what=client&id=${hidden}`)).status(), 403);
  }
  step(`Mitarbeit sieht nur Eigenes${hidden ? '' : ' (alle Kunden waren schon bei dieser Person)'}`);

  // ---------- Telefon ----------
  const t = await visitor({ width: 360, height: 760 }, true);
  await t.goto(`${base}/de`);
  await t.getByRole('radio', { name: new RegExp(service) }).check();
  await slotButtons(t).first().waitFor();
  await slotButtons(t).nth(2).click();
  await look(t, '20-telefon');
  for (const l of ['uk', 'en']) {
    await t.goto(`${base}/${l}`);
    await look(t, `21-telefon-${l}`);
  }
  step('Telefon, 360 Pixel breit');
} finally {
  await browser.close();
  server.kill();
  smtp.close();
  await new Promise((r) => setTimeout(r, 500));
  fs.rmSync(data, { recursive: true, force: true });
  if (/error/i.test(log)) console.log('Serverprotokoll:\n' + log.slice(0, 3000));
}
console.log(problems.length ? `\nAuffällig:\n${[...new Set(problems)].join('\n')}` : '\nKeine Auffälligkeiten.');
process.exitCode = problems.length ? 1 : 0;
