#!/bin/bash
# daily: makes a copy every day. now: makes one. check: is there a recent one? restore <name>.
set -euo pipefail

KEEP_DAYS=14 # also promised on the privacy page

ago() { date -u -d "$1 ago" +%Y-%m-%d-%H%M%S; }
copies() { find /backups -maxdepth 1 -type d -regex '/backups/20[0-9][0-9]-[0-9-]+' -printf '%f\n' | sort; }
newest() { copies | tail -n 1; }

# Names are dates, so comparing names compares ages.
is_fresh() { [[ "$(newest)" > "$(ago "$1")" ]]; }

now() {
  local name folder old
  name=$(date -u +%Y-%m-%d-%H%M%S)
  folder="/backups/$name.unfinished"
  rm -rf /backups/20*.unfinished
  mkdir "$folder"
  for database in jouy keycloak; do
    pg_dump --format=custom --file="$folder/$database.dump" "$database"
    pg_restore --list "$folder/$database.dump" > /dev/null # proves the file can be read
  done
  # After the databases, so every photo they mention is included.
  tar -czf "$folder/photos.tar.gz" -C /photos .
  mv "$folder" "/backups/$name"
  echo "Saved $name"
  for old in $(copies); do
    if [[ "$old" < "$(ago "$KEEP_DAYS days")" ]]; then
      rm -rf "/backups/${old:?}"
      echo "Deleted $old"
    fi
  done
}

restore() {
  local folder="/backups/$1"
  [[ -f "$folder/photos.tar.gz" ]] || { echo "No backup called $1" >&2; exit 1; }
  tar -tzf "$folder/photos.tar.gz" > /dev/null # check before anything is replaced
  for database in jouy keycloak; do
    pg_restore --clean --if-exists --create --exit-on-error --dbname=postgres "$folder/$database.dump"
  done
  find /photos -mindepth 1 -delete
  tar -xzf "$folder/photos.tar.gz" -C /photos
  echo "Restored $1"
}

case "${1:-}" in
  daily)
    # Looks often, so a computer that was off or asleep catches up soon after it wakes.
    while true; do
      is_fresh '24 hours' || bash "$0" now || echo 'The backup failed. Trying again in ten minutes.' >&2
      sleep 600
    done
    ;;
  now) now ;;
  check) is_fresh '26 hours' ;;
  restore) restore "${2:?Which backup?}" ;;
  *) echo 'Use: daily, now, check or restore <name>' >&2 && exit 1 ;;
esac
