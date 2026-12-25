import { COUNTRIES, LANGUAGES, type Country, type Language } from '@jouy/shared';

/** What people pick before they see anything else. */
export interface Choices {
  language: Language;
  country: Country;
}

export const LANGUAGE_COOKIE = 'jouy-language';
export const COUNTRY_COOKIE = 'jouy-country';
const ONE_YEAR = 365 * 24 * 60 * 60;

/** Each language in its own words, so people can find theirs without reading another one. */
export const LANGUAGE_NAMES: Record<Language, string> = {
  km: 'ខ្មែរ',
  en: 'English',
  zh: '中文',
};

/** The standard codes that browsers, fonts and screen readers understand. */
export const LANGUAGE_TAGS: Record<Language, string> = { km: 'km', en: 'en', zh: 'zh-CN' };

// Cookies can hold anything, so only known values count.
export const toLanguage = (value?: string) => LANGUAGES.find((known) => known === value);
export const toCountry = (value?: string) => COUNTRIES.find((known) => known === value);

/** Browser only. A cookie, so the server can already write the page in the right language. */
export function saveChoice(name: typeof LANGUAGE_COOKIE | typeof COUNTRY_COOKIE, value: string) {
  const secure = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${name}=${value}; Path=/; Max-Age=${ONE_YEAR}; SameSite=Lax${secure}`;
}
