const de = {
  langName: 'Deutsch',
  days: ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'],
  book: {
    title: 'Termin buchen',
    what: 'Was möchten Sie buchen?', where: 'Vor Ort oder per Video?', onsite: 'Vor Ort', video: 'Per Video', videoShort: 'Video', who: 'Bei wem?', anyone: 'Egal bei wem',
    when: 'Wann passt es Ihnen?', earlier: 'Frühere Tage', later: 'Spätere Tage', noSlots: 'In diesen Tagen ist nichts frei.', nextFree: 'Zum nächsten freien Termin',
    nothing: 'In den nächsten {days} Tagen ist online nichts frei. Rufen Sie uns an: {phone}', loading: 'Freie Zeiten werden geladen',
    you: 'Ihre Angaben', name: 'Name', email: 'E-Mail', emailWhy: 'Dorthin kommt die Bestätigung.', phone: 'Telefon', phoneWhy: 'Für kurzfristige Rückfragen.', optional: 'freiwillig',
    message: 'Nachricht', messageWhyPractice: 'Bitte keine Diagnosen oder Befunde eintragen, die besprechen wir im Termin.', messageWhyShop: 'Zum Beispiel Kennzeichen oder besondere Wünsche.',
    submit: 'Termin verbindlich buchen', sending: 'Wird gebucht', privacy: 'Wir nutzen Ihre Angaben nur für diesen Termin.', privacyLink: 'Datenschutz',
    minutes: '{n} Min.', free: 'kostenlos', askPrice: 'Preis nach Aufwand', cancelRule: 'Online absagen oder verlegen geht bis {hours} Stunden vorher.', cancelNone: 'Online absagen oder verlegen geht bis zum Beginn.',
    hours: 'Öffnungszeiten', closed: 'geschlossen', empty: 'Hier kann man noch nichts buchen.', change: 'Ändern',
  },
  card: { title: 'Terminkarte', next: 'Ihr nächster Termin', on: 'den', at: 'um', clock: 'Uhr', with: 'bei', booked: 'gebucht', cancelled: 'abgesagt', open: 'noch offen' },
  appt: {
    done: 'Ihr Termin steht.', doneMail: 'Die Bestätigung geht an {email}.', title: 'Ihr Termin', cancelledTitle: 'Dieser Termin ist abgesagt', pastTitle: 'Dieser Termin ist vorbei',
    calendar: 'In den Kalender eintragen', move: 'Termin verlegen', moveTo: 'Auf diese Zeit verlegen', moved: 'Der Termin ist verlegt.', cancel: 'Termin absagen', cancelAsk: 'Möchten Sie diesen Termin wirklich absagen?',
    cancelYes: 'Ja, absagen', keep: 'Termin behalten', late: 'Online geht das nur bis {hours} Stunden vorher. Rufen Sie uns bitte an: {phone}', again: 'Neuen Termin buchen', address: 'Adresse', join: 'Zum Video-Termin',
    joinLater: 'Den Video-Link schicken wir Ihnen vor dem Termin.', service: 'Leistung', price: 'Preis', newTime: 'Neue Zeit wählen',
  },
  my: {
    link: 'Meine Termine', title: 'Meine Termine', intro: 'Geben Sie die E-Mail-Adresse Ihrer Buchung ein. Wir schicken Ihnen einen Link zur Anmeldung, ein Passwort brauchen Sie nicht.', send: 'Link schicken',
    sent: 'Falls es zu dieser Adresse Termine gibt, ist der Link gleich in Ihrem Postfach. Er gilt 30 Minuten.', confirm: 'Anmelden', confirmText: 'Ein Klick, dann sehen Sie Ihre Termine.', bad: 'Dieser Link ist abgelaufen oder wurde schon benutzt.',
    upcoming: 'Kommende Termine', past: 'Frühere Termine', none: 'Keine kommenden Termine.', data: 'Ihre Daten', save: 'Angaben speichern', saved: 'Gespeichert.', download: 'Meine Daten herunterladen', signOut: 'Abmelden', eraseHint: 'Daten löschen lassen: schreiben Sie an {email}.',
  },
  error: {
    taken: 'Diese Zeit ist gerade vergeben worden. Bitte wählen Sie eine andere.', service: 'Diese Leistung ist so nicht buchbar.', name: 'Bitte tragen Sie Ihren Namen ein.', email: 'Bitte prüfen Sie die E-Mail-Adresse.',
    phone: 'Bitte prüfen Sie die Telefonnummer.', maxOpen: 'Sie haben schon mehrere offene Termine. Rufen Sie uns für weitere bitte an.', rate: 'Zu viele Versuche. Bitte warten Sie eine Viertelstunde.', late: 'Dafür ist es online zu spät. Rufen Sie uns bitte an.',
    state: 'Der Termin wurde inzwischen geändert. Bitte laden Sie die Seite neu.', login: 'E-Mail oder Passwort stimmt nicht.', password: 'Das Passwort braucht mindestens 10 Zeichen.', hours: 'Arbeitszeiten bitte so eintragen: 9:00–12:30, 14:00–18:00',
    url: 'Der Link muss mit https:// beginnen.', duration: 'Dauer: 5 bis 720 Minuten. Pause danach: 0 bis 240 Minuten.', price: 'Bitte prüfen Sie den Preis.', period: 'Das Ende muss nach dem Beginn liegen.', person: 'Bitte wählen Sie eine Person aus dem Team.',
    emailTaken: 'Dieses Konto gibt es schon.', lastOwner: 'Mindestens ein aktives Inhaberkonto muss bleiben.', hasOpen: 'Erst die kommenden Termine absagen, dann löschen.', forbidden: 'Dafür fehlt Ihnen die Berechtigung.', timezone: 'Diese Zeitzone gibt es nicht.', unknown: 'Das hat nicht geklappt. Bitte versuchen Sie es noch einmal.',
  },
  foot: { imprint: 'Impressum', privacy: 'Datenschutz', team: 'Team' },
  admin: {
    signIn: 'Anmeldung für das Team', password: 'Passwort', enter: 'Anmelden', out: 'Abmelden', calendar: 'Kalender', clientsPractice: 'Patienten', clientsShop: 'Kunden', services: 'Leistungen', team: 'Team', report: 'Auswertung', messages: 'Nachrichten', settings: 'Einstellungen',
    today: 'Heute', day: 'Tag', week: 'Woche', prev: 'Zurück', next: 'Weiter', newAppt: 'Neuer Termin', close: 'Schließen', save: 'Speichern', saved: 'Gespeichert.', add: 'Anlegen', edit: 'Bearbeiten', delete: 'Löschen', all: 'Alle', active: 'Aktiv', inactive: 'inaktiv',
    status: { booked: 'offen', done: 'erschienen', noshow: 'nicht erschienen', cancelled: 'abgesagt' }, markDone: 'Erschienen', markNoshow: 'Nicht erschienen', markBooked: 'Wieder auf offen', cancelAppt: 'Termin absagen', cancelInfo: 'Eine Absage per E-Mail geht automatisch raus.',
    paid: 'Bezahlt', unpaid: 'Offen', cash: 'bar', card: 'Karte', transfer: 'Überweisung', setUnpaid: 'Doch nicht bezahlt', web: 'online gebucht', staff: 'vom Team eingetragen', clientCard: 'Akte öffnen', moveAppt: 'Verlegen', date: 'Datum', time: 'Uhrzeit', person: 'Person', service: 'Leistung',
    existing: 'Bekannte Person', newPerson: 'Neu', search: 'Name, E-Mail oder Telefon', find: 'Suchen', noClients: 'Niemand gefunden.', visits: 'Termine', since: 'seit', lastVisit: 'letzter Termin', notes: 'Notizen', noteWhy: 'Nur für das Team sichtbar.', addNote: 'Notiz speichern', noNotes: 'Noch keine Notizen.',
    history: 'Zugriffe', acts: { view: 'Akte geöffnet', note: 'Notiz geschrieben', edit: 'Angaben geändert', export: 'Daten exportiert', erase: 'Daten gelöscht' }, export: 'Daten herunterladen', erase: 'Personendaten löschen', eraseAsk: 'Name, Kontaktdaten und Notizen werden endgültig gelöscht. Die Termine bleiben ohne Namen in der Auswertung.', eraseYes: 'Endgültig löschen',
    duration: 'Dauer in Minuten', buffer: 'Pause danach in Minuten', price: 'Preis in Euro', priceWhy: 'Leer lassen: Preis nach Aufwand.', mode: 'Wo', both: 'Vor Ort oder Video', about: 'Kurz erklärt', nameIn: 'Name ({lang})', titleIn: 'Beruf ({lang})', newService: 'Neue Leistung', newPersonTeam: 'Neue Person im Team',
    videoUrl: 'Fester Video-Link', does: 'Bietet an', hours: 'Arbeitszeiten', hoursWhy: 'Zum Beispiel 9:00–12:30, 14:00–18:00. Leer lassen heißt frei.', ical: 'Kalender-Abo', icalWhy: 'Diesen Link in Google, Apple oder Outlook abonnieren. Er zeigt Zeiten und Leistungen, keine Namen.',
    absences: 'Abwesenheiten und Schließtage', from: 'Von', to: 'Bis', reason: 'Grund', whole: 'Ganzer Betrieb', absenceHit: 'Eingetragen. In dieser Zeit liegen {n} gebuchte Termine, bitte verlegen oder absagen.', holidayFor: 'Feiertage für', holidayAdd: 'Feiertage eintragen', holidayDone: '{n} Feiertage eingetragen.', accounts: 'Zugänge', role: 'Rolle', owner: 'Inhaber, sieht alles', staffRole: 'Mitarbeit, sieht nur eigene Termine',
    newAccount: 'Neuer Zugang', newPassword: 'Neues Passwort', keepPassword: 'Leer lassen: Passwort bleibt.', month: 'Monat', count: 'Termine', revenue: 'Bezahlt', openMoney: 'Noch offen', cancelled: 'Abgesagt', noshow: 'Nicht erschienen', online: 'Online gebucht', csv: 'Als Tabelle (CSV) herunterladen', total: 'Gesamt',
    mailOff: 'Der E-Mail-Versand ist noch nicht eingerichtet. {n} Nachrichten warten.', states: { waiting: 'wartet', sent: 'gesendet', failed: 'gescheitert', expired: 'zu alt, nicht gesendet' }, kinds: { booked: 'Bestätigung', moved: 'Verlegung', cancelled: 'Absage', reminder: 'Erinnerung', login: 'Anmeldelink', staff: 'Meldung ans Team' }, retry: 'Noch einmal senden', noMessages: 'Noch keine Nachrichten.', to_: 'An',
    set: {
      firm: 'Betrieb', name: 'Name', about: 'Kurzbeschreibung ({lang})', kind: 'Anrede', practice: 'Patienten', shop: 'Kunden', stock: 'Farbe der Terminkarte', stocks: { mint: 'Mint', rose: 'Rosa', sky: 'Hellblau', straw: 'Gelb' }, address: 'Adresse', phone: 'Telefon', email: 'E-Mail', imprint: 'Link zum Impressum', privacy: 'Link zum Datenschutz',
      rules: 'Regeln für Online-Termine', pick: 'Man darf wählen, bei wem', step: 'Uhrzeiten alle … Minuten', lead: 'Frühestens … Stunden vorher buchbar', horizon: 'Höchstens … Tage im Voraus', cancel: 'Absagen oder verlegen bis … Stunden vorher', remind: 'Erinnerung … Stunden vorher (0 = keine)', max: 'Höchstens … offene Termine je Person', notify: 'Meldung über neue Termine an', timezone: 'Zeitzone',
    },
  },
};
export default de;
export type Dict = typeof de;
