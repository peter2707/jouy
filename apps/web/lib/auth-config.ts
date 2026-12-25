// Works with any OpenID Connect provider. We use Keycloak locally and on the free server, and
// Entra External ID on Azure. Only these settings differ, see docs/sign-in.md.
const authority = process.env.NEXT_PUBLIC_AUTH_AUTHORITY;
const clientId = process.env.NEXT_PUBLIC_AUTH_CLIENT_ID;
const apiScope = process.env.NEXT_PUBLIC_AUTH_API_SCOPE;

export const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

// Null until the settings are filled in, so the rest of the site still works without them.
export const authConfig =
  authority && clientId && apiScope
    ? { authority, client_id: clientId, scope: `openid profile ${apiScope}` }
    : null;
