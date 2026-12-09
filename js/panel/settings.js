/* settings.js - the control list, the controls built from it, saved settings and presets. */
(function (global) {
  'use strict';

  var INK = 'ink';

  /* group: module | image | advanced | colour | output. showIf gets (settings, ctx). */
  var SCHEMA = [
    // Spots
    { id: 's_shape', tab: 'spots', group: 'module', type: 'select', label: 'Shape', options: [['art', 'Selected shape'], ['circle', 'Circle'], ['square', 'Square'], ['diamond', 'Diamond'], ['star', 'Star'], ['hexagon', 'Hexagon'], ['triangle', 'Triangle'], ['line', 'Line']] },
    { id: 's_rot', tab: 'spots', group: 'module', type: 'num', label: 'Rotation', min: 0, max: 360, step: 1, unit: '°' },
    { id: 's_xo', tab: 'spots', group: 'module', type: 'num', label: 'X offset', min: -1, max: 1, step: 0.05 },
    { id: 's_yo', tab: 'spots', group: 'module', type: 'num', label: 'Y offset', min: -1, max: 1, step: 0.05 },
    { id: 's_size', tab: 'spots', group: 'size', type: 'num', label: 'Size', min: 20, max: 500, step: 5, unit: '%' },
    { id: 's_space', tab: 'spots', group: 'size', type: 'num', label: 'Spacing', min: 50, max: 400, step: 5, unit: '%' },
    { id: 's_layout', tab: 'spots', group: 'size', type: 'select', label: 'Layout', options: [['alternating', 'Alternating'], ['square', 'Square'], ['hex', 'Hex (packed rows)']] },
    { id: 's_place', tab: 'spots', group: 'module', type: 'select', label: 'Placement', options: [['grid', 'Grid'], ['random', 'Random (stipple)']] },
    { id: 's_seed', tab: 'spots', group: 'moduleAdv', type: 'num', label: 'Random seed', min: 1, max: 999, step: 1, showIf: function (s) { return s.s_place === 'random'; } },
    { id: 's_moire', tab: 'spots', group: 'moduleAdv', type: 'bool', label: 'moir\u00e9: add a second, turned screen', showIf: function (s) { return s.s_cm !== 'cmyk'; } },
    { id: 's_moireAngle', tab: 'spots', group: 'moduleAdv', type: 'num', label: 'moir\u00e9 angle', min: 0.5, max: 45, step: 0.5, unit: '°', showIf: function (s) { return s.s_moire && s.s_cm !== 'cmyk'; } },
    { id: 's_angle', tab: 'spots', group: 'moduleAdv', type: 'num', label: 'Grid angle', min: 0, max: 180, step: 1, unit: '°' },
    { id: 's_sizeMode', tab: 'spots', group: 'moduleAdv', type: 'select', label: 'Size follows', options: [['area', 'Area (true tone)'], ['linear', 'Width']] },
    { id: 's_min', tab: 'spots', group: 'moduleAdv', type: 'num', label: 'Min size', min: 0, max: 100, step: 1, unit: '%' },
    { id: 's_max', tab: 'spots', group: 'moduleAdv', type: 'num', label: 'Max size', min: 10, max: 300, step: 1, unit: '%' },
    { id: 's_rotTone', tab: 'spots', group: 'moduleAdv', type: 'num', label: 'Rotate by tone', min: -180, max: 180, step: 1, unit: '°' },
    { id: 's_merge', tab: 'spots', group: 'moduleAdv', type: 'bool', label: 'Merge built-in shapes into one compound path' },

    // Lines
    { id: 'l_preset', tab: 'lines', group: 'module', type: 'select', label: 'Pattern', options: [['', 'Ask me'], ['straight', 'Straight'], ['waves', 'Waves'], ['concentric', 'Concentric'], ['radial', 'Radial'], ['spiral', 'Spiral'], ['zigzagRadial', 'Zig-zag radial'], ['flow', 'Follow the image'], ['petals', 'Flower of life'], ['outline', 'Follow the outline']], showIf: function (s, c) { return !c.hasGuides; } },
    { id: 'l_vert', tab: 'lines', group: 'module', type: 'bool', label: 'Vertical', showIf: function (s, c) { return c.hasGuides || s.l_preset === 'straight' || s.l_preset === 'waves'; } },
    { id: 'l_size', tab: 'lines', group: 'size', type: 'num', label: 'Size', min: 20, max: 500, step: 5, unit: '%', showIf: isPetals },
    { id: 'l_space', tab: 'lines', group: 'size', type: 'num', label: 'Spacing', min: 50, max: 400, step: 5, unit: '%', showIf: isPetals },
    { id: 'l_res', tab: 'lines', group: 'size', type: 'num', label: 'Lines', min: 2, max: 400, step: 1, showIf: function (s, c) { return notOutline(s, c) && !isPetals(s, c); } },
    { id: 'l_fit', tab: 'lines', group: 'size', type: 'bool', label: 'Fit thickness to line spacing', showIf: notOutline },
    { id: 'l_th', tab: 'lines', group: 'size', type: 'num', label: 'Thickness', min: 1, max: 200, step: 1, unit: '%', showIf: function (s, c) { return s.l_fit && notOutline(s, c); } },
    { id: 'l_th', tab: 'lines', group: 'size', type: 'num', label: 'Thickness', min: 0.1, max: 40, step: 0.1, unit: 'pt', showIf: function (s, c) { return !s.l_fit && notOutline(s, c); }, key: 'l_th_pt' },
    { id: 'l_acc', tab: 'lines', group: 'module', type: 'num', label: 'Accuracy', min: 8, max: 1000, step: 1, showIf: notPetals },
    { id: 'l_sm', tab: 'lines', group: 'module', type: 'num', label: 'Smoothing', min: 0, max: 50, step: 0.5, unit: 'pt', showIf: notPetals },
    { id: 'l_amp', tab: 'lines', group: 'module', type: 'num', label: 'Amplitude', min: 0, max: 0.3, step: 0.005, showIf: function (s, c) { return !c.hasGuides && (s.l_preset === 'waves' || s.l_preset === 'zigzagRadial'); } },
    { id: 'l_freq', tab: 'lines', group: 'module', type: 'num', label: 'Waves', min: 0.25, max: 12, step: 0.25, showIf: function (s, c) { return !c.hasGuides && s.l_preset === 'waves'; } },
    { id: 'l_phase', tab: 'lines', group: 'module', type: 'num', label: 'Drift', min: 0, max: 0.2, step: 0.005, showIf: function (s, c) { return !c.hasGuides && s.l_preset === 'waves'; } },
    { id: 'l_teeth', tab: 'lines', group: 'module', type: 'num', label: 'Teeth', min: 1, max: 40, step: 1, showIf: function (s, c) { return !c.hasGuides && s.l_preset === 'zigzagRadial'; } },
    { id: 'l_zzAlt', tab: 'lines', group: 'module', type: 'bool', label: 'Mirror every other spoke', showIf: function (s, c) { return !c.hasGuides && s.l_preset === 'zigzagRadial'; } },
    { id: 'l_hole', tab: 'lines', group: 'module', type: 'num', label: 'Centre hole', min: 0, max: 0.6, step: 0.01, showIf: isRound },
    { id: 'l_cx', tab: 'lines', group: 'module', type: 'num', label: 'Centre X', min: -1, max: 1, step: 0.01, showIf: isRound },
    { id: 'l_cy', tab: 'lines', group: 'module', type: 'num', label: 'Centre Y', min: -1, max: 1, step: 0.01, showIf: isRound },
    { id: 'l_petal', tab: 'lines', group: 'size', type: 'num', label: 'Petal width', min: 2, max: 40, step: 1, unit: '%', showIf: isPetals },
    { id: 'l_edgeW', tab: 'lines', group: 'size', type: 'num', label: 'Edge lines', min: 5, max: 200, step: 1, unit: '%', showIf: isPetals },
    { id: 'l_outLines', tab: 'lines', group: 'size', type: 'num', label: 'Lines per stroke', min: 2, max: 40, step: 1, showIf: isOutline },
    { id: 'l_outWeight', tab: 'lines', group: 'size', type: 'num', label: 'Line weight', min: 15, max: 85, step: 1, unit: '%', showIf: isOutline },
    { id: 'l_outSm', tab: 'lines', group: 'module', type: 'num', label: 'Smoothness', min: 0, max: 40, step: 1, unit: '%', showIf: isOutline },
    { id: 'l_outOpen', tab: 'lines', group: 'module', type: 'bool', label: 'Let lines run off flat stroke ends', showIf: isOutline },
    { id: 'l_outClean', tab: 'lines', group: 'module', type: 'num', label: 'Clean rough edges', min: 0, max: 5, step: 0.25, showIf: isOutline },
    { id: 'l_moire', tab: 'lines', group: 'module', type: 'bool', label: 'moir\u00e9: add a second, turned set of lines', showIf: notPetals },
    { id: 'l_moireAngle', tab: 'lines', group: 'module', type: 'num', label: 'moir\u00e9 angle', min: 0.5, max: 45, step: 0.5, unit: '°', showIf: function (s) { return s.l_moire; } },
    { id: 'l_hatch', tab: 'lines', group: 'module', type: 'bool', label: 'Cross-hatch the dark areas', showIf: notPetals },
    { id: 'l_hatchAngle', tab: 'lines', group: 'module', type: 'num', label: 'Hatch angle', min: 0, max: 180, step: 1, unit: '°', showIf: function (s) { return s.l_hatch; } },
    { id: 'l_hatchThr', tab: 'lines', group: 'module', type: 'num', label: 'Hatch from', min: 0, max: 0.95, step: 0.01, showIf: function (s) { return s.l_hatch; } },
    { id: 'l_minW', tab: 'lines', group: 'moduleAdv', type: 'num', label: 'Min width', min: 0, max: 5, step: 0.05, unit: 'pt', showIf: notOutline },
    { id: 'l_resp', tab: 'lines', group: 'moduleAdv', type: 'num', label: 'Response', min: 0.3, max: 3, step: 0.05, showIf: notOutline },
    { id: 'l_bunch', tab: 'lines', group: 'moduleAdv', type: 'num', label: 'Bunch', min: 0, max: 1.5, step: 0.05, showIf: notOutline },
    { id: 'l_clip', tab: 'lines', group: 'moduleAdv', type: 'select', label: 'Clip', options: [['auto', 'Auto'], ['image', 'To image'], ['alpha', 'To opaque area'], ['none', 'None (run past image)']], showIf: notOutline },
    { id: 'l_cap', tab: 'lines', group: 'moduleAdv', type: 'select', label: 'Line ends', options: [['round', 'Round'], ['butt', 'Flat']], showIf: notOutline },
    { id: 'l_simp', tab: 'lines', group: 'moduleAdv', type: 'num', label: 'Simplify', min: 0, max: 1, step: 0.01, unit: 'pt', showIf: notOutline },
    { id: 'l_gap', tab: 'lines', group: 'moduleAdv', type: 'num', label: 'Break below', min: 0, max: 2, step: 0.01, unit: 'pt', showIf: notOutline },
    { id: 'l_blendSteps', tab: 'lines', group: 'moduleAdv', type: 'bool', label: 'Use a Blend\'s own steps as the lines', showIf: function (s, c) { return c.hasBlend; } },

    // Mosaic
    { id: 'm_src', tab: 'mosaic', group: 'module', type: 'select', label: 'Ramp from', options: [['auto', 'Selection'], ['captured', 'Captured ramp'], ['emoji', 'Emoji'], ['text', 'Letters and text']] },
    { id: 'm_textMode', tab: 'mosaic', group: 'module', type: 'select', label: 'Text use', options: [['flow', 'Paragraph through the picture'], ['ramp', 'Letters by brightness']], showIf: function (s) { return s.m_src === 'text'; } },
    { id: 'm_text', tab: 'mosaic', group: 'module', type: 'textarea', label: 'Text', showIf: function (s) { return s.m_src === 'text' && s.m_textMode === 'flow'; } },
    { id: 'm_chars', tab: 'mosaic', group: 'module', type: 'text', label: 'Letters', showIf: function (s) { return s.m_src === 'text' && s.m_textMode === 'ramp'; } },
    { id: 'm_font', tab: 'mosaic', group: 'module', type: 'font', label: 'Font', showIf: function (s) { return s.m_src === 'text'; } },
    { id: 'm_textMin', tab: 'mosaic', group: 'module', type: 'num', label: 'Smallest', min: 0, max: 100, step: 1, unit: '%', showIf: function (s) { return s.m_src === 'text' && s.m_textMode === 'flow'; } },
    { id: 'm_emoji', tab: 'mosaic', group: 'module', type: 'text', label: 'Emoji', showIf: function (s) { return s.m_src === 'emoji'; } },
    { id: 'm_order', tab: 'mosaic', group: 'module', type: 'select', label: 'Ramp order', options: [['auto', 'Auto'], ['tone', 'By darkness (measured)'], ['ltr', 'Left to right'], ['rtl', 'Right to left'], ['ttb', 'Top to bottom'], ['btt', 'Bottom to top'], ['stackUp', 'Stacking, bottom to top'], ['stackDown', 'Stacking, top to bottom']], showIf: notFlow },
    { id: 'm_rev', tab: 'mosaic', group: 'module', type: 'bool', label: 'Reverse ramp', showIf: notFlow },
    { id: 'm_size', tab: 'mosaic', group: 'size', type: 'num', label: 'Size', min: 20, max: 500, step: 5, unit: '%' },
    { id: 'm_space', tab: 'mosaic', group: 'size', type: 'num', label: 'Spacing', min: 50, max: 400, step: 5, unit: '%' },
    { id: 'm_layout', tab: 'mosaic', group: 'size', type: 'select', label: 'Layout', options: [['hexAuto', 'Hex (auto)'], ['hexPointy', 'Hex, pointy top'], ['hexFlat', 'Hex, flat top'], ['square', 'Square'], ['brick', 'Brick']] },
    { id: 'm_shape', tab: 'mosaic', group: 'module', type: 'select', label: 'Built-in cell', options: [['hexagon', 'Hexagon'], ['square', 'Square'], ['circle', 'Circle']], showIf: function (s, c) { return s.m_src === 'auto' && !c.hasArt; } },
    { id: 'm_dither', tab: 'mosaic', group: 'moduleAdv', type: 'bool', label: 'Dither between variants' },
    { id: 'm_skipLight', tab: 'mosaic', group: 'moduleAdv', type: 'bool', label: 'Leave the lightest variant empty' },
    { id: 'm_rotMode', tab: 'mosaic', group: 'moduleAdv', type: 'select', label: 'Rotation', options: [['fixed', 'Fixed'], ['tone', 'By tone'], ['random', 'Random']] },
    { id: 'm_rot', tab: 'mosaic', group: 'moduleAdv', type: 'num', label: 'Angle', min: 0, max: 360, step: 1, unit: '°', showIf: function (s) { return s.m_rotMode !== 'random'; } },
    { id: 'm_jit', tab: 'mosaic', group: 'moduleAdv', type: 'num', label: 'Jitter', min: 0, max: 100, step: 1, unit: '%' },
    { id: 'm_seed', tab: 'mosaic', group: 'moduleAdv', type: 'num', label: 'Seed', min: 1, max: 999, step: 1, showIf: function (s) { return s.m_rotMode === 'random' || s.m_jit > 0; } },
    { id: 'm_angle', tab: 'mosaic', group: 'moduleAdv', type: 'num', label: 'Grid angle', min: 0, max: 180, step: 1, unit: '°' },

    // Image
    { id: 'autoLv', group: 'image', type: 'bool', label: 'Use the image\'s full tonal range' },
    { id: 'con', group: 'image', type: 'num', label: 'Contrast', min: 0, max: 3, step: 0.01 },
    { id: 'bri', group: 'image', type: 'num', label: 'Brightness', min: -1, max: 1, step: 0.01 },
    { id: 'inv', group: 'image', type: 'bool', label: 'Invert' },
    { id: 'gam', group: 'image', type: 'num', label: 'Gamma', min: 0.2, max: 5, step: 0.01 },
    { id: 'blur', group: 'image', type: 'num', label: 'Blur', min: 0, max: 20, step: 1, unit: 'px' },
    { id: 'black', group: 'image', type: 'num', label: 'Black point', min: 0, max: 1, step: 0.01 },
    { id: 'white', group: 'image', type: 'num', label: 'White point', min: 0, max: 1, step: 0.01 },
    { id: 'useAlpha', group: 'image', type: 'bool', label: 'Skip transparent areas' },

    // Colour
    { id: 's_cm', tab: 'spots', group: 'colour', type: 'select', label: 'Colour', options: [['art', 'Shape\'s own'], ['ink', 'Ink'], ['image', 'From image'], ['duo', 'Two inks by tone'], ['cmyk', 'CMYK halftone (4 screens)']] },
    { id: 's_ink', tab: 'spots', group: 'colour', type: INK, label: 'Ink', showIf: function (s) { return s.s_cm === 'ink' || s.s_cm === 'duo'; } },
    { id: 's_ink2', tab: 'spots', group: 'colour', type: INK, label: 'Dark ink', showIf: function (s) { return s.s_cm === 'duo'; } },
    { id: 'l_cm', tab: 'lines', group: 'colour', type: 'select', label: 'Colour', options: [['ink', 'Ink'], ['image', 'From image'], ['duo', 'Two inks by tone']], showIf: notOutline },
    { id: 'l_ink', tab: 'lines', group: 'colour', type: INK, label: 'Ink', showIf: function (s, c) { return s.l_cm !== 'image' || isOutline(s, c); } },
    { id: 'l_ink2', tab: 'lines', group: 'colour', type: INK, label: 'Dark ink', showIf: function (s, c) { return s.l_cm === 'duo' && !isPetals(s, c) && notOutline(s, c); } },
    { id: 'l_ink2', key: 'l_ink2_edge', tab: 'lines', group: 'colour', type: INK, label: 'Edge ink', showIf: function (s, c) { return s.l_cm === 'ink' && isPetals(s, c); } },
    { id: 'l_segLen', tab: 'lines', group: 'colour', type: 'num', label: 'Segment', min: 1, max: 50, step: 1, unit: 'pt', showIf: function (s, c) { return s.l_cm === 'image' && notOutline(s, c); } },
    { id: 'l_colSteps', tab: 'lines', group: 'colour', type: 'num', label: 'Colour levels', min: 2, max: 32, step: 1, showIf: function (s, c) { return s.l_cm === 'image' && notOutline(s, c); } },
    { id: 'm_cm', tab: 'mosaic', group: 'colour', type: 'select', label: 'Colour', options: [['art', 'Art\'s own'], ['ink', 'Ink'], ['image', 'From image']] },
    { id: 'm_ink', tab: 'mosaic', group: 'colour', type: INK, label: 'Ink', showIf: function (s) { return s.m_cm === 'ink'; } },
    { id: 'inkRichBlack', group: 'colour', type: 'bool', label: 'Black ink as rich black', showIf: function (s, c) { return c.colorSpace === 'CMYK'; } },

    // Output
    { id: 'out', group: 'output', type: 'select', label: 'Output', options: [['auto', 'Auto'], ['symbols', 'Symbols'], ['expanded', 'Expanded paths']], showIf: function (s, c) { return c.tab !== 'lines'; } },
    { id: 'clipFrame', group: 'output', type: 'bool', label: 'Clip to the image\'s edge' },
    { id: 'bg', group: 'output', type: 'bool', label: 'Add a background' },
    { id: 'bgInk', group: 'output', type: INK, label: 'Background', showIf: function (s) { return s.bg; } },
    { id: 'bgPad', group: 'output', type: 'num', label: 'Margin', min: 0, max: 40, step: 1, unit: '%', showIf: function (s) { return s.bg; } },
    { id: 'replace', group: 'output', type: 'bool', label: 'Replace the previous result' },
    { id: 'srcAfter', group: 'output', type: 'select', label: 'Source image', options: [['move', 'Hide on "R2V Source" layer'], ['hide', 'Hide'], ['leave', 'Leave visible']] }
  ];

  function isPetals(s, c) { return !c.hasGuides && s.l_preset === 'petals'; }
  function isOutline(s, c) { return !c.hasGuides && s.l_preset === 'outline'; }
  function notOutline(s, c) { return !isOutline(s, c); }
  function notPetals(s, c) { return !isPetals(s, c) && notOutline(s, c); }

  function notFlow(s) { return !(s.m_src === 'text' && s.m_textMode === 'flow'); }

  function isRound(s, c) {
    return !c.hasGuides && (s.l_preset === 'radial' || s.l_preset === 'zigzagRadial' || s.l_preset === 'concentric' || s.l_preset === 'spiral');
  }

  /* The side tabs. 'presets' is not built from the schema: main.js fills it. */
  var SECTIONS = [
    { key: 'presets', title: 'Presets' },
    { key: 'size', title: 'Size and spacing' },
    { key: 'module', title: 'Pattern' },
    { key: 'image', title: 'Image' },
    { key: 'colour', title: 'Colour' },
    { key: 'output', title: 'Output' },
    { key: 'moduleAdv', title: 'More' }
  ];

  var STORE = 'r2v.settings.v1';
  /* Raised when a release should start everyone again on the default preset. */
  var STORE_VERSION = 2;

  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  function load(defaults) {
    var data = null;
    try { data = JSON.parse(localStorage.getItem(STORE)); } catch (_) {}
    var s = clone(defaults);
    if (data && data.settings) for (var k in data.settings) if (k in s) s[k] = data.settings[k];
    var stale = !data || data.v !== STORE_VERSION;
    if (!s.l_presetRemember) s.l_preset = null;
    return {
      settings: s, tab: (!stale && data.tab) || 'lines', section: (!stale && data.section) || 'module',
      preset: stale ? '' : data.preset || '', startOver: stale, userPresets: (data && data.userPresets) || {}
    };
  }

  var saveTimer = 0;
  function save(state) {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      try { localStorage.setItem(STORE, JSON.stringify({ v: STORE_VERSION, tab: state.tab, section: state.section, preset: document.getElementById('presetSel').value, settings: state.settings, userPresets: state.userPresets })); } catch (_) {}
    }, 250);
  }

  /* Starting points that reproduce the reference artwork. */
  var BUILTIN_PRESETS = {
    // the studio's own look, first in every list and the one the panel starts on
    'moir\u00e9 studio': { tab: 'lines', l_preset: 'outline', l_outLines: 7, l_outWeight: 56, l_outSm: 10, l_outClean: 1, l_outOpen: true, l_cm: 'ink', l_ink: { hex: '#000000' } },
    // Spots
    'Halftone stars': { tab: 'spots', s_shape: 'star', s_scale: 114, s_res: 34, con: 1.4, s_layout: 'alternating', s_cm: 'ink', s_ink: { hex: '#5a55c8' } },
    'Newspaper dots': { tab: 'spots', s_shape: 'circle', s_res: 70, s_layout: 'square', s_angle: 45, s_cm: 'ink', con: 1.2 },
    'Fine halftone': { tab: 'spots', s_shape: 'circle', s_res: 140, s_layout: 'hex', s_cm: 'ink' },
    'Square pixels': { tab: 'spots', s_shape: 'square', s_res: 40, s_layout: 'square', s_cm: 'ink', s_scale: 100 },
    'Diamond screen': { tab: 'spots', s_shape: 'diamond', s_res: 55, s_layout: 'alternating', s_cm: 'ink', s_ink: { hex: '#14203f' }, s_scale: 110 },
    'Coloured dots': { tab: 'spots', s_shape: 'circle', s_res: 60, s_layout: 'hex', s_cm: 'image', s_scale: 110 },
    'CMYK halftone': { tab: 'spots', s_shape: 'circle', s_res: 70, s_layout: 'square', s_cm: 'cmyk', s_scale: 100 },
    'Stipple': { tab: 'spots', s_shape: 'circle', s_res: 110, s_place: 'random', s_scale: 75, s_cm: 'ink', s_min: 0 },
    'moir\u00e9 dots': { tab: 'spots', s_shape: 'circle', s_res: 60, s_layout: 'square', s_moire: true, s_moireAngle: 5, s_scale: 70, s_cm: 'ink' },
    // Lines
    'Engraving waves': { tab: 'lines', l_res: 60, l_fit: true, l_th: 95, l_sm: 4, l_preset: 'waves', l_amp: 0.04, l_freq: 2, l_cm: 'ink', l_ink: { hex: '#14203f' } },
    'Banknote engraving': { tab: 'lines', l_res: 110, l_th: 85, l_sm: 1.5, l_preset: 'waves', l_amp: 0.012, l_freq: 3, l_cm: 'ink', l_ink: { hex: '#1f4a3a' } },
    'Woodcut': { tab: 'lines', l_res: 34, l_th: 100, l_sm: 4, l_preset: 'straight', con: 1.6, l_cm: 'ink', l_ink: { hex: '#000000' } },
    'Vertical lines': { tab: 'lines', l_res: 70, l_th: 90, l_preset: 'straight', l_vert: true, l_cm: 'ink', l_ink: { hex: '#000000' } },
    'Stepped lines': { tab: 'lines', l_res: 90, l_acc: 16, l_sm: 0, l_preset: 'straight', l_cap: 'butt', l_th: 90, l_cm: 'ink', l_ink: { hex: '#000000' } },
    'Spiral portrait': { tab: 'lines', l_res: 45, l_preset: 'spiral', l_hole: 0.01, l_th: 90, l_cm: 'ink', l_ink: { hex: '#000000' } },
    'Concentric rings': { tab: 'lines', l_res: 50, l_preset: 'concentric', l_hole: 0.02, l_th: 90, l_cm: 'ink', l_ink: { hex: '#000000' } },
    'Trippy radial': { tab: 'lines', l_res: 90, l_preset: 'zigzagRadial', l_teeth: 14, l_amp: 0.06, l_hole: 0.06, l_th: 95, l_sm: 1, l_cm: 'ink', l_ink: { hex: '#2a2018' } },
    'moir\u00e9 lines': { tab: 'lines', l_res: 70, l_preset: 'straight', l_moire: true, l_moireAngle: 4, l_th: 60, l_sm: 2, l_cm: 'ink', l_ink: { hex: '#000000' } },
    'Cross-hatch': { tab: 'lines', l_res: 60, l_preset: 'straight', l_hatch: true, l_hatchThr: 0.45, l_th: 70, l_sm: 2, l_cm: 'ink', l_ink: { hex: '#14203f' } },
    'Flower of life': { tab: 'lines', l_preset: 'petals', l_res: 14, l_th: 3, l_petal: 14, l_edgeW: 40, l_minW: 0.1, l_resp: 0.6, l_cm: 'ink', l_ink: { hex: '#e6db9c' }, l_ink2: { hex: '#ffffff' }, inv: true, bg: true, bgInk: { hex: '#46090b' }, bgPad: 8 },
    'Follow the image': { tab: 'lines', l_res: 50, l_preset: 'flow', l_th: 80, l_sm: 3, con: 1.2, l_cm: 'ink', l_ink: { hex: '#14203f' } },
    // Mosaic
    'Hex mosaic': { tab: 'mosaic', m_res: 30, m_layout: 'hexPointy', m_shape: 'hexagon', m_cm: 'ink', m_ink: { hex: '#000000' }, m_sp: 100 },
    'Hex colour': { tab: 'mosaic', m_res: 40, m_layout: 'hexPointy', m_shape: 'hexagon', m_cm: 'image', m_sp: 100 },
    'Colour pixels': { tab: 'mosaic', m_res: 50, m_layout: 'square', m_shape: 'square', m_cm: 'image', m_sp: 100 },
    'Brick pattern': { tab: 'mosaic', m_res: 40, m_layout: 'brick', m_shape: 'square', m_cm: 'image', m_sp: 110 },
    'Emoji mosaic': { tab: 'mosaic', m_src: 'emoji', m_emoji: '🍄🍑🍕🍆🐐', m_res: 28, m_layout: 'brick', m_sp: 125, m_scale: 100, m_cm: 'art', m_order: 'tone', m_rev: false, m_perm: [] },
    'Text portrait': { tab: 'mosaic', m_src: 'text', m_textMode: 'flow', m_text: 'moiré ', m_res: 90, m_layout: 'square', m_sp: 100, m_scale: 170, m_textMin: 15, m_cm: 'ink', m_ink: { hex: '#000000' }, m_perm: [] },
    'Letter shading': { tab: 'mosaic', m_src: 'text', m_textMode: 'ramp', m_chars: '.:+*#@', m_res: 60, m_layout: 'square', m_sp: 100, m_scale: 130, m_cm: 'ink', m_ink: { hex: '#000000' }, m_order: 'tone', m_rev: false, m_perm: [] },
    'ASCII art': { tab: 'mosaic', m_src: 'text', m_textMode: 'ramp', m_chars: ' .,:;i1tfLCG08@'.replace(' ', ''), m_font: 'CourierNewPSMT', m_res: 80, m_layout: 'square', m_sp: 100, m_scale: 120, m_cm: 'ink', m_ink: { hex: '#000000' }, m_order: 'tone', m_rev: false, m_perm: [] },
    'Dithered letters': { tab: 'mosaic', m_src: 'text', m_textMode: 'ramp', m_chars: '.+#', m_res: 70, m_layout: 'square', m_scale: 130, m_dither: true, m_cm: 'ink', m_ink: { hex: '#000000' }, m_order: 'tone', m_rev: false, m_perm: [] },
    'Flower mosaic': { tab: 'mosaic', m_res: 26, m_layout: 'hexAuto', m_cm: 'art', m_order: 'tone', m_sp: 130 }
  };

  /* Rows are rebuilt on tab switches and whenever a control's visibility changes. */
  function build(root, tab, state, ctx, onChange) {
    root.textContent = '';
    visible(state.section, tab, state.settings, ctx).forEach(function (d) { root.appendChild(row(d, tab, state, ctx, onChange)); });
    var text = state.section === 'size' ? sizeNote(tab, state.settings, ctx) : '';
    if (text) {
      var note = el('p', 'hint size-note');
      note.id = 'sizeNote';
      note.textContent = text;
      root.appendChild(note);
    }
  }

  /* Puts Size and Spacing in plain numbers: what they come to on this image. */
  function sizeNote(tab, s, ctx) {
    if (tab === 'lines' && (ctx.hasGuides || s.l_preset !== 'petals')) return '';
    var res = { spots: s.s_res, lines: s.l_res, mosaic: s.m_res }[tab];
    var size = { spots: s.s_size, lines: s.l_size, mosaic: s.m_size }[tab];
    var fit = Math.max(1, Math.round(global.R2V.index.across(s, tab)));
    var word = { spots: 'spots', lines: 'flowers', mosaic: 'cells' }[tab];
    var text = fit + ' ' + word + ' across';
    if (ctx.imageWidth) {
      var k = tab === 'spots' ? s.s_scale / 100 : tab === 'mosaic' ? s.m_scale / s.m_sp : 1;
      text += ', each about ' + Math.max(0.1, Math.round(ctx.imageWidth / res * size / 100 * k * 10) / 10) + ' pt';
    }
    return text;
  }

  function hasRows(section, tab, s, ctx) { return section === 'presets' || visible(section, tab, s, ctx).length > 0; }

  function visible(group, tab, s, ctx) {
    return SCHEMA.filter(function (d) {
      return d.group === group && (!d.tab || d.tab === tab) && (!d.showIf || d.showIf(s, ctx));
    });
  }

  function el(tag, cls) { var e = document.createElement(tag); if (cls) e.className = cls; return e; }

  function fmt(v, step) {
    var dec = step < 0.01 ? 3 : step < 0.1 ? 2 : step < 1 ? (String(step).split('.')[1] || '').length : 0;
    return (+v).toFixed(dec);
  }

  function row(d, tab, state, ctx, onChange) {
    var s = state.settings, id = 'c_' + (d.key || d.id);
    if (d.type === 'bool') {
      var r = el('div', 'row chk-row'), lab = el('label', 'chk'), cb = el('input');
      cb.type = 'checkbox'; cb.id = id; cb.checked = !!s[d.id];
      cb.addEventListener('change', function () { s[d.id] = cb.checked; onChange(d, true); });
      lab.appendChild(cb);
      lab.appendChild(document.createTextNode(' ' + d.label));
      r.appendChild(lab);
      return r;
    }
    var rw = el('div', 'row ' + d.type), label = el('label');
    label.htmlFor = id;
    label.textContent = d.label;
    label.title = 'Double-click to reset';
    label.addEventListener('dblclick', function () {
      s[d.id] = clone(state.defaults[d.id]);
      onChange(d, true);
    });
    rw.appendChild(label);
    var val = el('div', 'val');
    if (d.type === 'select') {
      var sel = el('select');
      sel.id = id;
      d.options.forEach(function (o) {
        var op = el('option');
        op.value = o[0]; op.textContent = o[1];
        sel.appendChild(op);
      });
      sel.value = s[d.id] == null ? '' : s[d.id];
      sel.addEventListener('change', function () { s[d.id] = sel.value === '' ? null : sel.value; onChange(d, true); });
      val.appendChild(sel);
    } else if (d.type === 'font') {
      var fs = el('select'), list = ctx.fonts || [], cur = s[d.id], known = false;
      fs.id = id;
      list.forEach(function (f) {
        var op = el('option');
        op.value = f.name; op.textContent = f.family + ' ' + f.style;
        if (f.name === cur) known = true;
        fs.appendChild(op);
      });
      if (!known) {   // the list is still loading, or this font isn't on this machine
        var keep = el('option');
        keep.value = cur; keep.textContent = cur;
        fs.insertBefore(keep, fs.firstChild);
      }
      fs.value = cur;
      fs.addEventListener('change', function () { s[d.id] = fs.value; onChange(d, true); });
      val.appendChild(fs);
    } else if (d.type === 'text' || d.type === 'textarea') {
      var tx = el(d.type === 'text' ? 'input' : 'textarea');
      if (d.type === 'text') tx.type = 'text'; else tx.rows = 4;
      tx.id = id; tx.value = s[d.id] == null ? '' : s[d.id];
      tx.addEventListener('change', function () { s[d.id] = tx.value; onChange(d, true); });
      val.appendChild(tx);
    } else if (d.type === 'num') {
      var num = el('input'), range = el('input');
      num.type = 'number'; num.id = id; num.min = d.min; num.max = d.max; num.step = d.step;
      num.value = fmt(s[d.id], d.step);
      if (d.unit) num.title = d.unit;
      range.type = 'range'; range.min = d.min; range.max = d.max; range.step = d.step; range.value = s[d.id];
      range.setAttribute('aria-label', d.label);
      range.addEventListener('input', function () {
        s[d.id] = +range.value;
        num.value = fmt(range.value, d.step);
        onChange(d, false);
      });
      num.addEventListener('change', function () {
        var v = Math.max(d.min, Math.min(d.max, +num.value || 0));
        s[d.id] = v; num.value = fmt(v, d.step); range.value = v;
        onChange(d, false);
      });
      val.appendChild(num);
      var r2 = el('span');
      r2.style.display = 'grid';
      r2.style.gridTemplateColumns = d.unit ? '1fr auto' : '1fr';
      r2.style.gap = '4px';
      r2.style.alignItems = 'center';
      r2.appendChild(range);
      if (d.unit) { var u = el('span', 'unit'); u.textContent = d.unit; r2.appendChild(u); }
      val.appendChild(r2);
    } else if (d.type === INK) {
      val.appendChild.apply(val, [inkSelect(d, id, state, ctx, onChange)]);
      var col = el('input');
      col.type = 'color';
      col.value = (s[d.id] && s[d.id].hex) || '#000000';
      col.disabled = !!(s[d.id] && s[d.id].swatch);
      col.setAttribute('aria-label', d.label + ' colour');
      col.addEventListener('input', function () { s[d.id] = { hex: col.value, swatch: null }; onChange(d, false); });
      val.appendChild(col);
    }
    rw.appendChild(val);
    return rw;
  }

  function inkSelect(d, id, state, ctx, onChange) {
    var s = state.settings, sel = el('select'), custom = el('option');
    sel.id = id;
    custom.value = ''; custom.textContent = 'Custom colour';
    sel.appendChild(custom);
    (ctx.swatches || []).forEach(function (w) {
      var op = el('option');
      op.value = w.name;
      op.textContent = w.name + (w.kind === 'spot' ? ' (spot)' : w.kind === 'global' ? ' (global)' : '');
      sel.appendChild(op);
    });
    var cur = s[d.id] && s[d.id].swatch;
    sel.value = cur || '';
    if (cur && sel.value !== cur) sel.value = '';   // the swatch isn't in this document
    sel.addEventListener('change', function () {
      var hit = (ctx.swatches || []).filter(function (w) { return w.name === sel.value; })[0];
      s[d.id] = hit ? { hex: hit.hex, swatch: hit.name, cmyk: hit.cmyk || null } : { hex: (s[d.id] && s[d.id].hex) || '#000000', swatch: null };
      onChange(d, true);
    });
    return sel;
  }

  global.R2VP.settings = { SECTIONS: SECTIONS, hasRows: hasRows, sizeNote: sizeNote, SCHEMA: SCHEMA, BUILTIN_PRESETS: BUILTIN_PRESETS, build: build, load: load, save: save, clone: clone };
})(window);
