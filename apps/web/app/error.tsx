'use client';

import { useEffect } from 'react';
import { useText } from '../components/choices-provider';

/** Shown when a page can't load, for example while the API is down. */
export default function ErrorPage({ error, reset }: { error: Error; reset: () => void }) {
  const { t } = useText();
  useEffect(() => console.error(error), [error]);

  return (
    <main>
      <h1>{t('Something went wrong. Please try again.')}</h1>
      <button type="button" className="primary" onClick={reset}>
        {t('Try again')}
      </button>
    </main>
  );
}
