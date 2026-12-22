# Terminbuch

Online-Terminbuchung für kleine Betriebe: Praxis, Salon, Werkstatt. Ein Container, eine SQLite-Datei, keine Gebühren je Termin.

**Kunden** wählen Leistung, Person und Uhrzeit, ohne Konto. Sie bekommen eine Bestätigung mit Kalenderdatei und können über den Link darin verlegen oder absagen. Die Oberfläche gibt es auf Deutsch, Englisch und Ukrainisch.

**Das Team** sieht den Kalender als Tag oder Woche, trägt Termine vom Telefon ein, vermerkt Zahlung und Nichterscheinen. Mitarbeitende sehen nur ihre eigenen Termine und Kunden.

**Die Leitung** pflegt Leistungen, Preise, Arbeitszeiten, Schließtage und Feiertage je Bundesland, sieht die Monatsauswertung und lädt sie als Tabelle herunter.

## Starten

```sh
cp .env.example .env       # Adresse und Postfach eintragen
docker compose up -d --build
docker compose exec terminbuch node src/core/cli.ts owner chefin@example.de "Vorname Name"
```

Danach unter `/de/admin` anmelden und unter Einstellungen, Leistungen und Team den Betrieb eintragen.

Zum Ansehen ohne Einrichtung: `DEMO=werkstatt` in der `.env`. Dann öffnet sich die Verwaltung ohne Passwort, alle Personen sind erfunden, und Eingaben von Besuchern werden nicht gespeichert. Diese Einstellung löscht bei jedem Start die Datenbank.

## Wie es gebaut ist

- Next.js 16, React 19, TypeScript, das eingebaute SQLite von Node. Fremdpaket im Betrieb ist sonst nur `nodemailer`.
- Doppelte Termine verhindert die Datenbank selbst mit einem Trigger, nicht nur die Oberfläche.
- Zeiten werden als UTC gespeichert und in der Zeitzone des Betriebs gerechnet, auch an den Tagen der Zeitumstellung.
- E-Mails liegen in einem Postausgang in derselben Datenbank. Ist der Mailserver kurz weg, wird später zugestellt.
- Kunden melden sich mit einem Einmal-Link an. Passwörter gibt es nur für das Team (scrypt).

## Datenschutz

- Alle Daten liegen auf Ihrem Server. Schriften kommen von dort, es gibt keine Dienste von Dritten und keine Cookies vor einer Anmeldung.
- Auskunft (Art. 15 DSGVO) und Löschen (Art. 17) sind Knöpfe in der Kundenkarte. Beträge bleiben für die Buchhaltung ohne Personenbezug erhalten.
- Wer eine Kundenkarte öffnet, steht im Protokoll.

Impressum und Datenschutzerklärung des Betriebs werden in den Einstellungen verlinkt; die Texte liefert der Betrieb.

## Sichern

```sh
docker compose exec terminbuch node -e "new (require('node:sqlite').DatabaseSync)('/data/terminbuch.db').exec(\"VACUUM INTO '/data/sicherung.db'\")"
docker compose cp terminbuch:/data/sicherung.db .
docker compose exec terminbuch rm /data/sicherung.db
```

## Prüfen

```sh
npm test                                   # Regeln: freie Zeiten, Überschneidungen, Zeitumstellung, Feiertage, Datenschutz
npm run build
node tests/ui.mjs praxis                   # ganzer Ablauf im Browser mit echtem Postfach, Barrierefreiheit, Handybreite
node tests/demo.mjs                        # Vorführung speichert nichts von Besuchern
```

Noch nicht enthalten: Online-Zahlung und SMS.
