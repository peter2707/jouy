import type { Category, Language, RatingSummary } from '@jouy/shared';
import { km } from './km';
import { zh } from './zh';

/** Every text the website can show, named by its English wording. */
export type Text = keyof typeof km;

type Values = Record<string, string | number>;

const dictionaries: Record<Language, Partial<Record<string, string>>> = { km, en: {}, zh };

const translators = Object.fromEntries(
  (Object.keys(dictionaries) as Language[]).map((language) => {
    const say = (text: string, values: Values = {}) =>
      (dictionaries[language][text] ?? text).replace(/\{(\w+)\}/g, (whole, name: string) =>
        String(values[name] ?? whole),
      );
    return [
      language,
      {
        language,
        t: (text: Text, values?: Values) => say(text, values),
        /** For text that arrives while running, such as API messages. Unknown text stays as it is. */
        tMessage: (text: string) => say(text),
      },
    ];
  }),
) as Record<Language, Translator>;

export interface Translator {
  language: Language;
  t: (text: Text, values?: Values) => string;
  tMessage: (text: string) => string;
}

/** The same object each time for a language, so React doesn't redo work. */
export const getTranslator = (language: Language): Translator => translators[language];

export function categoryName(category: Omit<Category, 'id'>, language: Language): string {
  return { km: category.nameKm, en: category.nameEn, zh: category.nameZh }[language];
}

export function ratingText({ averageRating, reviewCount }: RatingSummary, t: Translator['t']) {
  if (averageRating === null) {
    return t('no reviews yet');
  }
  const rating = averageRating.toFixed(1);
  return reviewCount === 1
    ? t('{rating} out of 5, 1 review', { rating })
    : t('{rating} out of 5, {count} reviews', { rating, count: reviewCount });
}
