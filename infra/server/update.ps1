# Starts Jouy, or updates it to the newest version on main whose tests passed on GitHub.
#   update.ps1              do it now
#   update.ps1 -EveryHour   also do it every hour while you are signed in to Windows
param([switch]$EveryHour)
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot

if ($EveryHour) {
  $run = "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -Command `"& '$PSCommandPath' *>> '$PSScriptRoot\update.log'`""
  $first = (Get-Date).AddMinutes(5)
  Register-ScheduledTask -TaskName 'Update Jouy' -Force `
    -Action (New-ScheduledTaskAction -Execute powershell.exe -Argument $run) `
    -Trigger (New-ScheduledTaskTrigger -Once -At $first -RepetitionInterval (New-TimeSpan -Hours 1)) `
    -Settings (New-ScheduledTaskSettingsSet -StartWhenAvailable -ExecutionTimeLimit (New-TimeSpan -Hours 1)) | Out-Null
  Write-Host 'Jouy will look for a new version every hour. See update.log.'
}

function Invoke-Checked([scriptblock]$Command) {
  & $Command
  if ($LASTEXITCODE -ne 0) { throw "Failed: $Command" }
}
function Get-Setting([string]$Name) {
  $line = Get-Content .env | Where-Object { $_ -like "$Name=*" } | Select-Object -Last 1
  if ($line) { return $line.Substring($Name.Length + 1).Trim("'") }
}
function Set-Setting([string]$Name, [string]$Value) {
  $lines = @(Get-Content .env | Where-Object { $_ -notlike "$Name=*" }) + "$Name='$Value'"
  [IO.File]::WriteAllText("$PSScriptRoot\.env", ($lines -join "`n") + "`n")
}
function Start-Jouy {
  docker compose up -d --wait --no-build
  if ($LASTEXITCODE -ne 0) { return $false }
  # These read their files only when they start.
  docker compose up -d --wait --no-build --no-deps --force-recreate caddy
  return $LASTEXITCODE -eq 0
}

if (-not (Test-Path .env)) { throw 'Run setup.ps1 first.' }
if ((git branch --show-current) -ne 'main' -or (git status --porcelain --untracked-files=no)) {
  throw 'Run this from a separate, unchanged copy of the repository on main, not where you write code.'
}

Invoke-Checked { git fetch -q origin main }
$new = git rev-parse origin/main
$old = Get-Setting 'JOUY_VERSION'
$time = Get-Date -Format 'yyyy-MM-dd HH:mm'
if ($new -eq $old) { Write-Host "$time Already up to date."; exit 0 }
if ($new -eq (Get-Setting 'FAILED_VERSION')) {
  Write-Host "$time Version $new didn't start before. Waiting for a newer one."; exit 0
}

# GitHub publishes these only after every test has passed.
$env:JOUY_VERSION = $new
docker compose pull -q api web migrate
if ($LASTEXITCODE -ne 0) {
  Write-Host "$time Version $new isn't on GitHub yet: its tests or publishing are still running, or failed. Nothing changed."; exit 0
}
if ($old) { Invoke-Checked { docker compose run --rm backup now } }

Invoke-Checked { git merge -q --ff-only origin/main }
$signInChanged = $old -and (git diff --name-only $old $new -- ../keycloak)
Invoke-Checked { docker compose build -q db }
$started = Start-Jouy
if ($started -and $signInChanged) {
  docker compose restart auth
}
if (-not $started) {
  docker compose logs --tail 40 migrate api web auth
  Set-Setting 'FAILED_VERSION' $new
  if ($old) {
    $env:JOUY_VERSION = $old
    Start-Jouy | Out-Null
    throw "$time Version $new didn't start, so $old is running again."
  }
  throw "$time Version $new didn't start. The reason is above."
}
Set-Setting 'JOUY_VERSION' $new

# Keep this version and the one before it. Older ones only take up space.
docker compose config --images | Where-Object { $_ -like "*:$new" } | ForEach-Object {
  docker images $_.Replace(":$new", '') --format '{{.Repository}}:{{.Tag}}'
} | Where-Object { $_ -notlike "*:$new" -and $_ -notlike "*:$old" } |
  Sort-Object -Unique | ForEach-Object { docker image rm $_ | Out-Null }
Write-Host "$time Jouy $new is running."
