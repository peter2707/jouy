import { LANGUAGES } from '@jouy/shared';
import type { MetadataRoute } from 'next';
import { INFO_PAGES } from '../content';
import { LANGUAGE_TAGS } from '../lib/i18n/choices';

export const dynamic = 'force-dynamic';

/** Every public page in every language, for search engines. */
export default function sitemap(): MetadataRoute.Sitemap {
  const site = process.env.SITE_URL ?? 'http://localhost:3000';
  return ['', ...Object.keys(INFO_PAGES)].flatMap((page) => {
    const address = (language: string) => `${site}/${page}?lang=${language}`;
    const languages = Object.fromEntries(
      LANGUAGES.map((language) => [LANGUAGE_TAGS[language], address(language)]),
    );
    return LANGUAGES.map((language) => ({ url: address(language), alternates: { languages } }));
  });
}
