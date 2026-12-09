// Helpers for shapes.ps1. Only ever closes the document it made.
function readText(path){ var f = new File(path); f.encoding = 'UTF-8'; f.open('r'); var s = f.read(); f.close(); return s; }

function _black(doc){
  if (doc.documentColorSpace === DocumentColorSpace.CMYK){ var k = new CMYKColor(); k.black = 100; return k; }
  var c = new RGBColor(); c.red = c.green = c.blue = 0; return c;
}

function _text(doc, content, size, x, y, colour){
  var t = doc.layers[0].textFrames.add();
  t.contents = content;
  t.textRange.characterAttributes.size = size;
  t.textRange.characterAttributes.textFont = app.textFonts.getByName('Arial-BoldMT');
  t.textRange.characterAttributes.fillColor = colour || _black(doc);
  t.position = [x, y];
  return t;
}

function shapesSetup(make){
  var doc = app.documents.add(make === 'cmyk' ? DocumentColorSpace.CMYK : DocumentColorSpace.RGB, 1000, 600);
  $.global.E2E_DOC = doc;
  var text = 'moiré', sel = [];
  if (make === 'live' || make === 'cmyk') sel.push(_text(doc, text, 180, 60, 450));
  else if (make === 'small') sel.push(_text(doc, text, 24, 60, 450));
  else if (make === 'white'){
    var w = doc.documentColorSpace === DocumentColorSpace.CMYK ? new CMYKColor() : new RGBColor();
    w.red = w.green = w.blue = 255;
    sel.push(_text(doc, text, 180, 60, 450, w));
  } else if (make === 'outlined'){
    sel.push(_text(doc, text, 180, 60, 450).createOutline());
  } else if (make === 'many'){
    var g = _text(doc, text, 180, 60, 450).createOutline();
    // separate letters, as they are after ungrouping outlined text
    while (g.pageItems.length){ var it = g.pageItems[0]; it.move(doc.layers[0], ElementPlacement.PLACEATBEGINNING); sel.push(it); }
  } else if (make === 'ring'){
    var ring = doc.layers[0].pathItems.ellipse(500, 200, 400, 400);
    ring.stroked = false; ring.filled = true; ring.fillColor = _black(doc);
    sel.push(ring);
  }
  doc.selection = null;
  for (var i = 0; i < sel.length; i++) sel[i].selected = true;
  doc.activeLayer = doc.layers[0];
  return JSON.stringify({ ok: true, count: sel.length });
}

function shapesState(){
  var d = app.activeDocument;
  return JSON.stringify({ ok: true, items: d.pageItems.length, layers: d.layers.length, saved: d.saved, selected: d.selection.length });
}

function shapesCheck(uuid, png){
  var d = app.activeDocument, g = d.getPageItemFromUuid(uuid);
  if (!g) return JSON.stringify({ ok: false, msg: 'result not found' });
  var compounds = 0;
  (function walk(group){
    compounds += group.compoundPathItems.length;
    for (var w = 0; w < group.groupItems.length; w++) walk(group.groupItems[w]);
  })(g);
  if (compounds < 1) return JSON.stringify({ ok: false, msg: 'no compound paths in the result' });
  var src = null;
  try{ src = d.layers.getByName('R2V Source'); }catch(_){}
  if (!src || src.visible || !src.locked) return JSON.stringify({ ok: false, msg: 'source was not hidden on R2V Source' });
  if (src.pageItems.length !== 1) return JSON.stringify({ ok: false, msg: 'R2V Source holds ' + src.pageItems.length + ' items, expected one' });
  d.selection = null;
  var o = new ExportOptionsPNG24();
  o.artBoardClipping = true; o.transparency = false; o.horizontalScale = 200; o.verticalScale = 200;
  d.exportFile(new File(png), ExportType.PNG24, o);
  g.selected = true;
  return JSON.stringify({ ok: true, msg: compounds + ' compound paths, source hidden as ' + src.pageItems[0].typename });
}

function shapesRestored(){
  var d = app.activeDocument, src = null;
  try{ src = d.layers.getByName('R2V Source'); }catch(_){}
  if (src) return JSON.stringify({ ok: false, msg: 'the source layer is still there' });
  var kinds = [];
  for (var i = 0; i < d.pageItems.length; i++) if (d.pageItems[i].parent.typename === 'Layer') kinds.push(d.pageItems[i].typename);
  return JSON.stringify({ ok: true, msg: kinds.join(',') });
}

function shapesClose(){
  var d = $.global.E2E_DOC;
  $.global.E2E_DOC = null;
  if (d) d.close(SaveOptions.DONOTSAVECHANGES);
  return JSON.stringify({ ok: true });
}
