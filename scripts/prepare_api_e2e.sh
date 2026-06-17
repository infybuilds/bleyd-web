#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/../../bleyd-api"

php artisan migrate:fresh --seed --force
