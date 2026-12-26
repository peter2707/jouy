#!/bin/bash
# Starts Jouy, or updates it to the newest version on main whose tests passed on GitHub.
set -euo pipefail
cd "$(dirname "$0")"

get() { sed -n "s/^$1='\(.*\)'\$/\1/p" .env | tail -n 1; }
set_to() {
  sed -i "/^$1=/d" .env
  echo "$1='$2'" >> .env
}
start() {
  docker compose up -d --wait --no-build &&
    # Caddy reads its files only when it starts.
    docker compose up -d --wait --no-build --no-deps --force-recreate caddy
}

[[ -e .env ]] || { echo 'Run ./setup.sh first.' >&2; exit 1; }
if [[ $(git branch --show-current) != main || -n $(git status --porcelain --untracked-files=no) ]]; then
  echo 'Run this from an unchanged copy of the repository on main.' >&2
  exit 1
fi

git fetch -q origin main
new=$(git rev-parse origin/main)
old=$(get JOUY_VERSION)
if [[ $new == "$old" ]]; then
  echo 'Already up to date.'
  exit 0
fi

# GitHub publishes these only after every test has passed.
export JOUY_VERSION=$new
if ! docker compose pull -q api web migrate; then
  echo "Version $new isn't on GitHub yet: its tests or publishing are still running, or failed. Nothing changed." >&2
  exit 1
fi
[[ -z $old ]] || docker compose run --rm backup now

git merge -q --ff-only origin/main
docker compose build -q db
if ! start; then
  docker compose logs --tail 40 migrate api web auth caddy
  if [[ -n $old ]]; then
    export JOUY_VERSION=$old
    start || true
    echo "Version $new didn't start, so $old is running again." >&2
  else
    echo "Version $new didn't start. The reason is above." >&2
  fi
  exit 1
fi
if [[ -n $old ]] && ! git diff --quiet "$old" "$new" -- ../keycloak; then
  docker compose restart auth
fi
set_to JOUY_VERSION "$new"

# Keep this version and the one before it. Older ones only take up space.
docker compose config --images | sed -n "s/:$new\$//p" | sort -u | while read -r image; do
  docker images "$image" --format '{{.Repository}}:{{.Tag}}'
done | grep -v -e ":$new\$" -e ":${old:-none}\$" | xargs -r docker image rm > /dev/null || true
echo "Jouy $new is running."
