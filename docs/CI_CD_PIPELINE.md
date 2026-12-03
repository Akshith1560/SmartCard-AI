# CI/CD pipeline
Source: .github/workflows/ci-cd.yml. Current triggers: pushes main/develop and PRs to main. Backend uses Python 3.11, installs requirements, runs Alembic upgrade and pytest with SQLite/mock AI; frontend uses Node 20, npm ci, typecheck, lint and build. Research job regenerates research lab. Optional Cloud Run deploy on main only when ENABLE_GCP_DEPLOY is true, using configured workload identity and infra/cloudbuild.yaml.
## Improvements proposed
Require passing checks and review; add PostgreSQL migration check, mobile tests, dependency/secret scans and docs-link/JSON validation. Pin trusted actions according to security policy. Use least privilege, short-lived credentials and protected deployment environments. Never print secrets.
## Release
Deploy staging, smoke test health/auth/compare and provenance; review migrations and backup; approve production separately. Roll back application revision and use tested data migration recovery. CI status not verified by this documentation change.
