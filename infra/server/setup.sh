#!/bin/bash
# Writes .env with your answers and new random passwords. Run it once, on the server.
set -euo pipefail
cd "$(dirname "$0")"
umask 077 # only you can read the file

if [ -e .env ]; then
  echo ".env already exists. The database keeps its first passwords, so it was not replaced." >&2
  exit 1
fi

read -rp 'Domain, such as jouy-demo.duckdns.org: ' domain
read -rp 'Your email, for certificate warnings: ' acme_email
read -rp 'Email service host (SMTP): ' smtp_host
read -rp 'Email service port [587]: ' smtp_port
read -rp 'Email service username: ' smtp_user
read -rsp 'Email service password (hidden): ' smtp_password && echo
read -rp 'Send emails from this address: ' smtp_from

secret() { openssl rand -hex 24 | tr -d '\r'; }

cat > .env <<EOF
DOMAIN='$domain'
ACME_EMAIL='$acme_email'
SMTP_HOST='$smtp_host'
SMTP_PORT='${smtp_port:-587}'
SMTP_USER='$smtp_user'
SMTP_PASSWORD='$smtp_password'
SMTP_FROM='$smtp_from'
POSTGRES_PASSWORD='$(secret)'
OWNER_DB_PASSWORD='$(secret)'
API_DB_PASSWORD='$(secret)'
KEYCLOAK_DB_PASSWORD='$(secret)'
KEYCLOAK_ADMIN_PASSWORD='$(secret)'
PHOTOS_KEY='$(openssl rand -base64 64 | tr -d '\r\n')'
EOF
echo 'Wrote .env. Next: docker compose up -d --build --wait'
