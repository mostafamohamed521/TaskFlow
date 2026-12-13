#!/usr/bin/env bash
# Frontend checks. Needs Node 20+. The browser check also needs Python + playwright + Chrome (skipped if missing).
set -euo pipefail
cd "$(dirname "$0")/../.."
echo "== JS syntax";           find frontend/js frontend/components -name '*.js' -print0 | xargs -0 -n1 node --check
echo "== imports resolve";     node frontend/tests/check-imports.mjs
echo "== local links";         node frontend/tests/check-links.mjs
echo "== SDK copy in sync";    node frontend/tests/check-sdk-sync.mjs
echo "== adapter tests (API)"; node frontend/tests/run-adapter-tests.mjs
echo "== demo mode";           node frontend/tests/run-demo-mode-test.mjs
if python3 -c "import playwright" 2>/dev/null && [ -x "${CHROME_PATH:-/usr/bin/google-chrome}" ]; then
  echo "== browser check (all pages + key flows)"; python3 frontend/tests/browser_check.py
else
  echo "== browser check skipped (needs python playwright + Chrome; set CHROME_PATH)"
fi
echo "FRONTEND CHECKS COMPLETED"
