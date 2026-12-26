# Asks a few questions, then writes .env with your answers and new random passwords. Run it once.
param(
  [string]$PublicUrl, [string]$ContactEmail, [string]$AdminEmail,
  [string]$SmtpHost, [string]$SmtpPort, [string]$SmtpUser, [string]$SmtpFrom, [string]$BackupFolder
)
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot

if (Test-Path .env) {
  throw '.env already exists. The database keeps its first passwords, so it was not replaced.'
}

function Read-Answer([string]$Given, [string]$Question, [string]$Default) {
  if ($Given) { return $Given }
  $label = if ($Default) { "$Question [$Default]" } else { $Question }
  $answer = (Read-Host $label).Trim()
  if (-not $answer) { $answer = $Default }
  if (-not $answer) { throw "This is needed: $Question" }
  return $answer
}

function New-Secret([int]$Bytes) {
  $data = New-Object byte[] $Bytes
  $random = [Security.Cryptography.RandomNumberGenerator]::Create()
  $random.GetBytes($data)
  $random.Dispose()
  return $data
}
function New-Password { return -join (New-Secret 24 | ForEach-Object { $_.ToString('x2') }) }

$PublicUrl = (Read-Answer $PublicUrl 'Website address, such as https://jouy.example.ts.net').TrimEnd('/')
if ($PublicUrl -notmatch '://') { $PublicUrl = "https://$PublicUrl" }
if ($PublicUrl -notmatch '^(https://[a-z0-9.-]+|http://localhost:\d+)$') {
  throw 'The address must look like https://jouy.example.ts.net, with nothing after the name.'
}
$ContactEmail = Read-Answer $ContactEmail 'Email address shown on the contact page (everyone can see it)'
$AdminEmail = Read-Answer $AdminEmail 'Email you sign in to Jouy with, to read reports' $ContactEmail
$SmtpHost = Read-Answer $SmtpHost 'Email service host' 'smtp.gmail.com'
$SmtpPort = Read-Answer $SmtpPort 'Email service port' '587'
$SmtpUser = Read-Answer $SmtpUser 'Email service username' $ContactEmail
$SmtpFrom = Read-Answer $SmtpFrom 'Send emails from' $SmtpUser
$hidden = Read-Host 'Email service password (hidden)' -AsSecureString
$smtpPassword = (New-Object Net.NetworkCredential '', $hidden).Password
$BackupFolder = Read-Answer $BackupFolder 'Folder for backups, best on another drive' "$HOME\jouy-backups"
$BackupFolder = (New-Item -ItemType Directory -Force $BackupFolder).FullName.Replace('\', '/')

$settings = [ordered]@{
  PUBLIC_URL              = $PublicUrl
  CONTACT_EMAIL           = $ContactEmail
  ADMIN_EMAILS            = $AdminEmail
  SMTP_HOST               = $SmtpHost
  SMTP_PORT               = $SmtpPort
  SMTP_USER               = $SmtpUser
  SMTP_PASSWORD           = $smtpPassword
  SMTP_FROM               = $SmtpFrom
  BACKUP_FOLDER           = $BackupFolder
  POSTGRES_PASSWORD       = New-Password
  OWNER_DB_PASSWORD       = New-Password
  API_DB_PASSWORD         = New-Password
  KEYCLOAK_DB_PASSWORD    = New-Password
  KEYCLOAK_ADMIN_PASSWORD = New-Password
  EMAIL_SECRET            = New-Password
  PHOTOS_KEY              = [Convert]::ToBase64String([byte[]](New-Secret 64))
}
$lines = foreach ($name in $settings.Keys) {
  if ($settings[$name].Contains("'")) { throw "$name can't contain the ' character." }
  "$name='$($settings[$name])'"
}
[IO.File]::WriteAllText("$PSScriptRoot\.env", ($lines -join "`n") + "`n")
Write-Host 'Wrote .env. Keep a private copy of it. Next: update.ps1'
