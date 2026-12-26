# Architecture

Stage 1 is two small containers (website and API) in one Azure resource group in Southeast Asia,
with every resource written in Terraform and deployed by GitHub Actions without stored passwords.

```mermaid
flowchart TB
  user["People in Cambodia<br/>browser on phone or laptop"]
  entra["Entra External ID<br/>email sign-in, issues tokens"]
  gha["GitHub Actions<br/>OpenID Connect, no stored secret"]

  subgraph rg["Azure resource group · Southeast Asia · all in Terraform"]
    web["Website<br/>Next.js on Container Apps"]
    api["API<br/>NestJS on Container Apps"]
    db[("PostgreSQL + PostGIS<br/>Flexible Server, burstable")]
    blob[("Blob Storage<br/>task photos, private")]
    kv["Key Vault<br/>secrets"]
    acr["Container Registry<br/>Docker images"]
    ai["Application Insights<br/>logs, alerts, health test"]
  end

  user -- sign in --> entra
  user --> web
  web -- token --> api
  user -. upload with short-lived link .-> blob
  api --> db
  api -- upload links --> blob
  api -- managed identity --> kv
  web & api --> ai
  acr -- image pull --> web & api
  gha -- push images, terraform apply --> acr
```

The website never talks to the database or storage directly. It calls the API, and the API hands
the browser short-lived upload links for photos.

Until the launch, the same website and API run with Keycloak on [one free server](free-server.md). This
page describes the Azure version.

## The pieces and why each was chosen

| Piece           | Choice                                                       | Why                                                                                                                                             |
| --------------- | ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Website         | Next.js on Azure Container Apps                              | One framework for pages and server rendering. Container Apps scales to zero when nobody uses it.                                                |
| API             | NestJS (Node.js, TypeScript) on Container Apps               | Clear modules for auth, tasks and offers. The stage 2 mobile app reuses the same API.                                                           |
| Database        | PostgreSQL Flexible Server, smallest burstable tier, PostGIS | Relational data fits users, tasks and offers. PostGIS answers "tasks near me" with an index.                                                    |
| Database access | Prisma, with raw SQL for location queries                    | Typed queries and versioned migrations that run in the pipeline.                                                                                |
| Photos          | Blob Storage, private container                              | The browser uploads straight to storage with a short-lived link, so big files skip the API.                                                     |
| Sign-in         | Microsoft Entra External ID                                  | No passwords stored by the app. Keycloak replaces it away from Azure, see [sign-in](sign-in.md).                                                |
| Map             | MapLibre with OpenFreeMap                                    | People drop a pin instead of typing coordinates. Free, with no account or key. The visitor's browser asks OpenFreeMap for the area it looks at. |
| Secrets         | Key Vault, read through a user-assigned managed identity     | No password in code, pipeline settings or container settings.                                                                                   |
| Images          | Container Registry, Basic tier                               | Private home for the images, pulled by the apps with the managed identity.                                                                      |
| Monitoring      | Application Insights and Log Analytics                       | Traces, logs and alerts, plus an optional availability test on /health.                                                                         |
| Infrastructure  | Terraform, state in an Azure Storage account                 | The whole environment rebuilds from code, and staging is one variables file away.                                                               |
| Pipeline        | GitHub Actions with OpenID Connect                           | No long-lived Azure secret in GitHub.                                                                                                           |
| Region          | Southeast Asia (Singapore)                                   | Closest Azure region to users in Cambodia.                                                                                                      |

## Security decisions

- **Managed identity:** the apps reach Key Vault, Container Registry and Storage with roles, not keys.
  Storage account keys are switched off.
- **Least privilege:** the apps can read secrets but not change them, and the photo container is
  private.
- **Permission checks in the API:** every endpoint checks who the caller is and what they may do.
- **No secrets in GitHub:** the deploy workflow signs in with OpenID Connect federated credentials.
- **Known stage 1 shortcut:** the database accepts connections from Azure services over TLS. A
  later stage moves it into a virtual network with private access.

## Costs

The database is the main running cost, so stop the server when you aren't working on it. Both
container apps scale to zero, logs are capped at 0.5 GB a day, and a monthly budget alert emails you
at 80% of the budget. Check the Azure pricing calculator and record the real monthly cost here.
