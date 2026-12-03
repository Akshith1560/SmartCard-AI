# SmartCard AI — contributor instructions
Start with docs/PROJECT_CONTEXT.md and docs/MASTER_PROMPT.md. This guidance applies to any coding agent.
- Inspect git status and active branch; preserve other agents' work. Do not force-push or merge without approval.
- Source paths: frontend/src, backend/app, backend/alembic, backend/tests, mobile/lib, infra, research.
- Money: Decimal, eligibility, provenance and explainable audit trail. No invented provider data or credit promotion to minors. No secrets or sensitive card details.
- Use current component primitives and proposed design specs; never claim an unimplemented 3D feature exists.
- Follow actual workflow commands: backend pip install -r requirements.txt, alembic upgrade head with disposable database, pytest tests/ -v; frontend npm ci, npx tsc --noEmit, npm run lint, npm run build. Run applicable mobile/research checks when available.
- Update docs and record actual test results, limitations, security implications and rollback. Never mark skipped tests as passed.
