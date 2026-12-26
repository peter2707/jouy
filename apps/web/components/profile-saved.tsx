'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { useAuth } from './auth-provider';
import { useText } from './choices-provider';

/** Shown on the home page just after someone saves their worker profile. */
export function ProfileSaved() {
  const { profile } = useAuth();
  const { t } = useText();

  // Takes "?saved" out of the address, so refreshing or sharing the page doesn't show this again.
  useEffect(() => window.history.replaceState(null, '', '/'), []);

  return (
    <div role="status" className="banner">
      <strong>✓ {t('Your profile is saved.')}</strong>
      {profile && <Link href={`/workers/${profile.id}`}>{t('See what other people see')}</Link>}
    </div>
  );
}
