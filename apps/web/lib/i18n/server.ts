import { cookies } from 'next/headers';
import { COUNTRY_COOKIE, LANGUAGE_COOKIE, toCountry, toLanguage, type Choices } from './choices';
import { getTranslator } from './translate';

/** What this visitor picked before, if anything. */
export async function getChoices(): Promise<Partial<Choices>> {
  const jar = await cookies();
  return {
    language: toLanguage(jar.get(LANGUAGE_COOKIE)?.value),
    country: toCountry(jar.get(COUNTRY_COOKIE)?.value),
  };
}

/** For pages written on the server. In browser components, use useText. */
export const getText = async () => getTranslator((await getChoices()).language ?? 'en');
