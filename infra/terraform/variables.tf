variable "project_id" {
  type        = string
  description = "Google Cloud Project ID"
}

variable "region" {
  type        = string
  default     = "asia-south1"
  description = "Primary Indian GCP region (Mumbai)"
}

variable "environment" {
  type        = string
  default     = "staging"
}

variable "enable_cloud_sql" {
  type        = bool
  default     = false
  description = "Set true only when provisioning managed PostgreSQL (paid, no Always-Free tier)"
}

variable "enable_scheduler_jobs" {
  type        = bool
  default     = false
  description = "Enable Cloud Scheduler periodic offer-freshness triggers"
}

variable "billing_account_id" {
  type        = string
  default     = ""
  description = "Optional GCP Billing Account ID for budget guardrails"
}

variable "monthly_budget_inr" {
  type        = number
  default     = 1000
}
