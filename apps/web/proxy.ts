import { NextResponse, type NextRequest } from 'next/server';
import { COUNTRY_COOKIE, LANGUAGE_COOKIE, toLanguage } from './lib/i18n/choices';

const ONE_YEAR = 365 * 24 * 60 * 60;

/**
 * A link that names a language, such as /help?lang=en, answers the first question. Search engines
 * use these links, because they can't press the language buttons. An earlier choice always wins.
 */
export function proxy(request: NextRequest) {
  const language = toLanguage(request.nextUrl.searchParams.get('lang') ?? undefined);
  if (!language || toLanguage(request.cookies.get(LANGUAGE_COOKIE)?.value)) {
    return NextResponse.next();
  }
  const choices = { [LANGUAGE_COOKIE]: language, [COUNTRY_COOKIE]: 'KH' }; // the only country for now
  for (const [name, value] of Object.entries(choices)) {
    request.cookies.set(name, value); // for the page we are about to write
  }
  const response = NextResponse.next({ request: { headers: request.headers } });
  for (const [name, value] of Object.entries(choices)) {
    response.cookies.set(name, value, {
      path: '/',
      maxAge: ONE_YEAR,
      sameSite: 'lax',
      secure: request.headers.get('x-forwarded-proto') === 'https',
    });
  }
  return response;
}

export const config = {
  matcher: [{ source: '/((?!_next/).*)', has: [{ type: 'query', key: 'lang' }] }],
};
