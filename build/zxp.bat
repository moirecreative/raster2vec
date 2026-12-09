@echo off
rem Packages and signs raster2vec.zxp. Not needed for development.
rem The easy way is build\build.ps1, which makes a self-signed certificate and calls this.
rem
rem   ZXPSIGN   path to ZXPSignCmd.exe (from github.com/Adobe-CEP/CEP-Resources, ZXPSignCMD folder)
rem   CERT      path to a .p12 certificate
rem   CERTPASS  the certificate's password
rem   TSA       timestamp server, http://timestamp.digicert.com by default. The timestamp keeps the
rem             signature valid after the certificate expires. Needs ZXPSignCmd 4.1.3 or later:
rem             4.1.103 crashes when timestamping. Set TSA=none to sign without one.
setlocal
if "%TSA%"=="" set "TSA=http://timestamp.digicert.com"
if "%ZXPSIGN%"=="" ( echo Set ZXPSIGN to the path of ZXPSignCmd.exe & exit /b 1 )
if "%CERT%"=="" ( echo Set CERT to the path of your .p12 certificate & exit /b 1 )
if "%CERTPASS%"=="" ( echo Set CERTPASS to the certificate password & exit /b 1 )

set "ROOT=%~dp0.."
set "STAGE=%~dp0stage"
set "OUT=%~dp0raster2vec.zxp"
if exist "%STAGE%" rmdir /S /Q "%STAGE%"
mkdir "%STAGE%"
for %%D in (assets css CSXS fonts icons js jsx) do xcopy /E /I /Y "%ROOT%\%%D" "%STAGE%\%%D" >nul
copy /Y "%ROOT%\index.html" "%STAGE%\index.html" >nul
copy /Y "%ROOT%\LICENSE" "%STAGE%\LICENSE" >nul

if exist "%OUT%" del "%OUT%"
if /I "%TSA%"=="none" (
  "%ZXPSIGN%" -sign "%STAGE%" "%OUT%" "%CERT%" "%CERTPASS%"
) else (
  "%ZXPSIGN%" -sign "%STAGE%" "%OUT%" "%CERT%" "%CERTPASS%" -tsa "%TSA%"
)
if not exist "%OUT%" ( echo Signing failed. & rmdir /S /Q "%STAGE%" & exit /b 1 )
"%ZXPSIGN%" -verify "%OUT%"
if errorlevel 1 ( echo The signed package did not verify. & rmdir /S /Q "%STAGE%" & exit /b 1 )
rmdir /S /Q "%STAGE%"
echo Built "%OUT%"
endlocal
