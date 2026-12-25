'use client';

import Link from 'next/link';
import { useAuth } from './auth-provider';
import { useText } from './choices-provider';
import { LanguageMenu } from './language-menu';

export function SiteHeader() {
  const { status, profile, signIn, signInFailed, signOut, refresh } = useAuth();
  const { t } = useText();

  return (
    <header
      style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap', marginBottom: 24 }}
    >
      <Link href="/" style={{ marginRight: 'auto', fontWeight: 700 }}>
        Jouy
      </Link>
      {status === 'not-configured' && <span>{t("Sign-in isn't set up yet")}</span>}
      {status === 'loading' && <span role="status">{t('Loading…')}</span>}
      {signInFailed && (
        <span role="alert">{t("Sign-in isn't available right now. Try again soon.")}</span>
      )}
      {status === 'signed-out' && (
        <button type="button" onClick={signIn}>
          {t('Sign in or sign up')}
        </button>
      )}
      {status === 'error' && (
        <>
          <span role="alert">{t("We couldn't load your account.")}</span>
          <button type="button" onClick={refresh}>
            {t('Try again')}
          </button>
        </>
      )}
      {profile && <span>{profile.name}</span>}
      {(status === 'ready' || status === 'unregistered' || status === 'error') && (
        <button type="button" onClick={signOut}>
          {t('Sign out')}
        </button>
      )}
      <LanguageMenu />
    </header>
  );
}
