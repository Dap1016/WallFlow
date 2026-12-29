$ErrorActionPreference = "Stop"
$source = Split-Path -Parent $MyInvocation.MyCommand.Path
$destination = Join-Path $env:LOCALAPPDATA "WallFlowBridge"
Get-Process -Name "WallFlowLive" -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Path $destination -Force | Out-Null
Copy-Item (Join-Path $source "wallflow-bridge.cmd") $destination -Force
Copy-Item (Join-Path $source "wallflow-bridge.ps1") $destination -Force
Copy-Item (Join-Path $source "WallFlowLive.exe") (Join-Path $destination "WallFlowLive-v3.exe") -Force

$nativeManifest = @{
  name = "com.wallflow.bridge"
  description = "WallFlow on-demand wallpaper bridge"
  path = (Join-Path $destination "wallflow-bridge.cmd")
  type = "stdio"
  allowed_origins = @("chrome-extension://mpfjecaapmjpdmgcicodpbpbgefkfjne/")
}
$manifestPath = Join-Path $destination "native-host.json"
$nativeManifest | ConvertTo-Json | Set-Content -Path $manifestPath -Encoding ASCII
$registryKey = "HKCU\Software\Google\Chrome\NativeMessagingHosts\com.wallflow.bridge"
& (Join-Path $env:SystemRoot "System32\reg.exe") add $registryKey /ve /t REG_SZ /d $manifestPath /f | Out-Null
if ($LASTEXITCODE -ne 0) { throw "Could not register the WallFlow native messaging host." }
Write-Output "WallFlow bridge installed for the current Windows user."
