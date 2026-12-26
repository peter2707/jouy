# Jouy

**A marketplace for Cambodia where people post small jobs and nearby workers offer to do them.**

Jouy comes from the Khmer word for "help". Someone posts a job such as cleaning, repairs, moving,
delivery or tutoring, compares offers from local workers, and picks one. It is made for phones and
works in Khmer, English and Chinese.

|               Pick a language                |                   Find tasks nearby                   |                 Compare offers                  |                    Check the worker                     |                Agree the details                 |
| :------------------------------------------: | :---------------------------------------------------: | :---------------------------------------------: | :-----------------------------------------------------: | :----------------------------------------------: |
| ![Language choice](docs/images/language.png) | ![Tasks nearby, in Khmer](docs/images/home-khmer.png) | ![Two offers on a task](docs/images/offers.png) | ![A worker's skills and rating](docs/images/worker.png) | ![Messages about the task](docs/images/chat.png) |

_The people and tasks in these pictures are made up._

> **Status:** all the stage 1 features work on a local computer. Jouy isn't online yet. The home server
> setup has been rehearsed from start to restore, and the Azure setup still needs its final deployment steps.

## What it does

- **Post a task** with a budget in US dollars or riel, a location and up to five photos.
- **Manage your tasks** in one place: edit while open, or delete if nobody was accepted.
- **Find work nearby**, with photos to swipe and the distance. Workers start with their own work area.
- **Make and accept offers.** Accepting one declines the rest and assigns the task.
- **Message** once an offer is accepted, and **review** each other when the task is done.
- **News on every page** when an offer is accepted, or a new offer or message arrives.
- **Worker profiles** with skills, a short bio and travel distance.
- **Pictures and star ratings** for everyone, so both sides know who they are dealing with.
- **Emails about news** people haven't seen yet, in their language, with an off switch.
- **Search and share** tasks, with a picture and price in the link preview.
- **Safety:** report a task or person, block someone, or delete your account.
- **Help, safety, privacy and company pages** in all three languages.
- **Language and country first,** so nobody has to read a language they don't know. The sign-in pages and
  emails follow the same choice.

## How it works

```mermaid
flowchart LR
  user[Phone or computer] --> web[Website<br/>Next.js]
  user -- sign in --> idp[Keycloak or<br/>Entra External ID]
  user -- photos, through short-lived links --> blob[(Photo storage)]
  user -- access token --> api[API<br/>NestJS]
  web --> api
  api --> db[(PostgreSQL + PostGIS)]
  api -- signs photo links --> blob
```

The same code is built for two setups, chosen by settings:

|              | Home server, for demos                     | Azure, for the real launch                 |
| ------------ | ------------------------------------------ | ------------------------------------------ |
| **Runs on**  | One PC with Docker, behind a secure tunnel | Azure Container Apps, defined in Terraform |
| **Sign-in**  | Keycloak                                   | Microsoft Entra External ID                |
| **Database** | PostgreSQL in a container                  | Azure Database for PostgreSQL              |
| **Photos**   | Azurite, Microsoft's test storage          | Azure Blob Storage                         |
| **Guide**    | [docs/home-server.md](docs/home-server.md) | [docs/deployment.md](docs/deployment.md)   |

The reasons for each choice are in [docs/architecture.md](docs/architecture.md).

**Built with:** TypeScript, Next.js 16, React 19, NestJS 11, Prisma 7, PostgreSQL 16 with PostGIS, zod,
Docker, Terraform and GitHub Actions.

## Security and privacy

- **The API enforces every rule,** not only the website, so a future phone app gets the same protection.
- **No passwords in the app.** The sign-in provider keeps them. The API checks each token's signature,
  issuer, audience and expiry.
- **Locations are private.** Everyone sees a task's general area. Only the accepted worker gets the address
  and exact pin, and only until the task is done. A worker's area is
  rounded before it is saved, and only they can read it.
- **Photos lose their hidden details,** such as GPS position, before they leave the phone. The storage is
  private and opened only through links that expire.
- **Two people can't both be accepted.** Accepting locks the task in the database, and a test forces two
  requests to overlap to prove it.
- **No stored cloud passwords.** The Azure setup uses managed identity, Key Vault, and OpenID Connect from
  GitHub Actions.

- **Requests are limited** per visitor and per person, and Keycloak slows down password guessing.
- **Tested updates and backups.** The home server installs only versions that passed CI, undoes one that
  doesn't start, and copies its data every day. The restore was rehearsed on an empty server.

Known gaps: the privacy page and terms need a lawyer's check, and the home server is one PC, so it is only
for demos with made-up data.

## Run it locally

You need Node.js 22 or newer, pnpm 10 (`corepack enable`) and Docker.

```bash
pnpm install
pnpm dev:db                                    # database and photo storage
pnpm dev:auth                                  # sign-in, and a mailbox that catches its emails
cp .env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
```

Fill in the sign-in settings in both files, using the Keycloak column in
[docs/sign-in.md](docs/sign-in.md#settings). Then:

```bash
pnpm --filter @jouy/shared build
pnpm --filter @jouy/api db:migrate             # create the tables
pnpm --filter @jouy/api db:seed                # add the task categories
pnpm --filter @jouy/api dev                    # http://localhost:3001/health
pnpm --filter @jouy/web dev                    # http://localhost:3000, in a second terminal
```

Sign up with a made-up address, and open the "verify your email" message at http://localhost:8025.

## Tests

```bash
pnpm format:check && pnpm lint && pnpm typecheck && pnpm test && pnpm build
pnpm --filter @jouy/api test:db                # real queries, in a separate jouy_test database
```

GitHub Actions runs all of these on every push, builds the Docker images and validates the Terraform.
The permission rules are tested from both sides: the right person can, and everyone else can't.

## Find your way around

```
apps/api/          API: tasks, offers, messages, reviews, photos, workers, sign-in checks
apps/web/          Website, with the Khmer and Chinese texts in lib/i18n
packages/shared/   Types and validation rules used by both
infra/terraform/   Azure setup
infra/server/      Home server setup, with updates and backups
infra/keycloak/    Sign-in rules, Khmer texts and theme
docs/              Guides and decisions
```

- [Product brief](docs/product-brief.md): who it is for, the rules, and what is left out
- [Architecture](docs/architecture.md) and [data model](docs/data-model.md)
- [Sign-in](docs/sign-in.md), [home server](docs/home-server.md), [Linux server](docs/linux-server.md) and [deploying to Azure](docs/deployment.md)
- [First feature guide](docs/first-feature.md): sign-up and posting a task

## Roadmap

1. **Website and API** (now): features built, going online next
2. **iOS and Android apps** on the same API, and phone number sign-in
3. **Security hardening:** private networking, a threat model and security testing
4. **AI features**

## Licence

All rights reserved. The code is public so you can see how Jouy is built, but it is not open source. See
[LICENSE](LICENSE), and ask first if you would like to use any of it.
