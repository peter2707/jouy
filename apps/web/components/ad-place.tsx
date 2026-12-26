'use client';

import { usePathname } from 'next/navigation';
import { useCallback, useState } from 'react';
import { useAdConsent } from '../lib/ad-consent';
import type { NetworkAd } from '../lib/network-ad';
import type { Sponsor } from '../lib/sponsor';
import { AdConsentBanner } from './ad-consent';
import { useAuth } from './auth-provider';
import { useText } from './choices-provider';
import { GoogleAd } from './google-ad';
import { SponsorAd } from './sponsor-ad';

// Signing up, leaving the emails and reading reports need full attention.
const PAGES_WITHOUT_ADS = ['/welcome', '/unsubscribe', '/admin'];

/**
 * An ad company's code can read everything on a page. So it runs only on these pages, which are the
 * same for everyone, and only for people who aren't signed in.
 */
const PAGES_FOR_NETWORK_ADS = ['/', '/help', '/safety', '/about', '/work-with-us'];

/** The only ad on a page, after everything else and always marked. */
export function AdPlace({
  sponsor,
  networkAd,
}: {
  sponsor: Sponsor | null;
  networkAd: NetworkAd | null;
}) {
  const { t } = useText();
  const { status } = useAuth();
  const pathname = usePathname();
  const consent = useAdConsent();
  const [failed, setFailed] = useState(false);
  const fail = useCallback(() => setFailed(true), []);

  const isIn = (page: string) => pathname === page || pathname.startsWith(`${page}/`);
  if (PAGES_WITHOUT_ADS.some(isIn) || (!sponsor && isIn('/sponsors'))) {
    return null;
  }

  const network =
    !sponsor && !failed && status === 'signed-out' && PAGES_FOR_NETWORK_ADS.includes(pathname)
      ? networkAd
      : null;
  return (
    <>
      <aside className="sponsor" aria-label={t('Ad')}>
        <p className="muted small">{t('Ad')}</p>
        {network && consent === 'yes' ? (
          <GoogleAd key={pathname} {...network} onFail={fail} />
        ) : (
          <SponsorAd sponsor={sponsor} />
        )}
      </aside>
      {network && consent === 'unanswered' && <AdConsentBanner />}
    </>
  );
}
