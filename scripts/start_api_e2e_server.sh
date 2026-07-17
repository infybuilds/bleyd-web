#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/../../bleyd-api"

E2E_DB_DATABASE="${BLEYD_E2E_DB_DATABASE:-api_e2e}"

if [[ ! "$E2E_DB_DATABASE" =~ ^[A-Za-z0-9_]+_e2e$ ]]; then
  echo "Refusing to start E2E API against non-E2E database: $E2E_DB_DATABASE" >&2
  exit 1
fi

exec env \
  APP_ENV=e2e \
  DB_DATABASE="$E2E_DB_DATABASE" \
  CACHE_STORE=array \
  FRONTEND_URL=http://127.0.0.1:5183 \
  SANCTUM_STATEFUL_DOMAINS=127.0.0.1:5183,localhost:5183,127.0.0.1:8011,localhost:8011 \
  CORS_ALLOWED_ORIGINS=http://127.0.0.1:5183,http://localhost:5183 \
  php artisan serve --host=127.0.0.1 --port=8011
