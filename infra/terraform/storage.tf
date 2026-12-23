resource "azurerm_storage_account" "photos" {
  name                            = "st${local.compact_name}${random_string.suffix.result}"
  resource_group_name             = azurerm_resource_group.main.name
  location                        = azurerm_resource_group.main.location
  account_tier                    = "Standard"
  account_replication_type        = "LRS"
  min_tls_version                 = "TLS1_2"
  allow_nested_items_to_be_public = false
  shared_access_key_enabled       = false # upload links are signed with the managed identity
  tags                            = local.tags

  blob_properties {
    cors_rule {
      allowed_origins    = ["https://${local.web_app_name}.${azurerm_container_app_environment.main.default_domain}", "http://localhost:3000"]
      allowed_methods    = ["PUT", "GET"]
      allowed_headers    = ["*"]
      exposed_headers    = ["ETag"]
      max_age_in_seconds = 3600
    }
  }
}

resource "azurerm_storage_container" "task_photos" {
  name                  = "task-photos"
  storage_account_id    = azurerm_storage_account.photos.id
  container_access_type = "private"
}

resource "azurerm_role_assignment" "apps_blob_contributor" {
  scope                = azurerm_storage_account.photos.id
  role_definition_name = "Storage Blob Data Contributor"
  principal_id         = azurerm_user_assigned_identity.apps.principal_id
}

# Needed to create short-lived "user delegation" upload links without account keys.
resource "azurerm_role_assignment" "apps_blob_delegator" {
  scope                = azurerm_storage_account.photos.id
  role_definition_name = "Storage Blob Delegator"
  principal_id         = azurerm_user_assigned_identity.apps.principal_id
}
