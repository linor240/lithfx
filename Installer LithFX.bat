@echo off
setlocal
title Installation de LithFX
echo.
echo  ==============================
echo     Installation de LithFX 2.10
echo  ==============================
echo.
set "SRC=%~dp0LithFX"
set "EXT=%APPDATA%\Adobe\CEP\extensions"
set "DEST=%EXT%\LithFX"
if not exist "%SRC%\CSXS\manifest.xml" (
  echo  ERREUR : le dossier "LithFX" doit etre a cote de ce fichier.
  echo  Pense a extraire tout le ZIP avant de lancer l installation.
  pause
  exit /b 1
)
echo  1/3  Autorisation des extensions (mode developpeur CEP)...
for %%v in (9 10 11 12 13 14) do reg add "HKCU\Software\Adobe\CSXS.%%v" /v PlayerDebugMode /t REG_SZ /d 1 /f >nul
echo  2/3  Suppression de l ancienne extension FlowKit (tes presets sont conserves)...
if exist "%EXT%\FlowKit" rmdir /s /q "%EXT%\FlowKit"
echo  3/3  Copie de LithFX dans %DEST%
if not exist "%DEST%" mkdir "%DEST%"
xcopy "%SRC%\*" "%DEST%\" /E /I /Y /Q >nul
echo.
echo  Termine !
echo.
echo  - Relance After Effects, puis : Fenetre ^> Extensions ^> LithFX
echo  - Mises a jour suivantes : relance ce fichier puis clique sur Recharger dans le panneau.
echo.
pause
