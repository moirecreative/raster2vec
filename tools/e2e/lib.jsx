// e2e document setup and checks. Loaded after host.jsx for every COM call.
function readText(path){ var f = new File(path); f.encoding = 'UTF-8'; f.open('r'); var s = f.read(); f.close(); return s; }
function _ok2(ok, msg){ return JSON.stringify({ ok: ok, msg: msg }); }

function _path(layer, pts, closed, fill, stroke){
  var p = layer.pathItems.add();
  p.setEntirePath(pts);
  p.closed = !!closed;
  p.filled = !!fill; p.stroked = !!stroke;
  if (fill) p.fillColor = _makeColor(app.activeDocument, { hex: fill });
  if (stroke){ p.strokeColor = _makeColor(app.activeDocument, { hex: stroke }); p.strokeWidth = 1; }
  return p;
}
function _star(layer, cx, cy, r, fill){
  var pts = [];
  for (var i = 0; i < 10; i++){ var a = Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.42 : r; pts.push([cx + Math.cos(a) * q, cy + Math.sin(a) * q]); }
  return _path(layer, pts, true, fill);
}
function _hexagon(layer, cx, cy, r, fill){
  var pts = [];
  for (var i = 0; i < 6; i++){ var a = Math.PI / 2 + i * Math.PI / 3; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
  return _path(layer, pts, true, fill);
}
function _ring(layer, cx, cy, r, fill){
  var cp = layer.compoundPathItems.add();
  var o = cp.pathItems.ellipse(cy + r, cx - r, 2 * r, 2 * r);
  var inner = cp.pathItems.ellipse(cy + r * 0.5, cx - r * 0.5, r, r);
  o.fillColor = _makeColor(app.activeDocument, { hex: fill });
  inner.fillColor = o.fillColor;
  return cp;
}

function e2eChars(c){
  var src = c.settings.m_textMode === 'ramp' ? c.settings.m_chars : c.settings.m_text, seen = {}, out = [];
  for (var i = 0; i < src.length; i++){
    var ch = src.charAt(i);
    if (!/\s/.test(ch) && !seen[ch]){ seen[ch] = true; out.push(ch); }
  }
  return JSON.stringify(out);
}

function e2eSetup(c){
  var doc = app.documents.add(c.cmyk ? DocumentColorSpace.CMYK : DocumentColorSpace.RGB, 900, 1000);
  $.global.E2E_DOC = doc;
  var ly = doc.layers[0], sel = [];
  var pi = doc.placedItems.add();
  pi.file = new File(c.imageName ? OUT + '/../' + c.imageName : (c.image || (OUT + '/../r2v_fixture.png')));
  pi.position = [150, 900];
  if (c.imageWidth){ var k = c.imageWidth / pi.width * 100; pi.resize(k, k); pi.position = [150, 900]; }
  if (c.embed) pi.embed();
  var b = pi.geometricBounds || doc.pageItems[0].geometricBounds;
  sel.push(doc.rasterItems.length ? doc.rasterItems[0] : pi);
  var l = b[0], t = b[1], r = b[2], bo = b[3];
  switch (c.art){
    case 'star': sel.push(_star(ly, 60, 900, 20, '#5a55c8')); break;
    case 'hexagon': sel.push(_hexagon(ly, 60, 900, 12, '#000000')); break;
    case 'guides2':
    case 'guides3':
      var g = function(y, a){ var p = ly.pathItems.add(); var n = 5, pts = []; for (var i = 0; i < n; i++) pts.push([l - 40 + (r - l + 80) * i / (n - 1), y + (i % 2 ? a : -a)]); p.setEntirePath(pts);
        for (var j = 0; j < n; j++){ var d = (r - l + 80) / (n - 1) / 3, an = p.pathPoints[j].anchor; p.pathPoints[j].leftDirection = [an[0] - d, an[1]]; p.pathPoints[j].rightDirection = [an[0] + d, an[1]]; }
        p.filled = false; p.stroked = true; p.strokeWidth = 1; return p; };
      sel.push(g(t + 30, 30));
      if (c.art === 'guides3') sel.push(g((t + bo) / 2, 15));
      sel.push(g(bo - 30, 30));
      break;
    case 'blend':
      var a1 = ly.pathItems.add(); a1.setEntirePath([[l - 30, t + 20], [(l + r) / 2, t - 10], [r + 30, t + 20]]); a1.filled = false; a1.stroked = true;
      var a2 = ly.pathItems.add(); a2.setEntirePath([[l - 30, bo - 20], [(l + r) / 2, bo + 10], [r + 30, bo - 20]]); a2.filled = false; a2.stroked = true;
      doc.selection = null; a1.selected = true; a2.selected = true;
      app.executeMenuCommand('Path Blend Make');
      sel.push(doc.selection[0]);
      break;
    case 'ramp':
      for (var i = 0; i < 5; i++){
        var rr = 5 + i * 3.5, col = ['#f4d9c8', '#fde584', '#85a89e', '#2f55a8', '#3f5b2a'][i];
        if (i === 3) sel.push(_ring(ly, 30 + i * 40, 950, rr, col));
        else if (i === 4){ var grp = ly.groupItems.add(); var ee = grp.pathItems.ellipse(950 + rr, 30 + i * 40 - rr, 2 * rr, 2 * rr); ee.fillColor = _makeColor(doc, { hex: col }); var e2 = grp.pathItems.ellipse(950 + 3, 30 + i * 40 - 3, 6, 6); e2.fillColor = _makeColor(doc, { hex: '#ffffff' }); sel.push(grp); }
        else sel.push(_hexagon(ly, 30 + i * 40, 950, rr, col));
      }
      break;
    case 'pictures':
      for (var pc = 0; pc < 4; pc++){
        var small = doc.placedItems.add();
        small.file = new File(c.image || (OUT + '/../r2v_fixture.png'));
        var ks = 28 / small.width * 100;
        small.resize(ks, ks);
        small.position = [20 + pc * 40, 980];
        sel.push(small);
      }
      var gc = ly.pathItems.ellipse(980, 190, 30, 30);
      var grad = doc.gradients.add(); grad.type = GradientType.RADIAL;
      var gcol = new GradientColor(); gcol.gradient = grad;
      gc.fillColor = gcol;
      sel.push(gc);
      break;
    case 'cellgroup':
      var cg = ly.groupItems.add();
      for (var v = 0; v < 4; v++){ var r2 = 6 + v * 4; var q = cg.pathItems.ellipse(950 + r2, 60 - r2, 2 * r2, 2 * r2); q.fillColor = _makeColor(doc, { hex: ['#ffd0d0', '#ff9090', '#c04040', '#401010'][v] }); }
      sel.push(cg);
      break;
  }
  if (c.swatch){
    var sp = doc.spots.add(); sp.name = c.swatch; var col2 = new CMYKColor(); col2.cyan = 100; col2.magenta = 50; col2.yellow = 0; col2.black = 0; sp.color = col2; sp.colorType = ColorModel.SPOT;
  }
  doc.selection = null;
  for (var s = 0; s < sel.length; s++) sel[s].selected = true;
  return _ok2(true, 'selected ' + doc.selection.length);
}

function _count(item, out){
  out[item.typename] = (out[item.typename] || 0) + 1;
  if (item.typename === 'GroupItem') for (var i = 0; i < item.pageItems.length; i++) _count(item.pageItems[i], out);
}

function _firstPainted(item){
  if (item.typename === 'PathItem') return item;
  if (item.typename === 'CompoundPathItem') return item.pathItems[0];
  if (item.typename === 'GroupItem') for (var i = 0; i < item.pageItems.length; i++){ var p = _firstPainted(item.pageItems[i]); if (p) return p; }
  return null;
}

function e2eCheck(c, uuid, pngPath){
  var doc = app.activeDocument, g = _byUuid(doc, uuid), errs = [];
  if (!g) return _ok2(false, 'result not found');
  var note = _resultNote(g);
  if (!note) errs.push('no note');
  var counts = {}; _count(g, counts);
  var image = _byUuid(doc, note.imageUuid);
  if (!image) errs.push('image lost');
  if (c.srcAfter === 'move'){
    if (image.layer.name !== 'R2V Source') errs.push('image on layer ' + image.layer.name);
    if (image.layer.visible || !image.layer.locked) errs.push('source layer not hidden+locked');
  }
  var b = g.geometricBounds, f = note.settings ? null : null;
  var fr = image ? _itemBounds(image) : null;
  if (fr && c.expectInside !== false && (b[0] < fr[0] - 12 || b[2] > fr[2] + 12 || b[1] > fr[1] + 12 || b[3] < fr[3] - 12)) errs.push('outside image: ' + b + ' vs ' + fr);
  if (c.expectSymbols && !counts.SymbolItem) errs.push('expected symbols');
  if (c.expectNoSymbols && counts.SymbolItem) errs.push('unexpected symbols');
  if (c.expectCompound && !counts.CompoundPathItem) errs.push('expected compound paths');
  if (c.expectFill){
    var pp = _firstPainted(g), col = pp ? pp.fillColor : null;
    if (!col || col.typename !== c.expectFill) errs.push('fill is ' + (col ? col.typename : 'none') + ', wanted ' + c.expectFill);
    if (c.expectKOnly && col && !(col.cyan === 0 && col.magenta === 0 && col.yellow === 0 && col.black === 100)) errs.push('black not K-only: ' + [col.cyan, col.magenta, col.yellow, col.black]);
    if (c.swatch && col && col.spot && col.spot.name !== c.swatch) errs.push('spot is ' + col.spot.name);
  }
  // hide everything but the result, so the picture shows only the generated art
  doc.selection = null;
  var sc = (c.exportPx || 800) / Math.max(b[2] - b[0], b[1] - b[3]) * 100;
  var keep = [];
  for (var l = 0; l < doc.layers.length; l++) {
    var ly = doc.layers[l];
    for (var i = 0; i < ly.pageItems.length; i++){
      var it = ly.pageItems[i];
      if (it !== g && String(it.uuid) !== String(g.uuid)){ try { if (ly.visible && !ly.locked) { keep.push(it); it.hidden = true; } } catch (_) {} }
    }
  }
  doc.artboards[0].artboardRect = [b[0] - 10, b[1] + 10, b[2] + 10, b[3] - 10];
  var o = new ExportOptionsPNG24(); o.transparency = false; o.artBoardClipping = true; o.antiAliasing = true;
  o.horizontalScale = Math.min(sc, 776); o.verticalScale = Math.min(sc, 776);
  doc.exportFile(new File(pngPath), ExportType.PNG24, o);
  for (var k = 0; k < keep.length; k++) keep[k].hidden = false;
  var parts = [];
  for (var key in counts) if (counts.hasOwnProperty(key)) parts.push(key + '=' + counts[key]);
  return _ok2(errs.length === 0, parts.join(' ') + (errs.length ? ' ERRORS: ' + errs.join('; ') : ''));
}

function e2eClose(){
  var d = $.global.E2E_DOC;
  $.global.E2E_DOC = null;
  if (d){ try { d.close(SaveOptions.DONOTSAVECHANGES); } catch (_) {} }
  return _ok2(true, 'closed');
}
