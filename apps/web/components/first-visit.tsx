'use client';

import { COUNTRIES, LANGUAGES, type Country, type Language } from '@jouy/shared';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import {
  COUNTRY_COOKIE,
  LANGUAGE_COOKIE,
  LANGUAGE_NAMES,
  LANGUAGE_TAGS,
  saveChoice,
} from '../lib/i18n/choices';
import { getTranslator, type Text } from '../lib/i18n/translate';

const COUNTRY_NAMES: Record<Country, Text> = { KH: 'Cambodia' };

const list = { display: 'grid', gap: 12, maxWidth: 360 } as const;
const bigButton = { padding: 16, fontSize: 20 } as const;

/** Asks for language, then country, before anything else. The page they opened follows after. */
export function FirstVisit({ savedLanguage }: { savedLanguage?: Language }) {
  const router = useRouter();
  const [language, setLanguage] = useState(savedLanguage);

  if (!language) {
    return (
      <main>
        {/* In every language, because we don't know yet which one they read. */}
        <h1>
          <span lang="km">ភាសា</span> · <span lang="en">Language</span> ·{' '}
          <span lang="zh-CN">语言</span>
        </h1>
        <div style={list}>
          {LANGUAGES.map((option) => (
            <button
              key={option}
              type="button"
              lang={LANGUAGE_TAGS[option]}
              style={bigButton}
              onClick={() => {
                saveChoice(LANGUAGE_COOKIE, option);
                setLanguage(option);
              }}
            >
              {LANGUAGE_NAMES[option]}
            </button>
          ))}
        </div>
      </main>
    );
  }

  const { t } = getTranslator(language);
  return (
    <main lang={LANGUAGE_TAGS[language]}>
      <h1>{t('Which country are you in?')}</h1>
      <div style={list}>
        {COUNTRIES.map((option) => (
          <button
            key={option}
            type="button"
            style={bigButton}
            onClick={() => {
              saveChoice(COUNTRY_COOKIE, option);
              router.refresh(); // the server now sends the page they came for
            }}
          >
            {t(COUNTRY_NAMES[option])}
          </button>
        ))}
        <p>{t('Jouy works only in Cambodia for now.')}</p>
        <button type="button" onClick={() => setLanguage(undefined)}>
          {t('Back')}
        </button>
      </div>
    </main>
  );
}
