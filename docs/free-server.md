# The free server

Jouy can run in two places from the same code:

|                | Free server                                                 | Azure                                                                  |
| -------------- | ----------------------------------------------------------- | ---------------------------------------------------------------------- |
| **Use it for** | Demos with made-up data, now                                | The real launch                                                        |
| **Setup**      | [infra/server](../infra/server/compose.yml), Docker Compose | [infra/terraform](../infra/terraform), see [deployment](deployment.md) |
| **Sign-in**    | Keycloak                                                    | Entra External ID                                                      |
| **Database**   | PostgreSQL in a container                                   | PostgreSQL Flexible Server, with backups                               |
| **Photos**     | Azurite, Microsoft's test storage                           | Azure Blob Storage                                                     |
| **HTTPS**      | Caddy, with free Let's Encrypt certificates                 | Container Apps                                                         |

The website and API are public at `https://<domain>` and `https://api.<domain>`, so a phone app can
use the same API and the same sign-in later.

## Why Oracle Cloud

Keycloak needs about 1.3 GB of memory, which rules out most free plans. Oracle's Always Free tier
gives an ARM virtual machine with up to 2 processors and 12 GB of memory, in a region of your choice
([limits](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm)).
Know these limits first:

- Sign-up asks for a payment card.
- You can't change your home region later, and free machines exist only there. Pick Singapore.
- Free machines can be "out of capacity". Try again later.
- Oracle may take back a machine that is idle for 7 days: processor, network and memory all under
  20%. Asking for 6 GB instead of 12 makes the app use a larger share of its memory, which helps
  but is no guarantee.
- There is no promise of uptime, and one machine is a single point of failure.

Nothing here depends on Oracle. Any Linux server with Docker and 4 GB of memory works.

## 1. Create the server

1. Create a virtual machine: Ubuntu 24.04, shape `VM.Standard.A1.Flex`, 2 OCPUs, 6 GB of memory, a
   public IPv4 address, and your SSH public key.
2. In its network's security list, allow incoming TCP ports 80 and 443. Keep 22 open only to your
   own address.
3. Point a domain at the public address. [DuckDNS](https://www.duckdns.org) gives a free one, and
   `api.`, `auth.` and `photos.` in front of it reach the same server. With your own domain, add
   those three names yourself.
4. Connect with SSH and [install Docker](https://docs.docker.com/engine/install/ubuntu/).
5. Oracle's Ubuntu image also blocks the ports itself. Open them:

   ```bash
   sudo iptables -I INPUT 5 -p tcp -m multiport --dports 80,443 -j ACCEPT
   sudo netfilter-persistent save
   ```

## 2. Get an email service

Keycloak must send real "verify your email" messages, or nobody can sign up. Any service with SMTP
works. Brevo, for example, has a free plan with 300 emails a day. You need its SMTP host, port,
username and password, and a sender address it has verified.

## 3. Start Jouy

```bash
git clone https://github.com/peter2707/jouy.git
cd jouy/infra/server
./setup.sh                             # asks a few questions, creates the passwords
docker compose up -d --build --wait    # the first build takes several minutes
```

`setup.sh` writes the passwords to `.env` on the server, readable only by you. Never copy that file
into the repository.

Then open the website, sign up, and post a task.

## Look after it

- **Update:** `git pull && docker compose up -d --build --wait`. Table changes are applied first, and
  the new API starts only if they succeed.
- **Logs:** `docker compose logs --tail 100 api`
- **Back up both databases:**
  `docker compose exec -T db pg_dumpall -U postgres | gzip > backup.sql.gz`, then copy the file off
  the server. It holds personal data, so keep it private.
- **Keycloak admin pages** aren't on the internet. From your computer, run
  `ssh -L 8080:localhost:8080 ubuntu@<server address>` and open http://localhost:8080. The user is
  `admin`, and the password is `KEYCLOAK_ADMIN_PASSWORD` in `.env`. Stop your local Keycloak first,
  because it uses the same port.
- **Security updates:** Ubuntu installs its own. Update Keycloak by changing its version in
  `compose.yml` and in the root `docker-compose.yml`.

## Security choices

- Only Caddy accepts connections from the internet. The database and storage have no open ports.
- Each service has its own database login. The API can change rows but not tables, and it can't open
  Keycloak's database.
- Only the website's address may call the API from a browser.
- **Known shortcuts:** no rate limiting yet, backups are by hand, and Azurite isn't built for real
  users' photos. Move to Azure, or replace Azurite, before real people's data goes in.
