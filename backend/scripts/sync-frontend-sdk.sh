#!/usr/bin/env bash
# Copies the API SDK (single source: backend/frontend-api-sdk/js) into the frontend, which is served separately
# and therefore needs its own copy. Run after changing the SDK; frontend/tests/check-sdk-sync.mjs fails if they differ.
set -euo pipefail
cd "$(dirname "$0")/.."
src="frontend-api-sdk/js"
dst="../frontend/js/api/sdk"
mkdir -p "$dst"
cp -v "$src"/*.js "$dst"/
