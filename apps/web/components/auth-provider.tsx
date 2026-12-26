'use client';

import type { Country, Language, UserRole } from '@jouy/shared';
import { usePathname, useRouter } from 'next/navigation';
import type { User } from 'oidc-client-ts';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { apiUrl, authConfig } from '../lib/auth-config';
import { deleteSignIn, getAccessToken, getManager, signIn, signOut, start } from '../lib/sign-in';
import { useChoices } from './choices-provider';

export interface Profile {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  language: Language;
  country: Country;
  /** Null shows the default picture. */
  photoUrl: string | null;
  /** Whether to email them about news. */
  emailUpdates: boolean;
  /** Whether they may read reports. The API checks this again. */
  isAdmin: boolean;
}

type AuthStatus =
  | 'not-configured'
  | 'loading'
  | 'signed-out'
  | 'unregistered' // signed in, but no account in our database yet
  | 'ready'
  | 'error';

interface Auth {
  status: AuthStatus;
  profile: Profile | null;
  /** The name from the sign-in account, to pre-fill the welcome form. */
  suggestedName: string;
  signIn: () => void;
  /** The sign-in service didn't answer when we tried to go there. */
  signInFailed: boolean;
  signOut: () => void;
  /** After deleting their Jouy account: goes to delete the sign-in account too. */
  deleteSignIn: () => void;
  /** Calls our API as the signed-in user. */
  callApi: (path: string, init?: RequestInit) => Promise<Response>;
  /** Loads the profile again, for example after registering. */
  refresh: () => void;
}

const nothing = () => undefined;

const AuthContext = createContext<Auth>({
  status: 'not-configured',
  profile: null,
  suggestedName: '',
  signIn: nothing,
  signInFailed: false,
  signOut: nothing,
  deleteSignIn: nothing,
  callApi: () => Promise.reject(new Error('Sign-in is not set up')),
  refresh: nothing,
});

export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }: { children: ReactNode }) {
  return authConfig ? <ProfileProvider>{children}</ProfileProvider> : children;
}

async function callApi(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${await getAccessToken()}`);
  return fetch(`${apiUrl}${path}`, { ...init, headers });
}

function ProfileProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { language } = useChoices();
  const [user, setUser] = useState<User | null>();
  const accountId = user?.profile.sub;

  const [signInFailed, setSignInFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<{
    accountId: string;
    status: 'ready' | 'unregistered' | 'error';
    profile: Profile | null;
  } | null>(null);

  useEffect(() => {
    let current = true;
    void start().then((result) => {
      if (!current) {
        return;
      }
      setUser(result.user);
      if (result.returnTo) {
        router.replace(result.returnTo); // also takes the sign-in code out of the address bar
      }
    });
    const stopListening = getManager().events.addUserUnloaded(() => setUser(null));
    return () => {
      current = false;
      stopListening();
    };
  }, [router]);

  useEffect(() => {
    if (!accountId) {
      return;
    }
    let current = true;
    const load = async () => {
      try {
        const response = await callApi('/me');
        if (response.status === 404) {
          return { accountId, status: 'unregistered' as const, profile: null };
        }
        if (!response.ok) {
          throw new Error(`GET /me returned ${response.status}`);
        }
        return { accountId, status: 'ready' as const, profile: (await response.json()) as Profile };
      } catch (error) {
        console.error('Could not load your account', error);
        return { accountId, status: 'error' as const, profile: null };
      }
    };
    void load().then((result) => {
      if (current) {
        setLoaded(result);
      }
    });
    return () => {
      current = false;
    };
  }, [accountId, attempt]);

  const result = loaded?.accountId === accountId ? loaded : null;
  let status: AuthStatus = 'loading';
  if (user === null) {
    status = 'signed-out';
  } else if (result) {
    status = result.status;
  }

  useEffect(() => {
    if (status === 'unregistered' && pathname !== '/welcome') {
      router.replace('/welcome');
    }
  }, [status, pathname, router]);

  const auth = useMemo<Auth>(
    () => ({
      status,
      profile: result?.profile ?? null,
      suggestedName: user?.profile.name ?? '',
      signIn: () => {
        setSignInFailed(false);
        signIn(language).catch((error: unknown) => {
          console.error('Could not reach the sign-in service', error);
          setSignInFailed(true);
        });
      },
      signInFailed,
      signOut: () => void signOut(),
      deleteSignIn: () => void deleteSignIn(language),
      callApi,
      refresh: () => setAttempt((n) => n + 1),
    }),
    [status, result, user, signInFailed, language],
  );

  return <AuthContext.Provider value={auth}>{children}</AuthContext.Provider>;
}
