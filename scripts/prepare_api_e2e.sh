#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/../../bleyd-api"

E2E_DB_DATABASE="${BLEYD_E2E_DB_DATABASE:-api_e2e}"

if [[ ! "$E2E_DB_DATABASE" =~ ^[A-Za-z0-9_]+_e2e$ ]]; then
  echo "Refusing to run destructive E2E setup against non-E2E database: $E2E_DB_DATABASE" >&2
  exit 1
fi

php artisan tinker --execute="Illuminate\\Support\\Facades\\DB::statement('CREATE DATABASE IF NOT EXISTS ${E2E_DB_DATABASE} CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci');"

APP_ENV=e2e \
DB_DATABASE="$E2E_DB_DATABASE" \
CACHE_STORE=array \
php artisan migrate:fresh --seed --seeder='Database\Seeders\PlaywrightE2eSeeder' --force
