# Generating again after a revert, in a real Illustrator. Refuses to run while a document is open.
param([string]$Out = "$env:TEMP\r2v_e2e", [string]$HostFile = '')
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path "$PSScriptRoot\..\..").Path
New-Item -ItemType Directory -Force $Out | Out-Null
$OutF = (Resolve-Path $Out).Path -replace '\\', '/'
$svg = "$OutF/flow.svg"
[IO.File]::WriteAllText("$Out\flow.svg", '<?xml version="1.0" encoding="UTF-8"?><svg xmlns="http://www.w3.org/2000/svg" width="566" height="766" viewBox="0 0 566 766"><rect id="r2vframe" x="0" y="0" width="566" height="766" fill="none" stroke="none"/><g fill="#102040"><path d="M 10 100 L 500 100 L 500 110 L 10 110 Z"/></g></svg>')
$ai = New-Object -ComObject Illustrator.Application
$hostFile = ($(if ($HostFile) { $HostFile } else { "$root\jsx\host.jsx" })) -replace '\\', '/'
$revFile = ("$PSScriptRoot\revert.jsx") -replace '\\', '/'
$load = "`$.evalFile(new File('$hostFile')); `$.evalFile(new File('$revFile'));"
function J([string]$code) { return $ai.DoJavaScript("$load $code") }

$scenarios = @{
  'undo, then generate'                = { [void]$ai.DoJavaScript('app.undo();'); 'undo' }
  'show source layer, then generate'   = { J "revShowSource();" }
  'restore source, then generate'      = { $r = J "r2v_restoreSource(app.activeDocument.selection[0].uuid);"; "restore: $r" }
  'image moved back by hand, generate' = { J "revMoveBack('$script:uuid');" }
}
foreach ($name in $scenarios.Keys) {
  Write-Host "=== $name"
  $setup = J "revSetup('$OutF');"
  if ($setup -like 'Refusing*') { throw $setup }
  $script:uuid, $frame = $setup -split '\|'
  try {
    Write-Host "  first: $(J "revCommit('$svg','$uuid',[$frame],'move');")"
    Write-Host "  now:   $(J "revState('$uuid');")"
    Write-Host "  do:    $(& $scenarios[$name])"
    Write-Host "  now:   $(J "revState('$uuid');")"
    try { [void](J "revSelect('$uuid');") } catch { Write-Host "  (image can't be selected directly)" }
    Write-Host "  again: $(J "revCommit('$svg','$uuid',[$frame],'move');")"
    Write-Host "  now:   $(J "revState('$uuid');")"
  } finally { [void](J "revClose();") }
}
