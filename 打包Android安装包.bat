@echo off
chcp 65001 >nul
cd /d "%~dp0"
title 提瓦特英语手账 - 打包 Android APK

echo [1/3] 构建最新前端资源...
call npm.cmd run build
if errorlevel 1 (
  echo 前端构建失败，请检查上方报错信息。
  pause
  exit /b 1
)

echo.
echo [2/3] 同步前端资源到 Android 工程...
call npx.cmd cap sync android
if errorlevel 1 (
  echo Capacitor 同步失败，请检查上方报错信息。
  pause
  exit /b 1
)

echo.
echo [3/3] 正在编译 Debug APK（需要已安装 JDK 17+ 与 Android SDK）...
cd /d "%~dp0android"
call gradlew.bat assembleDebug
if errorlevel 1 (
  echo.
  echo 编译未成功：请确认已安装 JDK 17 和 Android Studio，
  echo 或直接用 Android Studio 打开 "%~dp0android" 目录，
  echo 点击菜单 Build -^> Build Bundle(s) / APK(s) -^> Build APK(s) 生成安装包。
  pause
  exit /b 1
)

echo.
echo 打包完成！APK 文件路径：
echo %~dp0android\app\build\outputs\apk\debug\app-debug.apk
explorer /select,"%~dp0android\app\build\outputs\apk\debug\app-debug.apk"
pause
