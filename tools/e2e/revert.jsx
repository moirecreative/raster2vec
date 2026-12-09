// Generating again after the source layer or image was reverted by hand, through tools/e2e/revert.ps1.
function revSetup(OUT){
  if (app.documents.length > 0) return 'Refusing to run: a document is already open';
  var doc = app.documents.add(DocumentColorSpace.RGB, 900, 1000);
  $.global.E2E_REV_DOC = doc;
  var pi = doc.placedItems.add();
  pi.file = new File(OUT + '/../r2v_fixture.png');
  pi.position = [150, 900];
  doc.selection = null; pi.selected = true;
  return String(pi.uuid) + '|' + pi.geometricBounds.join(',');
}
function revCommit(SVG, uuid, frame, srcAfter){
  var job = { module: 'spots', frame: frame, imageUuid: uuid, artUuids: [], settings: {}, inks: [], srcAfter: srcAfter, replace: true };
  var r = JSON.parse(r2v_placeSvg(SVG, JSON.stringify(job)));
  return r.ok ? 'placed on "' + _byUuid(app.activeDocument, r.uuid).layer.name + '"' : 'ERROR ' + r.msg;
}
function revState(uuid){
  var doc = app.activeDocument, parts = [], img = _byUuid(doc, uuid);
  for (var i = 0; i < doc.layers.length; i++){
    var l = doc.layers[i];
    parts.push(l.name + '[' + (l.visible ? 'shown' : 'hidden') + ',' + (l.locked ? 'locked' : 'open') + ',groups=' + l.groupItems.length + ']');
  }
  return 'image on "' + (img ? img.layer.name : 'GONE') + '"; ' + parts.join(' ');
}
function revShowSource(){
  var s = app.activeDocument.layers.getByName('R2V Source');
  s.locked = false; s.visible = true;
  return 'source layer shown and unlocked by hand';
}
function revSelect(uuid){
  var doc = app.activeDocument; doc.selection = null; _byUuid(doc, uuid).selected = true; return 'image selected';
}
function revMoveBack(uuid){
  var doc = app.activeDocument, img = _byUuid(doc, uuid), s = doc.layers.getByName('R2V Source');
  s.locked = false; s.visible = true;
  img.move(doc.layers.getByName('Layer 1'), ElementPlacement.PLACEATEND);
  s.visible = false; s.locked = true;
  return 'image moved back by hand, empty source layer left hidden and locked';
}
function revClose(){
  var d = $.global.E2E_REV_DOC; $.global.E2E_REV_DOC = null;
  try { if (d) d.close(SaveOptions.DONOTSAVECHANGES); } catch (_) {}
  return 'closed';
}
function revCommit2(SVG, uuid, frame, srcAfter, replace){
  var job = { module: 'spots', frame: frame, imageUuid: uuid, artUuids: [], settings: {}, inks: [], srcAfter: srcAfter, replace: replace };
  var r = JSON.parse(r2v_placeSvg(SVG, JSON.stringify(job)));
  return r.ok ? 'placed on "' + _byUuid(app.activeDocument, r.uuid).layer.name + '"' : 'ERROR ' + r.msg;
}
function revDeleteResult(){
  var doc = app.activeDocument, groups = doc.layers.getByName('Layer 1').groupItems;
  for (var i = groups.length - 1; i >= 0; i--) if (_resultNote(groups[i])) groups[i].remove();
  return 'result deleted';
}
function revSymbolsBegin(rowsPath, uuid, frame){
  var doc = app.activeDocument;
  var art = doc.layers.getByName('Layer 1').pathItems.ellipse(980, 20, 10, 10);
  var job = { module: 'spots', frame: frame, imageUuid: uuid, artUuids: [String(art.uuid)], settings: {}, inks: [], srcAfter: 'move', replace: true,
              symbolsPath: rowsPath, variants: [String(art.uuid)], stack: false };
  var r = JSON.parse(r2v_symbolsBegin(JSON.stringify(job)));
  return r.ok ? 'begun ' + r.total : 'ERROR ' + r.msg;
}
