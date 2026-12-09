@echo off
setlocal
set "EXT=%APPDATA%\Adobe\CEP\extensions\raster2vec"
if exist "%EXT%" (
  rmdir /S /Q "%EXT%"
  echo Removed "%EXT%"
) else (
  echo Not installed at "%EXT%"
)
echo Fully QUIT Illustrator (check tray + Task Manager), then reopen.
pause
endlocal
