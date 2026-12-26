# Puts back a backup: both databases and the photos. Everything newer than it is lost.
#   restore.ps1                      lists the backups
#   restore.ps1 2026-12-26-093000    puts that one back
param([string]$Name, [switch]$Yes)
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot

function Invoke-Checked([scriptblock]$Command) {
  & $Command
  if ($LASTEXITCODE -ne 0) { throw "Failed: $Command" }
}

$line = Get-Content .env | Where-Object { $_ -like 'BACKUP_FOLDER=*' }
$folder = $line.Substring('BACKUP_FOLDER='.Length).Trim("'")
if (-not $Name) { Get-ChildItem $folder -Directory | Select-Object -ExpandProperty Name; exit 0 }
if (-not (Test-Path (Join-Path $folder $Name))) { throw "No backup called $Name in $folder" }
if (-not $Yes -and (Read-Host "Replace everything in Jouy with ${Name}? Type yes") -ne 'yes') { exit 0 }

# A copy of how things are now, in case this was a mistake.
Invoke-Checked { docker compose run --rm backup now }
Invoke-Checked { docker compose stop caddy web api auth storage backup }
Invoke-Checked { docker compose run --rm backup restore $Name }
Invoke-Checked { docker compose up -d --wait --no-build }
Write-Host "Jouy is back to $Name."
