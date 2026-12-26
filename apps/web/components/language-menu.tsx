'use client';

import { LANGUAGES } from '@jouy/shared';
import { useRouter } from 'next/navigation';
import { LANGUAGE_COOKIE, LANGUAGE_NAMES, LANGUAGE_TAGS, saveChoice } from '../lib/i18n/choices';
import { useAuth } from './auth-provider';
import { useText } from './choices-provider';

/** On every page, so someone who picked the wrong language can always get back. */
export function LanguageMenu() {
  const { language, t } = useText();
  const router = useRouter();
  const { profile, callApi } = useAuth();

  function change(next: string) {
    saveChoice(LANGUAGE_COOKIE, next);
    router.refresh();
    if (profile) {
      // So emails use it too. If this fails, the page is still in the right language.
      callApi('/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ language: next }),
      }).catch(console.error);
    }
  }

  return (
    <select
      className="language-menu"
      aria-label={t('Language')}
      value={language}
      onChange={(event) => change(event.target.value)}
    >
      {LANGUAGES.map((option) => (
        <option key={option} value={option} lang={LANGUAGE_TAGS[option]}>
          {LANGUAGE_NAMES[option]}
        </option>
      ))}
    </select>
  );
}
