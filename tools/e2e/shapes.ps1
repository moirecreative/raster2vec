# Letters and shapes as the source, against a real Illustrator. Not shipped with the panel.
# Usage: pwsh tools/e2e/shapes.ps1 [-Out <folder>]
# Refuses to run while a document is open, and closes only the documents it creates.
param([string]$Out = "$env:TEMP\r2v_shapes")
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path "$PSScriptRoot\..\..").Path
$host_ = ("$root\jsx\host.jsx") -replace '\\', '/'
New-Item -ItemType Directory -Force $Out | Out-Null
$OutF = (Resolve-Path $Out).Path -replace '\\', '/'
$ai = New-Object -ComObject Illustrator.Application
$lib = Get-Content -Raw "$PSScriptRoot\shapes.jsx"
if ([int]$ai.DoJavaScript('app.documents.length') -gt 0) { throw "Close all documents in Illustrator first." }

function Run-Ai([string]$body) {
  $js = "`$.evalFile(new File('$host_'));`n$lib`nvar OUT='$OutF';`n(function(){ try{ $body }catch(e){ return JSON.stringify({ok:false,code:'E2E',msg:e.message+' line '+e.line}); } })();"
  $r = $ai.DoJavaScript($js)
  if ($null -eq $r) { return $null }
  return $r | ConvertFrom-Json
}

$cases = @(
  @{ name = 'text_live';     make = 'live';     expectKind = 'text' },
  @{ name = 'text_small';    make = 'small';    expectKind = 'text' },
  @{ name = 'text_outlined'; make = 'outlined'; expectKind = 'group' },
  @{ name = 'letters_many';  make = 'many';     expectKind = 'objects' },
  @{ name = 'shape_ring';    make = 'ring';     expectKind = 'shape' },
  @{ name = 'text_white';    make = 'white';    expectKind = 'text' },
  @{ name = 'text_cmyk';     make = 'cmyk';     expectKind = 'text' }
)
$results = @()
foreach ($c in $cases) {
  Write-Host "=== $($c.name)"
  try {
    $setup = Run-Ai "return shapesSetup('$($c.make)');"
    if (-not $setup.ok) { throw "setup: $($setup.msg)" }
    $info = Run-Ai "return r2v_analyzeSelection();"
    if (-not $info.ok) { throw "analyze: $($info.code) $($info.msg)" }
    if (-not $info.image.isShapes) { throw 'analyze did not see a shape source' }
    if ($info.image.label -notmatch $c.expectKind) { throw "label was '$($info.image.label)'" }
    $before = Run-Ai "return shapesState();"
    $png = "$OutF/$($c.name)_src.png"
    $ex = Run-Ai "return r2v_exportRaster('$($info.image.uuid)','$png',3200);"
    if (-not $ex.ok) { throw "export: $($ex.msg)" }
    $after = Run-Ai "return shapesState();"
    if ($before.items -ne $after.items -or $before.layers -ne $after.layers) { throw "reading changed the document: $($before.items)/$($after.items) items" }
    $inFile = "$Out\$($c.name)_in.json"
    $settings = @{ module = 'lines'; l_preset = 'outline'; l_outLines = 7; l_ink = @{ hex = '#000000' } }
    $input_ = @{ png = $png; frame = $info.image.bounds; settings = $settings; docColor = $info.doc.colorSpace; imageUuid = $info.image.uuid; out = "$OutF/$($c.name)"; srcAfter = 'move' }
    [IO.File]::WriteAllText($inFile, ($input_ | ConvertTo-Json -Depth 8 -Compress))
    $artFile = "$Out\$($c.name)_art.json"
    [IO.File]::WriteAllText($artFile, '[]')
    $gen = & node "$PSScriptRoot\engine.js" $inFile $artFile | ConvertFrom-Json
    Write-Host "    engine: paths=$($gen.paths) anchors=$($gen.anchors) $($gen.ms) ms $($gen.warnings) (source $($ex.method))"
    if ($gen.paths -lt 1) { throw 'no paths' }
    $d = Run-Ai "return r2v_placeSvg('$($gen.svg)',readText('$($gen.job)'));"
    if (-not $d.ok) { throw "place: $($d.code) $($d.msg)" }
    $check = Run-Ai "return shapesCheck('$($d.uuid)','$OutF/$($c.name).png');"
    if (-not $check.ok) { throw "check: $($check.msg)" }
    # Selecting the result must find its source again, and Restore must bring it back.
    $again = Run-Ai "return r2v_analyzeSelection();"
    if (-not $again.ok -or $again.mode -ne 'result' -or -not $again.image.isShapes) { throw "result lost its source: $($again.msg)" }
    $restored = Run-Ai "return r2v_restoreSource('$($d.uuid)');"
    if (-not $restored.restored) { throw 'source was not restored' }
    $final = Run-Ai "return shapesRestored();"
    if (-not $final.ok) { throw "after restore: $($final.msg)" }
    Write-Host "    ok: $($check.msg)"
    $results += [pscustomobject]@{ name = $c.name; ok = $true; detail = $check.msg }
  } catch {
    Write-Host "    FAILED: $_"
    $results += [pscustomobject]@{ name = $c.name; ok = $false; detail = "$_" }
  } finally {
    [void](Run-Ai "return shapesClose();")
  }
}
$results | Format-Table -AutoSize -Wrap
if ($results | Where-Object { -not $_.ok }) { exit 1 }
