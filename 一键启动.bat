@echo off
chcp 65001 >nul
cd /d "%~dp0"
title 提瓦特英语手账 - 本地服务

echo 正在启动【提瓦特英语手账】...
echo 启动成功后会自动打开浏览器，关闭此黑色窗口即可停止运行。
echo.
echo 如需在手机端访问，请确保手机和电脑连接同一 Wi-Fi，
echo 然后在手机浏览器输入下方显示的 Network 地址。
echo.

if not exist "node_modules" (
  echo 首次运行，正在安装依赖，请稍候...
  call npm.cmd install
)

start "" cmd /c "timeout /t 2 >nul & start http://localhost:5173"
call npm.cmd run dev
pause
