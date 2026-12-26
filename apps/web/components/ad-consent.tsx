'use client';

import Link from 'next/link';
import { saveAdConsent, useAdConsent } from '../lib/ad-consent';
import { useText } from './choices-provider';

function Answers() {
  const { t } = useText();
  // The same size and look, so saying no is as easy as saying yes.
  return (
    <div className="consent-answers">
      <button type="button" onClick={() => saveAdConsent('no')}>
        {t('No, thanks')}
      </button>
      <button type="button" onClick={() => saveAdConsent('yes')}>
        {t('Yes, allow')}
      </button>
    </div>
  );
}

export function AdConsentBanner() {
  const { t } = useText();
  return (
    <section className="consent" aria-label={t('Cookies')}>
      <p>
        {t('May Google show one ad here? It uses cookies. Jouy works the same if you say no.')}{' '}
        <Link href="/cookies">{t('Cookies')}</Link>
      </p>
      <Answers />
    </section>
  );
}

/** On the cookies page, to change the answer at any time. */
export function AdConsentSettings() {
  const { t } = useText();
  const consent = useAdConsent();
  return (
    <section className="panel">
      <h2>{t('Your answer about Google ads')}</h2>
      <p role="status">
        {consent === 'yes' ? t('You said yes.') : t('No Google ads or Google cookies for you.')}
      </p>
      <Answers />
    </section>
  );
}
