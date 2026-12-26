#!/bin/bash
# Puts back a backup: both databases and the photos. Everything newer than it is lost.
#   ./restore.sh                      lists the backups
#   ./restore.sh 2026-12-26-093000    puts that one back
set -euo pipefail
cd "$(dirname "$0")"

folder=$(sed -n "s/^BACKUP_FOLDER='\(.*\)'\$/\1/p" .env | tail -n 1)
name=${1:-}
if [[ -z $name ]]; then
  ls "$folder"
  exit 0
fi
[[ -d $folder/$name ]] || { echo "No backup called $name in $folder" >&2; exit 1; }
read -rp "Replace everything in Jouy with $name? Type yes: " answer
[[ $answer == yes ]] || exit 0

# A copy of how things are now, in case this was a mistake.
docker compose run --rm backup now
docker compose stop caddy web api auth storage backup
docker compose run --rm backup restore "$name"
docker compose up -d --wait --no-build
echo "Jouy is back to $name."
