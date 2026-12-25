'use client';

import Link from 'next/link';
import { useAuth } from './auth-provider';

export function SiteHeader() {
  const { status, profile, signIn, signInFailed, signOut, refresh } = useAuth();

  return (
    <header style={{ display: 'flex', gap: 16, alignItems: 'center', marginBottom: 24 }}>
      <Link href="/" style={{ marginRight: 'auto', fontWeight: 700 }}>
        Jouy
      </Link>
      {status === 'not-configured' && <span>Sign-in isn&apos;t set up yet</span>}
      {status === 'loading' && <span role="status">Loading…</span>}
      {signInFailed && (
        <span role="alert">Sign-in isn&apos;t available right now. Try again soon.</span>
      )}
      {status === 'signed-out' && (
        <button type="button" onClick={signIn}>
          Sign in or sign up
        </button>
      )}
      {status === 'error' && (
        <>
          <span role="alert">We couldn&apos;t load your account.</span>
          <button type="button" onClick={refresh}>
            Try again
          </button>
        </>
      )}
      {profile && <span>{profile.name}</span>}
      {(status === 'ready' || status === 'unregistered' || status === 'error') && (
        <button type="button" onClick={signOut}>
          Sign out
        </button>
      )}
    </header>
  );
}
