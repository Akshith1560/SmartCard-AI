output "backend_service_url" {
  value       = google_cloud_run_v2_service.backend.uri
  description = "Cloud Run FastAPI backend HTTPS URL"
}

output "artifact_registry_repo" {
  value       = google_artifact_registry_repository.containers.name
  description = "Artifact Registry container repository"
}

output "bigquery_dataset_id" {
  value       = google_bigquery_dataset.analytics_anonymized.dataset_id
  description = "Anonymized analytics dataset ID"
}

output "assets_bucket" {
  value       = google_storage_bucket.assets.name
  description = "GCS private assets & T&C archive bucket"
}
