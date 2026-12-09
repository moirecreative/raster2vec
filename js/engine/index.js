/* index.js - R2V.generate(), defaults, validation and job-size limits. */
(function (root, factory) {
  var deps = (typeof module === 'object' && module.exports)
    ? {
      image: require('./image'), geom: require('./geom'), lattice: require('./lattice'),
      spots: require('./spots'), lines: require('./lines'), mosaic: require('./mosaic')
    }
    : {
      image: (root.R2V || {}).image, geom: (root.R2V || {}).geom, lattice: (root.R2V || {}).lattice,
      spots: (root.R2V || {}).spots, lines: (root.R2V || {}).lines, mosaic: (root.R2V || {}).mosaic
    };
  var m = factory(deps);
  if (typeof module === 'object' && module.exports) module.exports = m;
  else (root.R2V = root.R2V || {}).index = m;
})(typeof window !== 'undefined' ? window : globalThis, function (d) {
  'use strict';

  var DEFAULTS = {
    s_res: 64, s_size: 100, s_space: 100, con: 1, bri: 0, gam: 1, blur: 0, black: 0, white: 1, inv: false, useAlpha: true, autoLv: true,
    out: 'auto', replace: true, srcAfter: 'move', inkRichBlack: false,
    s_shape: 'art', s_scale: 100, s_min: 5, s_max: 300, s_sizeMode: 'area',
    s_rot: 0, s_rotTone: 0, s_xo: 0, s_yo: 0, s_layout: 'alternating', s_angle: 0,
    s_cm: 'art', s_ink: { hex: '#000000' }, s_ink2: { hex: '#000000' }, s_merge: true,
    s_place: 'grid', s_seed: 1, s_moire: false, s_moireAngle: 4, s_art: '',
    s_place: 'grid', s_seed: 1, s_moire: false, s_moireAngle: 4, s_art: '',
    l_res: 40, l_size: 100, l_space: 100, l_preset: null, l_presetRemember: false, l_cm: 'ink',
    l_outLines: 7, l_outWeight: 56, l_outSm: 10, l_outClean: 1, l_outOpen: true,
    l_ink: { hex: '#102040' }, l_ink2: { hex: '#102040' },
    l_segLen: 6, l_colSteps: 8, l_vert: false, l_fit: true, l_th: 90,
    l_minW: 0.1, l_resp: 1, l_acc: 200, l_sm: 2, l_bunch: 0, l_clip: 'auto',
    l_cap: 'round', l_simp: 0.05, l_gap: 0.05, l_blendSteps: true,
    l_amp: 0.05, l_freq: 2, l_phase: 0, l_cx: 0, l_cy: 0, l_hole: 0.05, l_teeth: 6,
    l_zzAlt: false, l_moire: false, l_moireAngle: 4, l_hatch: false, l_hatchAngle: 90, l_hatchThr: 0.55, l_art: '', l_petal: 14, l_edgeW: 40, l_moire: false, l_moireAngle: 4, l_hatch: false, l_hatchAngle: 90, l_hatchThr: 0.55, l_art: '', l_petal: 14, l_edgeW: 40,
    m_res: 40, m_size: 100, m_space: 100, m_src: 'auto', m_emoji: '\uD83C\uDF44\uD83C\uDF51\uD83C\uDF55\uD83C\uDF46\uD83D\uDC10', m_textMode: 'flow', m_text: 'moir\u00e9 ', m_chars: '.:+*#@', m_font: 'ArialMT', m_textMin: 15, m_order: 'auto', m_rev: false, m_perm: [],
    m_layout: 'hexAuto', m_sp: 100, m_scale: 100, m_bins: 'equal', m_thr: null,
    m_dither: false, m_skipLight: false, m_rotMode: 'fixed', m_rot: 0, m_jit: 0,
    m_seed: 1, m_cm: 'art', m_ink: { hex: '#000000' }, m_shape: 'hexagon',
    m_angle: 0, m_ox: 0, m_oy: 0, m_art: '',
    clipFrame: false, bg: false, bgInk: { hex: '#000000' }, bgPad: 0, m_art: '',
    clipFrame: false, bg: false, bgInk: { hex: '#000000' }, bgPad: 0
  };

  var LIMITS = {
    pathsSoft: 30000, pathsHard: 150000,
    anchorsSoft: 500000, anchorsHard: 2000000,
    symbolsSoft: 5000, symbolsHard: 30000,
    recolourSoft: 5000, recolourHard: 25000,
    msPer1k: { paths: 250, symbols: 6000 }   // measured on 28.5, see plan.md
  };

  function defaults(module) {
    var o = {};
    for (var k in DEFAULTS) if (Object.prototype.hasOwnProperty.call(DEFAULTS, k)) o[k] = DEFAULTS[k];
    o.module = module || 'spots';
    return o;
  }

  function normalise(settings) {
    var s = defaults(settings && settings.module);
    if (settings) for (var k in settings) if (Object.prototype.hasOwnProperty.call(settings, k)) s[k] = settings[k];
    // legacy key: res → s_res (spots resolution before the per-module rename)
    if (settings && settings.res != null && settings.s_res == null) s.s_res = settings.res;
    delete s.res;
    return s;
  }

  /* Placeholder hex for inks that must be exact (swatch or CMYK).
   * Registry maps placeholder → {hex, swatch, cmyk?}. Returns the hex to draw. */
  function inkPlaceholder(inkObj, registry, forceExact) {
    registry = registry || {};
    if (inkObj == null) return null;
    if (typeof inkObj === 'string') inkObj = { hex: inkObj };
    var hex = inkObj.hex || '#000000';
    var swatch = inkObj.swatch || null;
    var cmyk = inkObj.cmyk || null;
    if (!swatch && !cmyk && !forceExact) return hex;
    // find an existing entry that matches
    for (var k in registry) {
      if (!Object.prototype.hasOwnProperty.call(registry, k)) continue;
      var e = registry[k];
      if (e && e.swatch === swatch && hexEqualish(e.hex, hex)) return k;
    }
    var n = 1, id;
    do {
      id = '#01' + ('0000' + n.toString(16)).slice(-4);
      n++;
    } while (registry[id]);
    registry[id] = { hex: hex, swatch: swatch };
    if (inkObj.multiply) registry[id].multiply = true;
    if (inkObj.multiply) registry[id].multiply = true;
    if (cmyk) registry[id].cmyk = cmyk;
    return id;
  }

  function hexEqualish(a, b) {
    if (!a || !b || a.length !== 7 || b.length !== 7) return a === b;
    for (var i = 1; i <= 5; i += 2) {
      if (Math.abs(parseInt(a.substr(i, 2), 16) - parseInt(b.substr(i, 2), 16)) > 1) return false;
    }
    return true;
  }

  /* Tone maps cost seconds on big images and previews run on every slider move,
   * so they stay cached per image until a tone setting changes. */
  var toneCache = typeof WeakMap === 'function' ? new WeakMap() : null;

  /* Spreads the image's own tones over the full range, so a pale marble or a dark
   * painting still reaches solid ink and clean white. A nearly flat image is left
   * alone: stretching it would only amplify noise. */
  function stretch(L, A) {
    var lv = d.image.autoLevels(L, A);
    var span = lv.white - lv.black;
    if (span < 0.05) return L;
    var out = new Float32Array(L.length);
    for (var i = 0; i < L.length; i++) {
      var v = (L[i] - lv.black) / span;
      out[i] = v < 0 ? 0 : v > 1 ? 1 : v;
    }
    return out;
  }

  function toneMaps(img, rgba, w, h, s) {
    var key = [s.con, s.bri, s.gam, s.blur, s.black, s.white, s.inv, s.useAlpha, s.autoLv].join('|');
    var hit = toneCache && toneCache.get(img);
    if (hit && hit.key === key) return hit;
    var L = (hit && hit.blur === s.blur) ? hit.L : null;
    var A = hit ? hit.A : d.image.alpha(rgba, w, h);
    if (!L) {
      L = d.image.luminance(rgba, w, h);
      var blur = Math.max(0, +s.blur || 0);
      if (blur > 0) L = d.image.blur(L, w, h, blur);
    }
    var D = d.image.tone(s.autoLv ? stretch(L, A) : L, s);
    // transparent pixels carry no ink, whatever colour the exporter left in them
    if (s.useAlpha !== false) for (var i = 0; i < D.length; i++) D[i] *= A[i];
    var maps = {
      key: key, blur: s.blur, L: L, A: A, D: D,
      satD: d.image.sat(D, w, h), satA: d.image.sat(A, w, h),
      satR: hit ? hit.satR : null, satG: hit ? hit.satG : null, satB: hit ? hit.satB : null
    };
    if (toneCache) toneCache.set(img, maps);
    return maps;
  }

  function prep(img, s) {
    var w = img.w || img.width, h = img.h || img.height;
    var rgba = img.rgba || img.data;
    var frame = img.frame || [0, h, w, 0];
    var maps = toneMaps(img, rgba, w, h, s);
    var L = maps.L, A = maps.A, D = maps.D, satD = maps.satD, satA = maps.satA;
    var sx = w / Math.max(1e-6, frame[2] - frame[0]);
    var sy = h / Math.max(1e-6, frame[1] - frame[3]);
    var useAlpha = s.useAlpha !== false;

    function toPx(x, y) { return [(x - frame[0]) * sx, (frame[1] - y) * sy]; }

    function ensureRGB() {
      if (maps.satR) return;
      var R = new Float32Array(w * h), G = new Float32Array(w * h), B = new Float32Array(w * h);
      for (var i = 0, p = 0; i < w * h; i++, p += 4) {
        var a = rgba[p + 3] / 255 / 255;   // alpha-weighted, so transparent pixels don't darken edge colours
        R[i] = rgba[p] * a; G[i] = rgba[p + 1] * a; B[i] = rgba[p + 2] * a;
      }
      maps.satR = d.image.sat(R, w, h); maps.satG = d.image.sat(G, w, h); maps.satB = d.image.sat(B, w, h);
    }

    return {
      w: w, h: h, frame: frame, settings: s, L: L, A: A, D: D,
      sampleD: function (x, y, rx, ry) {
        var p = toPx(x, y);
        return d.image.sampleBox(satD, w, h, p[0], p[1], Math.abs(rx * sx), Math.abs(ry * sy));
      },
      sampleA: function (x, y, rx, ry) {
        if (!useAlpha) return 1;
        var p = toPx(x, y);
        return d.image.sampleBox(satA, w, h, p[0], p[1], Math.abs(rx * sx), Math.abs(ry * sy));
      },
      sampleRGB: function (x, y, rx, ry) {
        ensureRGB();
        var p = toPx(x, y), bx = Math.abs(rx * sx), by = Math.abs(ry * sy);
        var cov = Math.max(1e-6, d.image.sampleBox(satA, w, h, p[0], p[1], bx, by));
        return [
          Math.min(1, d.image.sampleBox(maps.satR, w, h, p[0], p[1], bx, by) / cov),
          Math.min(1, d.image.sampleBox(maps.satG, w, h, p[0], p[1], bx, by) / cov),
          Math.min(1, d.image.sampleBox(maps.satB, w, h, p[0], p[1], bx, by) / cov)
        ];
      },
      autoLevels: function () { return d.image.autoLevels(L, A); }
    };
  }

  function generate(img, art, settings) {
    var t0 = Date.now();
    var s = normalise(settings);
    if (!img) throw new Error('generate: no image');
    var ctx = prep(img, s);
    ctx.inkPlaceholder = function (ink, reg) { return inkPlaceholder(ink, reg, s.docColor === 'CMYK'); };
    var out;
    if (s.module === 'lines') out = d.lines.generate(ctx, art);
    else if (s.module === 'mosaic') out = d.mosaic.generate(ctx, art);
    else out = d.spots.generate(ctx, art);
    if (out && out.needsPreset) return out;
    if (!out.paths) out.paths = [];
    if (!out.symbols) out.symbols = [];
    if (!out.variants) out.variants = [];
    if (!out.warnings) out.warnings = [];
    if (!out.inks) out.inks = {};
    out.stats = out.stats || {};
    out.stats.ms = Date.now() - t0;
    return out;
  }

  function validate(geometry, settings) {
    var s = settings || {};
    var stats = geometry.stats || {};
    var paths = geometry.paths ? geometry.paths.length : 0;
    var anchors = stats.anchors || 0;
    var symbols = geometry.symbols ? geometry.symbols.length : 0;
    var recolour = 0;
    if (geometry.symbols) for (var i = 0; i < geometry.symbols.length; i++) if (geometry.symbols[i].fill) recolour++;
    var off = !!s.limitsOff;
    var out = { level: 'ok', reasons: [] };

    function check(value, soft, hard, label) {
      if (value > hard && !off) { out.level = 'block'; out.reasons.push(label + ' ' + value + ' exceeds the hard cap of ' + hard); }
      else if (value > soft && out.level !== 'block') { out.level = 'warn'; out.reasons.push(label + ' ' + value + ' exceeds the soft limit of ' + soft); }
    }
    check(paths, LIMITS.pathsSoft, LIMITS.pathsHard, 'Objects');
    if (anchors) check(anchors, LIMITS.anchorsSoft, LIMITS.anchorsHard, 'Anchor points');
    check(symbols, LIMITS.symbolsSoft, LIMITS.symbolsHard, 'Symbol instances');
    check(recolour, LIMITS.recolourSoft, LIMITS.recolourHard, 'Expanded/recoloured instances');
    out.count = paths + symbols;
    out.estimateMs = Math.round(out.count / 1000 * (symbols ? LIMITS.msPer1k.symbols : LIMITS.msPer1k.paths));
    return out;
  }

  /* How many shapes fit across the image once Size and Spacing are applied. */
  function across(s, tab) {
    function of(res, size, space) { return res * 10000 / ((size == null ? 100 : size) * (space == null ? 100 : space)); }
    if (tab === 'spots') return of(s.s_res, s.s_size, s.s_space);
    if (tab === 'mosaic') return of(s.m_res, s.m_size, s.m_space);
    return s.l_preset === 'petals' ? of(s.l_res, s.l_size, s.l_space) : s.l_res;
  }

  return {
    across: across, DEFAULTS: DEFAULTS, LIMITS: LIMITS,
    defaults: defaults, normalise: normalise, prep: prep,
    generate: generate, validate: validate, inkPlaceholder: inkPlaceholder
  };
});
