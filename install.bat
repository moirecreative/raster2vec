@echo off
setlocal
rem Works whether this .bat sits beside the raster2vec folder or inside it.
set "SRC=%~dp0raster2vec"
if not exist "%SRC%\index.html" set "SRC=%~dp0"
set "EXT=%APPDATA%\Adobe\CEP\extensions\raster2vec"
if not exist "%EXT%" mkdir "%EXT%"
rem js and jsx hold only our own files: clear them, so files removed from the project don't linger.
if exist "%EXT%\js" rmdir /S /Q "%EXT%\js" >nul
if exist "%EXT%\jsx" rmdir /S /Q "%EXT%\jsx" >nul
xcopy /E /I /Y "%SRC%\assets" "%EXT%\assets" >nul
xcopy /E /I /Y "%SRC%\css" "%EXT%\css" >nul
xcopy /E /I /Y "%SRC%\fonts" "%EXT%\fonts" >nul
xcopy /E /I /Y "%SRC%\CSXS" "%EXT%\CSXS" >nul
xcopy /E /I /Y "%SRC%\js" "%EXT%\js" >nul
xcopy /E /I /Y "%SRC%\jsx" "%EXT%\jsx" >nul
if exist "%SRC%\icons" xcopy /E /I /Y "%SRC%\icons" "%EXT%\icons" >nul
copy /Y "%SRC%\index.html" "%EXT%\index.html" >nul
copy /Y "%SRC%\LICENSE" "%EXT%\LICENSE" >nul
copy /Y "%SRC%\.debug" "%EXT%\.debug" >nul
if exist "%EXT%\ref" rmdir /S /Q "%EXT%\ref" >nul
if exist "%EXT%\tools" rmdir /S /Q "%EXT%\tools" >nul
if exist "%EXT%\tests" rmdir /S /Q "%EXT%\tests" >nul
if exist "%EXT%\build" rmdir /S /Q "%EXT%\build" >nul
del /Q "%EXT%\plan.md" >nul 2>&1
del /Q "%EXT%\package.json" >nul 2>&1
del /Q "%EXT%\package-lock.json" >nul 2>&1
rem Illustrator 28.5 uses CSXS.11 (CEP 11.5.3); 12 is set harmlessly for newer 29.5+ hosts.
for %%V in (9 10 11 12) do (
  reg add "HKCU\Software\Adobe\CSXS.%%V" /v PlayerDebugMode /t REG_SZ /d 1 /f >nul
  reg add "HKCU\Software\Adobe\CSXS.%%V" /v WaitForDebugger /t REG_SZ /d 0 /f >nul
)
echo Installed to "%EXT%"
echo Fully QUIT Illustrator (check tray + Task Manager), then reopen.
echo Panel: Window ^> Extensions ^> Raster2Vec
echo If you don't see it, check "Extensions (Legacy)" or the Extensions menu overflow.
echo Debug (dev): open http://localhost:8088 in Chrome while the panel is open.
pause
endlocal
