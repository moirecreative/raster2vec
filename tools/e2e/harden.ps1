# Edge cases in a real Illustrator. Refuses to run while a document is open.
param([string]$Out = "$env:TEMP\r2v_harden")
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path "$PSScriptRoot\..\..").Path
New-Item -ItemType Directory -Force $Out | Out-Null
$Dir = (Resolve-Path $Out).Path -replace '\\', '/'
& python "$PSScriptRoot\harden_files.py" $Out
$ai = New-Object -ComObject Illustrator.Application
$hostFile = "$root\jsx\host.jsx" -replace '\\', '/'
$file = "$PSScriptRoot\harden.jsx" -replace '\\', '/'
$ai.DoJavaScript("`$.evalFile(new File('$hostFile')); `$.evalFile(new File('$file')); harden('$Dir','$Dir/result.svg','$Dir/sym.txt');")
