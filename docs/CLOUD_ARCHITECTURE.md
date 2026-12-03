# Cloud architecture
Current infrastructure: docker-compose.yml, backend/frontend Dockerfiles, infra/terraform/{main,variables,outputs}.tf, infra/cloudbuild.yaml and .github/workflows/ci-cd.yml. See [DEPLOYMENT.md](DEPLOYMENT.md).
## Proposed production topology
Browser/mobile -> TLS frontend -> authenticated API -> managed PostgreSQL; optional cache/queue; authorized ingestion jobs -> review store; AI provider through backend only. Google Cloud candidate: Cloud Run, Cloud SQL, Artifact Registry, Secret Manager, Cloud Logging/Monitoring; verify Terraform against actual resources before provisioning. Railway deployments may be separate and must be inventoried.
## Controls
Separate dev/staging/prod, least-privilege service identities, private DB connectivity when supported, backups/restore tests, migration job, secret rotation, budget alerts and redacted logs. Store only permitted objects in appropriate cloud storage; personal Drive quota is not a production database.
## Gate
Confirm region, latency, data residency, actual costs, service limits and ownership. No cloud resources provisioned by this documentation change.
