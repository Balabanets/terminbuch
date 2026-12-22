import { NextResponse, type NextRequest } from 'next/server';

const LANGS = ['de', 'en', 'uk'];

/** Adressen ohne Sprache gehen auf die Sprache des Browsers, sonst Deutsch */
export function proxy(req: NextRequest) {
  const url = req.nextUrl.clone();
  const wanted = (req.headers.get('accept-language') ?? '').split(',').map((x) => x.trim().slice(0, 2).toLowerCase());
  url.pathname = `/${wanted.find((l) => LANGS.includes(l)) ?? 'de'}${url.pathname === '/' ? '' : url.pathname}`;
  return NextResponse.redirect(url);
}
export const config = { matcher: ['/((?!_next|api|de(?:/|$)|en(?:/|$)|uk(?:/|$)|.*\\.).*)'] };
