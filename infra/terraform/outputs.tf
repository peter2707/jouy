output "resource_group" {
  value = azurerm_resource_group.main.name
}

output "registry_login_server" {
  value = azurerm_container_registry.main.login_server
}

output "api_app_name" {
  value = azurerm_container_app.api.name
}

output "web_app_name" {
  value = azurerm_container_app.web.name
}

output "api_url" {
  value = "https://${azurerm_container_app.api.ingress[0].fqdn}"
}

output "web_url" {
  value = "https://${azurerm_container_app.web.ingress[0].fqdn}"
}

output "key_vault_name" {
  value = azurerm_key_vault.main.name
}
