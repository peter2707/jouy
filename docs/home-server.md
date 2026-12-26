# The home server

Jouy can run in two places from the same code:

|                | Your own PC                                                 | Azure                                                                  |
| -------------- | ----------------------------------------------------------- | ---------------------------------------------------------------------- |
| **Use it for** | Demos with made-up data, now                                | The real launch                                                        |
| **Setup**      | [infra/server](../infra/server/compose.yml), Docker Compose | [infra/terraform](../infra/terraform), see [deployment](deployment.md) |
| **Sign-in**    | Keycloak                                                    | Entra External ID                                                      |
| **Database**   | PostgreSQL in a container                                   | PostgreSQL Flexible Server                                             |
| **Photos**     | Azurite, Microsoft's test storage                           | Azure Blob Storage                                                     |
| **HTTPS**      | Tailscale Funnel                                            | Container Apps                                                         |

```mermaid
flowchart LR
  visitor[Visitor] -- HTTPS --> funnel[Tailscale Funnel]
  funnel -- encrypted tunnel --> caddy
  subgraph pc [Your PC, in Docker]
    caddy[Caddy] -- "/" --> web[Website]
    caddy -- "/api" --> api[API]
    caddy -- "/auth" --> auth[Keycloak]
    caddy -- "/photos" --> storage[(Photos)]
    api --> db[(PostgreSQL)]
    auth --> db
    backup[Daily backup] --> folder[(Backup folder)]
  end
```

## Why a tunnel

Your PC connects out to Tailscale, and visitors come back through that connection. So you open no port
on your router, your home address stays hidden, and HTTPS and a fixed address are free. Know the limits:

