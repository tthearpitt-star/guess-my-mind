#!/usr/bin/env sh
# Production start script used by render.yaml.
set -e

if [ -n "$DATABASE_URL" ]; then
  echo "Syncing database schema with Prisma…"
  # Non-fatal: if the database is unreachable (or a free instance has expired) the game
  # still runs in memory-only mode; only match history is unavailable.
  npx prisma db push --skip-generate || echo "WARNING: prisma db push failed — continuing without schema sync"
fi

exec node dist/server/index.js
