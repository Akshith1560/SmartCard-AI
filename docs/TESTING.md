# Testing strategy
Existing tests in backend/tests/ cover recommendation, API/security, features and AI provenance. Workflow: .github/workflows/ci-cd.yml.
## Reproducible checks
Backend: from backend, install requirements, configure disposable SQLite DATABASE_URL and ephemeral test secret, alembic upgrade head, pytest tests/ -v --cov=app. Also test production-like PostgreSQL migrations separately.
Frontend: from frontend, npm ci, npx tsc --noEmit, npm run lint, npm run build. Add browser E2E for auth, wallet, compare, demo labeling, error and accessibility.
Mobile: flutter pub get, flutter analyze, flutter test from mobile with compatible SDK. Research: run research/scripts/verify_notebooks.py and inspect synthetic datasets.
## Coverage gates
Decimal boundary vectors, eligibility, caps, freshness, cross-user access, rate limits, provider failure, deletion/export and responsive/reduced-motion UI. Document exact commit, environment, commands, results and skipped tests. No tests were executed in this docs-only change.
