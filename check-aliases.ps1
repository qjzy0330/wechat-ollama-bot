# Check App Execution Aliases
$aliasDir = "$env:LOCALAPPDATA\Microsoft\WindowsApps"
Write-Host "Checking WindowsApps directory..."
Get-ChildItem -Path $aliasDir -Filter "*WeChat*" -ErrorAction SilentlyContinue | ForEach-Object {
    Write-Host "Found: $($_.FullName)"
}

# Check if there's a desktop AppX installation
Write-Host ""
Write-Host "Checking for WeChat AppX packages..."
Get-AppxPackage -Name "*WeChat*" -ErrorAction SilentlyContinue | ForEach-Object {
    Write-Host "Package: $($_.Name)"
    Write-Host "InstallLocation: $($_.InstallLocation)"
}

# Try to find the classic WeChat installation folder
Write-Host ""
Write-Host "Checking for classic WeChat installation..."
$path = "${env:ProgramFiles}\Tencent\WeChat"
if (Test-Path $path) {
    Write-Host "Classic WeChat found at: $path"
    Get-ChildItem -Path $path | ForEach-Object { Write-Host "  $($_.Name)" }
}