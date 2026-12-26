# The official PostGIS image has no ARM version, so add PostGIS to the official PostgreSQL one.
FROM postgres:16-bookworm
RUN apt-get update \
  && apt-get install -y --no-install-recommends postgresql-16-postgis-3 \
  && rm -rf /var/lib/apt/lists/*
COPY init.sh /docker-entrypoint-initdb.d/
COPY backup.sh /usr/local/bin/
