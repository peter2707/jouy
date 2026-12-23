locals {
  name = "${var.name_prefix}-${var.environment}"
  # Some resources allow only lowercase letters and numbers.
  compact_name = "${var.name_prefix}${var.environment}"
  tags         = merge(var.tags, { environment = var.environment })
  # Named here so storage CORS can use the website address without a dependency loop.
  web_app_name = "ca-${local.name}-web"
}

data "azurerm_client_config" "current" {}

resource "random_string" "suffix" {
  length  = 5
  special = false
  upper   = false
}

resource "azurerm_resource_group" "main" {
  name     = "rg-${local.name}"
  location = var.location
  tags     = local.tags
}

# One identity for both apps: pulls images, reads secrets, writes photos.
resource "azurerm_user_assigned_identity" "apps" {
  name                = "id-${local.name}-apps"
  resource_group_name = azurerm_resource_group.main.name
  location            = azurerm_resource_group.main.location
  tags                = local.tags
}
