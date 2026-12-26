#!/bin/bash
# Run once on a new Ubuntu server: sudo ./prepare.sh
# Installs Docker, turns on automatic security updates, and adds memory on disk for busy moments.
set -euo pipefail

if [[ $EUID -ne 0 || -z ${SUDO_USER:-} ]]; then
  echo 'Run this as: sudo ./prepare.sh' >&2
  exit 1
fi

export DEBIAN_FRONTEND=noninteractive
apt-get update -q
apt-get upgrade -yq
# Ubuntu's own packages, so Ubuntu's security updates cover Docker too.
apt-get install -yq docker.io docker-buildx docker-compose-v2 git unattended-upgrades
cat > /etc/apt/apt.conf.d/20auto-upgrades <<'CONF'
APT::Periodic::Update-Package-Lists "1";
APT::Periodic::Unattended-Upgrade "1";
CONF

if [[ ! -e /swapfile ]]; then
  fallocate -l 2G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

# Lets you run Docker without sudo. Anyone in this group controls the whole server.
usermod -aG docker "$SUDO_USER"
echo 'Ready. Sign out and in again, then run ./setup.sh'
