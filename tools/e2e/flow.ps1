# Result lifecycle test in a real Illustrator. Refuses to run while a document is open.
param([string]$Out = "$env:TEMP\r2v_e2e")
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path "$PSScriptRoot\..\..").Path
New-Item -ItemType Directory -Force $Out | Out-Null
$OutF = (Resolve-Path $Out).Path -replace '\\', '/'
$svg = "$OutF/flow.svg"
[IO.File]::WriteAllText("$Out\flow.svg", '<?xml version="1.0" encoding="UTF-8"?><svg xmlns="http://www.w3.org/2000/svg" width="566" height="766" viewBox="0 0 566 766"><rect id="r2vframe" x="0" y="0" width="566" height="766" fill="none" stroke="none"/><g fill="#102040"><path d="M 10 100 L 500 100 L 500 110 L 10 110 Z"/><path d="M 10 300 L 500 300 L 500 310 L 10 310 Z"/></g></svg>')
$ai = New-Object -ComObject Illustrator.Application
$hostFile = ("$root\jsx\host.jsx") -replace '\\', '/'
$flowFile = ("$PSScriptRoot\flow.jsx") -replace '\\', '/'
$load = "`$.evalFile(new File('$hostFile')); `$.evalFile(new File('$flowFile'));"
$ai.DoJavaScript("$load flow('$OutF','$svg');")

foreach ($mode in 'leave', 'move') {
  $setup = $ai.DoJavaScript("$load undoSetup('$OutF');")
  if ($setup -like 'Refusing*') { throw $setup }
  $uuid, $frame = $setup -split '\|'
  try {
    $placed = $ai.DoJavaScript("$load undoCommit('$svg','$uuid',[$frame],'$mode');")
    Write-Host "undo ($mode): commit $placed; $($ai.DoJavaScript("$load undoState();"))"
    if ($mode -eq 'leave') {
      Write-Host "  reading image: $($ai.DoJavaScript("$load undoCapture('$uuid','$OutF');"))"
    }
    for ($i = 1; $i -le 3; $i++) {
      $ai.DoJavaScript('app.undo();') | Out-Null
      Write-Host "  after undo ${i}: $($ai.DoJavaScript("$load undoState();"))"
    }
  } finally { [void]$ai.DoJavaScript("$load undoClose();") }
}
