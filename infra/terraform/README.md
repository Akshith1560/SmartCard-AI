# SmartCard AI — Google Cloud Infrastructure (Terraform)

This directory provisions a cost-conscious, modular Google Cloud footprint in **`asia-south1` (Mumbai)**:

- **Scale-to-zero Cloud Run v2** (`min_instance_count = 0`, no expensive GKE cluster)
- **Least-privilege Service Account** + **Secret Manager** secret access
- **Private Cloud Storage bucket** with Nearline lifecycle archiving
- **BigQuery anonymized dataset** (`zero PII` policy)
- **Opt-in Cloud SQL PostgreSQL 16** (`enable_cloud_sql = false` by default so staging dry-runs incur $0 database charges)
- **GCP Budget Guardrail** alert thresholds (50% and 90% of `monthly_budget_inr`)

## Usage (After Installing `gcloud` & `terraform`)

```bash
cd infra/terraform
terraform init
terraform plan -var="project_id=YOUR_GCP_PROJECT_ID"
# Apply only after reviewing cost estimates:
# terraform apply -var="project_id=YOUR_GCP_PROJECT_ID"
```

After creation, populate Secret Manager secret versions securely via CLI (`gcloud secrets versions add ...`) — never commit secret values into `.tfvars`.
