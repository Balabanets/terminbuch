import type { Metadata } from 'next';
import Card from '../../../Card.tsx';
import { firmCard, Split } from '../../../parts.tsx';
import { page } from '../../../server.ts';
import Enter from './Enter.tsx';

export const metadata: Metadata = { robots: { index: false } };

export default async function LoginLink({ params }: { params: Promise<{ lang: string }> }) {
  const { lang, d, s } = await page(params);
  return (
    <Split lang={lang} d={d} s={s} path="/my" card={<Card d={d.card} days={d.days} firm={firmCard({ lang, s })} data={{ person: s.pickPerson ? '' : undefined }} />}>
      <h1>{d.my.title}</h1>
      <Enter lang={lang} t={{ ...d.my, rate: d.error.rate }} />
    </Split>
  );
}
