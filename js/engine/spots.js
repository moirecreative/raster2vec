/* spots.js - halftone / spot engine. */
(function (root, factory) {
  var deps = (typeof module === 'object' && module.exports)
    ? { geom: require('./geom'), lattice: require('./lattice') }
    : { geom: (root.R2V || {}).geom, lattice: (root.R2V || {}).lattice };
  var m = factory(deps);
  if (typeof module === 'object' && module.exports) module.exports = m;
  else (root.R2V = root.R2V || {}).spots = m;
})(typeof window !== 'undefined' ? window : globalThis, function (d) {
  'use strict';

  var K = 0.5522847498;
  var R = 0.5;

  function circle() {
    return [
      [R, 0, R, -K * R, R, K * R],
      [0, R, K * R, R, -K * R, R],
      [-R, 0, -R, K * R, -R, -K * R],
      [0, -R, -K * R, -R, K * R, -R]
    ];
  }

  function polyPath(points) {
    var out = [];
    for (var i = 0; i < points.length; i++) {
      var p = points[i];
      out.push([p[0], p[1], p[0], p[1], p[0], p[1]]);
    }
    return out;
  }

  function regular(n, rot, inner) {
    var pts = [];
    for (var i = 0; i < n; i++) {
      var a = rot + i * 2 * Math.PI / n;
      var r = inner != null ? (i % 2 ? inner : R) : R;
      pts.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
    return pts;
  }

  var BUILTIN = {
    circle: circle,
    square: function () { return polyPath([[-R, R], [R, R], [R, -R], [-R, -R]]); },
    diamond: function () { return polyPath([[0, R], [R, 0], [0, -R], [-R, 0]]); },
    star: function () { return polyPath(regular(10, Math.PI / 2, R * 0.42)); },
    hexagon: function () { return polyPath(regular(6, Math.PI / 6)); },
    triangle: function () { return polyPath(regular(3, Math.PI / 2)); },
    line: function () { return polyPath([[-R, 0.05], [R, 0.05], [R, -0.05], [-R, -0.05]]); }
  };

  function unitShape(name) { return (BUILTIN[name] || BUILTIN.circle)(); }

  function hex(v) {
    var s = Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16);
    return s.length < 2 ? '0' + s : s;
  }
  function rgbHex(c) { return '#' + hex(c[0]) + hex(c[1]) + hex(c[2]); }
  function inkHex(v) { return (v && v.hex) ? v.hex : (typeof v === 'string' ? v : '#000000'); }
  function lerpHex(a, b, t) {
    var ar = parseInt(a.substr(1, 2), 16), ag = parseInt(a.substr(3, 2), 16), ab = parseInt(a.substr(5, 2), 16);
    var br = parseInt(b.substr(1, 2), 16), bg = parseInt(b.substr(3, 2), 16), bb = parseInt(b.substr(5, 2), 16);
    return '#' + hex((ar + (br - ar) * t) / 255) + hex((ag + (bg - ag) * t) / 255) + hex((ab + (bb - ab) * t) / 255);
  }

  /* Normalise an art item's paths into a unit cell centred on 0,0. Compound
   * entries keep their subpaths so holes survive. */
  function normaliseArt(item) {
    if (!item || !item.bounds) return null;
    var b = item.bounds;
    var cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2;
    var maxDim = Math.max(1e-6, Math.max(b[2] - b[0], b[1] - b[3]));
    function nrm(q) {
      return [(q[0] - cx) / maxDim, (q[1] - cy) / maxDim,
        (q[2] - cx) / maxDim, (q[3] - cy) / maxDim,
        (q[4] - cx) / maxDim, (q[5] - cy) / maxDim];
    }
    var paths = [];
    for (var i = 0; i < (item.paths || []).length; i++) {
      var p = item.paths[i];
      if (p.subpaths && p.subpaths.length) {
        var subs = [];
        for (var si = 0; si < p.subpaths.length; si++) {
          var sp = p.subpaths[si], spts = [];
          for (var j = 0; j < sp.length; j++) spts.push(nrm(sp[j]));
          subs.push(spts);
        }
        paths.push({ compound: true, subpaths: subs, closed: true, fill: p.fill, stroke: p.stroke, sw: (p.sw || 0) / maxDim });
      } else {
        var pts = [];
        for (var j2 = 0; j2 < (p.pts || []).length; j2++) pts.push(nrm(p.pts[j2]));
        paths.push({ pts: pts, closed: p.closed !== false, fill: p.fill, stroke: p.stroke, sw: (p.sw || 0) / maxDim });
      }
    }
    return { paths: paths, maxDim: maxDim };
  }

  /* Share of its bounding square that a shape covers. Holes count as covered, which is
   * close enough: this only sets how large a spot must grow to fill its cell. */
  function coverage(paths) {
    var area = 0;
    (paths || []).forEach(function (p) {
      if (!p.fill && p.stroke) return;
      (p.subpaths && p.subpaths.length ? [p.subpaths[0]] : [p.pts]).forEach(function (pts) {
        var poly = d.geom.flattenBezier(pts, true, 0.01), sum = 0;
        for (var i = 0; i < poly.length; i++) {
          var a = poly[i], b = poly[(i + 1) % poly.length];
          sum += a[0] * b[1] - b[0] * a[1];
        }
        area += Math.abs(sum) / 2;
      });
    });
    return Math.max(0.05, Math.min(1, area));
  }

  /* Process inks and traditional screen angles: yellow lightest first, black last. */
  var CMYK_LAYERS = [
    { name: 'y', angle: 0, ink: { hex: '#fff200', cmyk: [0, 0, 100, 0], multiply: true } },
    { name: 'm', angle: 75, ink: { hex: '#ec008c', cmyk: [0, 100, 0, 0], multiply: true } },
    { name: 'c', angle: 15, ink: { hex: '#00aeef', cmyk: [100, 0, 0, 0], multiply: true } },
    { name: 'k', angle: 45, ink: { hex: '#231f20', cmyk: [0, 0, 0, 100], multiply: true } }
  ];

  function rng(seed) {
    var a = (seed >>> 0) || 1;
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  /* Process inks and traditional screen angles: yellow lightest first, black last. */
  var CMYK_LAYERS = [
    { name: 'y', angle: 0, ink: { hex: '#fff200', cmyk: [0, 0, 100, 0], multiply: true } },
    { name: 'm', angle: 75, ink: { hex: '#ec008c', cmyk: [0, 100, 0, 0], multiply: true } },
    { name: 'c', angle: 15, ink: { hex: '#00aeef', cmyk: [100, 0, 0, 0], multiply: true } },
    { name: 'k', angle: 45, ink: { hex: '#231f20', cmyk: [0, 0, 0, 100], multiply: true } }
  ];

  function rng(seed) {
    var a = (seed >>> 0) || 1;
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  /* Process inks and traditional screen angles: yellow lightest first, black last. */
  var CMYK_LAYERS = [
    { name: 'y', angle: 0, ink: { hex: '#fff200', cmyk: [0, 0, 100, 0], multiply: true } },
    { name: 'm', angle: 75, ink: { hex: '#ec008c', cmyk: [0, 100, 0, 0], multiply: true } },
    { name: 'c', angle: 15, ink: { hex: '#00aeef', cmyk: [100, 0, 0, 0], multiply: true } },
    { name: 'k', angle: 45, ink: { hex: '#231f20', cmyk: [0, 0, 0, 100], multiply: true } }
  ];

  function rng(seed) {
    var a = (seed >>> 0) || 1;
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  function generate(ctx, art) {
    var s = ctx.settings, frame = ctx.frame;
    var warnings = [];
    var inks = {};
    // Size scales the spots and how far apart they sit; Spacing only moves them apart
    var cellSize = (frame[2] - frame[0]) / Math.max(4, +s.s_res || 64) * (s.s_size == null ? 100 : +s.s_size) / 100;
    var pitch = cellSize * (s.s_space == null ? 100 : +s.s_space) / 100;
    var layout = s.s_layout || 'alternating';
    var pitchY = layout === 'hex' ? pitch * Math.sqrt(3) / 2 : pitch;
    var baseAngle = +s.s_angle || 0;
    var stipple = s.s_place === 'random';
    var rand = rng(s.s_seed || 1);

    var shapeName = s.s_shape || 'circle';
    var artList = art || [];
    var artItem = null;
    if (artList.length) {
      artItem = artList[0];
      for (var ai = 1; ai < artList.length; ai++) {
        if ((artList[ai].z || 0) > (artItem.z || 0)) artItem = artList[ai];
      }
      if (artList.length > 1) warnings.push('Using top-most shape (' + (artList.length) + ' selected)');
    }
    var useArt = shapeName === 'art' && !!artItem;
    var norm = useArt ? normaliseArt(artItem) : null;
    if (useArt && !norm) useArt = false;
    // Shape is "Selected shape" but there is none to use: say so, rather than quietly drawing circles
    if (shapeName === 'art' && !useArt) {
      warnings.push(artItem
        ? 'The selected shape has no outline to repeat, so circles were used.'
        : 'Circles were used, as no shape to repeat is selected. Select one too, or pick a Shape.');
    }

    var cm = s.s_cm || 'art';
    if (cm === 'art' && !useArt) cm = 'ink';
    var out = s.out || 'auto';
    var scale = (+s.s_scale || 100) / 100;
    var minK = (s.s_min == null ? 5 : +s.s_min) / 100;
    var maxSize = (s.s_max == null ? 300 : +s.s_max) / 100 * cellSize;
    var sizeMode = s.s_sizeMode || 'area';
    var rotBase = (+s.s_rot || 0) * Math.PI / 180;
    var rotTone = (+s.s_rotTone || 0) * Math.PI / 180;
    var ink = (ctx.inkPlaceholder && cm === 'ink') ? ctx.inkPlaceholder(s.s_ink, inks) : inkHex(s.s_ink);
    var ink2 = inkHex(s.s_ink2 || s.s_ink);
    var useAlpha = s.useAlpha !== false;
    var merge = !!s.s_merge;
    var con = s.con == null ? 1 : +s.con, bri = +s.bri || 0, inv = !!s.inv;

    var symbols = [], paths = [], variants = [];
    var wantSymbols = useArt && cm === 'art' && out !== 'expanded';
    var cell = norm ? [norm.maxDim, norm.maxDim] : null;
    // at 100% a spot in solid black has the ink area of its whole cell, so dark areas
    // close up whatever the shape: a star must grow further than a square
    var cover = coverage(useArt ? norm.paths : [{ pts: unitShape(shapeName), fill: true }]);
    // the extra term closes the gaps pointed shapes leave between neighbours
    var fillK = (1 + 0.5 * (1 - cover)) / Math.sqrt(cover);
    if (wantSymbols && artItem.uuid) variants.push(artItem.uuid);

    function points(angle) {
      var pts = d.lattice.lattice(frame, {
        pitchX: pitch, pitchY: pitchY, layout: stipple ? 'square' : layout,
        angle: angle, offX: +s.s_xo || 0, offY: +s.s_yo || 0
      });
      if (stipple) pts.forEach(function (p) { p.x += (rand() - 0.5) * pitch; p.y += (rand() - 0.5) * pitch; });
      return pts;
    }

    /* tone(x, y) gives darkness 0..1; fillOf(x, y, darkness) gives the colour. */
    function layer(angle, tone, fillOf) {
      var pts = points(angle);
      for (var i = 0; i < pts.length; i++) {
        var p = pts[i];
        var a = useAlpha ? ctx.sampleA(p.x, p.y, pitch / 2, pitch / 2) : 1;
        if (a < 0.5) continue;
        var darkness = tone(p.x, p.y);
        // stipple keeps one dot size: tone comes from how many dots survive
        if (stipple && rand() >= darkness) continue;
        var k = stipple ? 1 : (sizeMode === 'linear' ? darkness : Math.sqrt(Math.max(0, darkness)));
        if (k < minK) continue;
        var size = cellSize * scale * k * fillK;
        if (size > maxSize) size = maxSize;
        var rot = rotBase + rotTone * (darkness - 0.5);
        var fill = fillOf(p.x, p.y, darkness);

        if (wantSymbols) {
          symbols.push({ v: 0, x: p.x, y: p.y, s: size / norm.maxDim, rot: rot, fill: null });
          continue;
        }
        var srcPaths = useArt ? norm.paths : [{ pts: unitShape(shapeName), closed: true, fill: ink, stroke: null, sw: 0 }];
        for (var q = 0; q < srcPaths.length; q++) {
          var sp = srcPaths[q];
          var f = cm === 'art' ? (sp.fill || (useArt ? (sp.stroke ? null : (artItem.fillHint || ink)) : ink)) : fill;
          var keepStroke = cm === 'art' && sp.stroke;
          if (sp.subpaths && sp.subpaths.length) {
            var outSubs = [];
            for (var sj = 0; sj < sp.subpaths.length; sj++) {
              outSubs.push(d.geom.transformPath(sp.subpaths[sj], size, size, rot, p.x, p.y));
            }
            paths.push({ d: outSubs[0], subpaths: outSubs, closed: true, fill: f, stroke: keepStroke ? sp.stroke : null, sw: keepStroke ? (sp.sw || 1) * size : 0 });
          } else {
            var transformed = d.geom.transformPath(sp.pts, size, size, rot, p.x, p.y);
            paths.push({ d: transformed, closed: sp.closed !== false, fill: f, stroke: keepStroke ? sp.stroke : null, sw: keepStroke ? (sp.sw || 1) * size : 0 });
          }
        }
      }
    }

    function imageDark(x, y) { return ctx.sampleD(x, y, pitch / 2, pitch / 2); }
    function plainFill(x, y, dark) {
      if (cm === 'ink') return ink;
      if (cm === 'image') return rgbHex(ctx.sampleRGB(x, y, pitch / 2, pitch / 2));
      if (cm === 'duo') return lerpHex(ink, ink2, dark);
      return null;
    }

    if (cm === 'cmyk') {
      // the image's own colour split into process inks, each its own screen
      var toned = function (v) {
        v = (v - 0.5) * con + 0.5 + bri;
        v = v < 0 ? 0 : v > 1 ? 1 : v;
        return inv ? 1 - v : v;
      };
      CMYK_LAYERS.forEach(function (ch) {
        var placeholder = ctx.inkPlaceholder ? ctx.inkPlaceholder(ch.ink, inks) : ch.ink.hex;
        layer(baseAngle + ch.angle, function (x, y) {
          var c = ctx.sampleRGB(x, y, pitch / 2, pitch / 2);
          var r = toned(c[0]), g = toned(c[1]), b = toned(c[2]);
          var key = 1 - Math.max(r, g, b);
          if (ch.name === 'k') return key;
          if (key > 0.999) return 0;
          var v = ch.name === 'c' ? r : ch.name === 'm' ? g : b;
          return (1 - v - key) / (1 - key);
        }, function () { return placeholder; });
      });
    } else {
      layer(baseAngle, imageDark, plainFill);
      // the second screen, turned slightly, is what makes the moire
      if (s.s_moire) layer(baseAngle + (+s.s_moireAngle || 4), imageDark, plainFill);
    }

    if (merge && paths.length > 1 && !useArt) {
      var groups = [], gIndex = {};
      for (var zi = 0; zi < paths.length; zi++) {
        var fkey = paths[zi].fill || '';
        if (gIndex[fkey] == null) { gIndex[fkey] = groups.length; groups.push({ fill: paths[zi].fill, list: [] }); }
        groups[gIndex[fkey]].list.push(paths[zi]);
      }
      var merged = [];
      for (var gi = 0; gi < groups.length; gi++) {
        var list = groups[gi].list;
        if (list.length === 1) { merged.push(list[0]); continue; }
        var m = { d: list[0].d, subpaths: [], closed: true, fill: list[0].fill, stroke: null, sw: 0 };
        for (var z2 = 0; z2 < list.length; z2++) {
          if (list[z2].subpaths && list[z2].subpaths.length) m.subpaths = m.subpaths.concat(list[z2].subpaths);
          else m.subpaths.push(list[z2].d);
        }
        merged.push(m);
      }
      paths = merged;
    }

    return {
      module: 'spots', frame: frame.slice(0),
      paths: paths, symbols: symbols, variants: variants,
      cell: cell, inks: inks, warnings: warnings,
      stats: { count: symbols.length + paths.length }
    };
  }

  return { generate: generate, unitShape: unitShape, normaliseArt: normaliseArt, rgbHex: rgbHex, lerpHex: lerpHex };
});
