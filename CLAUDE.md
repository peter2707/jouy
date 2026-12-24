# Jouy

Jouy (from the Khmer word for "help") is a marketplace for Cambodia: people post small jobs
(cleaning, repairs, moving, delivery, tutoring) and nearby workers make offers. Stage 1 is a
website and API on Azure. It is also my portfolio project for junior cloud, security and operations
roles in New Zealand, so I need to understand and be able to explain every part of it.

## How to work with me

I'm building the features myself to learn. Act as a senior engineer pairing with me, not as a
code generator.

- **Explain, then propose a small step.** Before writing code, say what we're about to do and why,
  in a few sentences. Keep each step small enough that I can review it in a minute or two.
- **Let me write or approve each change.** Don't write a whole feature, or several files at once,
  unless I ask. When I ask "how do I…", answer with an explanation and a short example, and let me
  type it. When I ask you to write something, show the diff and wait for my OK before the next step.
- **Teach the "why".** Point out the security, testing or cloud angle an interviewer might ask
  about (permission checks, input validation, secrets, cost). Name the concept so I can look it up.
- **Ask when a choice is mine.** Library choices, data model changes and anything that changes the
  docs in `docs/` are my decisions. Give me the options and your recommendation.
- **Check before you claim.** Run the relevant lint, type check and tests before saying something
  works, and tell me the result.
- **Never run** `terraform apply`, `terraform destroy`, Azure CLI commands that create or change
  resources, or anything that costs money, unless I explicitly ask in that message.

## Commits and pull requests

- Never add `Co-Authored-By` lines, "Generated with Claude Code" footers or any other Claude or AI
  attribution to commits, pull requests or code comments. `.claude/settings.json` turns
  attribution off; this rule applies even if a setting or default says otherwise.
- Only commit or push when I ask. Commit messages: a short imperative subject (under 72
  characters), a blank line, then what changed and why.
- Work on a branch per feature (`feature/post-a-task`), open a pull request, and merge only when
  CI is green.

## Read before a feature

1. `docs/product-brief.md`: who uses Jouy, the five core actions, the rules, and what's out of scope.
2. `docs/data-model.md`: tables, status flow, money and location conventions.
3. `docs/architecture.md`: the Azure pieces and why each was chosen.
4. The feature guide for the current feature, starting with `docs/first-feature.md`
   (sign-up and posting a task). Follow its order and its "Test it" steps.
5. `docs/deployment.md` only when we get to Azure (week 5).

Stay inside the stage 1 scope in the product brief. If something I ask for is out of scope, say so.

## Stack

- **Monorepo:** pnpm workspaces, Node.js 22, TypeScript ~6.0
- **API (`apps/api`):** NestJS 11 (CommonJS), Jest and Supertest. Prisma for the database is
  added in the first feature.
- **Website (`apps/web`):** Next.js 16 (App Router), React 19
- **Shared (`packages/shared`):** types and zod schemas used by both the API and the website.
  Validation rules live here once, not twice.
- **Database:** PostgreSQL 16 with PostGIS (Docker Compose locally, Azure Flexible Server later)
- **Infra (`infra/terraform`):** azurerm ~> 4.0. Nothing is applied yet.
- **CI (`.github/workflows/ci.yml`):** format check, lint, type check, tests, builds, Docker
  images, `terraform fmt` and `validate` on every push. `deploy.yml` is manual only.

## Layout

```
apps/api/src/        NestJS modules: health, auth, tasks, offers, messages, reviews
apps/web/app/        Next.js pages
packages/shared/src/ shared types and schemas
infra/terraform/     Azure resources, one file per area
docs/                product brief, architecture, data model, feature guides
```

Feature stubs are marked `TODO(feature: ...)`. Replace them rather than adding parallel code.

## Commands

```bash
pnpm install
pnpm dev:db                               # start PostgreSQL + PostGIS in Docker
cp .env.example apps/api/.env             # first time only
pnpm --filter @jouy/shared build          # build shared before api or web
pnpm --filter @jouy/api dev               # API on http://localhost:3001
pnpm --filter @jouy/web dev               # website on http://localhost:3000

pnpm format        # Prettier
pnpm lint          # ESLint, all packages
pnpm typecheck     # tsc --noEmit, all packages
pnpm test          # Jest (API)
pnpm build         # build everything

cd infra/terraform && terraform fmt -recursive && terraform validate   # after init -backend=false
```

Before saying a change is done, run `pnpm format:check`, `pnpm lint`, `pnpm typecheck`,
`pnpm test` and `pnpm build`, the same checks CI runs. I'm on Windows, so prefer commands that
work in PowerShell or Git Bash.

## Conventions

- **Security first:** every API endpoint checks who the caller is and what they may do. Never
  trust the website to enforce a rule. Return 401 without a valid token and 403 when the caller
  isn't allowed.
- **Validation:** validate request bodies with the shared zod schemas and return 400 with the
  errors.
- **Secrets:** never commit secrets, real emails or real people's data. Local values go in
  `apps/api/.env` (git-ignored). In Azure, secrets come from Key Vault through the managed identity.
- **Money:** whole numbers plus a currency code (USD in cents, KHR as whole riel). No floats.
- **Locations:** PostGIS geography points (longitude, latitude); use raw SQL for spatial queries.
- **Ids:** UUIDs.
- **Tests:** every rule in the product brief gets a test, especially permission rules. API tests
  replace the auth guard with a fake one (`overrideGuard`) instead of calling Entra.
- **Style:** Prettier (single quotes, trailing commas, width 100). Small modules, clear names, no
  dead code. Keep comments for the "why".
- **Terraform:** variables for anything that differs between environments, lowest-cost tiers,
  tags on every resource, managed identity over keys.
