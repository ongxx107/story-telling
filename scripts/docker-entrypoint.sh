#!/bin/sh
# Container start: bring the database up to date, index the content, then serve.
# Every step is safe to repeat, so a restart does the same thing again.
set -e

echo "[storyturn] applying migrations"
node_modules/.bin/tsx scripts/migrate.ts

echo "[storyturn] indexing content (the first start downloads the embedding model)"
node_modules/.bin/tsx scripts/seed.ts

if [ "${SEED_DEMO:-true}" = "true" ]; then
  echo "[storyturn] demo account"
  node_modules/.bin/tsx scripts/seed-demo.ts --if-missing
fi

echo "[storyturn] starting on port ${PORT:-3100}"
exec node_modules/.bin/next start --hostname 0.0.0.0 --port "${PORT:-3100}"
