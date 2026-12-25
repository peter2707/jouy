'use client';

import { LANGUAGES } from '@jouy/shared';
import { useRouter } from 'next/navigation';
import { LANGUAGE_COOKIE, LANGUAGE_NAMES, LANGUAGE_TAGS, saveChoice } from '../lib/i18n/choices';
import { useText } from './choices-provider';

/** On every page, so someone who picked the wrong language can always get back. */
export function LanguageMenu() {
  const { language, t } = useText();
  const router = useRouter();

  return (
    <select
      className="language-menu"
      aria-label={t('Language')}
      value={language}
      onChange={(event) => {
        saveChoice(LANGUAGE_COOKIE, event.target.value);
        router.refresh();
      }}
    >
      {LANGUAGES.map((option) => (
        <option key={option} value={option} lang={LANGUAGE_TAGS[option]}>
          {LANGUAGE_NAMES[option]}
        </option>
      ))}
    </select>
  );
}
