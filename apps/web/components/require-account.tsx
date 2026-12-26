'use client';

import type { ReactNode } from 'react';
import type { Text } from '../lib/i18n/translate';
import { useAuth } from './auth-provider';
import { useText } from './choices-provider';

/** Shows its children only to someone with an account. The API enforces this too. */
export function RequireAccount({ why, children }: { why: Text; children: ReactNode }) {
  const { status, signIn } = useAuth();
  const { t } = useText();

  switch (status) {
    case 'ready':
      return children;
    case 'signed-out':
      return (
        <>
          <p>{t(why)}</p>
          <button type="button" className="primary" onClick={signIn}>
            {t('Sign in or sign up')}
          </button>
        </>
      );
    case 'not-configured':
      return <p>{t("Sign-in isn't set up yet")}</p>;
    case 'error':
      return <p>{t("We couldn't load your account. Try again from the top of the page.")}</p>;
    default:
      return <p>{t('Loading…')}</p>;
  }
}
