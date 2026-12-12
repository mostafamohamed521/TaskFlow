# TaskFlow documentation

| Area | Documents |
|---|---|
| Overview | [RESTRUCTURING_REPORT.md](RESTRUCTURING_REPORT.md) · [KNOWN_GAPS.md](KNOWN_GAPS.md) · [DIRECTORY_TREE.md](DIRECTORY_TREE.md) |
| architecture/ | [ARCHITECTURE.md](architecture/ARCHITECTURE.md) · [BACKEND_STRUCTURE.md](architecture/BACKEND_STRUCTURE.md) · [SECURITY.md](architecture/SECURITY.md) |
| api/ | [API_ENDPOINTS.md](api/API_ENDPOINTS.md) (conventions, errors, enums, payloads, all 159 routes) · [PERMISSION_MATRIX.md](api/PERMISSION_MATRIX.md) |
| database/ | [DATABASE_SCHEMA.md](database/DATABASE_SCHEMA.md) (Mermaid ERD, every FK, constraints) |
| frontend-integration/ | [FRONTEND_INTEGRATION_GUIDE.md](frontend-integration/FRONTEND_INTEGRATION_GUIDE.md) (run, wiring, e-mail links, what was changed) · [FRONTEND_PAGE_STATUS.md](frontend-integration/FRONTEND_PAGE_STATUS.md) (all 102 pages: wired / sample data) · [FRONTEND_API_MAPPING.md](frontend-integration/FRONTEND_API_MAPPING.md) (every screen → endpoint → SDK function) |
| testing/ | [TESTING_GUIDE.md](testing/TESTING_GUIDE.md) · [TEST_RESULTS.md](testing/TEST_RESULTS.md) · [FEATURE_MATRIX.md](testing/FEATURE_MATRIX.md) · [TEST_RESULTS_INITIAL_BUILD.md](testing/TEST_RESULTS_INITIAL_BUILD.md) |
| deployment/ | [RUN_FULL_PROJECT.md](deployment/RUN_FULL_PROJECT.md) (API + DB + frontend, step by step) · [LOCAL_SETUP.md](deployment/LOCAL_SETUP.md) · [DEPLOYMENT.md](deployment/DEPLOYMENT.md) |

Generated: `backend/scripts/route_inventory.py` (endpoint tables), `backend/scripts/export-openapi.sh` → `docs/api/openapi.v1.json` (not yet exported).
