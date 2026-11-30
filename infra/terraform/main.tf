terraform {
  required_version = ">= 1.6.0"
  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 5.40"
    }
  }
}

provider "google" {
  project = var.project_id
  region  = var.region
}

# Least-privilege runtime service account for Cloud Run backend
resource "google_service_account" "backend_runtime" {
  account_id   = "smartcard-backend-${var.environment}"
  display_name = "SmartCard AI Backend Runtime SA"
}

# Artifact Registry for Docker container images
resource "google_artifact_registry_repository" "containers" {
  location      = var.region
  repository_id = "smartcard-repo"
  description   = "SmartCard AI Docker images"
  format        = "DOCKER"
}

# Google Cloud Storage bucket for verified T&C documents & static assets
resource "google_storage_bucket" "assets" {
  name                        = "${var.project_id}-smartcard-assets-${var.environment}"
  location                    = var.region
  uniform_bucket_level_access = true
  public_access_prevention    = "enforced"

  lifecycle_rule {
    condition {
      age = 180
    }
    action {
      type          = "SetStorageClass"
      storage_class = "NEARLINE"
    }
  }
}

# Secret Manager shells (values added out-of-band; never committed to Terraform state)
resource "google_secret_manager_secret" "jwt_secret" {
  secret_id = "smartcard-jwt-secret-${var.environment}"
  replication {
    auto {}
  }
}

resource "google_secret_manager_secret" "gemini_api_key" {
  secret_id = "smartcard-gemini-key-${var.environment}"
  replication {
    auto {}
  }
}

resource "google_secret_manager_secret_iam_member" "backend_jwt_access" {
  secret_id = google_secret_manager_secret.jwt_secret.secret_id
  role      = "roles/secretmanager.secretAccessor"
  member    = "serviceAccount:${google_service_account.backend_runtime.email}"
}

resource "google_secret_manager_secret_iam_member" "backend_gemini_access" {
  secret_id = google_secret_manager_secret.gemini_api_key.secret_id
  role      = "roles/secretmanager.secretAccessor"
  member    = "serviceAccount:${google_service_account.backend_runtime.email}"
}

# Pub/Sub topic for async offer freshness sweeps & review queue notifications
resource "google_pubsub_topic" "freshness_events" {
  name = "smartcard-offer-freshness-${var.environment}"
}

# Anonymized BigQuery dataset (no PII columns permitted)
resource "google_bigquery_dataset" "analytics_anonymized" {
  dataset_id                 = "smartcard_analytics_anonymized_${var.environment}"
  friendly_name              = "SmartCard Anonymized Analytics"
  description                = "De-identified spend & savings telemetry for evaluation; zero PII"
  location                   = var.region
  delete_contents_on_destroy = false
}

# Optional Cloud SQL PostgreSQL 16 (disabled by default to avoid unapproved continuous billing)
resource "google_sql_database_instance" "postgres" {
  count            = var.enable_cloud_sql ? 1 : 0
  name             = "smartcard-pg-${var.environment}"
  database_version = "POSTGRES_16"
  region           = var.region

  settings {
    tier = "db-f1-micro"
    backup_configuration {
      enabled = true
    }
  }
}

resource "google_sql_database" "smartcard_db" {
  count    = var.enable_cloud_sql ? 1 : 0
  name     = "smartcard_ai"
  instance = google_sql_database_instance.postgres[0].name
}

# Scale-to-zero Cloud Run service for FastAPI Backend
resource "google_cloud_run_v2_service" "backend" {
  name     = "smartcard-backend-${var.environment}"
  location = var.region
  ingress  = "INGRESS_TRAFFIC_ALL"

  template {
    service_account = google_service_account.backend_runtime.email
    scaling {
      min_instance_count = 0
      max_instance_count = 3
    }
    containers {
      image = "${var.region}-docker.pkg.dev/${var.project_id}/smartcard-repo/smartcard-backend:latest"
      ports {
        container_port = 8080
      }
      env {
        name  = "ENVIRONMENT"
        value = var.environment == "prod" ? "production" : "staging"
      }
      env {
        name  = "AI_PROVIDER"
        value = "mock"
      }
      env {
        name  = "GOOGLE_CLOUD_PROJECT"
        value = var.project_id
      }
      resources {
        limits = {
          cpu    = "1"
          memory = "512Mi"
        }
        cpu_idle = true
      }
    }
  }
}

# Optional Cloud Scheduler trigger for daily offer expiry sweeps
resource "google_cloud_scheduler_job" "daily_freshness_sweep" {
  count       = var.enable_scheduler_jobs ? 1 : 0
  name        = "smartcard-daily-freshness-${var.environment}"
  description = "Publish daily offer freshness check event"
  schedule    = "0 2 * * *"
  time_zone   = "Asia/Kolkata"

  pubsub_target {
    topic_name = google_pubsub_topic.freshness_events.id
    data       = base64encode("{\"action\":\"expire_sweep\"}")
  }
}

# Budget guardrail when billing account ID is provided
resource "google_billing_budget" "cost_guard" {
  count           = var.billing_account_id != "" ? 1 : 0
  billing_account = var.billing_account_id
  display_name    = "SmartCard AI Monthly Budget Guard (${var.environment})"

  budget_filter {
    projects = ["projects/${var.project_id}"]
  }

  amount {
    specified_amount {
      currency_code = "INR"
      units         = tostring(var.monthly_budget_inr)
    }
  }

  threshold_rules {
    threshold_percent = 0.5
  }
  threshold_rules {
    threshold_percent = 0.9
  }
}
