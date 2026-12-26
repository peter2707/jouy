# A Linux server

The same setup as [the home server](home-server.md), on a rented server that is always on. Use it to show
Jouy to people at any hour, still with made-up data. The steps below are for AWS Lightsail, but any Ubuntu
24.04 server with 4 GB of memory and a public address works the same way.

|                     | Home server                | Linux server                          |
| ------------------- | -------------------------- | ------------------------------------- |
| **Online**          | While the PC is on         | Always                                |
| **Visitors arrive** | Through Tailscale's tunnel | Directly, at your own domain          |
| **HTTPS**           | Tailscale                  | Caddy, with free Let's Encrypt        |
| **Open ports**      | None                       | 80 and 443, and 22 (SSH) only for you |
| **Scripts**         | `setup.ps1`, `update.ps1`  | `setup.sh`, `update.sh`               |

## 1. Create the server

1. In Lightsail, create an instance: region **Singapore**, **Linux/Unix**, **OS Only**, **Ubuntu 24.04**,
   the plan with **4 GB** of memory and a public IPv4 address. Call it `jouy`.
2. Under Networking, create a **static IP** and attach it. Without one, the address changes when the server
   stops. Delete it when you delete the server, because an unused one costs money.
3. In the instance's **IPv4 firewall**, allow HTTP (80) and HTTPS (443). Change SSH (22) to **Restrict to IP
   address**, with your own address and Lightsail's browser SSH allowed. If you use IPv6, do the same there.
4. At your domain seller, add an **A record** for your domain with the static IP. With Cloudflare, choose
   **DNS only**, so that Caddy can get its certificate.

On AWS's Free plan, check the remaining credits each week. The account is suspended when they run out.

## 2. Install Jouy

Press **Connect using SSH** in Lightsail, then run these one at a time:

```bash
git clone https://github.com/peter2707/jouy.git ~/jouy
```

```bash
cd ~/jouy/infra/server && sudo ./prepare.sh
```

`prepare.sh` installs Docker, turns on automatic security updates and adds 2 GB of swap. Close the window and
connect again, so that you may use Docker. Then:

```bash
cd ~/jouy/infra/server && ./setup.sh
```

```bash
./update.sh
```

`setup.sh` asks for your domain and [email service](home-server.md#2-get-an-email-service), and writes new
random passwords to `.env`. `update.sh` starts Jouy. The first start takes a few minutes.

If the browser says the site isn't secure, Caddy has no certificate yet. Check that the domain points to the
server, then read `docker compose logs caddy`.

## Move Jouy from the PC

1. On the PC, make a last backup, then take the site offline:

   ```powershell
   docker compose -f "$HOME\jouy-server\infra\server\compose.yml" run --rm backup now
   ```

2. Copy the newest folder from the PC's backup folder to `~/jouy-backups` on the server.
3. On the server, run `./restore.sh` to see its name, then `./restore.sh <name>`.
4. The sign-in service still knows the old address. In Keycloak's admin pages, open the `jouy` realm, then
   Clients, then `jouy-web`, and replace the old address with the new one everywhere.

For a demo, starting empty is simpler.

## Look after it

Run these in `~/jouy/infra/server`:

- **Update:** `./update.sh`. It installs only tested versions, makes a backup first, and goes back to the old
  version if the new one doesn't start.
- **Backups** are made every day in `~/jouy-backups` and kept for 14 days. They are on the same server, so copy
  one to your PC each week, or turn on Lightsail's automatic snapshots, which cost extra.
- **Restore:** `./restore.sh <name>`
- **Logs:** `docker compose logs --tail 100 api`
- **Is it healthy?** `docker compose ps` and `free -h`
- **Restart after system updates:** `sudo reboot`, when Ubuntu says it is needed. Jouy starts again by itself.
- **Keycloak admin pages** aren't on the internet. From your PC, run
  `ssh -L 8081:localhost:8081 ubuntu@<server address>`, then open http://localhost:8081/auth.

## Stop paying

Copy the backups you want to keep. Then delete the instance, its snapshots **and** the static IP. Stopping the
instance isn't enough, because a stopped one still costs money.

## Security choices

- Visitors reach only Caddy. The other services have no open ports on the internet.
- Here visitors connect directly, so Caddy ignores any `X-Forwarded-For` they send. Behind the tunnel it believes
  the tunnel, and nobody else.
- Ubuntu installs security updates by itself. Docker comes from Ubuntu, so it is included.
- SSH uses a key, not a password, and accepts only your address.
- The [known shortcuts](home-server.md#security-choices) of the home server apply here too, so use made-up data.
