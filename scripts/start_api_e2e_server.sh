#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/../../bleyd-api"

exec php artisan serve --host=127.0.0.1 --port=8001
