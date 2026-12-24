import type { Configuration } from '@azure/msal-browser';

const authority = process.env.NEXT_PUBLIC_AUTH_AUTHORITY;
const clientId = process.env.NEXT_PUBLIC_AUTH_CLIENT_ID;
const apiScope = process.env.NEXT_PUBLIC_AUTH_API_SCOPE;

export const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

export const apiScopes = apiScope ? [apiScope] : [];

// Null until the Entra settings are filled in, so the rest of the site still works without them.
export const msalConfig: Configuration | null =
  authority && clientId && apiScope
    ? {
        auth: {
          clientId,
          authority,
          knownAuthorities: [new URL(authority).host],
          redirectUri: '/',
          postLogoutRedirectUri: '/',
        },
        // Tokens are forgotten when the tab closes.
        cache: { cacheLocation: 'sessionStorage' },
      }
    : null;
