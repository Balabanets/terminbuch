// Prüft die öffentliche Vorführung: Zugang ohne Passwort, aber nichts vom Besucher bleibt gespeichert.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { chromium } from 'playwright-core';

const root = path.join(import.meta.dirname, '..');
const data = path.join(root, 'data', `test-${process.pid}`);
const base = 'http://localhost:3049';
fs.cpSync(path.join(root, '.next/static'), path.join(root, '.next/standalone/.next/static'), { recursive: true });
const server = spawn('node', ['.next/standalone/server.js'], { cwd: root, stdio: ['ignore', 'inherit', 'inherit'], env: { ...process.env, DATA_DIR: data, PORT: '3049', HOSTNAME: '127.0.0.1', PUBLIC_URL: base, NODE_ENV: 'production', DEMO: process.argv[2] ?? 'werkstatt' } });
for (let i = 0; i < 60; i++) { try { if ((await fetch(`${base}/de/admin/login`)).ok) break; } catch {} await new Promise((r) => setTimeout(r, 250)); }
await new Promise((r) => setTimeout(r, 1000));
const browser = await chromium.launch({ channel: 'chrome' });
try {
  const p = await browser.newPage({ viewport: { width: 1360, height: 900 } });
  const firm = await (await fetch(`${base}/api/firm`)).json();
  assert.ok(firm.services.length > 2 && firm.services[0].name.de && firm.hours.length === 7);
  const { days } = await (await fetch(`${base}/api/slots?service=1`)).json();
  await p.goto(`${base}/de?service=1&start=${days.at(-1).slots.at(-1)[0]}`); // Link mit fertiger Uhrzeit
  await p.locator('.times button[aria-pressed=true]').waitFor();
  await p.getByLabel('Name').fill('Echter Name');
  await p.getByLabel('E-Mail').fill('echt@privat.de');
  await p.getByLabel('Telefon').fill('0151 2345678');
  await p.getByLabel('Nachricht').fill('Geheimnis');
  await p.screenshot({ path: path.join(root, 'shots/demo-1.png'), fullPage: true });
  await p.getByRole('button', { name: 'Termin verbindlich buchen' }).click();
  await p.getByRole('heading', { name: 'Ihr Termin steht.' }).waitFor();
  await p.goto(`${base}/de/my`);
  await p.getByRole('button', { name: 'Als Kunde ansehen' }).click();
  await p.locator('.list').first().waitFor();
  await p.goto(`${base}/de/admin`);
  await p.screenshot({ path: path.join(root, 'shots/demo-2.png') });
  await p.getByRole('button', { name: 'Als Leitung ansehen' }).click();
  await p.locator('.cal').waitFor();
  await p.goto(`${base}/de/admin/settings`);
  await p.getByLabel('Name', { exact: true }).fill('Übernommen');
  await p.getByRole('button', { name: 'Speichern' }).click();
  await p.getByText('In der Vorführung ist das gesperrt.').waitFor();
  await p.goto(`${base}/de/admin/messages`);
  await p.getByText('Gast', { exact: false }).first().waitFor();
  const db = new DatabaseSync(path.join(data, 'terminbuch.db'), { readOnly: true });
  const all = JSON.stringify(['clients', 'appointments', 'outbox', 'notes', 'settings', 'users'].map((t) => db.prepare(`SELECT * FROM ${t}`).all()));
  db.close();
  for (const x of ['Echter', 'privat.de', '2345678', 'Geheimnis', 'Übernommen']) assert.ok(!all.includes(x), `${x} ist gespeichert`);
  assert.ok(!/"state":"sent"/.test(all), 'keine E-Mail geht hinaus');
  console.log('✓ Vorführung: Zugang offen, nichts vom Besucher gespeichert, Einstellungen gesperrt');
} finally {
  await browser.close();
  server.kill();
  await new Promise((r) => setTimeout(r, 500));
  fs.rmSync(data, { recursive: true, force: true });
}
