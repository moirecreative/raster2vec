# Builds build\raster2vec.zxp, signed with a self-signed certificate made on first run.
# The certificate and its password stay in build\cert, which git ignores. Keep them: updates
# to the panel should be signed with the same certificate.
# To use a company certificate instead, set CERT and CERTPASS and run build\zxp.bat directly.
$ErrorActionPreference = 'Stop'
$here = $PSScriptRoot
$tool = "$here\tools\ZXPSignCmd.exe"
if (-not (Test-Path $tool)) { throw "Put Adobe's ZXPSignCmd.exe 4.1.3 or later in build\tools first (github.com/Adobe-CEP/CEP-Resources, ZXPSignCMD/4.1.3/x64)." }
New-Item -ItemType Directory -Force "$here\cert" | Out-Null
$cert = "$here\cert\raster2vec.p12"
$passFile = "$here\cert\password.txt"
if (-not (Test-Path $cert)) {
  $pass = -join ((48..57) + (65..90) + (97..122) | Get-Random -Count 24 | ForEach-Object { [char]$_ })
  & $tool -selfSignedCert XX None Raster2Vec Raster2Vec $pass $cert -validityDays 3650
  if ($LASTEXITCODE -ne 0) { throw 'Could not create the certificate.' }
  Set-Content -NoNewline -Path $passFile -Value $pass
  Write-Host 'Created a new self-signed certificate in build\cert.'
}
$env:ZXPSIGN = $tool
$env:CERT = $cert
$env:CERTPASS = (Get-Content -Raw $passFile)
& cmd /c "`"$here\zxp.bat`""
if ($LASTEXITCODE -ne 0) { throw 'Signing failed.' }
