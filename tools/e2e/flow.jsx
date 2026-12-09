// Result lifecycle test, run through tools/e2e/flow.ps1.
// Uses only documents it creates. Refuses to start if another document is open.
function flow(OUT, SVG){
  var log = [], doc = null, doc2 = null;
  function check(name, ok, extra){ log.push((ok ? 'ok   ' : 'FAIL ') + name + (extra ? ' : ' + extra : '')); }
  if (app.documents.length > 0) return 'Refusing to run: a document is already open';
  var saved = new File(OUT + '/flow_saved.ai');
  try{
    doc = app.documents.add(DocumentColorSpace.RGB, 900, 1000);
    var pi = doc.placedItems.add();
    pi.file = new File(OUT + '/../r2v_fixture.png');
    pi.position = [150, 900];
    var guideA = doc.layers[0].pathItems.add(); guideA.setEntirePath([[100, 950], [700, 950]]);
    doc.selection = null; pi.selected = true; guideA.selected = true;

    var a = JSON.parse(r2v_analyzeSelection());
    check('analyze finds image + 1 art, either selection order', a.ok && a.image.kind === 'PlacedItem' && a.art.length === 1);
    var imgUuid = a.image.uuid, frame = a.image.bounds;
    var cpx = doc.layers[0].compoundPathItems.add(); cpx.pathItems.rectangle(40, 40, 5, 5);
    var realGroup = doc.layers[0].groupItems.add(); realGroup.pathItems.rectangle(60, 60, 5, 5);
    check('lookup gives the real item', _byUuid(doc, imgUuid).typename === 'PlacedItem' && _byUuid(doc, cpx.uuid).typename === 'CompoundPathItem' && _byUuid(doc, realGroup.uuid).pageItems.length === 1);
    cpx.remove(); realGroup.remove();
    doc.selection = null; pi.selected = true; guideA.selected = true;
    var underArt = doc.layers[0].pathItems.rectangle(880, 160, 40, 40);
    underArt.fillColor = _makeColor(doc, { hex: '#ff0000' });
    underArt.move(doc.layers[0], ElementPlacement.PLACEATEND);
    var docsBefore = app.documents.length, layersBefore = doc.layers.length;
    var cap = JSON.parse(r2v_exportRaster(imgUuid, OUT + '/flow_capture.png', 600));
    check('reads the image without another document', cap.ok && cap.method === 'capture' && app.documents.length === docsBefore && doc.layers.length === layersBefore, cap.method + ' ' + cap.msg + ' ' + cap.captureError);
    check('selection survives reading the image', doc.selection.length === 2);
    underArt.remove();
    doc.selection = null; pi.selected = true; guideA.selected = true;

    var job = { module: 'lines', frame: frame, imageUuid: imgUuid, artUuids: [a.art[0].uuid], settings: { module: 'lines', l_res: 3 }, inks: [], srcAfter: 'move', replace: true };
    var p = JSON.parse(r2v_placeSvg(SVG, JSON.stringify(job)));
    check('place svg', p.ok, p.msg);
    var g = _byUuid(doc, p.uuid);
    check('result is selected', doc.selection.length === 1 && String(doc.selection[0].uuid) === p.uuid);
    check('result sits where the image was', g.layer.name === 'Layer 1');
    var src = doc.layers.getByName('R2V Source');
    check('image moved, layer hidden and locked', _byUuid(doc, imgUuid).layer.name === 'R2V Source' && !src.visible && src.locked);
    var gb = g.geometricBounds;
    check('art lands at its place on the image', Math.abs(gb[0] - (frame[0] + 10)) < 0.01 && Math.abs(gb[1] - (frame[1] - 100)) < 0.01, gb + ' vs ' + frame);

    var r = JSON.parse(r2v_analyzeSelection());
    check('result mode', r.ok && r.mode === 'result' && r.resultUuid === p.uuid && r.settings.l_res === 3, r.msg);
    check('result reports hidden image', r.image && r.image.uuid === imgUuid && r.srcState && r.srcState.mode === 'move');
    check('result keeps surviving art', r.art.length === 1);

    var ex = JSON.parse(r2v_exportRaster(imgUuid, OUT + '/flow_hidden.png', 800));
    check('hidden locked image still exports', ex.ok && new File(OUT + '/flow_hidden.png').exists, ex.msg);
    check('export restores the active document', app.activeDocument === doc);
    check('source stays hidden and locked after export', !src.visible && src.locked);

    job.replaceUuid = p.uuid; job.settings.l_res = 5;
    var p2 = JSON.parse(r2v_placeSvg(SVG, JSON.stringify(job)));
    check('regenerate replaces in place', p2.ok && !_byUuid(doc, p.uuid) && doc.layers.getByName('Layer 1').groupItems.length === 1, p2.msg);
    var r2 = JSON.parse(r2v_analyzeSelection());
    check('source state survives regenerate', r2.srcState && r2.srcState.mode === 'move' && r2.settings.l_res === 5);

    doc.selection = null; _byUuid(doc, p2.uuid).selected = true;
    var rs = JSON.parse(r2v_restoreSource(p2.uuid));
    var imgBack = _byUuid(doc, imgUuid);
    check('restore source', rs.ok && rs.restored && imgBack.layer.name === 'Layer 1', rs.msg);
    var hasSrc = false; try{ doc.layers.getByName('R2V Source'); hasSrc = true; }catch(_){}
    check('empty source layer removed', !hasSrc);

    // does the link from result to image survive save and reopen?
    var srcOpts = new IllustratorSaveOptions();
    doc.saveAs(saved, srcOpts);
    doc.close(SaveOptions.DONOTSAVECHANGES); doc = null;
    doc2 = app.open(saved);
    var found = null, groups = doc2.layers.getByName('Layer 1').groupItems;
    for (var gi = 0; gi < groups.length; gi++) if (_resultNote(groups[gi])) found = groups[gi];
    check('note survives save', !!found);
    if (found){
      doc2.selection = null; found.selected = true;
      var reopened = JSON.parse(r2v_analyzeSelection());
      check('image link survives save and reopen', reopened.ok && reopened.mode === 'result' && reopened.image && reopened.image.kind === 'PlacedItem', (reopened.msg || '') + ' uuid now ' + (reopened.image && reopened.image.uuid) + ' was ' + imgUuid);
      check('shape link survives save and reopen', reopened.art && reopened.art.length === 1);
      var rx = JSON.parse(r2v_exportRaster(reopened.image.uuid, OUT + '/flow_reopen.png', 400));
      check('image exports after reopen', rx.ok, rx.msg);
    }
  }catch(e){
    log.push('ERROR ' + e.message + ' line ' + e.line);
  }
  try{ if (doc) doc.close(SaveOptions.DONOTSAVECHANGES); }catch(_){}
  try{ if (doc2) doc2.close(SaveOptions.DONOTSAVECHANGES); }catch(_){}
  try{ if (saved.exists) saved.remove(); }catch(_){}
  return log.join('\n');
}