- Jouy is offline whenever the PC is off, asleep, or signed out of Windows.
- Tailscale's free plan is for **non-commercial use**, and Funnel is a beta with a
  [speed limit](https://tailscale.com/kb/1223/funnel). Fine for a demo, not for a business.
- The PC's name in Tailscale becomes public, because every HTTPS certificate is listed publicly.

For a site that is always on, see [the Linux server](linux-server.md). Nothing here depends on Tailscale. Any tunnel or proxy that sends visitors to port 8090 and sets
`X-Forwarded-For` itself works, and so does any other computer with Docker and 4 GB of free memory.

## 1. Prepare the PC

1. In Docker Desktop's settings, turn on **Start Docker Desktop when you sign in**.
2. In Windows' power settings, set the PC to never sleep while plugged in.
3. Install [Tailscale](https://tailscale.com/download/windows) and sign in.
4. On Tailscale's [Machines](https://login.tailscale.com/admin/machines) page, rename the PC to `jouy`.
5. Open the tunnel. The first time, it gives you a link where you allow Funnel:

   ```powershell
   tailscale funnel --bg 8090
   ```

It prints your address, such as `https://jouy.example.ts.net`. It opens again by itself after a restart.

## 2. Get an email service

Keycloak must send real "verify your email" messages, or nobody can sign up. Any service with SMTP
works. Without your own domain, the simplest is a **new** Gmail account only for Jouy: turn on 2-Step
Verification, then create an [app password](https://myaccount.google.com/apppasswords). Don't use your
personal account, because its address is on every email.

## 3. Start Jouy

Use a separate copy, not the folder where you write code:

```powershell
git clone https://github.com/peter2707/jouy.git "$HOME\jouy-server"
```

```powershell
powershell -ExecutionPolicy Bypass -File "$HOME\jouy-server\infra\server\setup.ps1"
```

```powershell
powershell -ExecutionPolicy Bypass -File "$HOME\jouy-server\infra\server\update.ps1"
```

`setup.ps1` asks a few questions and writes `.env`, with new random passwords. Never put that file in
the repository. `update.ps1` starts Jouy. The first start takes a few minutes. Then open your address,
sign up, and post a task.

If it says a version isn't ready although CI on `main` is green, GitHub is keeping the images private.
On your GitHub profile, under Packages, set `jouy-api`, `jouy-migrate` and `jouy-web` to public.

## Updates

Run `update.ps1` after you merge something and CI is green. It:

1. looks for a new version on `main`, and stops unless GitHub has published its images, which happens
   only after every test passed,
2. makes a backup,
3. updates the tables, then starts the new version,
4. goes back to the old version if the new one doesn't become healthy, and doesn't try it again.

It doesn't run by itself. Hourly checks were more trouble than one command is.

The PC asks GitHub, never the other way round, so GitHub holds no key to your PC. Going back doesn't undo changes to the tables, so a change that removes a
column goes out in two steps: first stop using it, then remove it.

Dependabot opens pull requests for new versions of everything Jouy uses. Merging one is enough.

## Backups

Both databases and the photos are copied every day, and again before each update. Copies are deleted
after 14 days, as the privacy page promises. In Docker Desktop, the `backup` container turns unhealthy
if there is no copy from the last day.

Choose a folder on another drive: a copy on the same drive is lost with it. The copies hold personal
data, so don't put them in a shared folder. Also keep a private copy of `.env`.

List the backups, or put one back:

```powershell
powershell -ExecutionPolicy Bypass -File "$HOME\jouy-server\infra\server\restore.ps1"
```

```powershell
powershell -ExecutionPolicy Bypass -File "$HOME\jouy-server\infra\server\restore.ps1" 2026-12-26-093000
```

On a new PC, follow the steps above, choose the same backup folder, then restore. Accounts deleted
after that backup come back, so delete them again.

## Look after it

- **Take Jouy offline:** `tailscale funnel reset`
- **Logs:** `docker logs --tail 100 jouy-server-api-1`
- **Keycloak admin pages:** http://localhost:8081/auth, only on this PC. The user is `admin`, and the
  password is `KEYCLOAK_ADMIN_PASSWORD` in `.env`.
- **Reports from users:** sign in to Jouy with the admin email you gave, and open `/admin/reports`.
- **Email settings** in `.env` reach Keycloak only the first time. Change them later in its admin pages
  too, under the realm's Email settings.
- **Sign-in rules** in `infra/keycloak/jouy-realm.json` are also read only the first time.
- **Your own name and contact:** add any of these lines to `.env`, then run
  `docker compose up -d --wait` in `infra/server`. Without `MAKER_NAME`, nothing is shown. Everyone can
  see what you enter. Without `MAKER_EMAIL`, the contact page's address is used.

  ```
  MAKER_NAME='Your Name'
  MAKER_EMAIL='you@example.com'
  MAKER_LINKEDIN='https://www.linkedin.com/in/your-name'
  MAKER_GITHUB='https://github.com/your-name'
  ```

- **The ad place:** every page has one small, marked ad after its content, except sign-up. Until you
  have a sponsor, it invites businesses to become one. Put the sponsor's square picture in
  `infra/server/sponsor`, add these lines to `.env`, and run `docker compose up -d --wait`. The link
  must start with `https://`. `ADS='off'` removes the ad place.

  ```
  SPONSOR_NAME='Example Paint Shop'
  SPONSOR_URL='https://example.com/?from=jouy'
  SPONSOR_IMAGE='paint.jpg'
  SPONSOR_TEXT_KM='...'
  SPONSOR_TEXT_EN='Paint and tools in Phnom Penh'
  SPONSOR_TEXT_ZH='...'
  ```

- **Google ads** use the same ad place, once Google has approved your site. A sponsor comes first. They
  appear only in English and Chinese, on a few public pages, for people who aren't signed in and who said
  yes. Google doesn't allow them on Khmer pages. In AdSense, keep **Auto ads off**, or Google adds more ads
  and puts them anywhere. Create one display ad with a fixed size of 320 x 100.

  ```
  ADSENSE_CLIENT='ca-pub-0000000000000000'
  ADSENSE_SLOT='0000000000'
  ```

  They earn money, so first move away from Tailscale's free plan, which is for non-commercial use, and
  use your own domain.

- **Demo people and jobs,** so the site isn't empty. Everything is marked as a demo, and nobody can sign in as
  them. Removing them also removes what real people did on demo jobs. Run this in `infra/server`, with
  `add` or `remove`. Remove them before a real launch:

  ```
  docker compose run --rm migrate node dist/database/demo.js add
  ```

- **The "being tested" notice** on every page stays until `TEST_NOTICE='off'` is in `.env`.

## Security choices

- Only Caddy receives visitors, and it listens only to programs on the PC. The database and storage
  have no open ports, and other devices at home can't reach anything.
- Keycloak's admin pages and photo lists are blocked from outside. Photos open only with links that
  expire.
- Each service has its own database login. The API can change rows but not tables, and it can't open
  Keycloak's database.
- Requests are limited per visitor. The tunnel sets each visitor's address, so nobody can fake it.
- Every container has a memory limit, can't gain more rights, and keeps small logs.
- **Known shortcuts:** one PC is a single point of failure, a failed backup shows only in Docker
  Desktop, backups aren't encrypted, and Azurite isn't built for real users' photos. Move to Azure
  before real people's data goes in.
