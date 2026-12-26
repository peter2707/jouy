'use client';

import Link from 'next/link';
import { useAuth } from './auth-provider';
import { Avatar } from './avatar';
import { useText } from './choices-provider';
import { LanguageMenu } from './language-menu';
import { Logo } from './logo';

export function SiteHeader() {
  const { status, profile, signIn, signInFailed, signOut, refresh } = useAuth();
  const { t } = useText();

  return (
    <header className="site-header">
      <div className="site-header-inner">
        <Link href="/" className="brand">
          <Logo size={32} /> Jouy
        </Link>
        {status === 'not-configured' && (
          <span className="muted small">{t("Sign-in isn't set up yet")}</span>
        )}
        {status === 'loading' && <span role="status">{t('Loading…')}</span>}
        {signInFailed && (
          <span role="alert" className="notice problem">
            {t("Sign-in isn't available right now. Try again soon.")}
          </span>
        )}
        {status === 'signed-out' && (
          <button type="button" className="quiet" onClick={signIn}>
            {t('Sign in or sign up')}
          </button>
        )}
        {status === 'error' && (
          <>
            <span role="alert" className="notice problem">
              {t("We couldn't load your account.")}
            </span>
            <button type="button" className="quiet" onClick={refresh}>
              {t('Try again')}
            </button>
          </>
        )}
        {profile && (
          <Link href="/account" className="person" title={t('Your account')}>
            <Avatar url={profile.photoUrl} size={36} />
            <span>{profile.name}</span>
          </Link>
        )}
        {(status === 'ready' || status === 'unregistered' || status === 'error') && (
          <button
            type="button"
            // On a small phone it is on the account page instead, behind the picture.
            className={status === 'ready' ? 'quiet wide-only' : 'quiet'}
            onClick={signOut}
          >
            {t('Sign out')}
          </button>
        )}
        <LanguageMenu />
      </div>
    </header>
  );
}
