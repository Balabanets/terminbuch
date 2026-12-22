import type { Dict } from './de.ts';

const en: Dict = {
  langName: 'English',
  days: ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'],
  book: {
    title: 'Book an appointment',
    what: 'What would you like to book?', where: 'In person or by video?', onsite: 'In person', video: 'By video', videoShort: 'video', who: 'With whom?', anyone: 'Anyone',
    when: 'When suits you?', earlier: 'Earlier days', later: 'Later days', noSlots: 'Nothing is free on these days.', nextFree: 'Go to the next free time',
    nothing: 'Nothing is free online in the next {days} days. Please call us: {phone}', loading: 'Loading free times',
    you: 'Your details', name: 'Name', email: 'Email', emailWhy: 'We send the confirmation there.', phone: 'Phone', phoneWhy: 'For questions at short notice.', optional: 'optional',
    message: 'Message', messageWhyPractice: 'Please do not enter diagnoses or results. We talk about those in person.', messageWhyShop: 'Anything we should know beforehand.',
    submit: 'Book this appointment', sending: 'Booking', privacy: 'We use your details only for this appointment.', privacyLink: 'Privacy',
    minutes: '{n} min', free: 'free', askPrice: 'price on request', cancelRule: 'You can cancel or move it online up to {hours} hours before.', cancelNone: 'You can cancel or move it online until it starts.',
    hours: 'Opening hours', closed: 'closed', empty: 'Nothing can be booked here yet.', change: 'Change',
  },
  card: { what: 'Service', title: 'Appointment card', next: 'Your next appointment', on: '', at: 'at', clock: '', with: 'with', booked: 'booked', cancelled: 'cancelled', open: 'still open' },
  appt: {
    done: 'You are booked in.', doneMail: 'The confirmation goes to {email}.', title: 'Your appointment', cancelledTitle: 'This appointment is cancelled', pastTitle: 'This appointment is over',
    calendar: 'Add to calendar', move: 'Move appointment', moveTo: 'Move to this time', moved: 'Your appointment has been moved.', cancel: 'Cancel appointment', cancelAsk: 'Do you really want to cancel this appointment?',
    cancelYes: 'Yes, cancel it', keep: 'Keep appointment', late: 'Online this works up to {hours} hours before. Please call us: {phone}', again: 'Book a new appointment', address: 'Address', join: 'Join the video call',
    joinLater: 'We will send you the video link before the appointment.', service: 'Service', price: 'Price', newTime: 'Choose a new time',
  },
  my: {
    link: 'My appointments', title: 'My appointments', intro: 'Enter the email address you booked with. We send you a sign-in link, no password needed.', send: 'Send link',
    sent: 'If there are appointments for this address, the link will arrive shortly. It works for 30 minutes.', confirm: 'Sign in', confirmText: 'One click and you see your appointments.', bad: 'This link has expired or was already used.',
    upcoming: 'Upcoming appointments', past: 'Past appointments', none: 'No upcoming appointments.', data: 'Your details', save: 'Save details', saved: 'Saved.', download: 'Download my data', signOut: 'Sign out', eraseHint: 'To have your data deleted, write to {email}.',
  },
  demo: { note: 'Demo with an invented business and invented people. Nothing you type is stored, and no emails are sent.', team: 'What the team sees', boss: 'View as manager', staff: 'View as staff member', client: 'View as client' },
  error: {
    demo: 'This is locked in the demo.',
    taken: 'This time has just been taken. Please choose another one.', service: 'This service cannot be booked like this.', name: 'Please enter your name.', email: 'Please check the email address.',
    phone: 'Please check the phone number.', maxOpen: 'You already have several open appointments. Please call us to book more.', rate: 'Too many attempts. Please wait 15 minutes.', late: 'It is too late to do this online. Please call us.',
    state: 'The appointment has changed in the meantime. Please reload the page.', login: 'Email or password is wrong.', password: 'The password needs at least 10 characters.', hours: 'Please enter working hours like this: 9:00–12:30, 14:00–18:00',
    url: 'The link must start with https://.', duration: 'Duration: 5 to 720 minutes. Break afterwards: 0 to 240 minutes.', price: 'Please check the price.', period: 'The end must be after the start.', person: 'Please choose someone from the team.',
    emailTaken: 'This account already exists.', lastOwner: 'At least one active owner account must remain.', hasOpen: 'Cancel the upcoming appointments first, then delete.', forbidden: 'You do not have permission for this.', timezone: 'This time zone does not exist.', unknown: 'That did not work. Please try again.',
  },
  foot: { imprint: 'Legal notice', privacy: 'Privacy', team: 'Team' },
  admin: {
    signIn: 'Team sign-in', password: 'Password', enter: 'Sign in', out: 'Sign out', calendar: 'Calendar', clientsPractice: 'Patients', clientsShop: 'Clients', services: 'Services', team: 'Team', report: 'Report', messages: 'Messages', settings: 'Settings',
    today: 'Today', day: 'Day', week: 'Week', prev: 'Back', next: 'Forward', newAppt: 'New appointment', close: 'Close', save: 'Save', saved: 'Saved.', add: 'Create', edit: 'Edit', delete: 'Delete', all: 'All', active: 'Active', inactive: 'inactive',
    status: { booked: 'booked', done: 'attended', noshow: 'did not attend', cancelled: 'cancelled' }, markDone: 'Attended', markNoshow: 'Did not attend', markBooked: 'Back to booked', cancelAppt: 'Cancel appointment', cancelInfo: 'A cancellation email is sent automatically.',
    contact: 'Contact', paid: 'paid', unpaid: 'not paid yet', cash: 'cash', card: 'card', transfer: 'bank transfer', setUnpaid: 'Not paid after all', web: 'booked online', staff: 'entered by the team', clientCard: 'Open record', moveAppt: 'Move', date: 'Date', time: 'Time', person: 'Person', service: 'Service',
    existing: 'Known person', newPerson: 'New', search: 'Name, email or phone', find: 'Search', noClients: 'Nobody found.', visits: 'Appointments', since: 'since', lastVisit: 'last appointment', notes: 'Notes', noteWhy: 'Only the team can see these.', addNote: 'Save note', noNotes: 'No notes yet.',
    history: 'Access log', acts: { view: 'Record opened', note: 'Note written', edit: 'Details changed', export: 'Data exported', erase: 'Data deleted' }, export: 'Download data', erase: 'Delete personal data', eraseAsk: 'Name, contact details and notes are deleted for good. The appointments stay in the report without a name.', eraseYes: 'Delete for good',
    duration: 'Duration in minutes', buffer: 'Break afterwards in minutes', price: 'Price in euros', priceWhy: 'Leave empty: price on request.', mode: 'Where', both: 'In person or video', about: 'In short', nameIn: 'Name ({lang})', titleIn: 'Job ({lang})', newService: 'New service', newPersonTeam: 'New team member',
    videoUrl: 'Fixed video link', does: 'Offers', hours: 'Working hours', hoursWhy: 'For example 9:00–12:30, 14:00–18:00. Leave empty for a day off.', ical: 'Calendar feed', icalWhy: 'Subscribe to this link in Google, Apple or Outlook. It shows times and services, no names.',
    absences: 'Absences and closing days', from: 'From', to: 'To', reason: 'Reason', whole: 'Whole business', absenceHit: 'Saved. There are {n} booked appointments in this period, please move or cancel them.', holidayFor: 'Public holidays in', holidayAdd: 'Add public holidays', holidayDone: '{n} public holidays added.', accounts: 'Accounts', role: 'Role', owner: 'Owner, sees everything', staffRole: 'Staff, sees own appointments only',
    newAccount: 'New account', newPassword: 'New password', keepPassword: 'Leave empty to keep the password.', month: 'Month', count: 'Appointments', revenue: 'Paid', openMoney: 'Unpaid', cancelled: 'Cancelled', noshow: 'Did not attend', online: 'Booked online', csv: 'Download as a table (CSV)', total: 'Total',
    mailOff: 'Email sending is not set up yet. {n} messages are waiting.', states: { waiting: 'waiting', sent: 'sent', failed: 'failed', expired: 'too old, not sent' }, kinds: { booked: 'Confirmation', moved: 'Change of time', cancelled: 'Cancellation', reminder: 'Reminder', login: 'Sign-in link', staff: 'Notice to the team' }, retry: 'Send again', noMessages: 'No messages yet.', to_: 'To',
    set: {
      firm: 'Business', name: 'Name', about: 'Short description ({lang})', kind: 'People are called', practice: 'Patients', shop: 'Clients', stock: 'Colour of the appointment card', stocks: { mint: 'Mint', rose: 'Pink', sky: 'Light blue', straw: 'Yellow' }, address: 'Address', phone: 'Phone', email: 'Email', imprint: 'Link to the legal notice', privacy: 'Link to the privacy policy',
      rules: 'Rules for online booking', pick: 'People may choose whom to see', step: 'Times every … minutes', lead: 'Bookable at least … hours ahead', horizon: 'At most … days ahead', cancel: 'Cancel or move up to … hours before', remind: 'Reminder … hours before (0 = none)', max: 'At most … open appointments per person', notify: 'Send notice of new bookings to', timezone: 'Time zone',
    },
  },
};
export default en;
