#!/bin/bash
# Runs once, when the database is first created. Each service gets its own login with only the
# access it needs: the API can change rows but not tables, and Keycloak has a separate database.
set -euo pipefail

psql -v ON_ERROR_STOP=1 -U postgres \
  -v owner="$OWNER_DB_PASSWORD" -v api="$API_DB_PASSWORD" -v keycloak="$KEYCLOAK_DB_PASSWORD" <<'SQL'
CREATE ROLE jouy_owner LOGIN PASSWORD :'owner';
CREATE ROLE jouy_api LOGIN PASSWORD :'api';
CREATE ROLE keycloak LOGIN PASSWORD :'keycloak';
CREATE DATABASE jouy OWNER jouy_owner;
CREATE DATABASE keycloak OWNER keycloak;
REVOKE CONNECT ON DATABASE jouy, keycloak FROM PUBLIC;
GRANT CONNECT ON DATABASE jouy TO jouy_api;
\connect jouy
CREATE EXTENSION postgis;
GRANT USAGE ON SCHEMA public TO jouy_api;
ALTER DEFAULT PRIVILEGES FOR ROLE jouy_owner IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO jouy_api;
SQL
