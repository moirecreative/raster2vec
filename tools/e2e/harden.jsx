// Edge cases against a real Illustrator. Run through tools/e2e/harden.ps1.
// Uses only documents it creates, and refuses to start if another document is open.
function harden(DIR, SVG, SYM){
  var log = [];
  function check(name, ok, extra){ log.push((ok ? 'ok   ' : 'FAIL ') + name + (extra !== undefined && extra !== '' ? ' : ' + extra : '')); }
  function info(name, extra){ log.push('info ' + name + ' : ' + extra); }
  function J(s){ return JSON.parse(s); }
  function ms(fn){ var t = new Date().getTime(); var r = fn(); return [new Date().getTime() - t, r]; }
  function pngSize(path){
    var f = new File(path); f.encoding = 'BINARY'; f.open('r'); f.seek(16); var s = f.read(8); f.close();
    function n(i){ return (s.charCodeAt(i) << 24) + (s.charCodeAt(i + 1) << 16) + (s.charCodeAt(i + 2) << 8) + s.charCodeAt(i + 3); }
    return n(0) + 'x' + n(4);
  }
  if (app.documents.length > 0) return 'Refusing to run: a document is already open';
  app.userInteractionLevel = UserInteractionLevel.DONTDISPLAYALERTS;
  function withDoc(name, cmyk, fn){
    var d = app.documents.add(cmyk ? DocumentColorSpace.CMYK : DocumentColorSpace.RGB, 900, 1000);
    try { fn(d); }
    catch (e) { log.push('FAIL ' + name + ' threw: ' + e.message + ' line ' + e.line); }
    try { d.close(SaveOptions.DONOTSAVECHANGES); } catch (_) {}
  }
  function place(d, file, x, y, width){
    var pi = d.placedItems.add();
    pi.file = new File(DIR + '/' + file);
    if (width){ var k = width / pi.width * 100; pi.resize(k, k); }
    pi.position = [x === undefined ? 150 : x, y === undefined ? 900 : y];
    return pi;
  }
  function select(d, items){ d.selection = null; for (var i = 0; i < items.length; i++) items[i].selected = true; }
  function reads(name, d, pi, px){
    select(d, [pi]);
    var a = J(r2v_analyzeSelection());
    if (!a.ok){ check(name + ' analyze', false, a.msg); return null; }
    var out = DIR + '/out_' + name + '.png';
    var e = ms(function(){ return J(r2v_exportRaster(a.image.uuid, out, px || 800)); });
    check(name + ' reads', e[1].ok && new File(out).exists, (e[1].method || e[1].msg) + ', ' + e[0] + ' ms, ' + (e[1].ok ? pngSize(out) : ''));
    return a;
  }
  function job(a, extra){
    var j = { module: 'spots', frame: a.image.bounds, imageUuid: a.image.uuid, artUuids: [], settings: {}, inks: [], srcAfter: 'leave', replace: false };
    for (var k in (extra || {})) j[k] = extra[k];
    return j;
  }
  function commit(a, extra){ return J(r2v_placeSvg(SVG, JSON.stringify(job(a, extra)))); }

  withDoc('tiny', false, function(d){ var p = place(d, 'tiny.png'); reads('1x1 px', d, p); });
  withDoc('big', false, function(d){
    var r = ms(function(){ return place(d, 'big.jpg', 150, 900, 500); });
    info('8000 px place', r[0] + ' ms');
    var a = reads('8000 px', d, r[1], 1100);
    if (a) check('8000 px can be read directly', a.image.file !== null);
  });
  withDoc('off artboard', false, function(d){
    var p = place(d, 'face.png', -700, 1500, 400);
    var a = reads('off artboard', d, p);
    var r = commit(a);
    var g = _byUuid(d, r.uuid);
    check('off artboard result lands on the image', r.ok && Math.abs(g.geometricBounds[0] - (a.image.bounds[0] + 10)) < 0.1);
  });
  withDoc('grey', false, function(d){ reads('grayscale', d, place(d, 'grey.png', 150, 900, 300)); });
  withDoc('tiff', false, function(d){
    var p = place(d, 'face.tif', 150, 900, 300); var a = reads('TIFF', d, p);
    if (a) check('TIFF is not read directly', !/\.(jpe?g|png)$/i.test(a.image.file || ''));
  });
  withDoc('psd', false, function(d){ reads('PSD', d, place(d, 'face.psd', 150, 900, 300)); });
  withDoc('embedded', false, function(d){
    var p = place(d, 'face.png', 150, 900, 300); p.embed();
    reads('embedded', d, d.rasterItems[0]);
  });
  withDoc('clipped', false, function(d){
    var p = place(d, 'face.png', 150, 900, 400);
    var grp = d.layers[0].groupItems.add();
    p.move(grp, ElementPlacement.PLACEATBEGINNING);
    var m = grp.pathItems.rectangle(800, 200, 100, 100);
    m.move(grp, ElementPlacement.PLACEATBEGINNING);
    grp.clipped = true;
    var a = reads('clip group', d, grp);
    if (a) check('clip group reports the visible part', Math.abs(a.image.bounds[2] - a.image.bounds[0] - 100) < 0.5, a.image.bounds);
    if (a){ var r = commit(a); check('clip group result placed', r.ok, r.msg); }
  });
  withDoc('rotated', false, function(d){
    var p = place(d, 'face.png', 150, 900, 300); p.rotate(30);
    var a = reads('rotated 30', d, p);
    if (a) check('rotation is noticed', Math.abs(a.image.matrix[1]) > 0.01);
    if (a){ var r = commit(a); check('rotated result placed', r.ok, r.msg); }
  });
  withDoc('flipped', false, function(d){
    var p = place(d, 'face.png', 150, 900, 300); p.resize(-100, 100);
    var a = reads('flipped', d, p);
    if (a) info('flipped matrix', a.image.matrix);
  });
  withDoc('ruler', false, function(d){
    d.rulerOrigin = [123, 321];
    var p = place(d, 'face.png', 150, 900, 300);
    var a = reads('ruler origin moved', d, p);
    var r = commit(a);
    var gb = _byUuid(d, r.uuid).geometricBounds;
    check('ruler origin: result lands on the image', r.ok && Math.abs(gb[0] - (a.image.bounds[0] + 10)) < 0.1 && Math.abs(gb[1] - (a.image.bounds[1] - 100)) < 0.1, gb + ' vs ' + a.image.bounds);
  });
  withDoc('locked', false, function(d){
    var p = place(d, 'face.png', 150, 900, 300);
    var a = reads('locked layer', d, p);
    d.layers[0].locked = true;
    var r = commit(a);
    check('locked layer gets a clear message', !r.ok && r.code === 'LOCKED', r.msg);
    d.layers[0].locked = false; d.layers[0].visible = false;
    r = commit(a);
    check('hidden layer gets a clear message', !r.ok && r.code === 'LOCKED', r.msg);
    d.layers[0].visible = true;
  });
  withDoc('missing', false, function(d){
    var copy = new File(DIR + '/face.png'), temp = DIR + '/gone.png';
    copy.copy(temp);
    var p = place(d, 'gone.png', 150, 900, 300);
    new File(temp).remove();
    select(d, [p]);
    var a = J(r2v_analyzeSelection());
    check('missing link still analyses', a.ok, a.msg);
    if (a.ok) check('missing link has no direct file', a.image.file === null, a.warnings);
    var e = J(r2v_exportRaster(a.image.uuid, DIR + '/out_missing.png', 400));
    info('missing link export', e.ok ? e.method : e.msg);
  });

  // inks
  withDoc('spot rgb', false, function(d){
    var sp = d.spots.add(); sp.name = 'Test Spot'; var c = new CMYKColor(); c.cyan = 100; c.magenta = 40; c.yellow = 0; c.black = 0; sp.color = c; sp.colorType = ColorModel.SPOT;
    var sw = d.swatches.add(); sw.name = 'Test Spot Swatch'; var scol = new SpotColor(); scol.spot = sp; scol.tint = 100; sw.color = scol;
    var list = J(r2v_listSwatches());
    var found = false; for (var i = 0; i < list.swatches.length; i++) if (list.swatches[i].kind === 'spot') found = true;
    check('spot swatch listed in an RGB document', found);
    var a = reads('spot in RGB', d, place(d, 'face.png', 150, 900, 300));
    var name = list.swatches[list.swatches.length - 1].name;
    var svg2 = DIR + '/ink.svg';
    var r = J(r2v_placeSvg(svg2, JSON.stringify(job(a, { inks: [{ hex: '#0080ff', swatch: 'Test Spot' }] }))));
    var g = _byUuid(d, r.uuid), col = _firstPath(g);
    check('spot ink applied in an RGB document', r.ok && col && col.fillColor.typename === 'SpotColor', r.msg || (col && col.fillColor.typename));
  });
  withDoc('global cmyk', true, function(d){
    var sp = d.spots.add(); sp.name = 'Test Global'; var c = new CMYKColor(); c.cyan = 10; c.magenta = 80; c.yellow = 40; c.black = 0; sp.color = c; sp.colorType = ColorModel.PROCESS;
    var a = reads('global in CMYK', d, place(d, 'face.png', 150, 900, 300));
    var r = J(r2v_placeSvg(DIR + '/ink.svg', JSON.stringify(job(a, { inks: [{ hex: '#d04060', swatch: 'Test Global' }] }))));
    var g = _byUuid(d, r.uuid), p = _firstPath(g);
    check('global ink applied in CMYK', r.ok && p && p.fillColor.typename === 'SpotColor', r.msg || (p && p.fillColor.typename));
  });
  withDoc('multiply', true, function(d){
    var a = reads('multiply', d, place(d, 'face.png', 150, 900, 300));
    var r = J(r2v_placeSvg(DIR + '/ink.svg', JSON.stringify(job(a, { inks: [{ hex: '#00aeef', cmyk: [100, 0, 0, 0], multiply: true }] }))));
    var g = _byUuid(d, r.uuid), ok = false;
    for (var i = 0; i < g.groupItems.length; i++) if (g.groupItems[i].blendingMode === BlendModes.MULTIPLY) ok = true;
    var p = _firstPath(g);
    check('process ink is exact and multiplies', r.ok && ok && p.fillColor.cyan === 100 && p.fillColor.black === 0, r.msg);
  });

  // art as shapes
  withDoc('art kinds', false, function(d){
    var ly = d.layers[0];
    var pth = ly.pathItems.ellipse(980, 20, 30, 30);
    var sym = d.symbols.add(pth);
    var si = ly.symbolItems.add(sym); si.position = [100, 980];
    var r0 = J(r2v_readArt(JSON.stringify([String(si.uuid)]), '{"module":"spots"}'));
    check('symbol instance reads as a shape', r0.ok && r0.items[0].paths.length > 0, r0.msg);
    check('reading a symbol leaves no leftovers', ly.symbolItems.length === 1 && ly.groupItems.length === 0, 'groups=' + ly.groupItems.length + ' symbols=' + ly.symbolItems.length + ' paths=' + ly.pathItems.length);
    var tf = ly.textFrames.pointText([200, 960]); tf.contents = 'R2';
    var before = ly.pageItems.length;
    var r1 = J(r2v_readArt(JSON.stringify([String(tf.uuid)]), '{"module":"spots"}'));
    check('text object reads as a shape', r1.ok && r1.items[0].paths.length > 0, r1.msg);
    check('reading text leaves it live', ly.textFrames.length === 1 && ly.pageItems.length === before, 'items ' + before + ' -> ' + ly.pageItems.length);
  });
  withDoc('gradient expanded', false, function(d){
    var ly = d.layers[0];
    var a = reads('gradient art', d, place(d, 'face.png', 150, 900, 300));
    var g0 = ly.pathItems.ellipse(980, 20, 30, 30);
    var grad = d.gradients.add(); var gc = new GradientColor(); gc.gradient = grad; g0.fillColor = gc;
    var jb = job(a, { variants: [String(g0.uuid)], stack: false, symbolsPath: SYM, expand: true, artUuids: [String(g0.uuid)] });
    var r = J(r2v_symbolsAll(JSON.stringify(jb)));
    var res = _byUuid(d, r.uuid), keep = _firstPath(res);
    check('gradient survives expanding', r.ok && res.symbolItems.length === 0 && keep && keep.fillColor.typename === 'GradientColor', r.msg || (keep && keep.fillColor.typename));
  });

  // lifecycle
  withDoc('deleted source layer', false, function(d){
    var p = place(d, 'face.png', 150, 900, 300);
    var a = reads('deleted source', d, p);
    var r = commit(a, { srcAfter: 'move' });
    var s = d.layers.getByName('R2V Source'); s.locked = false; s.visible = true; s.remove();
    var back = J(r2v_restoreSource(r.uuid));
    check('restore after the source layer was deleted says why', !back.ok && back.code === 'IMAGE_GONE', back.msg);
    var res = _byUuid(d, r.uuid); d.selection = null; res.selected = true;
    var again = J(r2v_analyzeSelection());
    check('analyze after the image was deleted says why', !again.ok && again.code === 'IMAGE_GONE', again.msg);
  });
  withDoc('two results', false, function(d){
    var p = place(d, 'face.png', 150, 900, 300);
    var a = reads('two results', d, p);
    var r1 = commit(a, { module: 'spots', replace: true }), r2 = commit(a, { module: 'lines', replace: true });
    check('two modules keep separate results', r1.ok && r2.ok && !!_byUuid(d, r1.uuid) && !!_byUuid(d, r2.uuid));
    var r3 = commit(a, { module: 'spots', replace: true });
    check('same module replaces only its own', r3.ok && !_byUuid(d, r1.uuid) && !!_byUuid(d, r2.uuid));
  });
  withDoc('clip and bg', false, function(d){
    var p = place(d, 'face.png', 150, 900, 300);
    var a = reads('clip and background', d, p);
    var r = commit(a, { clipFrame: true, bg: { hex: '#112233' } });
    var g = _byUuid(d, r.uuid), named = false;
    for (var i = 0; i < g.pathItems.length; i++) if (g.pathItems[i].name === 'R2V background') named = true;
    check('background and clip added', r.ok && g.clipped === true && named, r.msg);
    d.selection = null; g.selected = true;
    var again = J(r2v_analyzeSelection());
    check('a clipped result is still recognised', again.ok && again.mode === 'result', again.msg);
    var rep = commit(a, { clipFrame: true, replaceUuid: r.uuid });
    check('a clipped result can be replaced', rep.ok && !_byUuid(d, r.uuid), rep.msg);
  });
  withDoc('symbols clip', false, function(d){
    var ly = d.layers[0];
    var a = reads('symbols clip', d, place(d, 'face.png', 150, 900, 300));
    var s0 = ly.pathItems.ellipse(980, 20, 30, 30);
    var r = J(r2v_symbolsAll(JSON.stringify(job(a, { variants: [String(s0.uuid)], stack: false, symbolsPath: SYM, clipFrame: true, artUuids: [String(s0.uuid)] }))));
    var g = r.ok ? _byUuid(d, r.uuid) : null;
    check('symbol result clips', r.ok && g.clipped === true, r.msg);
    if (g){ var e = J(r2v_expandResult(r.uuid)); check('clipped symbol result expands', e.ok && g.symbolItems.length === 0, e.msg); }
  });
  withDoc('cancel', false, function(d){
    var ly = d.layers[0];
    var a = reads('cancel', d, place(d, 'face.png', 150, 900, 300));
    var c0 = ly.pathItems.ellipse(980, 20, 30, 30);
    var groups = ly.groupItems.length, syms = d.symbols.length;
    var b = J(r2v_symbolsBegin(JSON.stringify(job(a, { variants: [String(c0.uuid)], stack: false, symbolsPath: SYM }))));
    J(r2v_symbolsChunk(100));
    var e = J(r2v_symbolsEnd('{"cancelled":true}'));
    check('cancel leaves nothing behind', b.ok && e.ok && ly.groupItems.length === groups && d.symbols.length === syms, 'groups ' + ly.groupItems.length + ' symbols ' + d.symbols.length);
  });
  withDoc('placeArt', false, function(d){
    var p = place(d, 'face.png', 150, 900, 300); select(d, [p]);
    var c = function (x, y) { return [x, y, x - 10, y, x + 10, y]; };
    var r = J(r2v_placeArt(JSON.stringify([
      { paths: [{ closed: false, stroke: '#000000', sw: 1, pts: [c(100, 800), c(300, 820), c(500, 800)] }] },
      { paths: [{ compound: true, closed: true, fill: '#ff0000', subpaths: [[c(100, 100), c(200, 100), c(200, 200)], [c(120, 110), c(150, 110), c(150, 140)]] }] }
    ])));
    check('saved art is placed', r.ok, r.msg);
    var a = J(r2v_analyzeSelection());
    check('placed art joins the selection', a.ok && a.art.length === 1, a.msg);
    if (a.ok){
      var read = J(r2v_readArt(JSON.stringify([a.art[0].uuid]), '{"module":"lines"}'));
      var open = 0; for (var i = 0; i < read.items[0].paths.length; i++) if (read.items[0].paths[i].closed === false) open++;
      check('placed guides read back with their curves', open === 1 && Math.abs(read.items[0].paths[0].pts[0][4] - 110) < 0.5 || Math.abs(read.items[0].paths[1].pts[0][4] - 110) < 0.5);
    }
  });
  withDoc('symbol speed', false, function(d){
    var ly = d.layers[0];
    var a = reads('10k symbols', d, place(d, 'face.png', 150, 900, 300));
    var c0 = ly.pathItems.ellipse(980, 20, 30, 30);
    var f = new File(DIR + '/sym10k.txt'); f.encoding = 'UTF-8'; f.open('w');
    for (var i = 0; i < 10000; i++) f.write('0 ' + (100 + i % 100 * 3) + ' ' + (200 + Math.floor(i / 100) * 3) + ' 0.2 0\n');
    f.close();
    var r = ms(function(){ return J(r2v_symbolsAll(JSON.stringify(job(a, { variants: [String(c0.uuid)], stack: false, symbolsPath: DIR + '/sym10k.txt' })))); });
    check('10k symbols', r[1].ok, r[0] + ' ms (goal 15000)');
  });

  // fonts and text
  withDoc('fonts', false, function(d){
    var fonts = J(r2v_listFonts());
    info('fonts installed', fonts.fonts.length);
    function has(n){ for (var i = 0; i < fonts.fonts.length; i++) if (fonts.fonts[i].name === n) return true; return false; }
    var names = ['TimesNewRomanPSMT', 'Georgia', 'Impact', 'CourierNewPSMT', 'MyriadPro-Regular', 'AdobeGothicStd-Bold'];
    for (var n = 0; n < names.length; n++){
      if (!has(names[n])){ info(names[n], 'not on this computer'); continue; }
      var r = J(r2v_textGlyphs('["a","R","@","\\u00e9"]', names[n]));
      check('font ' + names[n], r.ok && r.items.length === 4, r.msg || r.items.length);
    }
    var cands = ['MSGothic', 'YuGothic-Regular', 'MalgunGothic', 'SegoeUI', 'ArialMT'];
    for (var j = 0; j < cands.length; j++){
      if (!has(cands[j])) continue;
      var u = J(r2v_textGlyphs('["\\u65e5","\\u672c","\\u0416","\\u05d0","\\u0645"]', cands[j]));
      info('non-Latin in ' + cands[j], u.ok ? u.items.length + ' of 5 outlined, ' + u.missing.length + ' missing' : u.msg);
    }
    var bad = J(r2v_textGlyphs('["a"]', 'NoSuchFontAtAll'));
    check('unknown font says why', !bad.ok && bad.code === 'FONT', bad.msg);
  });
  withDoc('long text', false, function(d){
    var a = reads('long text', d, place(d, 'face.png', 150, 900, 300));
    var longText = ''; while (longText.length < 60000) longText += 'moiré pattern ';
    var r = commit(a, { settings: { m_text: longText } });
    var g = r.ok ? _byUuid(d, r.uuid) : null;
    check('60,000 characters survive in the result', r.ok && _resultNote(g) && _resultNote(g).settings.m_text.length === longText.length, r.msg || (g && g.note.length));
  });

  app.userInteractionLevel = UserInteractionLevel.DISPLAYALERTS;
  return log.join('\n');
}

function _firstPath(item){
  if (item.typename === 'PathItem') return item;
  if (item.typename === 'CompoundPathItem') return item.pathItems[0];
  if (item.typename === 'GroupItem'){
    for (var i = 0; i < item.pageItems.length; i++){
      var it = item.pageItems[i];
      if (it.name === 'r2vframe') continue;
      var p = _firstPath(it);
      if (p) return p;
    }
  }
  return null;
}