// Undo needs separate script runs, as the panel makes: a run's edits join the undo
// history only when it ends.
function undoSetup(OUT){
  if (app.documents.length > 0) return 'Refusing to run: a document is already open';
  var doc = app.documents.add(DocumentColorSpace.RGB, 900, 1000);
  $.global.E2E_UNDO_DOC = doc;
  var pi = doc.placedItems.add();
  pi.file = new File(OUT + '/../r2v_fixture.png');
  pi.position = [150, 900];
  doc.selection = null; pi.selected = true;
  return String(pi.uuid) + '|' + pi.geometricBounds.join(',');
}
function undoCommit(SVG, uuid, frame, srcAfter){
  var job = { module: 'spots', frame: frame, imageUuid: uuid, artUuids: [], settings: {}, inks: [], srcAfter: srcAfter, replace: false };
  var u = JSON.parse(r2v_placeSvg(SVG, JSON.stringify(job)));
  return u.ok ? 'placed' : u.msg;
}
function undoCapture(uuid, OUT){
  var r = JSON.parse(r2v_exportRaster(uuid, OUT + '/flow_undo.png', 400));
  return (r.ok ? r.method : r.msg) + ', document changed: ' + !app.activeDocument.saved;
}
function undoState(){
  var doc = app.activeDocument, groups = 0;
  for (var i = 0; i < doc.layers.length; i++) groups += doc.layers[i].groupItems.length;
  return groups + ' result groups, ' + doc.layers.length + ' layers';
}
function undoClose(){
  var d = $.global.E2E_UNDO_DOC;
  $.global.E2E_UNDO_DOC = null;
  try { if (d) d.close(SaveOptions.DONOTSAVECHANGES); } catch (_) {}
  return 'closed';
}
