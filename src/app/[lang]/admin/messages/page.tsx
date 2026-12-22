import type { Message } from '../../../../core/mail.ts';
import { hour, when } from '../../../format.ts';
import { staffPage } from '../../../server.ts';
import { retryMessage } from '../actions.ts';
import Shell from '../Shell.tsx';

export default async function Messages({ params }: { params: Promise<{ lang: string }> }) {
  const me = await staffPage(params, true);
  const { lang, d, db, s } = me;
  const t = d.admin;
  const list = db.all<Message>('SELECT * FROM outbox ORDER BY id DESC LIMIT 100');
  return (
    <Shell at="/messages" staff={me}>
      <h1>{t.messages}</h1>
      {list.length === 0 ? <p style={{ marginTop: '1rem' }}>{t.noMessages}</p> : (
        <div className="scroll"><table className="table">
          <thead><tr><th>{t.date}</th><th>{t.messages}</th><th>{t.to_}</th><th /></tr></thead>
          <tbody>{list.map((m) => (
            <tr key={m.id}><td style={{ whiteSpace: 'nowrap' }}>{when(m.created_at, lang, s.timezone, { day: 'numeric', month: 'short' })} <span className="narrow">{hour(m.created_at, s.timezone)}</span></td>
              <td>{t.kinds[m.kind as keyof typeof t.kinds]}{m.channel === 'telegram' && ' (Telegram)'}</td><td>{m.channel === 'email' && m.recipient}</td>
              <td>{t.states[m.state]}{m.error && <span className="error small"><br />{m.error}</span>}{m.state === 'failed' && m.kind !== 'login' && <form action={retryMessage}><input type="hidden" name="id" value={m.id} /><button className="link">{t.retry}</button></form>}</td></tr>
          ))}</tbody>
        </table></div>
      )}
    </Shell>
  );
}
