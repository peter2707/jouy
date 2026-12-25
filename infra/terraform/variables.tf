variable "subscription_id" {
  description = "Azure subscription to deploy into."
  type        = string
}

variable "environment" {
  description = "Short environment name, used in resource names (dev, staging, prod)."
  type        = string
  default     = "dev"
}

variable "location" {
  description = "Azure region. Southeast Asia (Singapore) is closest to Cambodia."
  type        = string
  default     = "southeastasia"
}

variable "name_prefix" {
  description = "Prefix for resource names. Keep it short and lowercase."
  type        = string
  default     = "jouy"
}

variable "alert_email" {
  description = "Email address that receives budget and health alerts."
  type        = string
}

variable "monthly_budget" {
  description = "Monthly budget for the resource group, in the subscription's billing currency."
  type        = number
  default     = 20
}

variable "budget_start_date" {
  description = "First day of the first budget month, in RFC 3339 format."
  type        = string
  default     = "2027-01-01T00:00:00Z"
}

variable "health_check_enabled" {
  description = "Check the API from outside and email when it is down. Turn on for a real launch."
  type        = bool
  default     = false
}

variable "api_image" {
  description = "Image for the API container app. The pipeline replaces this with images from the registry."
  type        = string
  default     = "mcr.microsoft.com/k8se/quickstart:latest"
}

variable "web_image" {
  description = "Image for the website container app. The pipeline replaces this with images from the registry."
  type        = string
  default     = "mcr.microsoft.com/k8se/quickstart:latest"
}

variable "postgres_sku" {
  description = "Database size. B_Standard_B1ms is the smallest burstable tier."
  type        = string
  default     = "B_Standard_B1ms"
}

variable "tags" {
  description = "Tags added to every resource."
  type        = map(string)
  default = {
    project = "jouy"
  }
}
