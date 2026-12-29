@echo off
setlocal
echo 正在为当前 Windows 用户安装 WallFlow Bridge...
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0WallFlow-Bridge\install-bridge.ps1"
if errorlevel 1 (
  echo.
  echo 安装失败。请右键本文件，选择“以管理员身份运行”，或查看其他电脑安装说明.md。
) else (
  echo.
  echo 安装完成。请完全关闭并重新打开 Chrome，然后再点击“直接应用为壁纸”。
)
pause
