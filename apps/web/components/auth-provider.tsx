'use client';

import {
  InteractionRequiredAuthError,
  InteractionStatus,
  PublicClientApplication,
} from '@azure/msal-browser';
import { MsalProvider, useMsal } from '@azure/msal-react';
import type { Language, UserRole } from '@jouy/shared';
import { usePathname, useRouter } from 'next/navigation';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { apiScopes, apiUrl, msalConfig } from '../lib/auth-config';

export interface Profile {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  language: Language;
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
  signOut: () => void;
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
  signOut: nothing,
  callApi: () => Promise.reject(new Error('Sign-in is not set up')),
  refresh: nothing,
});

export const useAuth = () => useContext(AuthContext);

const msal = msalConfig ? new PublicClientApplication(msalConfig) : null;

export function AuthProvider({ children }: { children: ReactNode }) {
  if (!msal) {
    return children;
  }
  return (
    <MsalProvider instance={msal}>
      <ProfileProvider>{children}</ProfileProvider>
    </MsalProvider>
  );
}

function ProfileProvider({ children }: { children: ReactNode }) {
  const { instance, accounts, inProgress } = useMsal();
  const router = useRouter();
  const pathname = usePathname();
  const account = accounts[0];
  const accountId = account?.homeAccountId;
  const idle = inProgress === InteractionStatus.None;

  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<{
    accountId: string;
    status: 'ready' | 'unregistered' | 'error';
    profile: Profile | null;
  } | null>(null);

  const callApi = useCallback(
    async (path: string, init: RequestInit = {}) => {
      const request = { scopes: apiScopes, account: instance.getAllAccounts()[0] };
      let accessToken: string;
      try {
        ({ accessToken } = await instance.acquireTokenSilent(request));
      } catch (error) {
        if (error instanceof InteractionRequiredAuthError) {
          await instance.acquireTokenRedirect(request); // leaves the page to sign in again
        }
        throw error;
      }
      const headers = new Headers(init.headers);
      headers.set('Authorization', `Bearer ${accessToken}`);
      return fetch(`${apiUrl}${path}`, { ...init, headers });
    },
    [instance],
  );

  useEffect(() => {
    if (!idle || !accountId) {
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
  }, [idle, accountId, callApi, attempt]);

  const result = loaded?.accountId === accountId ? loaded : null;
  let status: AuthStatus = 'loading';
  if (idle) {
    status = accountId ? (result?.status ?? 'loading') : 'signed-out';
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
      suggestedName: account?.name ?? '',
      signIn: () => void instance.loginRedirect({ scopes: apiScopes }),
      signOut: () => void instance.logoutRedirect({ account }),
      callApi,
      refresh: () => setAttempt((n) => n + 1),
    }),
    [status, result, account, instance, callApi],
  );

  return <AuthContext.Provider value={auth}>{children}</AuthContext.Provider>;
}
