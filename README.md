# Jouy

Jouy (from the Khmer word for "help") is a marketplace for Cambodia where people post small jobs (cleaning, repairs, moving, delivery,
tutoring) and nearby workers offer to do them. No local app does this yet, so stage 1 is a website
and API on Azure, built and deployed entirely from code.

> **Status:** skeleton. The repository layout, Terraform, CI and planning docs are in place. The
> marketplace features are being built one at a time, starting with
> [sign-up and posting a task](docs/first-feature.md).

## Architecture

```mermaid
flowchart LR
  user[People in Cambodia] --> web[Website<br/>Next.js]
  user -- sign in --> idp[Keycloak, or Entra External ID on Azure]
  web --> api[API<br/>NestJS]
  api --> db[(PostgreSQL + PostGIS)]
  api --> blob[(Blob Storage)]
  api -- managed identity --> kv[Key Vault]
  web & api --> ai[Application Insights]
```

Everything runs on Azure Container Apps in Southeast Asia, defined in Terraform. Until the launch, the
same code runs on [one free server](docs/free-server.md). More detail and the
reasons for each choice are in [docs/architecture.md](docs/architecture.md).

## Tech stack

- **Website:** Next.js 16, React 19, TypeScript
- **API:** NestJS 11, TypeScript, Prisma 7, Jest and Supertest
- **Database:** PostgreSQL 16 with PostGIS for "tasks near me" searches
- **Cloud:** Azure Container Apps, Container Registry, PostgreSQL Flexible Server, Blob Storage, Key
  Vault, Application Insights, all in Terraform
- **Pipeline:** GitHub Actions, signing in to Azure with OpenID Connect

## Repository layout

```
apps/
  api/            NestJS API (Dockerfile included)
  web/            Next.js website (Dockerfile included)
packages/
  shared/         Types and validation shared by the API and the website
infra/
  terraform/      All Azure resources
  keycloak/       Sign-in rules for Keycloak
  server/         Everything on one free server, for demos
.github/
  workflows/      ci.yml (every push) and deploy.yml (manual for now)
docs/             Product brief, architecture, data model, feature guides
docker-compose.yml  Local PostgreSQL with PostGIS, photo storage (Azurite) and sign-in (Keycloak)
```

## Run it locally

You need Node.js 22, pnpm 10 (`corepack enable`) and Docker.

```bash
pnpm install
pnpm dev:db
pnpm dev:auth                        # sign-in, settings in docs/sign-in.md
cp .env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
pnpm --filter @jouy/shared build
pnpm --filter @jouy/api db:migrate   # create the tables
pnpm --filter @jouy/api db:seed      # add the task categories
pnpm --filter @jouy/api dev     # http://localhost:3001/health
pnpm --filter @jouy/web dev     # http://localhost:3000
```

Before pushing: `pnpm lint && pnpm typecheck && pnpm test && pnpm build`. With the database running,
`pnpm --filter @jouy/api test:db` tests the real queries in a separate `jouy_test` database.

## CI and deployment

- **CI** (`.github/workflows/ci.yml`) runs on every push and pull request: format check, lint,
  type-check, tests and builds for all apps, both Docker images, and `terraform fmt` and
  `terraform validate`.
- **Deploy** (`.github/workflows/deploy.yml`) signs in to Azure with OpenID Connect, runs
  `terraform apply`, pushes the images and rolls them out. It runs only by hand until the one-time
  setup in [docs/deployment.md](docs/deployment.md) is done.

## Security decisions

- Passwords are handled by the sign-in provider (Keycloak, or Entra External ID on Azure), never
  stored by the app. See [docs/sign-in.md](docs/sign-in.md).
- The apps reach Key Vault, the registry and storage through a managed identity. Storage account
  keys and the registry admin user are switched off.
- Every API endpoint checks who the caller is and what they may do, not only the website.
- GitHub holds no Azure secret: the pipeline uses OpenID Connect.
- Only made-up seed data until the beta.

## Cost

Kept to the lowest tiers: Container Apps scale to zero, the smallest burstable database, Basic
registry, capped logs, and a monthly budget alert. The real monthly cost goes here once it's
deployed.

## Docs

- [Product brief](docs/product-brief.md)
- [Architecture](docs/architecture.md)
- [Data model](docs/data-model.md)
- [First feature: sign up and post a task](docs/first-feature.md)
- [Sign-in](docs/sign-in.md)
- [The free server](docs/free-server.md)
- [Deploying to Azure](docs/deployment.md)

## Roadmap

1. Stage 1: website and API on Azure (now)
2. Stage 2: iOS and Android apps on the same API, phone number sign-in
3. Stage 3: security hardening (private networking, threat model, security testing)
4. Stage 4: AI features
