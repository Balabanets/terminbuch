import type { Metadata, Viewport } from 'next';
import { Fira_Sans, Fira_Sans_Condensed } from 'next/font/google';
import type { ReactNode } from 'react';
import { demo } from '../../core/demo.ts';
import { say } from '../../core/settings.ts';
import '../globals.css';
import { page } from '../server.ts';

export const dynamic = 'force-dynamic';
const fira = Fira_Sans({ subsets: ['latin', 'cyrillic'], weight: ['400', '500', '600'], style: ['normal', 'italic'], variable: '--fira', display: 'swap' });
const condensed = Fira_Sans_Condensed({ subsets: ['latin'], weight: ['400', '500'], variable: '--fira-condensed', display: 'swap' });

type Props = { params: Promise<{ lang: string }>; children: ReactNode };
export async function generateMetadata({ params }: Omit<Props, 'children'>): Promise<Metadata> {
  const { lang, d, s } = await page(params);
  return { title: { default: `${d.book.title}, ${s.name}`, template: `%s, ${s.name}` }, description: say(s.about, lang), robots: demo() ? { index: false } : undefined };
}
export const viewport: Viewport = { themeColor: '#dfe6e5' };

export default async function Layout({ params, children }: Props) {
  const { lang, d } = await page(params);
  return <html lang={lang} className={`${fira.variable} ${condensed.variable}`}><body>{demo() && <p className="demo">{d.demo.note}</p>}{children}</body></html>;
}
