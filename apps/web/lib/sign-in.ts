import { ErrorResponse, UserManager, WebStorageStateStore, type User } from 'oidc-client-ts';
import type { Language } from '@jouy/shared';
import { authConfig } from './auth-config';
import { LANGUAGE_TAGS } from './i18n/choices';

// Refresh a little early, so a token can't run out on its way to the API.
const REFRESH_BEFORE_SECONDS = 30;

let manager: UserManager | undefined;
let started: Promise<Start> | undefined;
let refreshing: Promise<User | null> | undefined;

/** Browser only. Uses the authorization code flow with PKCE, so the website needs no secret. */
export function getManager(): UserManager {
  if (!authConfig) {
    throw new Error('Sign-in is not set up');
  }
  manager ??= new UserManager({
    ...authConfig,
    redirect_uri: `${window.location.origin}/`,
    post_logout_redirect_uri: `${window.location.origin}/`,
    // Tokens are forgotten when the tab closes.
    userStore: new WebStorageStateStore({ store: window.sessionStorage }),
    automaticSilentRenew: false, // getAccessToken refreshes when a token is needed
  });
  return manager;
}

interface Start {
  user: User | null;
  /** Where to go after coming back from the sign-in page. */
  returnTo?: string;
}

/** Finishes a sign-in if we just came back from one. Runs once, as its code works only once. */
export function start(): Promise<Start> {
  started ??= finishSignIn();
  return started;
}

async function finishSignIn(): Promise<Start> {
  const params = new URLSearchParams(window.location.search);
  const returning =
    window.location.pathname === '/' &&
    params.has('state') &&
    (params.has('code') || params.has('error'));
  if (!returning) {
    return { user: await getManager().getUser() };
  }
  try {
    const user = await getManager().signinRedirectCallback();
    return { user, returnTo: typeof user.state === 'string' ? user.state : '/' };
  } catch (error) {
    console.error('Sign-in did not finish', error);
    return { user: await getManager().getUser(), returnTo: '/' };
  }
}

/** Goes to the sign-in page in the visitor's language, then back to this page. */
export function signIn(language: Language): Promise<void> {
  return getManager().signinRedirect({
    state: window.location.pathname,
    ui_locales: LANGUAGE_TAGS[language],
  });
}

/**
 * Keycloak shows its own "delete your account" page when asked like this. Entra has no such page, so
 * there the person is signed out, and their sign-in account is removed on request.
 */
export function deleteSignIn(language: Language): Promise<void> {
  if (!authConfig?.authority.includes('/realms/')) {
    return signOut();
  }
  return getManager().signinRedirect({
    ui_locales: LANGUAGE_TAGS[language],
    extraQueryParams: { kc_action: 'delete_account' },
  });
}

export function signOut(): Promise<void> {
  return getManager().signoutRedirect();
}

export async function getAccessToken(): Promise<string> {
  let user = await getManager().getUser();
  if (user && (user.expires_in ?? 0) < REFRESH_BEFORE_SECONDS) {
    refreshing ??= refresh().finally(() => {
      refreshing = undefined;
    });
    user = await refreshing;
  }
  if (!user) {
    throw new Error('Your session has ended');
  }
  return user.access_token;
}

async function refresh(): Promise<User | null> {
  try {
    return await getManager().signinSilent();
  } catch (error) {
    // The provider refused, so the session is over. Anything else may be a passing network fault.
    if (error instanceof ErrorResponse) {
      await getManager().removeUser();
      return null;
    }
    throw error;
  }
}
