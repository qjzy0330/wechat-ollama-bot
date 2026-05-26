# Windows Task Scheduler Setup Script
# This script registers an automated cleanup task that runs every 7 days
# Run with: powershell -ExecutionPolicy Bypass -File setup-cleanup-task.ps1

param(
  [string]$ProjectPath = (Split-Path -Parent $PSScriptRoot),
  [int]$IntervalDays = 7,
  [string]$TriggerTime = "03:00:00"  # 3 AM
)

$TaskName = "WechatOllamaBotCleanup"
$ScriptPath = Join-Path $ProjectPath "scripts\cleanup-old-messages.js"
$NodePath = (Get-Command node -ErrorAction SilentlyContinue).Source
$WorkingDir = $ProjectPath

if (-not $NodePath) {
  Write-Error "Node.js not found in PATH. Please install Node.js first."
  exit 1
}

if (-not (Test-Path $ScriptPath)) {
  Write-Error "Cleanup script not found at: $ScriptPath"
  exit 1
}

Write-Host "Setting up Windows Task Scheduler for cleanup..."
Write-Host "Project Path: $ProjectPath"
Write-Host "Cleanup Script: $ScriptPath"
Write-Host "Node.js Path: $NodePath"
Write-Host "Interval: Every $IntervalDays days at $TriggerTime"
Write-Host ""

# Check if task already exists
$ExistingTask = Get-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue
if ($ExistingTask) {
  Write-Host "Task '$TaskName' already exists. Removing old task..."
  Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false
}

# Create trigger (repeat every 7 days)
$Trigger = New-ScheduledTaskTrigger -Daily -At $TriggerTime -DaysInterval $IntervalDays

# Create action (run Node script)
# Note: schtasks doesn't handle environment variables well, so we use cmd /c to set them
$Action = New-ScheduledTaskAction `
  -Execute "cmd.exe" `
  -Argument "/c `"set CLEANUP_DAYS=7&& set MAX_BACKUPS=14&& `"$NodePath`" `"$ScriptPath`"`"" `
  -WorkingDirectory $WorkingDir

# Create settings
$Settings = New-ScheduledTaskSettingsSet `
  -AllowStartIfOnBatteries `
  -DontStopIfGoingOnBatteries `
  -RunOnlyIfNetworkAvailable `
  -StartWhenAvailable `
  -MultipleInstances IgnoreNew

# Create task principal — auto-detect: try SYSTEM first, fall back to current user
$CurrentUser = "$env:USERDOMAIN\$env:USERNAME"
try {
  $Principal = New-ScheduledTaskPrincipal -UserId "SYSTEM" -LogonType ServiceAccount -RunLevel Highest -ErrorAction Stop
  Write-Host "Using SYSTEM account (elevated)"
} catch {
  Write-Host "SYSTEM account requires admin. Falling back to current user: $CurrentUser"
  $Principal = New-ScheduledTaskPrincipal -UserId $CurrentUser -LogonType Interactive -RunLevel Highest
}

# Register the task
try {
  Register-ScheduledTask `
    -TaskName $TaskName `
    -Trigger $Trigger `
    -Action $Action `
    -Settings $Settings `
    -Principal $Principal `
    -Description "Automatic cleanup of old conversation messages every $IntervalDays days" `
    -Force -ErrorAction Stop | Out-Null

  Write-Host ""
  Write-Host "✓ Task '$TaskName' registered successfully!" -ForegroundColor Green
  Write-Host ""
  Write-Host "Task Details:"
  Write-Host "  Name: $TaskName"
  Write-Host "  Trigger: Every $IntervalDays days at $TriggerTime"
  Write-Host "  Action: Node.js cleanup script ($NodePath)"
  Write-Host "  Working Dir: $WorkingDir"
  Write-Host "  Principal: $($Principal.UserId) ($($Principal.LogonType))"
  Write-Host ""
  Write-Host "To verify: Get-ScheduledTask -TaskName '$TaskName'"
  Write-Host "To trigger manually: schtasks /run /tn '$TaskName'"

} catch {
  Write-Error "Failed to register task: $_"
  Write-Host ""
  Write-Host "Alternative: run 'schtasks /create' manually as admin:" -ForegroundColor Yellow
  Write-Host '  schtasks /create /tn "WechatOllamaBotCleanup" /tr "cmd.exe /c set CLEANUP_DAYS=7& set MAX_BACKUPS=14& node scripts\cleanup-old-messages.js" /sc daily /mo 7 /st 03:00 /ru SYSTEM /rl HIGHEST' -ForegroundColor Cyan
  exit 1
}
