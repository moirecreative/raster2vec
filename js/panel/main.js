/* main.js - panel state and the Generate flow. */
(function (global) {
  'use strict';

  var P = global.R2VP, R2V = global.R2V, host = P.host, acquire = P.acquire, ST = P.settings;
  var $ = function (id) { return document.getElementById(id); };
  var VERSION = '1.0.0'; // kept equal to CSXS/manifest.xml by tests/brand.test.js
  var DEFAULT_PRESET = 'b:moir\u00e9 studio';

  var HELP = {
    spots: ['Select an image, and optionally one shape to use as the spot.', 'Size makes every spot bigger or smaller. Spacing sets the distance between them.', 'Contrast and Invert are under Image.'],
    lines: ['Select an image and 2 or more guide paths, or a Blend. Lines fill the space between the guides and get thicker where the image is dark.', 'With no guides selected you can pick a preset.', 'Low Accuracy with Smoothing 0 gives stepped widths.'],
    mosaic: ['Select an image and your ramp: several shapes, or one group holding them. The first variant is used for the lightest areas. Set Ramp from to Emoji or Letters and text to use those instead.', 'Ramp order sets how they are read. The strip above shows the result, and you can drag to reorder.', 'Capture ramp keeps the shapes, so you no longer need to select them.']
  };

  var PRESET_ICONS = {
    straight: ['Straight', 'M4 6H32M4 12H32M4 18H32'],
    waves: ['Waves', 'M4 7C10 2 14 12 20 7S28 4 32 7M4 13C10 8 14 18 20 13S28 10 32 13M4 19C10 14 14 24 20 19S28 16 32 19'],
    concentric: ['Concentric', 'M18 12m-3 0a3 3 0 1 0 6 0a3 3 0 1 0 -6 0M18 12m-7 0a7 7 0 1 0 14 0a7 7 0 1 0 -14 0M18 12m-11 0a11 11 0 1 0 22 0a11 11 0 1 0 -22 0'],
    radial: ['Radial', 'M18 8V2M18 16V22M22 12H30M14 12H6M21 9L26 4M15 15L10 20M21 15L26 20M15 9L10 4'],
    spiral: ['Spiral', 'M18 12C18 10 21 10 21 12.5S16 16 15 12S19 6 23 9S26 18 19 19S8 16 9 10S17 2 24 4'],
    zigzagRadial: ['Zig-zag radial', 'M18 8L20 6L18 4L20 2M18 16L16 18L18 20L16 22M22 12L24 10L26 12L28 10M14 12L12 14L10 12L8 14'],
    flow: ['Follow the image', 'M4 20C8 8 14 6 18 12S28 18 32 4M4 14C8 4 12 2 16 6M20 22C24 18 30 16 32 12'],
    petals: ['Flower of life', 'M18 12L16 7L18 2L20 7ZM18 12L16 17L18 22L20 17ZM18 12L12 11L9 7L14 7ZM18 12L24 11L27 7L22 7ZM18 12L12 13L9 17L14 17ZM18 12L24 13L27 17L22 17Z']
  };

  var state = {
    tab: 'spots', settings: null, defaults: null, userPresets: {},
    info: null, infoError: null, sig: '', art: { key: '', items: [] }, ramp: null,
    swatches: [], swatchDoc: null, geometry: null, img: null,
    busy: false, cancel: false, previewTimer: 0, cardKind: null, lastImage: null, zoom: 1
  };

  var ART_KEY = { spots: 's_art', lines: 'l_art', mosaic: 'm_art' };
  var KEEP_ON_PRESET = ['out', 'replace', 'srcAfter', 'inkRichBlack', 'useAlpha'];

  /* ---- status ---- */

  function status(msg, isErr) {
    var s = $('status');
    s.textContent = msg || '';
    s.className = 'status' + (isErr ? ' err' : '');
  }
  function errorText(e) { return (e && e.message) || String(e); }

  function ctxForControls() {
    var guides = (state.info && state.info.art || []).filter(function (a) {
      return a.isBlend || a.kind === 'GroupItem' || (a.kind === 'PathItem' && a.closed === false) || a.kind === 'CompoundPathItem';
    });
    return {
      tab: state.tab,
      hasGuides: state.tab === 'lines' && (guides.length > 0 || !!savedEntry()),
      hasArt: !!(state.info && state.info.art.length) || !!savedEntry(),
      hasBlend: guides.some(function (a) { return a.isBlend; }),
      imageWidth: state.info && state.info.image && state.info.image.bounds ? state.info.image.bounds[2] - state.info.image.bounds[0] : 0,
      colorSpace: state.info ? state.info.doc.colorSpace : (state.swatchSpace || 'RGB'),
      swatches: state.swatches,
      fonts: state.fonts
    };
  }

  function rebuild() {
    if (state.tab === 'mosaic' && state.settings.m_src === 'text') loadFonts();
    renderSections();
    ST.build($('controls'), state.tab, state, ctxForControls(), onControl);
    renderTabs();
    renderHelp();
    renderRamp();
    renderSummary();
    renderSavedArt();
    fillPresets();
  }

  /* The side tabs: one section of controls at a time, so the panel needs little scrolling. */
  function renderSections() {
    var ctx = ctxForControls(), title = '';
    if (!ST.hasRows(state.section, state.tab, state.settings, ctx)) state.section = 'module';
    ST.SECTIONS.forEach(function (sec) {
      var b = document.querySelector('.rail [data-s="' + sec.key + '"]'), on = sec.key === state.section;
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.disabled = !ST.hasRows(sec.key, state.tab, state.settings, ctx);
      if (on) title = sec.title;
    });
    $('sectionTitle').textContent = title;
    $('scroll').dataset.section = state.section;
    $('presetTools').hidden = state.section !== 'presets';
    if (state.section === 'presets') renderGallery();
  }

  function showSection(key) {
    state.section = key;
    ST.save(state);
    rebuild();
    $('scroll').scrollTop = 0;
  }

  function onControl(def, structural) {
    ST.save(state);
    var note = $('sizeNote');
    if (note) note.textContent = ST.sizeNote(state.tab, state.settings, ctxForControls());
    if (def.id === 'm_order' || def.id === 'm_rev') state.settings.m_perm = [];
    if (structural) rebuild();
    if (def.id === 'm_emoji') state.settings.m_perm = [];
    if (state.tab === 'mosaic' && (def.id === 'm_order' || def.id === 'm_rev' || def.id === 'm_src')) renderRamp();
    schedulePreview();
  }

  function renderTabs() {
    document.querySelectorAll('.tabs button').forEach(function (b) {
      b.setAttribute('aria-selected', b.dataset.t === state.tab ? 'true' : 'false');
    });
  }

  function renderHelp() {
    var h = $('help'), on = $('helpBtn').getAttribute('aria-pressed') === 'true';
    h.hidden = !on;
    h.textContent = '';
    if (on) HELP[state.tab].forEach(function (t) { var p = document.createElement('p'); p.textContent = t; h.appendChild(p); });
  }

  function artWord(n, tab) {
    if (tab === 'lines') return n + (n === 1 ? ' guide' : ' guides');
    if (tab === 'mosaic') return 'ramp from ' + n + (n === 1 ? ' item' : ' items');
    return n === 1 ? '1 shape' : n + ' shapes';
  }

  function renderSummary() {
    var s = $('summary'), i = state.info;
    if (!i) {
      s.className = 'summary';
      s.textContent = (state.infoError && state.infoError.message) || 'Select an image, letters or shapes to begin.';
    } else {
      s.className = 'summary ready';
      if (i.mode === 'result') {
        s.textContent = 'Editing result: R2V ' + i.module + (i.srcState && i.srcState.mode === 'move' ? '. Source is on the R2V Source layer.' : '.');
      } else {
        var parts = [i.image.isShapes ? 'Source: ' + i.image.label : 'Image: ' + (i.image.file ? i.image.file.split('/').pop() : 'embedded')];
        if (i.art.length) parts.push(artWord(i.art.length, state.tab));
        if (i.doc.colorSpace === 'CMYK') parts.push('CMYK document');
        s.textContent = parts.join(' · ');
      }
      if (i.warnings && i.warnings.length) s.textContent += ' ' + i.warnings.join(' ');
    }
    var result = !!(i && i.mode === 'result');
    $('expand').disabled = !result || state.busy;
    $('restore').disabled = !result || !(i && i.srcState) || state.busy;
    $('refresh').disabled = !i || state.busy;
    if (!state.busy) $('gen').disabled = !i;
  }

  /* ---- selection ---- */

  function sigOf(info) {
    return JSON.stringify([info.mode, info.resultUuid, info.image.uuid, info.image.bounds, info.art.map(function (a) { return [a.uuid, a.bounds]; })]);
  }

  function poll() {
    if (state.busy || document.hidden) return Promise.resolve();
    return host.call('r2v_analyzeSelection').then(function (info) {
      if (state.busy) return;
      var sig = sigOf(info);
      state.infoError = null;
      if (sig === state.sig) return;
      var imageChanged = !state.lastImage || state.lastImage !== info.image.uuid;
      state.sig = sig;
      state.info = info;
      state.art = { key: '', items: [] };
      state.lastImage = info.image.uuid;
      if (imageChanged && !state.settings.l_presetRemember && !(info.mode === 'result')) {
        // letters and shapes have no picture to shade, so following their outline is the natural start
        state.settings.l_preset = info.image.isShapes ? 'outline' : null;
      }
      refreshSwatches(info.doc).then(function () {
        rebuild();
        offerResultSettings(info);
        schedulePreview();
      });
    }, function (e) {
      if (state.busy) return;
      if (e.code === 'HOST' && /did not answer/.test(e.message)) return;   // a dialog is open; keep the last state
      var was = state.sig;
      state.sig = '';
      state.info = null;
      state.infoError = e;
      state.geometry = null;
      state.img = null;
      if (was) rebuild();
      else renderSummary();
      drawPreview();
    });
  }

  function refreshSwatches(doc) {
    if (state.swatchDoc === doc.id) return Promise.resolve();
    return host.call('r2v_listSwatches').then(function (r) {
      state.swatches = r.swatches;
      state.swatchDoc = doc.id;
    }, function () { state.swatches = []; });
  }

  function storedSettingsDiffer(info) {
    if (!info.settings) return false;
    for (var k in info.settings) {
      if (JSON.stringify(info.settings[k]) !== JSON.stringify(state.settings[k])) return true;
    }
    return false;
  }

  function offerResultSettings(info) {
    if (info.mode !== 'result') { if (state.cardKind === 'result') hideCard(); return; }
    if (!storedSettingsDiffer(info)) return;
    showCard('result', 'This result has its own settings', 'Load them to adjust this result, or keep what the panel shows now.', [
      ['Load settings', function () {
        for (var k in info.settings) if (k in state.settings) state.settings[k] = info.settings[k];
        state.tab = info.module;
        ST.save(state);
        hideCard();
        rebuild();
        schedulePreview();
      }],
      ['Keep current', hideCard]
    ]);
  }

  /* ---- art ---- */

  function wantsArt() {
    if (state.tab === 'spots') return state.settings.s_shape === 'art';
    if (state.tab === 'mosaic' && state.settings.m_src !== 'auto') return false;
    return true;
  }

  function isFlow() { return state.settings.m_src === 'text' && state.settings.m_textMode === 'flow'; }

  function textRamp() {
    var s = state.settings, source = isFlow() ? s.m_text : s.m_chars, seen = {}, chars = [];
    Array.from(String(source || '')).forEach(function (ch) {
      if (!/\s/.test(ch) && !seen[ch]) { seen[ch] = true; chars.push(ch); }
    });
    if (!chars.length) return Promise.reject(new host.HostError('HOST', 'Type some text first.'));
    if (chars.length > 300) return Promise.reject(new host.HostError('HOST', 'That text uses more than 300 different characters.'));
    var key = s.m_font + '|' + chars.join('');
    if (state.textGlyphs && state.textGlyphs.key === key) return Promise.resolve(state.textGlyphs.items);
    return host.call('r2v_textGlyphs', JSON.stringify(chars), s.m_font).then(function (r) {
      if (!r.items.length) throw new host.HostError('HOST', 'This font has none of those characters.');
      state.textGlyphs = { key: key, items: r.items };
      renderRamp();
      if (r.missing.length) status(r.missing.length + ' characters are not in this font and were skipped.');
      return r.items;
    });
  }

  function loadFonts() {
    if (state.fonts || state.fontsLoading) return;
    state.fontsLoading = true;
    host.call('r2v_listFonts').then(function (r) {
      state.fonts = r.fonts.slice().sort(function (a, b) { return (a.family + a.style).localeCompare(b.family + b.style); });
      state.fontsLoading = false;
      rebuild();
    }, function (e) {
      state.fontsLoading = false;
      status('The font list could not be read from Illustrator, so only the current font is offered. ' + errorText(e), true);
    });
  }

  /* ---- art saved with presets ---- */

  function savedEntry() {
    var name = state.settings && state.settings[ART_KEY[state.tab]];
    var entry = name && state.userPresets[name];
    return entry && entry.art && entry.art.length ? entry : null;
  }

  /* Guides are stored relative to the image, so they fit whatever image is selected. Shapes
   * only need their proportions, so they stay as drawn. */
  function mapPoints(item, fn) {
    var map = function (pts) { return pts.map(function (q) { return fn(q); }); };
    var out = {};
    for (var k in item) if (k !== '_ink') out[k] = item[k];
    out.paths = item.paths.map(function (p) {
      var c = Object.assign({}, p);
      if (p.subpaths) c.subpaths = p.subpaths.map(map);
      else c.pts = map(p.pts);
      return c;
    });
    return out;
  }

  function frameMappers(frame) {
    var l = frame[0], t = frame[1], w = Math.max(1e-6, frame[2] - l), h = Math.max(1e-6, t - frame[3]);
    return {
      toUnit: function (q) { return [(q[0] - l) / w, (t - q[1]) / h, (q[2] - l) / w, (t - q[3]) / h, (q[4] - l) / w, (t - q[5]) / h]; },
      fromUnit: function (q) { return [l + q[0] * w, t - q[1] * h, l + q[2] * w, t - q[3] * h, l + q[4] * w, t - q[5] * h]; }
    };
  }

  function boundsOfPaths(paths) {
    var b = [1e30, -1e30, -1e30, 1e30];
    paths.forEach(function (p) {
      (p.subpaths || [p.pts]).forEach(function (s) {
        s.forEach(function (q) {
          if (q[0] < b[0]) b[0] = q[0]; if (q[0] > b[2]) b[2] = q[0];
          if (q[1] > b[1]) b[1] = q[1]; if (q[1] < b[3]) b[3] = q[1];
        });
      });
    });
    return b;
  }

  function serialiseArt(items, tab) {
    var kept = items.filter(function (it) { return it.paths && it.paths.length; });
    var mappers = tab === 'lines' && state.info ? frameMappers(state.info.image.bounds) : null;
    return {
      dropped: items.length - kept.length,
      art: kept.map(function (it) {
        var plain = {
          bounds: it.bounds, z: it.z, isBlend: !!it.isBlend, fillHint: it.fillHint || null,
          grouped: !!it.parentGroup,
          paths: it.paths.map(function (p) { return Object.assign({}, p); })
        };
        return mappers ? mapPoints(plain, mappers.toUnit) : plain;
      })
    };
  }

  function savedArtItems() {
    var entry = savedEntry();
    if (!entry || !state.info) return null;
    var name = state.settings[ART_KEY[state.tab]];
    var mappers = entry.tab === 'lines' ? frameMappers(state.info.image.bounds) : null;
    return entry.art.map(function (it, i) {
      var live = mappers ? mapPoints(it, mappers.fromUnit) : Object.assign({}, it);
      live.uuid = 'saved:' + name + ':' + i;
      live.builtin = true;
      live.parentGroup = it.grouped ? 'saved' : null;
      if (mappers) live.bounds = boundsOfPaths(live.paths);
      return live;
    });
  }

  function renderSavedArt() {
    var box = $('savedArt'), entry = savedEntry(), selected = !!(state.info && state.info.art.length);
    box.hidden = !entry;
    if (!entry) return;
    var word = entry.tab === 'lines' ? 'guides' : 'shapes';
    $('savedArtInfo').textContent = selected
      ? 'Your selection is used instead of the ' + word + ' saved in "' + state.settings[ART_KEY[state.tab]] + '".'
      : 'Using the ' + word + ' saved in "' + state.settings[ART_KEY[state.tab]] + '".';
  }

  /* ---- preset files ---- */

  function writePresetFile() {
    ST.save(state);
    // a presets file that couldn't be read is left alone, so saving here can't wipe it
    if (state.presetFileBroken) { status('Presets are kept for this session only: the presets file at ' + host.presetsPath() + ' could not be read. Fix or delete that file, then reopen the panel.', true); return; }
    try { host.writeText(host.presetsPath(), JSON.stringify({ version: 1, presets: state.userPresets })); }
    catch (e) { status('Presets are kept for this session only, as the presets file could not be saved. ' + errorText(e), true); }
  }

  function readPresetFile() {
    var text;
    try { text = host.readText(host.presetsPath()); }
    catch (e) {
      if (/\(error 3\)/.test(errorText(e))) return;   // no file yet: nothing saved so far
      state.presetFileBroken = true;
      status('Your saved presets could not be loaded. ' + errorText(e), true);
      return;
    }
    try {
      var data = JSON.parse(text);
      if (data && data.presets) {
        for (var k in data.presets) state.userPresets[k] = data.presets[k];
      }
    } catch (_) {
      state.presetFileBroken = true;
      status('Your saved presets could not be loaded: the presets file at ' + host.presetsPath() + ' is damaged. Fix or delete it, then reopen the panel.', true);
    }
  }

  function exportPresets() {
    var names = Object.keys(state.userPresets);
    if (!names.length) { status('Save a preset first: there is nothing to export yet.'); return; }
    var path = host.chooseSavePath('Export presets', 'raster2vec-presets.json');
    if (!path) return;
    try {
      host.writeText(/\.json$/i.test(path) ? path : path + '.json', JSON.stringify({ version: 1, presets: state.userPresets }, null, 1));
      status('Exported ' + names.length + ' presets.');
    } catch (e) { status(errorText(e), true); }
  }

  function importPresets() {
    var path = host.chooseOpenPath('Import presets');
    if (!path) return;
    try {
      var data = JSON.parse(host.readText(path)), n = 0;
      if (!data || !data.presets) throw new Error('That file has no presets in it.');
      for (var k in data.presets) {
        var p = data.presets[k];
        if (p && p.values && (p.tab === 'spots' || p.tab === 'lines' || p.tab === 'mosaic')) { state.userPresets[k] = p; n++; }
      }
      writePresetFile();
      state.galleryDrawn = false;
      state.stripKey = null;
      state.thumbs = {};
      rebuild();
      status('Imported ' + n + ' presets.');
    } catch (e) { status(e.message || 'That file could not be read.', true); }
  }

  /* ---- preset gallery ---- */

  function sampleImage() {
    if (state.sample) return state.sample;
    var w = 96, h = 72, c = document.createElement('canvas');
    c.width = w; c.height = h;
    var x = c.getContext('2d');
    var g = x.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#f4e3c8'); g.addColorStop(1, '#2f5a8a');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    var r = x.createRadialGradient(w * 0.42, h * 0.45, 3, w * 0.42, h * 0.45, h * 0.42);
    r.addColorStop(0, '#fff6e6'); r.addColorStop(0.55, '#c0603a'); r.addColorStop(1, 'rgba(30,20,30,1)');
    x.fillStyle = r; x.beginPath(); x.arc(w * 0.42, h * 0.45, h * 0.42, 0, Math.PI * 2); x.fill();
    state.sample = { w: w, h: h, rgba: x.getImageData(0, 0, w, h).data, canvas: c, frame: [0, h, w, 0] };
    return state.sample;
  }

  /* Outline stripes need a solid shape, which the shaded sample isn't. */
  function letterSample() {
    if (state.letterSample) return state.letterSample;
    var w = 180, h = 135, c = document.createElement('canvas');
    c.width = w; c.height = h;
    var x = c.getContext('2d');
    x.fillStyle = '#000';
    x.font = '900 118px Arial, sans-serif';
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('M', w / 2, h / 2 + 4);
    state.letterSample = { w: w, h: h, rgba: x.getImageData(0, 0, w, h).data, canvas: c, frame: [0, h, w, 0] };
    return state.letterSample;
  }

  /* Letters and emoji need the document or a font to read, which a thumbnail shouldn't wait for. */
  function drawTextThumb(canvas, values) {
    var x = canvas.getContext('2d'), w = canvas.width, h = canvas.height;
    x.fillStyle = '#fff'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#222'; x.textBaseline = 'top';
    var line = values.m_src === 'emoji' ? '\uD83C\uDF44\uD83C\uDF51\uD83C\uDF55\uD83C\uDF46\uD83D\uDC10' : (values.m_textMode === 'flow' ? (values.m_text || 'moire ') : (values.m_chars || '.:+*#@'));
    x.font = (values.m_src === 'emoji' ? 22 : 15) + 'px sans-serif';
    for (var row = 0, y = 2; y < h; row++, y += values.m_src === 'emoji' ? 26 : 16) {
      var text = '';
      while (text.length < 40) text += line;
      x.fillText(text, -(row * 7), y);
    }
  }

  function presetThumb(canvas, tab, values, art) {
    var img = sampleImage(), s = Object.assign(R2V.index.defaults(tab), ST.clone(values));
    s.module = tab;
    delete s.docColor;
    if (tab === 'mosaic' && (s.m_src === 'emoji' || s.m_src === 'text')) { drawTextThumb(canvas, s); return; }
    if (tab === 'spots') { s.s_res = Math.min(s.s_res, 26); if (s.s_shape === 'art') s.s_shape = 'circle'; if (s.s_cm === 'art') s.s_cm = 'ink'; s.s_merge = false; }
    if (tab === 'mosaic') { s.m_res = Math.min(s.m_res, 18); if (s.m_cm === 'art') s.m_cm = 'ink'; }
    if (tab === 'lines' && s.l_preset === 'outline') {
      img = letterSample();
      s.l_outLines = Math.min(s.l_outLines, 4);
      s.l_outGrid = 200;
    } else if (tab === 'lines') {
      s.l_res = Math.min(s.l_res, s.l_preset === 'petals' ? 7 : 18);
      s.l_acc = Math.min(s.l_acc, 80);
      if (!s.l_preset) s.l_preset = 'waves';
      if (s.l_preset === 'petals') s.l_th = s.l_th * 2;   // fine lines need more weight at thumbnail size
    }
    try {
      var g = R2V.index.generate(img, art || [], s);
      if (!g.needsPreset) P.preview.drawSmall(canvas, g, art || [], img.frame, s.bg && s.bgInk ? s.bgInk.hex : null);
    } catch (_) {}
  }

  /* Each preset's picture is drawn once and reused. */
  function fillThumb(canvas, value, tab, values) {
    var cache = state.thumbs || (state.thumbs = {}), src = cache[value];
    if (!src) {
      src = document.createElement('canvas');
      src.width = canvas.width; src.height = canvas.height;
      presetThumb(src, tab, values);
      cache[value] = src;
    }
    canvas.getContext('2d').drawImage(src, 0, 0);
  }

  function runSlices(jobs) {
    (function next() {
      if (!jobs.length) return;
      var t = Date.now();
      while (jobs.length && Date.now() - t < 16) jobs.shift()();
      setTimeout(next, 0);
    })();
  }

  function presetsOfTab(tab) {
    var list = [];
    Object.keys(ST.BUILTIN_PRESETS).forEach(function (n) { if (ST.BUILTIN_PRESETS[n].tab === tab) list.push(['b:' + n, n, ST.BUILTIN_PRESETS[n]]); });
    Object.keys(state.userPresets).forEach(function (n) { if (state.userPresets[n].tab === tab) list.push(['u:' + n, n, state.userPresets[n].values]); });
    return list;
  }

  function presetButton(entry, tab, jobs) {
    var b = document.createElement('button'), c = document.createElement('canvas'), t = document.createElement('span');
    b.type = 'button'; b.title = entry[1]; b.dataset.preset = entry[0];
    t.textContent = entry[1];
    c.width = 180; c.height = 135;
    b.appendChild(c); b.appendChild(t);
    b.addEventListener('click', function () { choosePreset(entry[0]); });
    jobs.push(function () { fillThumb(c, entry[0], tab, entry[2]); });
    return b;
  }

  /* The current tab's presets, always in view at the top of the panel. */
  function renderStrip() {
    var strip = $('presetStrip'), list = presetsOfTab(state.tab);
    var key = state.tab + '|' + list.map(function (e) { return e[0]; }).join(',');
    if (state.stripKey !== key) {
      state.stripKey = key;
      strip.textContent = '';
      var jobs = [];
      list.forEach(function (e) { strip.appendChild(presetButton(e, state.tab, jobs)); });
      runSlices(jobs);
    }
    markActivePreset();
  }

  function markActivePreset() {
    var current = $('presetSel').value;
    document.querySelectorAll('[data-preset]').forEach(function (b) {
      var on = b.dataset.preset === current;
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      if (on && b.parentNode.id === 'presetStrip') b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    });
  }

  function renderGallery() {
    var box = $('presetGallery');
    if (state.section !== 'presets' || state.galleryDrawn) return;
    state.galleryDrawn = true;
    box.textContent = '';
    var jobs = [], titles = { spots: 'Spots', lines: 'Lines', mosaic: 'Mosaic' };
    ['lines', 'spots', 'mosaic'].forEach(function (tab) {
      var h = document.createElement('h4'), grid = document.createElement('div');
      h.textContent = titles[tab];
      grid.className = 'gallery-grid';
      box.appendChild(h);
      box.appendChild(grid);
      presetsOfTab(tab).forEach(function (e) { grid.appendChild(presetButton(e, tab, jobs)); });
    });
    // a few at a time, so opening the gallery doesn't hold up the panel
    runSlices(jobs);
    markActivePreset();
  }

  function choosePreset(value) {
    if (!value) return;
    var name = value.substring(2), builtin = value.charAt(0) === 'b';
    var tab = builtin ? ST.BUILTIN_PRESETS[name].tab : state.userPresets[name].tab;
    if (tab !== state.tab) { state.tab = tab; state.geometry = null; hideCard(); }
    $('presetSel').value = value;
    $('presetDelete').disabled = value.indexOf('u:') !== 0;
    if (builtin) {
      // a preset is a complete look: nothing carries over from the last one but output preferences
      tabKeys(tab).forEach(function (k) { if (KEEP_ON_PRESET.indexOf(k) < 0) state.settings[k] = ST.clone(state.defaults[k]); });
      applyPreset(ST.BUILTIN_PRESETS[name]);
    } else applyPreset(state.userPresets[name].values);
  }

  /* Windows uses the emoji font it already has. Macs have no vector emoji font (Apple's holds
   * bitmaps), so they use the Twemoji font bundled with the panel, as does Windows without Segoe. */
  var EMOJI_FONT_WINDOWS = 'C:/Windows/Fonts/seguiemj.ttf';
  var EMOJI_FONT_BUNDLED = 'fonts/Twemoji.Mozilla.ttf';

  function readEmojiFont() {
    var bundled = host.extensionPath() + '/' + EMOJI_FONT_BUNDLED;
    var paths = host.isWindows() ? [EMOJI_FONT_WINDOWS, bundled] : [bundled];
    for (var i = 0; i < paths.length; i++) {
      try {
        var bytes = host.readBytes(paths[i]);
        state.emojiIsBundled = paths[i] === bundled;
        return bytes;
      } catch (_) {}
    }
    throw new host.HostError('HOST', 'No emoji font was found, so emoji can\'t be used here. Try reinstalling the panel.');
  }

  function emojiRamp() {
    var text = state.settings.m_emoji || '', cached = state.emoji;
    if (cached && cached.key === text) return cached.items;
    var codes = R2V.emojiFont.codePointsOf(text);
    if (!codes.length) throw new host.HostError('HOST', 'Type at least one emoji.');
    var bytes = state.emojiBytes || (state.emojiBytes = readEmojiFont());
    var r = R2V.emojiFont.ramp(bytes, codes);
    if (!r.items.length) throw new host.HostError('HOST', 'None of those emoji are in the font.');
    state.emoji = { key: text, items: r.items };
    if (r.missing.length) status(r.missing.length + ' emoji are not in the font and were skipped.');
    else if (state.emojiIsBundled && !state.emojiCredited) {
      state.emojiCredited = true;
      status('Emoji by Twemoji (CC BY 4.0). Credit Twemoji if you publish this art.');
    }
    return r.items;
  }

  function readArt() {
    var i = state.info;
    if (state.tab === 'mosaic' && state.settings.m_src === 'emoji') return Promise.resolve(emojiRamp());
    if (state.tab === 'mosaic' && state.settings.m_src === 'text') return textRamp();
    if (state.tab === 'mosaic' && state.settings.m_src === 'captured') return Promise.resolve(state.ramp || []);
    if (!i || !wantsArt()) return Promise.resolve([]);
    if (!i.art.length) {
      // nothing selected: art saved with the active preset stands in
      var saved = savedArtItems();
      state.art = { key: saved ? 'saved' : '', items: saved || [] };
      if (state.tab === 'mosaic') renderRamp();
      return Promise.resolve(saved || []);
    }
    var uuids = i.art.map(function (a) { return a.uuid; }), key = state.tab + '|' + uuids.join(',');
    if (state.art.key === key) return Promise.resolve(state.art.items);
    return host.call('r2v_readArt', JSON.stringify(uuids), JSON.stringify({ module: state.tab })).then(function (r) {
      if (r.missing && !r.items.length) throw new host.HostError('ART_GONE', 'The selected ' + (state.tab === 'lines' ? 'guides were' : 'shapes were') + ' deleted. Select them again.');
      if (r.missing) status(r.missing + (r.missing === 1 ? ' selected object was' : ' selected objects were') + ' deleted and left out.');
      state.art = { key: key, items: r.items };
      if (state.tab === 'mosaic') renderRamp();
      return r.items;
    });
  }

  function engineSettings(items) {
    var s = ST.clone(state.settings);
    s.module = state.tab;
    if (state.info) s.docColor = state.info.doc.colorSpace;
    s.limitsOff = !!state.limitsOff;
    // user art keeps gradients and effects only as real art: expanded output breaks
    // the symbols after placing rather than rebuilding them from path data
    if (usesOwnArtColours(items)) s.out = s.out === 'expanded' ? 'symbols' : s.out;
    return s;
  }

  /* Illustrator takes about 5 ms per symbol and slows as they add up, while paths import at
   * 4,000 a second. Above this many, Auto draws plain flat art as paths; art with gradients,
   * pictures or transparency has to stay real art. */
  var AUTO_SYMBOLS_MAX = 3000;

  function generateFor(img, items) {
    var s = engineSettings(items);
    return P.compute.run(img, items, s).then(function (g) {
      var flat = items.length && items.every(function (it) { return it.flat !== false && it.paths && it.paths.length; });
      if (state.settings.out !== 'auto' || !flat || !g.symbols || g.symbols.length <= AUTO_SYMBOLS_MAX) return g;
      return P.compute.run(img, items, Object.assign({}, s, { out: 'expanded' }));
    });
  }

  function usesOwnArtColours(items) {
    if (!items || !items.length) return false;
    if (state.tab === 'spots') return state.settings.s_shape === 'art' && state.settings.s_cm === 'art';
    if (state.tab === 'mosaic') return state.settings.m_cm === 'art';
    return false;
  }

  /* ---- preview ---- */

  /* Slower previews wait longer, so dragging a slider can't queue up more work than gets done. */
  function schedulePreview() {
    if (!$('live').checked) return;
    clearTimeout(state.previewTimer);
    var wait = Math.max(150, Math.min(1000, (state.previewMs || 0) * 2));
    state.previewTimer = setTimeout(runPreview, wait);
  }

  /* The preview is about 300 px wide, so finer grids than this add work but no visible detail. */
  var PREVIEW_MAX = { s_res: 150, m_res: 150, l_res: 200, l_acc: 400 };

  function previewSettings(items) {
    var s = engineSettings(items), factor = 1, more = Math.min(state.zoom || 1, 4);
    var key = { spots: 's_res', mosaic: 'm_res', lines: 'l_res' }[state.tab];
    // zooming in shows finer detail, so it earns a finer preview
    var fit = R2V.index.across(s, state.tab);
    if (fit > PREVIEW_MAX[key] * more) {
      var k = fit / (PREVIEW_MAX[key] * more);
      factor = state.tab === 'lines' && s.l_preset !== 'petals' ? k : k * k;
      s[key] = s[key] / k;
    }
    if (s.l_acc > PREVIEW_MAX.l_acc * more) s.l_acc = PREVIEW_MAX.l_acc * more;
    if (s.l_preset === 'outline') s.l_outGrid = 1100 * more;
    return { settings: s, factor: factor };
  }

  /* One preview at a time. Changes made while it runs are picked up when it ends. */
  function runPreview() {
    if (state.previewRunning) { state.previewAgain = true; return; }
    if (!$('previewBox').open) return;
    var i = state.info;
    if (!i || state.busy) { drawPreview(); return; }
    state.previewRunning = true;
    state.previewAgain = false;
    var started = Date.now();
    var ready = acquire.current(i.image);
    if (!ready) $('previewInfo').textContent = 'reading image…';
    var work = ready ? Promise.resolve(ready) : acquire.acquire(i.image, acquire.neededPx(state.tab, state.settings));
    work.then(function (img) {
      state.img = img;
      return readArt();
    }).then(function (items) {
      if (state.busy) return;
      var ps = previewSettings(items);
      return P.compute.run(state.img, items, ps.settings).then(function (g) {
      if (state.busy) return;
      g.previewFactor = ps.factor;
      if (g.needsPreset) {
        state.geometry = null;
        showPresetCard(false);
        drawPreview();
        $('previewInfo').textContent = '';
        return;
      }
      if (state.cardKind === 'preset' && !state.pendingGenerate) hideCard();
      state.geometry = g;
      state.previewItems = items;
      drawPreview();
      showPreviewInfo(g);
      if (g.warnings && g.warnings.length) { status(g.warnings.join(' ')); state.warned = true; }
      else if (state.warned) { status(''); state.warned = false; }
      });
    }).catch(function (e) {
      if (e.code === 'ART_GONE' || e.code === 'IMAGE_GONE') status(e.message, true);
      else status(errorText(e), true);
    }).then(function () {
      state.previewRunning = false;
      state.previewMs = Date.now() - started;
      if (state.previewAgain) schedulePreview();
    });
  }

  function showPreviewInfo(g) {
    var factor = g.previewFactor || 1, base = g.stats.count || 0;
    if (factor > 1) {
      // this preview is simplified: the count is what the real job will roughly make
      var est = Math.round(base * factor), LIM = R2V.index.LIMITS;
      var soft = g.symbols.length ? LIM.symbolsSoft : LIM.pathsSoft, hard = g.symbols.length ? LIM.symbolsHard : LIM.pathsHard;
      // one merged compound path stays one object at any size, so there is nothing to estimate
      $('previewInfo').textContent = base < 64 ? 'simplified preview'
        : 'about ' + est.toLocaleString('en-US') + ' objects · simplified preview' + (est > hard ? ' · too many' : est > soft ? ' · large' : '');
      return;
    }
    var v = R2V.index.validate(g, { limitsOff: state.limitsOff });
    $('previewInfo').textContent = base.toLocaleString('en-US') + (base === 1 ? ' object · ' : ' objects · ') + g.stats.ms + ' ms' + (v.level === 'block' ? ' · too many' : v.level === 'warn' ? ' · large' : '');
  }

  function drawPreview() {
    var box = $('previewBox');
    if (!box.open) return;
    var s = state.settings, bg = s.bg && s.bgInk ? s.bgInk.hex : null;
    P.preview.draw($('preview'), state.img, state.geometry, state.previewItems, {
      width: box.clientWidth - 2, maxHeight: Math.max(84, global.innerHeight * 0.22) - 4, zoom: state.zoom,
      clip: !!s.clipFrame, bg: bg, bgPad: +s.bgPad || 0
    });
  }

  /* ---- cards ---- */

  function hideCard() { $('card').hidden = true; state.cardKind = null; state.pendingGenerate = false; }

  function showCard(kind, title, text, buttons, warn) {
    var c = $('card');
    c.textContent = '';
    c.className = 'card' + (warn ? ' warn' : '');
    var h = document.createElement('h3'); h.textContent = title; c.appendChild(h);
    if (text) { var p = document.createElement('p'); p.textContent = text; c.appendChild(p); }
    var row = document.createElement('div'); row.className = 'row-btns';
    buttons.forEach(function (b) {
      var x = document.createElement('button');
      x.type = 'button'; x.textContent = b[0];
      x.addEventListener('click', b[1]);
      row.appendChild(x);
    });
    c.appendChild(row);
    c.hidden = false;
    state.cardKind = kind;
  }

  function presetIcon(name) {
    var ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 36 24');
    svg.setAttribute('aria-hidden', 'true');
    var path = document.createElementNS(ns, 'path');
    path.setAttribute('d', PRESET_ICONS[name][1]);
    svg.appendChild(path);
    return svg;
  }

  function showPresetCard(forGenerate) {
    if (forGenerate) state.pendingGenerate = true;
    if (state.cardKind === 'preset') return;
    var keepPending = state.pendingGenerate;
    showCard('preset', 'No guide lines selected', 'Select 2 or more guide paths or a Blend on the artboard, or choose a preset:', [
      ['Generate with preset', function () {
        if (!state.settings.l_preset) { status('Choose a preset first.', true); return; }
        hideCard();
        generate();
      }],
      ['Cancel', hideCard]
    ]);
    state.pendingGenerate = keepPending;
    var c = $('card'), grid = document.createElement('div');
    grid.className = 'preset-grid';
    Object.keys(PRESET_ICONS).forEach(function (name) {
      var b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('aria-pressed', state.settings.l_preset === name ? 'true' : 'false');
      b.appendChild(presetIcon(name));
      var t = document.createElement('span'); t.textContent = PRESET_ICONS[name][0]; b.appendChild(t);
      b.addEventListener('click', function () {
        state.settings.l_preset = name;
        grid.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        ST.save(state);
        ST.build($('controls'), state.tab, state, ctxForControls(), onControl);
        previewPresetChoice();
      });
      grid.appendChild(b);
    });
    var lab = document.createElement('label');
    lab.className = 'chk';
    var cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = !!state.settings.l_presetRemember;
    cb.addEventListener('change', function () { state.settings.l_presetRemember = cb.checked; ST.save(state); });
    lab.appendChild(cb);
    lab.appendChild(document.createTextNode(' Use this preset when no guides are selected'));
    c.insertBefore(grid, c.querySelector('.row-btns'));
    c.insertBefore(lab, c.querySelector('.row-btns'));
  }

  /* The card stays open while the choice previews; only Generate or Cancel close it. */
  function previewPresetChoice() {
    if (!state.img) return;
    readArt().then(function (items) {
      var ps = previewSettings(items);
      return P.compute.run(state.img, items, ps.settings).then(function (g) {
        if (g.needsPreset) return;
        g.previewFactor = ps.factor;
        state.geometry = g;
        state.previewItems = items;
        drawPreview();
        showPreviewInfo(g);
      });
    }).catch(function (e) { status(errorText(e), true); });
  }

  /* ---- ramp ---- */

  function rampItems() {
    if (state.tab !== 'mosaic') return [];
    var items;
    try {
      var src = state.settings.m_src;
      if (src === 'text') {
        if (isFlow()) return [];
        items = state.textGlyphs ? state.textGlyphs.items : [];
      } else items = src === 'emoji' ? emojiRamp() : src === 'captured' ? (state.ramp || []) : state.art.items;
    } catch (e) { status(errorText(e), true); return []; }
    if (!items.length) return [];
    return R2V.mosaic.orderVariants(items, state.settings).list;
  }

  function renderRamp() {
    var box = $('ramp');
    box.hidden = state.tab !== 'mosaic';
    if (box.hidden) return;
    var strip = $('rampStrip'), items = rampItems();
    strip.textContent = '';
    $('rampInfo').textContent = state.settings.m_src === 'text'
      ? (isFlow() ? 'Your text runs through the picture.' : (items.length ? items.length + ' letters, lightest first' : ''))
      : (items.length ? items.length + (items.length === 1 ? ' variant' : ' variants') + ', lightest first' : 'Built-in hexagon');
    $('capture').disabled = !(state.info && state.info.art.length) || state.settings.m_src === 'emoji' || state.settings.m_src === 'text';
    items.forEach(function (item, idx) {
      var cell = document.createElement('div');
      cell.className = 'ramp-cell';
      cell.draggable = true;
      var cv = document.createElement('canvas');
      cv.width = cv.height = 76;
      var n = document.createElement('span');
      n.textContent = idx + 1;
      cell.appendChild(cv);
      cell.appendChild(n);
      cell.addEventListener('dragstart', function (e) { e.dataTransfer.setData('text/plain', String(idx)); });
      cell.addEventListener('dragover', function (e) { e.preventDefault(); cell.classList.add('over'); });
      cell.addEventListener('dragleave', function () { cell.classList.remove('over'); });
      cell.addEventListener('drop', function (e) {
        e.preventDefault();
        moveVariant(+e.dataTransfer.getData('text/plain'), idx, items.length);
      });
      strip.appendChild(cell);
      P.preview.drawThumb(cv, item);
    });
  }

  function moveVariant(from, to, n) {
    if (from === to) return;
    var cur = state.settings.m_perm;
    var perm = (cur && cur.length === n) ? cur.slice() : Array.from({ length: n }, function (_, i) { return i; });
    perm.splice(to, 0, perm.splice(from, 1)[0]);
    state.settings.m_perm = perm;
    ST.save(state);
    renderRamp();
    schedulePreview();
  }

  /* ---- generate ---- */

  function setBusy(on) {
    state.busy = on;
    var g = $('gen');
    g.textContent = on ? 'Cancel' : 'Generate';
    g.classList.toggle('cancel', on);
    g.disabled = on ? false : !state.info;
    $('progress').hidden = true;
    renderSummary();
  }

  function generate() {
    if (state.busy) { state.cancel = true; status('Cancelling…'); return; }
    var i = state.info;
    if (!i) { status((state.infoError && state.infoError.message) || 'Select an image, letters or shapes first.', true); return; }
    state.cancel = false;
    setBusy(true);
    var t0 = Date.now(), tDraw = 0, geometry, items;
    status('Reading image…');
    acquire.acquire(i.image, acquire.neededPx(state.tab, state.settings)).then(function (img) {
      state.img = img;
      status('Reading shapes…');
      return readArt();
    }).then(function (read) {
      items = read;
      status('Calculating…');
      return generateFor(state.img, items);
    }).then(function (result) {
      geometry = result;
      if (geometry.needsPreset) {
        setBusy(false);
        status('');
        showPresetCard(true);
        return null;
      }
      state.geometry = geometry;
      state.previewItems = items;
      drawPreview();
      showPreviewInfo(geometry);
      return checkLimits(geometry);
    }).then(function (go) {
      if (!go) { if (state.busy) setBusy(false); return null; }
      setBusy(true);
      hideCard();
      tDraw = Date.now();
      status('Drawing ' + geometry.stats.count.toLocaleString('en-US') + ' objects…');
      return P.commit.commit(geometry, {
        info: i,
        settings: ST.clone(Object.assign({}, state.settings, { module: state.tab })),
        artUuids: items.filter(function (x) { return !x.builtin; }).map(function (x) { return x.uuid; }).filter(Boolean),
        items: items,
        expand: state.settings.out === 'expanded' && geometry.symbols.length > 0,
        onProgress: function (done, total) {
          var bar = $('progress');
          bar.hidden = false;
          bar.value = done / total * 100;
          status('Drawing ' + done.toLocaleString('en-US') + ' of ' + total.toLocaleString('en-US') + '…');
        },
        isCancelled: function () { return state.cancel; }
      }).then(function (r) {
        if (r.cancelled) { status('Cancelled. Nothing was added.'); return; }
        var note = geometry.warnings && geometry.warnings.length ? ' ' + geometry.warnings.join(' ') : '';
        status('Done: ' + geometry.stats.count.toLocaleString('en-US') + ' objects. Engine ' + geometry.stats.ms + ' ms, drawing ' + ((Date.now() - tDraw) / 1000).toFixed(1) + ' s.' + note);
      });
    }).catch(function (e) {
      status(errorText(e), true);
    }).then(function () {
      if (state.busy) setBusy(false);
      state.sig = '';
      poll();
    });
  }

  function checkLimits(geometry) {
    var v = R2V.index.validate(geometry, { limitsOff: state.limitsOff });
    if (v.level === 'ok') return true;
    return new Promise(function (resolve) {
      setBusy(false);
      var secs = Math.max(1, Math.round(v.estimateMs / 1000));
      var buttons = [
        ['Lower resolution', function () { lowerResolution(v); hideCard(); resolve(false); }]
      ];
      if (v.level === 'warn') {
        buttons.unshift(['Generate', function () { resolve(true); }]);
        showCard('limits', 'Large job', 'This will create ' + v.count.toLocaleString('en-US') + ' objects (about ' + secs + ' s).', buttons.concat([['Cancel', function () { hideCard(); resolve(false); }]]), true);
      } else {
        buttons.push(['Raise limits', function () { state.limitsOff = true; hideCard(); resolve(false); generate(); }]);
        status('');
        showCard('limits', 'Too many objects', v.reasons.join('. ') + '.', buttons, true);
      }
    });
  }

  function lowerResolution(v) {
    var key = { spots: 's_res', lines: 'l_res', mosaic: 'm_res' }[state.tab], LIM = R2V.index.LIMITS;
    var soft = state.geometry && state.geometry.symbols.length ? LIM.symbolsSoft : LIM.pathsSoft;
    var k = Math.min(0.9, Math.sqrt(soft / Math.max(1, v.count)));
    state.settings[key] = Math.max(2, Math.floor(state.settings[key] * k));
    ST.save(state);
    rebuild();
    schedulePreview();
  }

  /* ---- presets ---- */

  function fillPresets() {
    var sel = $('presetSel'), cur = sel.value;
    sel.textContent = '';
    var blank = document.createElement('option');
    blank.value = ''; blank.textContent = 'Choose…';
    sel.appendChild(blank);
    // every preset is listed on every tab; picking one goes to its tab
    ['lines', 'spots', 'mosaic'].forEach(function (tab) {
      var grp = document.createElement('optgroup');
      grp.label = { spots: 'Spots', lines: 'Lines', mosaic: 'Mosaic' }[tab];
      var add2 = function (value, label) {
        var o = document.createElement('option');
        o.value = value; o.textContent = label;
        grp.appendChild(o);
      };
      Object.keys(ST.BUILTIN_PRESETS).forEach(function (n) {
        if (ST.BUILTIN_PRESETS[n].tab === tab) add2('b:' + n, n);
      });
      Object.keys(state.userPresets).forEach(function (n) {
        if (state.userPresets[n].tab === tab) add2('u:' + n, n);
      });
      sel.appendChild(grp);
    });
    sel.value = cur;
    $('presetDelete').disabled = sel.value.indexOf('u:') !== 0;
    renderStrip();
  }

  function applyPreset(values) {
    for (var k in values) if (k in state.settings) state.settings[k] = ST.clone(values[k]);
    ST.save(state);
    rebuild();
    schedulePreview();
  }

  function tabKeys(tab) {
    var prefix = { spots: 's_', lines: 'l_', mosaic: 'm_' }[tab];
    return Object.keys(state.defaults).filter(function (k) { return k.indexOf(prefix) === 0 || !/^[slm]_/.test(k); });
  }

  /* ---- wiring ---- */

  function wire() {
    document.querySelectorAll('.tabs button').forEach(function (b) {
      b.addEventListener('click', function () {
        state.tab = b.dataset.t;
        state.geometry = null;
        hideCard();
        ST.save(state);
        rebuild();
        schedulePreview();
      });
    });
    $('gen').addEventListener('click', generate);
    $('live').addEventListener('change', function () { if ($('live').checked) schedulePreview(); });
    $('previewBox').addEventListener('toggle', drawPreview);
    $('helpBtn').addEventListener('click', function () {
      var b = $('helpBtn');
      b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') === 'true' ? 'false' : 'true');
      renderHelp();
    });
    document.querySelectorAll('[data-version]').forEach(function (el) { el.textContent = VERSION; });
    $('aboutBtn').addEventListener('click', function () { $('about').showModal(); });
    $('aboutClose').addEventListener('click', function () { $('about').close(); });
    // The licence ships beside index.html, so the box shows the exact text that came with this copy.
    $('licenceBtn').addEventListener('click', function () {
      var pre = $('licenceText'), open = pre.hidden;
      if (open && !pre.textContent) {
        try { pre.textContent = host.readText(host.extensionPath() + '/LICENSE'); }
        catch (_) { pre.textContent = 'The LICENSE file is missing from this copy. The licence is at moirecreative.studio.'; }
      }
      pre.hidden = !open;
      $('licenceBtn').setAttribute('aria-expanded', String(open));
    });
    // a click on the dimmed area around the box lands on the dialog itself
    $('about').addEventListener('click', function (e) { if (e.target === $('about')) $('about').close(); });
    document.querySelectorAll('[data-external]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        e.preventDefault();
        host.openExternal(a.getAttribute('href'));
      });
    });
    $('refresh').addEventListener('click', function () {
      acquire.clear();
      state.art = { key: '', items: [] };
      if (!state.info) { status('Select an image, letters or shapes first.', true); return; }
      status('Reading image…');
      acquire.acquire(state.info.image, acquire.neededPx(state.tab, state.settings)).then(function () {
        status('');
        runPreview();
      }, function (e) { status(errorText(e), true); });
    });
    $('expand').addEventListener('click', function () {
      if (!state.info || !state.info.resultUuid) { status('Select a Raster2Vec result first.', true); return; }
      host.call('r2v_expandResult', state.info.resultUuid).then(function (r) {
        status(r.expanded ? 'Expanded ' + r.expanded.toLocaleString('en-US') + ' symbols.' : 'This result has no symbols to expand.');
      }, function (e) { status(errorText(e), true); });
    });
    $('restore').addEventListener('click', function () {
      if (!state.info || !state.info.resultUuid) { status('Select a Raster2Vec result first.', true); return; }
      host.call('r2v_restoreSource', state.info.resultUuid).then(function () {
        status('Source image restored.');
        state.sig = '';
        poll();
      }, function (e) { status(errorText(e), true); });
    });
    $('capture').addEventListener('click', function () {
      if (!state.info || !state.info.art.length) { status('Select the shapes for your ramp first.', true); return; }
      var uuids = state.info.art.map(function (a) { return a.uuid; });
      host.call('r2v_readArt', JSON.stringify(uuids), JSON.stringify({ module: 'mosaic' })).then(function (r) {
        if (!r.items.length) { status('Nothing was captured: the selected shapes were deleted. Select them again.', true); return; }
        state.ramp = r.items;
        state.settings.m_src = 'captured';
        state.settings.m_perm = [];
        ST.save(state);
        rebuild();
        schedulePreview();
        status('Ramp captured: ' + r.items.length + ' variants.');
      }, function (e) { status(errorText(e), true); });
    });

    $('presetSel').addEventListener('change', function () {
      var v = $('presetSel').value;
      $('presetDelete').disabled = v.indexOf('u:') !== 0;
      choosePreset(v);
    });
    document.querySelectorAll('.rail [data-s]').forEach(function (b) {
      b.addEventListener('click', function () { showSection(b.dataset.s); });
    });
    $('presetExport').addEventListener('click', exportPresets);
    $('presetImport').addEventListener('click', importPresets);
    $('savedPlace').addEventListener('click', function () {
      var items = savedArtItems();
      if (!items) { status('Select an image, letters or shapes first: the saved ' + (state.tab === 'lines' ? 'guides are' : 'shapes are') + ' placed over it.', true); return; }
      host.call('r2v_placeArt', JSON.stringify(items)).then(function () {
        state.settings[ART_KEY[state.tab]] = '';
        ST.save(state);
        state.sig = '';
        status('Placed on the artboard and selected, so you can edit it.');
        poll();
      }, function (e) { status(errorText(e), true); });
    });
    $('savedClear').addEventListener('click', function () {
      state.settings[ART_KEY[state.tab]] = '';
      state.art = { key: '', items: [] };
      ST.save(state);
      rebuild();
      schedulePreview();
    });
    function setZoom(z) {
      state.zoom = Math.max(1, Math.min(8, z));
      $('zoomLabel').textContent = (state.zoom * 100) + '%';
      schedulePreview();
      drawPreview();
    }
    $('zoomIn').addEventListener('click', function () { setZoom(state.zoom * 2); });
    $('zoomOut').addEventListener('click', function () { setZoom(state.zoom / 2); });
    $('presetSel').addEventListener('change', markActivePreset);
    $('presetSave').addEventListener('click', function () {
      $('presetNameRow').hidden = false;
      $('presetName').value = '';
      $('presetName').focus();
    });
    function savePreset() {
      var name = $('presetName').value.trim();
      if (!name) { status('Type a name for the preset first.', true); $('presetName').focus(); return; }
      var tab = state.tab, values = {}, previous = savedEntry();
      tabKeys(tab).forEach(function (k) { values[k] = state.settings[k]; });
      // guides or shapes selected right now go into the preset, so it can stand on its own
      var selected = state.info && state.info.art.length && wantsArt();
      (selected ? readArt() : Promise.resolve(null)).then(function (items) {
        var entry = { tab: tab, values: ST.clone(values) }, note = '';
        if (items) {
          var saved = serialiseArt(items, tab);
          if (saved.art.length) { entry.art = saved.art; entry.values[ART_KEY[tab]] = name; }
          if (saved.dropped) note = ' ' + saved.dropped + ' pictures or similar couldn\'t be saved with it.';
        } else if (previous) {
          entry.art = previous.art;
          entry.values[ART_KEY[tab]] = name;
        }
        state.userPresets[name] = entry;
        if (state.thumbs) delete state.thumbs['u:' + name];
        state.stripKey = null;
        writePresetFile();
        $('presetNameRow').hidden = true;
        state.galleryDrawn = false;
        renderGallery();
        fillPresets();
        $('presetSel').value = 'u:' + name;
        $('presetDelete').disabled = false;
        status('Preset saved' + (entry.art ? ', including its ' + (tab === 'lines' ? 'guides' : 'shapes') : '') + '.' + note);
      }, function (e) { status(errorText(e), true); });
    }
    $('presetNameOk').addEventListener('click', savePreset);
    $('presetName').addEventListener('keydown', function (e) { if (e.key === 'Enter') savePreset(); });
    $('presetDelete').addEventListener('click', function () {
      var v = $('presetSel').value;
      if (v.indexOf('u:') !== 0) return;
      var removed = v.substring(2);
      delete state.userPresets[removed];
      state.stripKey = null;
      if (state.settings[ART_KEY[state.tab]] === removed) state.settings[ART_KEY[state.tab]] = '';
      writePresetFile();
      $('presetSel').value = '';
      state.galleryDrawn = false;
      renderGallery();
      rebuild();
      schedulePreview();
    });
    $('presetReset').addEventListener('click', function () {
      var values = {};
      tabKeys(state.tab).forEach(function (k) { values[k] = state.defaults[k]; });
      // on Lines the defaults are the moiré studio look
      $('presetSel').value = state.tab === 'lines' ? DEFAULT_PRESET : '';
      applyPreset(values);
    });
    global.addEventListener('resize', function () { drawPreview(); });
    document.addEventListener('visibilitychange', function () { if (!document.hidden) poll(); });
  }

  function applyTheme(skin) {
    var c = skin.panelBackgroundColor.color;
    var lum = (c.red * 0.2126 + c.green * 0.7152 + c.blue * 0.0722);
    var hexOf = function (r, g, b) {
      var h = function (v) { v = Math.max(0, Math.min(255, Math.round(v))); return (v < 16 ? '0' : '') + v.toString(16); };
      return '#' + h(r) + h(g) + h(b);
    };
    var d = lum < 128, shift = function (n) { return hexOf(c.red + n, c.green + n, c.blue + n); };
    var root = document.documentElement.style;
    root.setProperty('--bg', hexOf(c.red, c.green, c.blue));
    root.setProperty('--fg', d ? '#e6e6e6' : '#1f1f1f');
    root.setProperty('--dim', d ? '#acacac' : '#5a5a5a');
    root.setProperty('--field', d ? shift(-16) : shift(14));
    root.setProperty('--border', d ? shift(24) : shift(-30));
    root.setProperty('--hover', d ? shift(14) : shift(-12));
    // the logo's cyan and magenta on dark interfaces, deepened so they still show on light ones
    root.setProperty('--accent', d ? '#82e9f8' : '#0e7f96');
    root.setProperty('--accent-2', d ? '#f87eeb' : '#b72ba6');
    root.setProperty('--on-accent', d ? '#111111' : '#ffffff');
    if (skin.baseFontFamily) root.setProperty('--font', '"' + skin.baseFontFamily + '", "Segoe UI", Arial, sans-serif');
    if (skin.baseFontSize) root.setProperty('--size', Math.max(11, Math.min(14, skin.baseFontSize)) + 'px');
  }

  function start() {
    state.defaults = R2V.index.defaults();
    state.defaults.l_preset = 'outline';
    state.defaults.l_presetRemember = true;
    var saved = ST.load(state.defaults);
    state.settings = saved.settings;
    state.tab = saved.tab;
    state.section = saved.section;
    state.userPresets = saved.userPresets;
    readPresetFile();
    wire();
    try { host.theme(applyTheme); host.onDocumentChange(function () { state.swatchDoc = null; state.sig = ''; poll(); }); } catch (_) {}
    rebuild();
    if (saved.startOver) choosePreset(DEFAULT_PRESET);
    else if (saved.preset) { $('presetSel').value = saved.preset; $('presetDelete').disabled = saved.preset.indexOf('u:') !== 0; markActivePreset(); }
    drawPreview();
    pollLoop();
  }

  /* Never overlapping, and slower when Illustrator takes long to answer, so these checks
   * can't pile up on a heavy document. */
  function pollLoop() {
    var t0 = Date.now();
    poll().then(next, next);
    function next() {
      setTimeout(pollLoop, Math.max(1000, Math.min(10000, (Date.now() - t0) * 10)));
    }
  }

  /* Outside Illustrator (browser layout testing) tools/devhost.js stands in for the host. */
  if (global.__adobe_cep__) start();
  else {
    var dev = document.createElement('script');
    dev.src = 'tools/devhost.js';
    dev.onload = start;
    dev.onerror = function () { status('Open this panel from Illustrator: Window > Extensions > Raster2Vec.', true); };
    document.body.appendChild(dev);
  }

  global.R2VP.state = state;
})(window);
