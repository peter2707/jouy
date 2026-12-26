# First feature: sign up and post a task

By the end of this feature a person can create an account, sign in, post a task with a budget and a
location, and see it on its own page. It touches every layer (database, API, website, tests), so the
later features follow the same pattern.

Work on a branch (`git switch -c feature/post-a-task`), push often, and open a pull request when
each step's tests pass. CI must be green before you merge.

## 0. Run the skeleton

```bash
pnpm install
pnpm dev:db                                  # PostgreSQL + PostGIS in Docker
cp .env.example apps/api/.env
pnpm --filter @jouy/shared build
pnpm --filter @jouy/api dev           # http://localhost:3001/health
pnpm --filter @jouy/web dev           # http://localhost:3000
```

Check that `/health` returns `{"status":"ok"}` and `POST /tasks` returns 501. That 501 is what you
replace.

## 1. Database: users, categories and tasks

1. Add Prisma to the API: `pnpm --filter @jouy/api add @prisma/client` and
   `pnpm --filter @jouy/api add -D prisma`, then `npx prisma init` inside `apps/api`.
2. Write the `User`, `Category` and `Task` models from [data-model.md](data-model.md). Only these
   three for now. Prisma has no PostGIS type, so declare the location as
   `location Unsupported("geography(Point, 4326)")`.
3. Create the first migration with `npx prisma migrate dev --create-only --name init`. Before you
   apply it, add `CREATE EXTENSION IF NOT EXISTS postgis;` at the top and a GIST index on
   `tasks.location` at the bottom. Then run `npx prisma migrate dev`.
4. Add a seed script that inserts the categories (cleaning, repairs, moving, delivery, tutoring)
   in English and Khmer.
5. Add a `PrismaService` (a Nest provider that connects on start-up) and make `/health` run
   `SELECT 1`.

**Test it:** `npx prisma studio` shows the categories, and `/health` fails when you stop the
database.

## 2. Sign-in with Entra External ID

> We now use Keycloak until the Azure launch, and `oidc-client-ts` instead of MSAL, because MSAL
> refuses the plain `http://` address of a local Keycloak. See [sign-in](sign-in.md).

1. In the Azure portal, create an external tenant (Entra External ID). It's free for small numbers
   of users. Register two apps in it: one for the website (single-page app, redirect
   `http://localhost:3000`) and one for the API (expose a scope such as `tasks.write`).
2. Create a sign-up and sign-in user flow with email and password, and link the website app to it.
3. In the API, add `jose` and write an `AuthGuard` that checks the bearer token's signature
   against the tenant's keys (`createRemoteJWKSet`), plus its issuer, audience and expiry. Read the
   issuer and audience from `AUTH_ISSUER_URL` and `AUTH_AUDIENCE`. Put the token's `sub` and email on
   the request.
4. Add `POST /auth/register` (creates the `users` row from the token, with role and language from
   the body) and `GET /me`. Both use the guard.
5. In the website, add `@azure/msal-browser` and `@azure/msal-react`. Add Sign in and Sign out
   buttons, get an access token for the API scope, and call `/auth/register` after the first
   sign-in.

**Test it:**

- Unit test the guard: sign a token with a key pair you generate in the test (`jose`), and check
  that a good token passes and an expired, wrong-audience or unsigned one gets 401.
- API test with Supertest: `GET /me` without a token is 401. In other API tests, replace the guard
  with a fake one (`overrideGuard`) that sets a test user, so tests don't need Entra.

## 3. Post a task in the API

1. In `packages/shared`, add `zod` and a `createTaskSchema`: title (5 to 100 characters),
   description (up to 2,000), categoryId, budgetAmount (a whole number above 0), currency (USD or
   KHR), latitude and longitude (inside Cambodia's rough bounding box), addressText and an optional
   dueDate in the future. Export the inferred type.
2. In `TasksController`, replace the 501s:
   - `POST /tasks`: guard on, validate the body with the shared schema (return 400 with the
     errors), insert the task with `status = 'open'`, and return 201 with the new task. Write the
     location with raw SQL: `ST_SetSRID(ST_MakePoint(lng, lat), 4326)::geography`.
   - `GET /tasks/:id`: return the task with its category and the poster's name only, never their
     email.
   - `GET /tasks?lat=&lng=&radiusKm=&category=`: open tasks within the radius, newest first, using
     `ST_DWithin`. Cap radiusKm at 1,000, which covers the whole country, and return at most 50 rows.
3. Only registered users can post: if the token has no `users` row yet, return 403.

**Test it:**

- Unit tests for `createTaskSchema`: a good task passes, and a negative budget, a third currency,
  a missing title and a location outside Cambodia each fail.
- API tests against the Docker database: posting without a token is 401, a bad body is 400, a good
  body is 201 and then shows in `GET /tasks/:id`, and a task 5 km away shows in a 10 km search but
  not a 2 km one.

## 4. Post a task in the website

1. On `/tasks/new`, send signed-out visitors to sign in.
2. Build the form, check it with the same `createTaskSchema` before sending, and show the errors
   next to each field.
3. For the location, start with latitude and longitude fields (or the browser's location). A map
   picker can come later.
4. After a 201, go to `/tasks/[id]` and show the task.
5. On the home page, list open tasks near the visitor with `GET /tasks`.

**Test it:** post a task by hand, then refresh the task page to check it was saved. Later, in week
6, one Playwright test covers sign in, post a task and see it in the list.

## Done when

- [ ] A new person can sign up, sign in and post a task, and it shows on its own page.
- [ ] Bad input gets a clear error in the website and a 400 from the API.
- [ ] The API refuses posting without a valid token, even when called directly with curl.
- [ ] Unit and API tests cover the rules above, and CI is green.
- [ ] No secret or real person's details are committed.

Next feature: offers (make, list for the poster, accept in one transaction, withdraw).
