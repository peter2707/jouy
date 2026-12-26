#!/bin/bash
# Asks a few questions, then writes .env with your answers and new random passwords. Run it once.
set -euo pipefail
cd "$(dirname "$0")"
umask 077 # only you can read the file

if [[ -e .env ]]; then
  echo '.env already exists. The database keeps its first passwords, so it was not replaced.' >&2
  exit 1
fi

# answer=$(ask <question> [default])
ask() {
  local answer
  read -rp "$1${2:+ [$2]}: " answer
  answer=${answer:-${2:-}}
  if [[ -z $answer || $answer == *"'"* ]]; then
    echo "This is needed, without the ' character: $1" >&2
    exit 1
  fi
  echo "$answer"
}
secret() { openssl rand -hex 24; }

address=$(ask 'Your domain, such as jouy.app')
address=${address#*://}
address=${address%/}
if [[ ! $address =~ ^[a-z0-9.-]+$ ]]; then
  echo 'Enter only the domain, in small letters.' >&2
  exit 1
fi
contact=$(ask 'Email address shown on the contact page (everyone can see it)')
admin=$(ask 'Email you sign in to Jouy with, to read reports' "$contact")
smtp_host=$(ask 'Email service host' smtp.gmail.com)
smtp_port=$(ask 'Email service port' 587)
smtp_user=$(ask 'Email service username' "$contact")
smtp_from=$(ask 'Send emails from' "$smtp_user")
read -rsp 'Email service password (hidden): ' smtp_password && echo
if [[ -z $smtp_password || $smtp_password == *"'"* ]]; then
  echo "The password is needed, and can't contain the ' character." >&2
  exit 1
fi
backups=$(ask 'Folder for backups' "$HOME/jouy-backups")
mkdir -p "$backups"

cat > .env <<SETTINGS
COMPOSE_FILE='compose.yml:compose.public.yml'
PUBLIC_URL='https://$address'
CONTACT_EMAIL='$contact'
ADMIN_EMAILS='$admin'
SMTP_HOST='$smtp_host'
SMTP_PORT='$smtp_port'
SMTP_USER='$smtp_user'
SMTP_PASSWORD='$smtp_password'
SMTP_FROM='$smtp_from'
BACKUP_FOLDER='$backups'
POSTGRES_PASSWORD='$(secret)'
OWNER_DB_PASSWORD='$(secret)'
API_DB_PASSWORD='$(secret)'
KEYCLOAK_DB_PASSWORD='$(secret)'
KEYCLOAK_ADMIN_PASSWORD='$(secret)'
EMAIL_SECRET='$(secret)'
PHOTOS_KEY='$(openssl rand -base64 64 | tr -d '\n')'
SETTINGS
echo 'Wrote .env. Keep a private copy of it. Next: ./update.sh'
