# Sign-in

Jouy never stores passwords. A sign-in provider does, and it gives the browser an access token that
the API checks. Any OpenID Connect provider works, and we support two:

| Provider                            | Used for                          | Cost                                    |
| ----------------------------------- | --------------------------------- | --------------------------------------- |
| **Keycloak** (Red Hat, open source) | Your computer and the home server | Free, but we run and update it          |
| **Entra External ID** (Microsoft)   | Azure, when we launch for real    | Free for small numbers of monthly users |

The code is the same for both. Only the settings below differ.

## Run Keycloak locally

```bash
pnpm dev:auth
```

This starts Keycloak on http://localhost:8080 and a mailbox on http://localhost:8025. Nothing is
really emailed: open the mailbox to read the "verify your email" message when you sign up.

The rules (sign-up on, verified email, 12-character passwords, lockout after repeated wrong
passwords) are in [infra/keycloak/jouy-realm.json](../infra/keycloak/jouy-realm.json). Keycloak reads
that file only when it has no `jouy` realm yet. To apply a change to it locally, run
`docker compose rm -sf auth` and `docker volume rm jouy_auth-data`, which deletes the local
accounts, then `pnpm dev:auth`.

## Settings

API, in `apps/api/.env`:

| Setting           | Keycloak on your computer           | Entra External ID                                      |
| ----------------- | ----------------------------------- | ------------------------------------------------------ |
| `AUTH_ISSUER_URL` | `http://localhost:8080/realms/jouy` | `issuer` from the tenant's `openid-configuration` page |
| `AUTH_AUDIENCE`   | `jouy-api`                          | Application (client) id of the `jouy-api` registration |

Website, in `apps/web/.env.local`:

| Setting                      | Keycloak on your computer           | Entra External ID                                      |
| ---------------------------- | ----------------------------------- | ------------------------------------------------------ |
| `NEXT_PUBLIC_AUTH_AUTHORITY` | `http://localhost:8080/realms/jouy` | `https://<subdomain>.ciamlogin.com/<tenant id>/v2.0`   |
| `NEXT_PUBLIC_AUTH_CLIENT_ID` | `jouy-web`                          | Application (client) id of the `jouy-web` registration |
| `NEXT_PUBLIC_AUTH_API_SCOPE` | `email`                             | `offline_access api://<jouy-api id>/<scope name>`      |

These are not secrets. The website is a public client: it proves itself with PKCE, not a password.

## Languages

The website sends the visitor's language with the sign-in request, so Keycloak's pages and emails match
it. Keycloak has English and Chinese built in but no Khmer, so ours is in `localizationTexts` in the
realm file. The website's own texts are in `apps/web/lib/i18n`. Add a text to `km.ts`, and TypeScript
asks for it in `zh.ts` too.

## Look

The sign-in pages use our own theme in [infra/keycloak/themes/jouy](../infra/keycloak/themes/jouy). It
adds only CSS to Keycloak's pages. The colours and fonts repeat those in `apps/web/app/globals.css`, so
change both together.

## Deleting an account

Jouy erases its own data first, then sends the person to Keycloak's "delete your account" page, which
asks for the password again. Entra has no such page, so on Azure someone must delete the sign-in
account by hand until that is automated.

## Admins

`ADMIN_EMAILS` in the API's settings is a list of email addresses, separated by commas. Those people see a
Reports button on their account page. Leave it empty and there are no admins.

## Good to know

- **Accounts don't move between providers.** Each provider gives a person a different id, and
  `users.auth_subject` stores that id. Decide on one before real people sign up.
- **Mobile app (stage 2):** it uses the same provider and the same API. Add a second public client
  with PKCE and the app's own redirect address. The API needs no change, because it checks the
  token's audience (`jouy-api`), not which app asked for it.
- **Unverified email addresses are ignored** by the API, so nobody can register with an address they
  don't own.
