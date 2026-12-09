# End-to-end test against a real Illustrator through COM. Not shipped with the panel.
# Usage: pwsh tools/e2e/run.ps1 [-Out <folder>] [-Only spots,lines]
# Refuses to run while a document is open, and closes only the documents it creates.
param([string]$Out = "$env:TEMP\r2v_e2e", [string[]]$Only = @(), [string]$CaseFile = "cases.json")
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path "$PSScriptRoot\..\..").Path
$host_ = ("$root\jsx\host.jsx") -replace '\\', '/'
New-Item -ItemType Directory -Force $Out | Out-Null
$OutF = (Resolve-Path $Out).Path -replace '\\', '/'
$ai = New-Object -ComObject Illustrator.Application
$lib = Get-Content -Raw "$PSScriptRoot\lib.jsx"

function Run-Ai([string]$body) {
  $js = "`$.evalFile(new File('$host_'));`n$lib`nvar OUT='$OutF';`n(function(){ try{ $body }catch(e){ return JSON.stringify({ok:false,code:'E2E',msg:e.message+' line '+e.line}); } })();"
  $r = $ai.DoJavaScript($js)
  if ($null -eq $r) { return $null }
  return $r | ConvertFrom-Json
}

$open = $ai.DoJavaScript('app.documents.length')
if ([int]$open -gt 0) { throw "Close all documents in Illustrator first ($open open)." }

$cases = Get-Content -Raw "$PSScriptRoot\$CaseFile" | ConvertFrom-Json
# Image paths in a case file may be relative to the repository root, like tests/fixtures/caravaggio.jpg.
foreach ($c in $cases) {
  if ($c.image -and -not [IO.Path]::IsPathRooted($c.image)) { $c.image = ("$root/$($c.image)") -replace '\\', '/' }
}
$results = @()
foreach ($c in $cases) {
  if ($Only.Count -and -not ($Only -contains $c.name)) { continue }
  Write-Host "=== $($c.name)"
  $t0 = Get-Date
  try {
    $setup = Run-Ai "return e2eSetup($($c | ConvertTo-Json -Depth 8 -Compress));"
    if (-not $setup.ok) { throw "setup: $($setup.msg)" }
    $info = Run-Ai "return r2v_analyzeSelection();"
    if (-not $info.ok) { throw "analyze: $($info.code) $($info.msg)" }
    $png = "$OutF/$($c.name)_src.png"
    $ex = Run-Ai "return r2v_exportRaster('$($info.image.uuid)','$png',1400);"
    if (-not $ex.ok) { throw "export: $($ex.msg)" }
    $uuids = ConvertTo-Json -Compress -InputObject @($info.art | ForEach-Object { $_.uuid })
    if ($info.art.Count -eq 0) { $uuids = '[]' }
    $module = $c.settings.module
    $art = Run-Ai "return r2v_readArt('$($uuids -replace "'", "\'")','{""module"":""$module""}');"
    if ($c.settings.m_src -eq 'text') {
      $art = Run-Ai "return r2v_textGlyphs(e2eChars($($c | ConvertTo-Json -Depth 8 -Compress)),'$($c.settings.m_font)');"
    }
    if (-not $art.ok) { throw "readArt: $($art.msg)" }
    $artFile = "$Out\$($c.name)_art.json"
    [IO.File]::WriteAllText($artFile, (ConvertTo-Json -Depth 12 -Compress -InputObject @($art.items)))
    $inFile = "$Out\$($c.name)_in.json"
    $input_ = @{ png = $png; frame = $info.image.bounds; settings = $c.settings; docColor = $info.doc.colorSpace; imageUuid = $info.image.uuid; out = "$OutF/$($c.name)"; srcAfter = $c.srcAfter; expand = $c.expand }
    [IO.File]::WriteAllText($inFile, ($input_ | ConvertTo-Json -Depth 8 -Compress))
    $gen = & node "$PSScriptRoot\engine.js" $inFile $artFile | ConvertFrom-Json
    Write-Host "    engine: paths=$($gen.paths) symbols=$($gen.symbols) anchors=$($gen.anchors) $($gen.ms) ms $($gen.warnings)"
    $t1 = Get-Date
    if ($gen.symbols -gt 0) {
      $d = Run-Ai "return r2v_symbolsAll(readText('$($gen.job)'));"
    } else {
      $d = Run-Ai "return r2v_placeSvg('$($gen.svg)',readText('$($gen.job)'));"
    }
    if (-not $d.ok) { throw "commit: $($d.code) $($d.msg)" }
    $ms = [int]((Get-Date) - $t1).TotalMilliseconds
    $check = Run-Ai "return e2eCheck($($c | ConvertTo-Json -Depth 8 -Compress),'$($d.uuid)','$OutF/$($c.name).png');"
    Write-Host "    commit: $ms ms, top items=$($d.count)  check: $($check.msg)"
    $results += [pscustomobject]@{ name = $c.name; ok = $check.ok; commitMs = $ms; detail = $check.msg }
  } catch {
    Write-Host "    FAILED: $_"
    $results += [pscustomobject]@{ name = $c.name; ok = $false; commitMs = 0; detail = "$_" }
  } finally {
    [void](Run-Ai "return e2eClose();")
  }
}
$results | Format-Table -AutoSize -Wrap
if ($results | Where-Object { -not $_.ok }) { exit 1 }
