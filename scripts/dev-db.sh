#!/usr/bin/env bash
# Ensures a local PostgreSQL server is running for NEXUS VPN dev/test.
#
# Why this exists: this VM has no system Postgres and the workspace mount
# blocks chown/chmod for other users, so we use the embedded-postgres
# binaries, run them as the `postgres` user, and keep the runtime under
# /var/tmp (the database itself is disposable — Prisma migrations + seed
# recreate everything; production uses DATABASE_URL from the host, e.g. Neon).
#
# Usage:  bash scripts/dev-db.sh           # start (idempotent)
#         PGPORT=5545 bash scripts/dev-db.sh
# Connection (trust auth, local only):
#   postgresql://nexus@127.0.0.1:5544/nexus_dev
#   postgresql://nexus@127.0.0.1:5544/nexus_test
set -e
PGROOT=/var/tmp/nexus-pg
BIN="$PGROOT/pgbin/bin"
PORT="${PGPORT:-5544}"

if [ ! -x "$BIN/postgres" ]; then
  echo "Downloading embedded PostgreSQL binaries..."
  TMP="$(mktemp -d)"
  (cd "$TMP" && npm init -y >/dev/null 2>&1 && npm install embedded-postgres >/dev/null 2>&1)
  mkdir -p "$PGROOT/pgbin"
  cp -r "$TMP"/node_modules/@embedded-postgres/linux-x64/native/* "$PGROOT/pgbin/"
  chmod -R a+rX "$PGROOT"
  rm -rf "$TMP"
fi

if [ ! -s "$PGROOT/data/PG_VERSION" ]; then
  rm -rf "$PGROOT/data"
  su postgres -c "mkdir -p '$PGROOT/data' && '$BIN/initdb' -D '$PGROOT/data' -U nexus --auth=trust" >/dev/null
  echo "Initialized new PostgreSQL data directory."
fi

if su postgres -c "'$BIN/pg_ctl' -D '$PGROOT/data' status" >/dev/null 2>&1; then
  echo "PostgreSQL already running (port $PORT)."
else
  su postgres -c "'$BIN/pg_ctl' -D '$PGROOT/data' -o '-p $PORT -k $PGROOT' -l '$PGROOT/log.txt' start"
  echo "PostgreSQL started on port $PORT."
fi
