import type { Language } from '@jouy/shared';

export interface Sponsor {
  name: string;
  url: string;
  text: string;
  /** A file in the server's sponsor folder. */
  image?: string;
}

/** Server only. The business in the ad place, from settings. Null while there is none. */
export function getSponsor(language: Language): Sponsor | null {
  const { SPONSOR_NAME, SPONSOR_URL, SPONSOR_IMAGE } = process.env;
  if (!SPONSOR_NAME || !SPONSOR_URL?.startsWith('https://')) {
    return null;
  }
  const texts = {
    km: process.env.SPONSOR_TEXT_KM,
    en: process.env.SPONSOR_TEXT_EN,
    zh: process.env.SPONSOR_TEXT_ZH,
  };
  return {
    name: SPONSOR_NAME,
    url: SPONSOR_URL,
    text: texts[language] || texts.km || texts.en || '',
    image: SPONSOR_IMAGE ? `/sponsor/${encodeURIComponent(SPONSOR_IMAGE)}` : undefined,
  };
}
