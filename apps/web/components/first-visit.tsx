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
import { Logo } from './logo';

const COUNTRY_NAMES: Record<Country, Text> = { KH: 'Cambodia' };

function Brand() {
  return (
    <div>
      <div className="krama" />
      <p className="brand">
        <Logo size={48} /> Jouy
      </p>
    </div>
  );
}

/** Asks for language, then country, before anything else. The page they opened follows after. */
export function FirstVisit({ savedLanguage }: { savedLanguage?: Language }) {
  const router = useRouter();
  const [language, setLanguage] = useState(savedLanguage);

  if (!language) {
    return (
      <main className="first-visit">
        <Brand />
        {/* In every language, because we don't know yet which one they read. */}
        <h1>
          <span lang="km">ភាសា</span> · <span lang="en">Language</span> ·{' '}
          <span lang="zh-CN">语言</span>
        </h1>
        <div className="stack">
          {LANGUAGES.map((option) => (
            // A link, so search engines and browsers without scripts can choose too.
            <a
              key={option}
              href={`?lang=${option}`}
              lang={LANGUAGE_TAGS[option]}
              className="button big"
              onClick={(event) => {
                event.preventDefault();
                saveChoice(LANGUAGE_COOKIE, option);
                setLanguage(option);
              }}
            >
              {LANGUAGE_NAMES[option]}
            </a>
          ))}
        </div>
      </main>
    );
  }

  const { t } = getTranslator(language);
  return (
    <main className="first-visit" lang={LANGUAGE_TAGS[language]}>
      <Brand />
      <h1>{t('Which country are you in?')}</h1>
      <div className="stack">
        {COUNTRIES.map((option) => (
          <button
            key={option}
            type="button"
            className="big"
            onClick={() => {
              saveChoice(COUNTRY_COOKIE, option);
              router.refresh(); // the server now sends the page they came for
            }}
          >
            {t(COUNTRY_NAMES[option])}
          </button>
        ))}
        <p className="muted">{t('Jouy works only in Cambodia for now.')}</p>
        <button type="button" className="quiet" onClick={() => setLanguage(undefined)}>
          {t('Back')}
        </button>
      </div>
    </main>
  );
}
