# More revert scenarios: the earlier result is gone or not replaced, and undoing part of a chunked symbol job.
param([string]$Out = "$env:TEMP\r2v_e2e", [string]$HostFile = '')
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path "$PSScriptRoot\..\..").Path
New-Item -ItemType Directory -Force $Out | Out-Null
$OutF = (Resolve-Path $Out).Path -replace '\\', '/'
$svg = "$OutF/flow.svg"
$rows = 1..1600 | ForEach-Object { "0 $(100 + ($_ % 40) * 8) $(200 + [math]::Floor($_ / 40) * 8) 0.5 0" }
[IO.File]::WriteAllText("$Out\revert_sym.txt", ($rows -join "`n"))
$ai = New-Object -ComObject Illustrator.Application
$hostFile = ($(if ($HostFile) { $HostFile } else { "$root\jsx\host.jsx" })) -replace '\\', '/'
$revFile = ("$PSScriptRoot\revert.jsx") -replace '\\', '/'
$load = "`$.evalFile(new File('$hostFile')); `$.evalFile(new File('$revFile'));"
function J([string]$code) { return $ai.DoJavaScript("$load $code") }
function Run-Case([string]$name, [scriptblock]$first, [scriptblock]$do, [bool]$replaceAgain) {
  Write-Host "=== $name"
  $setup = J "revSetup('$OutF');"
  if ($setup -like 'Refusing*') { throw $setup }
  $script:uuid, $script:frame = $setup -split '\|'
  try {
    Write-Host "  first: $(& $first)"
    Write-Host "  now:   $(J "revState('$script:uuid');")"
    Write-Host "  do:    $(& $do)"
    Write-Host "  now:   $(J "revState('$script:uuid');")"
    try { [void](J "revSelect('$script:uuid');") } catch { Write-Host "  (image can't be selected directly)" }
    $flag = if ($replaceAgain) { 'true' } else { 'false' }
    Write-Host "  again: $(J "revCommit2('$svg','$script:uuid',[$script:frame],'move',$flag);")"
    Write-Host "  now:   $(J "revState('$script:uuid');")"
  } finally { [void](J "revClose();") }
}
$svgFirst = { J "revCommit('$svg','$script:uuid',[$script:frame],'move');" }
$symFirst = {
  $b = J "revSymbolsBegin('$OutF/revert_sym.txt','$script:uuid',[$script:frame]);"
  $c1 = J "r2v_symbolsChunk(800);"; $c2 = J "r2v_symbolsChunk(800);"
  $e = J "r2v_symbolsEnd('{}');"
  "symbols in 4 runs: $b / $e"
}
Run-Case 'result deleted + source shown, generate' $svgFirst { [void](J "revDeleteResult();"); J "revShowSource();" } $true
Run-Case 'source shown, Replace off, generate' $svgFirst { J "revShowSource();" } $false
Run-Case 'undo once after symbol job, generate' $symFirst { [void]$ai.DoJavaScript('app.undo();'); 'undo x1' } $true
Run-Case 'undo twice after symbol job, generate' $symFirst { 1..2 | ForEach-Object { [void]$ai.DoJavaScript('app.undo();') }; 'undo x2' } $true
Run-Case 'undo 3x after symbol job, generate' $symFirst { 1..3 | ForEach-Object { [void]$ai.DoJavaScript('app.undo();') }; 'undo x3' } $true
