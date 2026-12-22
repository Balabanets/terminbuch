import { redirect } from 'next/navigation';
import Form from '../../../Form.tsx';
import { currentUser, page } from '../../../server.ts';
import { signIn } from '../actions.ts';

export default async function Login({ params }: { params: Promise<{ lang: string }> }) {
  const { lang, d, s } = await page(params);
  if (await currentUser()) redirect(`/${lang}/admin`);
  return (
    <main className="login stack">
      <p style={{ fontWeight: 600 }}>{s.name}</p>
      <h1>{d.admin.signIn}</h1>
      <Form action={signIn} texts={d.error} ok="" submit={d.admin.enter}>
        <input type="hidden" name="lang" value={lang} />
        <label className="field"><span>{d.book.email}</span><input name="email" type="email" autoComplete="username" required /></label>
        <label className="field"><span>{d.admin.password}</span><input name="password" type="password" autoComplete="current-password" required /></label>
      </Form>
    </main>
  );
}
