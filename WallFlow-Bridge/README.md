# WallFlow Windows bridge

This is an on-demand Native Messaging host for WallFlow. It does not install a service or stay running: Chrome starts PowerShell only when the user clicks **Directly apply as wallpaper**.

It accepts commands only from the WallFlow extension ID `mpfjecaapmjpdmgcicodpbpbgefkfjne` and uses Windows' `IDesktopWallpaper` interface to apply a rendered PNG to all displays, or the leftmost/rightmost physical display.

Run `install-bridge.ps1` once from PowerShell. It copies two small files to `%LOCALAPPDATA%\WallFlowBridge` and writes one current-user Chrome Native Messaging registration under `HKCU`.
