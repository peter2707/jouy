#!/bin/bash
# Runs in CI on a clean Ubuntu, never on a real server: sets Jouy up from nothing, attacks it, updates it,
# breaks it, and restores a backup. Needs the api, migrate and web images of version $1.
set -euo pipefail
if [[ ${CI:-} != true ]]; then
  echo 'Only for CI: it stops whatever uses the web ports, and deletes the data of a running Jouy.' >&2
  exit 1
fi
version=$1
published=$IMAGES
here=$(cd "$(dirname "$0")/../.." && pwd)
work=$(mktemp -d)

step() { echo "::group::$1"; }
end() { echo '::endgroup::'; }
fail() { echo "::error::$1"; exit 1; }
# Says where it stopped and why on the run's page, so nobody has to dig through the log.
stopped() {
  local report
  report=$(
    docker compose version
    docker compose ps -a --format '{{.Service}}: {{.Status}}'
    # Why a container could not even start, such as a port that is already in use.
    sudo ss -Hltnp 'sport = :80 or sport = :443'
    docker compose ps -aq | xargs docker inspect -f '{{.Name}} {{.State.Error}}' | grep ' .'
    for service in backup caddy migrate api auth; do
      docker compose logs --no-log-prefix --tail 8 "$service" | cut -c 1-300
    done
  ) 2>&1 || true
  echo "::error::Stopped at line $1: $2%0A${report//$'\n'/%0A}"
}
trap 'stopped "$LINENO" "$BASH_COMMAND"' ERR

# A store for images and a repository of our own, in place of GitHub's.
step 'Prepare'
docker run -d -p 127.0.0.1:5000:5000 --name rehearsal-registry registry:2
export IMAGES=localhost:5000/jouy
git config --global user.name Rehearsal
git config --global user.email rehearsal@example.test
git init -q --bare -b main "$work/origin.git"
git init -q -b main "$work/dev"
cp -r "$here/infra" "$work/dev/"
cp "$here/.gitignore" "$work/dev/"

# release <text> <api image>: a new version on main, with its images published
release() {
  echo "$1" > "$work/dev/version.txt"
  git -C "$work/dev" add -A
  git -C "$work/dev" commit -qm "$1"
  git -C "$work/dev" push -q "$work/origin.git" main
  local sha
  sha=$(git -C "$work/dev" rev-parse HEAD)
  for name in api migrate web; do
    local from="$published-$name:$version"
    [[ $name == api ]] && from=$2
    docker tag "$from" "$IMAGES-$name:$sha"
    docker push -q "$IMAGES-$name:$sha"
  done
}
release first "$published-api:$version"
git clone -q "$work/origin.git" "$work/home"
cd "$work/home/infra/server"
end

step 'Free the web ports'
# Now and then something on GitHub's machine already uses one of them.
for port in 80 443; do
  if user=$(sudo ss -Hltnp "sport = :$port") && [[ -n $user ]]; then
    echo "::warning::Port $port was in use: $user"
    sudo fuser -k "$port/tcp" || true
    sleep 2
  fi
done
end

step 'Set up and start'
# Caddy makes its own certificate for localhost, so this needs no real domain.
printf '%s\n' localhost hello@example.test boss@example.test mail.example.test 25 user \
  no-reply@example.test 'made-up password' "$work/backups" | ./setup.sh
[[ $(stat -c %a .env) == 600 ]] || fail 'Other people can read .env'
./update.sh
end

# expect <status> <path> [curl options]
expect() {
  local want=$1 path=$2 got
  shift 2
  got=$(curl -sk -o /dev/null -w '%{http_code}' "$@" "https://localhost$path")
  [[ $got == "$want" ]] || fail "$path answered $got, not $want"
  echo "$want $path"
}

step 'What visitors can and cannot open'
expect 200 /
expect 200 /help
expect 200 /api/categories
expect 401 /api/me
expect 404 /auth/admin/
expect 404 /auth/realms/master
expect 404 '/photos/task-photos?restype=container&comp=list'
expect 403 /photos/task-photos/a.jpg
expect 413 /api/tasks -H 'Content-Type: application/json' --data-binary @<(head -c 2000000 /dev/zero | tr '\0' x)
curl -sk https://localhost/auth/realms/jouy/.well-known/openid-configuration |
  grep -q '"issuer":"https://localhost/auth/realms/jouy"' || fail 'Wrong sign-in address'
[[ $(curl -s -o /dev/null -w '%{redirect_url}' http://localhost/help) == https://localhost/help ]] ||
  fail 'Plain HTTP does not lead to HTTPS'
# Someone who invents a new address for every request is still one visitor.
refused=$(seq 700 | xargs -P 25 -I{} curl -sk -o /dev/null -w '%{http_code}\n' \
  -H 'X-Forwarded-For: 203.0.113.{}' https://localhost/api/categories | grep -c 429 || true)
((refused >= 50)) || fail "Faking the address got around the limit: only $refused refused"
echo "$refused of 700 refused"
end

sql() { docker compose exec -T db psql -U postgres -d jouy -Atc "$1"; }
running() { docker inspect -f '{{.Config.Image}}' "$(docker compose ps -q api)"; }

step 'A good update'
release second "$published-api:$version"
./update.sh
good=$(git rev-parse HEAD)
[[ $(running) == *":$good" ]] || fail 'The new version is not running'
[[ $(./update.sh) == 'Already up to date.' ]] || fail 'It updated twice'
end

step 'A broken update'
printf 'FROM busybox\nCMD ["false"]\n' | docker build -q -t broken-api -
release third broken-api
if ./update.sh; then fail 'A broken version was accepted'; fi
[[ $(running) == *":$good" ]] || fail 'The old version did not come back'
expect 200 /help
end

step 'Lose everything, then restore'
# A person, because the categories are written again at every start.
sql "INSERT INTO users (auth_subject, email, name, role, language, country)
     VALUES ('rehearsal', 'dara@example.test', 'Dara', 'both', 'km', 'KH')"
docker compose run --rm backup now
saved=$(./restore.sh | tail -n 1)
export JOUY_VERSION=$good
docker compose down -v
docker compose up -d --wait --no-build
[[ $(sql 'SELECT count(*) FROM users') == 0 ]] || fail 'The data was not really gone'
echo yes | ./restore.sh "$saved"
[[ $(sql 'SELECT name FROM users') == Dara ]] ||
  fail 'The restore did not bring the data back'
expect 200 /api/health
end
echo 'The rehearsal passed.'
