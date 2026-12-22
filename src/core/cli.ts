import { store } from './db.ts';
import { saveUser } from './manage.ts';
import { DEMOS, seed } from './seed.ts';

const [command, arg, name] = process.argv.slice(2);

/** Fragt das Passwort ab, ohne es anzuzeigen. TERMINBUCH_PASSWORD ist für die automatische Einrichtung gedacht. */
async function askPassword() {
  if (process.env.TERMINBUCH_PASSWORD) return process.env.TERMINBUCH_PASSWORD;
  if (!process.stdin.isTTY) throw new Error('Bitte in einem Terminal starten (docker exec -it …).');
  process.stdout.write('Passwort (mindestens 10 Zeichen, wird nicht angezeigt): ');
  process.stdin.setRawMode(true).setEncoding('utf8');
  let out = '';
  for await (const chunk of process.stdin) {
    for (const ch of chunk as string) {
      if (ch === '\u0003') process.exit(1);
      if (ch === '\r' || ch === '\n') {
        process.stdin.setRawMode(false);
        console.log();
        return out;
      }
      out = ch === '\u007f' || ch === '\b' ? out.slice(0, -1) : out + ch;
    }
  }
  return out;
}

if (command === 'seed' && DEMOS[arg]) {
  seed(store(), DEMOS[arg]);
  console.log(`Vorführbetrieb „${arg}“ angelegt.`);
} else if (command === 'owner' && arg) {
  const db = store();
  const known = db.get<{ id: number; name: string }>("SELECT id, name FROM users WHERE email = ? AND role = 'owner'", arg.toLowerCase());
  await saveUser(db, { id: known?.id ?? null, email: arg, name: name || known?.name || arg.split('@')[0], role: 'owner', specialistId: null, active: true, password: await askPassword() });
  console.log(known ? 'Passwort geändert, alle Sitzungen beendet.' : 'Inhaber angelegt.');
} else {
  console.log(`node src/core/cli.ts seed ${Object.keys(DEMOS).join('|')}\nnode src/core/cli.ts owner E-MAIL [NAME]`);
  process.exitCode = 1;
}
