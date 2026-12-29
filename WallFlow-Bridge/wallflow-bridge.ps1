$ErrorActionPreference = "Stop"
$script:BridgeDirectory = $PSScriptRoot

function Write-NativeMessage($value) {
  $json = $value | ConvertTo-Json -Compress
  [byte[]]$bytes = [Text.Encoding]::UTF8.GetBytes($json)
  [byte[]]$length = [BitConverter]::GetBytes($bytes.Length)
  $stdout = [Console]::OpenStandardOutput()
  $stdout.Write($length, 0, $length.Length)
  $stdout.Write($bytes, 0, $bytes.Length)
  $stdout.Flush()
}

function Read-Exact($stream, [int]$length) {
  [byte[]]$buffer = New-Object byte[] $length
  $offset = 0
  while ($offset -lt $length) {
    $read = $stream.Read($buffer, $offset, $length - $offset)
    if ($read -le 0) { return $null }
    $offset += $read
  }
  return $buffer
}

Add-Type -TypeDefinition @'
using System;
using System.ComponentModel;
using System.Runtime.InteropServices;

namespace WallFlowNative {
  [StructLayout(LayoutKind.Sequential)]
  public struct RECT { public int left; public int top; public int right; public int bottom; }

  [ComImport, Guid("B92B56A9-8B55-4E14-9A89-0199BBB6F93B"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  public interface IDesktopWallpaper {
    void SetWallpaper([MarshalAs(UnmanagedType.LPWStr)] string monitorID, [MarshalAs(UnmanagedType.LPWStr)] string wallpaper);
    void GetWallpaper([MarshalAs(UnmanagedType.LPWStr)] string monitorID, [MarshalAs(UnmanagedType.LPWStr)] out string wallpaper);
    void GetMonitorDevicePathAt(uint monitorIndex, [MarshalAs(UnmanagedType.LPWStr)] out string monitorID);
    void GetMonitorDevicePathCount(out uint count);
    void GetMonitorRECT([MarshalAs(UnmanagedType.LPWStr)] string monitorID, out RECT displayRect);
    void SetBackgroundColor(uint color);
    void GetBackgroundColor(out uint color);
    void SetPosition(uint position);
  }

  public static class LegacyWallpaper {
    [DllImport("user32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    static extern bool SystemParametersInfo(uint action, uint param, string value, uint flags);
    public static void Set(string file) {
      if (!SystemParametersInfo(20, 0, file, 3)) throw new Win32Exception(Marshal.GetLastWin32Error());
    }
  }
}
'@

function Set-DesktopWallpaper([string]$target, [string]$file, [bool]$span) {
  try {
    $type = [Type]::GetTypeFromCLSID([Guid]"C2CF3110-460E-4FC1-B9D0-8A1C0C3F12D7")
    $wallpaper = [WallFlowNative.IDesktopWallpaper][Activator]::CreateInstance($type)
    if ($target -eq "all") { $position = if ($span) { 5 } else { 4 }; $wallpaper.SetPosition($position); $wallpaper.SetWallpaper($null, $file); return }

    [uint32]$count = 0
    $wallpaper.GetMonitorDevicePathCount([ref]$count)
    if ($count -lt 1) { throw "No display was found." }
    $screens = @()
    for ([uint32]$index = 0; $index -lt $count; $index++) {
      [string]$id = ""
      [WallFlowNative.RECT]$rect = New-Object WallFlowNative.RECT
      $wallpaper.GetMonitorDevicePathAt($index, [ref]$id)
      $wallpaper.GetMonitorRECT($id, [ref]$rect)
      $screens += [PSCustomObject]@{ id = $id; left = $rect.left; top = $rect.top }
    }
    $ordered = @($screens | Sort-Object left, top)
    $monitor = if ($target -eq "right") { $ordered[$ordered.Count - 1] } else { $ordered[0] }
    $wallpaper.SetPosition(4)
    $wallpaper.SetWallpaper($monitor.id, $file)
  } catch [System.Runtime.InteropServices.COMException] {
    if ($target -ne "all") { throw "This Windows installation does not expose the multi-display wallpaper interface. Left/right monitor application is unavailable; use all screens or update Windows." }
    $desktop = "HKCU:\Control Panel\Desktop"
    Set-ItemProperty -Path $desktop -Name WallpaperStyle -Value $(if ($span) { "22" } else { "10" })
    Set-ItemProperty -Path $desktop -Name TileWallpaper -Value "0"
    [WallFlowNative.LegacyWallpaper]::Set($file)
  }
}

function Stop-WallFlowLive {
  Get-Process -Name "WallFlowLive" -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
}

function Start-LiveWallpaper([string]$file, $request) {
  if ([string]$request.target -ne "all") { throw "Dynamic desktop currently spans the Windows virtual desktop. Left/right live placement requires the unavailable multi-display Windows interface." }
  $renderer = Join-Path $script:BridgeDirectory "WallFlowLive-v3.exe"
  if (-not (Test-Path -LiteralPath $renderer)) { throw "WallFlow live renderer is missing. Reinstall the WallFlow Bridge." }
  Stop-WallFlowLive
  $camera = [Math]::Max(0, [Math]::Min(100, [int]$request.camera))
  $particles = [Math]::Max(0, [Math]::Min(90, [int]$request.particles))
  $mist = [Math]::Max(0, [Math]::Min(100, [int]$request.mist))
  $light = [Math]::Max(0, [Math]::Min(100, [int]$request.light))
  $spatial = [Math]::Max(0, [Math]::Min(100, [int]$request.spatial))
  $micro = [Math]::Max(0, [Math]::Min(100, [int]$request.micro))
  $microMode = if ([string]$request.microMode -in @("breeze", "hair", "fabric", "ambient")) { [string]$request.microMode } else { "ambient" }
  $scene = if ([string]$request.scene -in @("nature", "portrait", "water", "embers", "neon", "snow", "atmosphere", "off")) { [string]$request.scene } else { "atmosphere" }
  $profile = if ([string]$request.profile -in @("eco", "balanced", "smooth")) { [string]$request.profile } else { "balanced" }
  Start-Process -FilePath $renderer -ArgumentList @("--image", $file, "--camera", $camera, "--particles", $particles, "--mist", $mist, "--light", $light, "--spatial", $spatial, "--micro", $micro, "--micro-mode", $microMode, "--scene", $scene, "--profile", $profile) -WindowStyle Hidden
}

$stdin = [Console]::OpenStandardInput()
while ($true) {
  $header = Read-Exact $stdin 4
  if ($null -eq $header) { break }
  $length = [BitConverter]::ToInt32($header, 0)
  if ($length -lt 1 -or $length -gt 268435456) { Write-NativeMessage @{ ok = $false; error = "Invalid message size." }; break }
  $body = Read-Exact $stdin $length
  if ($null -eq $body) { break }
  try {
    $request = [Text.Encoding]::UTF8.GetString($body) | ConvertFrom-Json
    if (($request.action -ne "set-wallpaper" -and $request.action -ne "set-live-wallpaper") -or [string]::IsNullOrWhiteSpace($request.image)) { throw "Unsupported request." }
    [byte[]]$image = [Convert]::FromBase64String([string]$request.image)
    if ($image.Length -gt 180MB) { throw "The wallpaper image is too large." }
    $directory = Join-Path $env:LOCALAPPDATA "WallFlow"
    New-Item -ItemType Directory -Path $directory -Force | Out-Null
    $file = Join-Path $directory ("wallflow-" + [Guid]::NewGuid().ToString() + ".png")
    [IO.File]::WriteAllBytes($file, $image)
    if ($request.action -eq "set-live-wallpaper") {
      Start-LiveWallpaper $file $request
      Write-NativeMessage @{ ok = $true; target = "all"; live = $true }
    } else {
      Stop-WallFlowLive
      Set-DesktopWallpaper ([string]$request.target) $file ([bool]$request.span)
      Write-NativeMessage @{ ok = $true; target = $request.target }
    }
  } catch {
    Write-NativeMessage @{ ok = $false; error = $_.Exception.Message }
  }
}
