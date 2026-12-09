/* mosaic.js - ramp-based mosaic tiling. */
(function (root, factory) {
  var deps = (typeof module === 'object' && module.exports)
    ? { geom: require('./geom'), lattice: require('./lattice'), spots: require('./spots') }
    : { geom: (root.R2V || {}).geom, lattice: (root.R2V || {}).lattice, spots: (root.R2V || {}).spots };
  var m = factory(deps);
  if (typeof module === 'object' && module.exports) module.exports = m;
  else (root.R2V = root.R2V || {}).mosaic = m;
})(typeof window !== 'undefined' ? window : globalThis, function (d) {
  'use strict';

  function hex(v) {
    var s = Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16);
    return s.length < 2 ? '0' + s : s;
  }
  function rgbHex(c) { return '#' + hex(c[0]) + hex(c[1]) + hex(c[2]); }
  function inkHex(v) { return (v && v.hex) ? v.hex : (typeof v === 'string' ? v : '#000000'); }

  function rng(seed) {
    var a = (seed >>> 0) || 1;
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  /* Pointy-top hexagon of width 1, height 2/sqrt(3), centred at 0,0. */
  function pointyHex() {
    var w = 1, h = 2 / Math.sqrt(3);
    var pts = [[0, h / 2], [w / 2, h / 4], [w / 2, -h / 4], [0, -h / 2], [-w / 2, -h / 4], [-w / 2, h / 4]];
    var out = [];
    for (var i = 0; i < pts.length; i++) out.push([pts[i][0], pts[i][1], pts[i][0], pts[i][1], pts[i][0], pts[i][1]]);
    return out;
  }

  function variantBounds(item) {
    var b = item.bounds;
    return { l: b[0], t: b[1], r: b[2], b: b[3], cx: (b[0] + b[2]) / 2, cy: (b[1] + b[3]) / 2, w: b[2] - b[0], h: b[1] - b[3] };
  }

  function hexDarkness(hex) {
    if (!hex || hex.charAt(0) !== '#') return 0.5;
    var r = parseInt(hex.substr(1, 2), 16), g = parseInt(hex.substr(3, 2), 16), b = parseInt(hex.substr(5, 2), 16);
    return 1 - (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  }

  /* How much ink a variant lays down, measured by sampling it: the top colour at each of
   * 24x24 points inside its own box, 0 where nothing covers. Null for art with no readable paths. */
  function inkAmount(item) {
    if (item._ink != null) return item._ink;
    var paths = item.paths || [];
    if (!paths.length) return null;
    var b = item.bounds, w = b[2] - b[0], h = b[1] - b[3], polys = [], n = 24, sum = 0, i;
    if (!(w > 0 && h > 0)) return 0;
    for (i = 0; i < paths.length; i++) {
      var p = paths[i];
      if (!p.fill) continue;
      polys.push({
        dark: hexDarkness(p.fill),
        rings: (p.subpaths && p.subpaths.length ? p.subpaths : [p.pts || p.d]).map(function (r) {
          return r && r[0].length >= 6 ? d.geom.flattenBezier(r, true, Math.max(w, h) / 80) : r;
        })
      });
    }
    function inside(rings, x, y) {
      var odd = false;
      for (var a = 0; a < rings.length; a++) {
        var r = rings[a];
        for (var c = 0, e = r.length - 1; c < r.length; e = c++) {
          if ((r[c][1] > y) !== (r[e][1] > y) && x < (r[e][0] - r[c][0]) * (y - r[c][1]) / (r[e][1] - r[c][1]) + r[c][0]) odd = !odd;
        }
      }
      return odd;
    }
    for (var row = 0; row < n; row++) for (var col = 0; col < n; col++) {
      var x = b[0] + (col + 0.5) / n * w, y = b[3] + (row + 0.5) / n * h;
      for (var q = polys.length - 1; q >= 0; q--) {
        if (inside(polys[q].rings, x, y)) { sum += polys[q].dark; break; }
      }
    }
    item._ink = sum / (n * n) * w * h;
    return item._ink;
  }

  function orderVariants(variants, s) {
    var order = s.m_order || 'auto';
    var grouped = variants.length > 0 && variants.every(function (v) { return v.parentGroup && v.parentGroup === variants[0].parentGroup; });
    if (order === 'auto') {
      if (grouped) order = 'stackUp';
      else {
        var xs = variants.map(function (v) { return variantBounds(v).cx; });
        var ys = variants.map(function (v) { return variantBounds(v).cy; });
        var sx = Math.max.apply(null, xs) - Math.min.apply(null, xs);
        var sy = Math.max.apply(null, ys) - Math.min.apply(null, ys);
        order = sx > sy ? 'ltr' : 'ttb';
      }
    }
    var list = variants.slice();
    if (order === 'tone') {
      // art with no readable paths (pictures) can't be measured, so it stays in position order
      var measured = list.map(function (v) { return inkAmount(v); });
      if (measured.indexOf(null) >= 0) { list.sort(function (a, b) { return variantBounds(a).cx - variantBounds(b).cx; }); }
      else list.sort(function (a, b) { return inkAmount(a) - inkAmount(b); });
    } else if (order === 'ltr') list.sort(function (a, b) { return variantBounds(a).cx - variantBounds(b).cx; });
    else if (order === 'rtl') list.sort(function (a, b) { return variantBounds(b).cx - variantBounds(a).cx; });
    else if (order === 'ttb') list.sort(function (a, b) { return variantBounds(b).cy - variantBounds(a).cy; });
    else if (order === 'btt') list.sort(function (a, b) { return variantBounds(a).cy - variantBounds(b).cy; });
    else if (order === 'stackDown') list.sort(function (a, b) { return (b.z || 0) - (a.z || 0); });
    else list.sort(function (a, b) { return (a.z || 0) - (b.z || 0); });
    if (s.m_rev) list.reverse();
    var perm = s.m_perm;
    if (perm && perm.length === list.length) {
      var permuted = [];
      for (var i = 0; i < perm.length; i++) permuted.push(list[perm[i]]);
      list = permuted;
    }
    return { list: list, order: order, grouped: grouped };
  }

  function generate(ctx, art) {
    var s = ctx.settings, frame = ctx.frame;
    var warnings = [];
    var inks = {};
    var N = Math.max(1, Math.round(+s.m_res || 40));
    var source = (art && art.length) ? art : null;
    var variants;
    var fromArt = !!source;

    if (!source) {
      var fallback = s.m_shape || 'hexagon';
      variants = fallback === 'hexagon'
        ? [{ uuid: null, bounds: [-0.5, 0.5773502692, 0.5, -0.5773502692], paths: [{ pts: pointyHex(), closed: true, fill: '#000000', stroke: null, sw: 0 }], fillHint: '#000000', z: 0 }]
        : [{ uuid: null, bounds: [-0.5, 0.5, 0.5, -0.5], paths: [{ pts: d.spots.unitShape(fallback), closed: true, fill: '#000000', stroke: null, sw: 0 }], fillHint: '#000000', z: 0 }];
    } else {
      variants = source;
    }

    // One flat-ink shape can't show tone, so a built-in cell in an ink gets a ramp of sizes.
    var sizeRamp = !source && (s.m_cm || 'art') !== 'image';
    if (sizeRamp) {
      var cell = variants[0];
      variants = [0.04, 0.16, 0.36, 0.55, 0.75, 1].map(function (area, i) {
        var k = Math.sqrt(area);
        return {
          uuid: null, bounds: cell.bounds, fillHint: cell.fillHint, z: i,
          paths: cell.paths.map(function (p) {
            return { pts: p.pts.map(function (pt) { return pt.map(function (v) { return v * k; }); }), closed: true, fill: p.fill, stroke: null, sw: 0 };
          })
        };
      });
    }

    var ordered = sizeRamp ? { list: variants, order: 'ltr', grouped: false } : orderVariants(variants, s);
    variants = ordered.list;
    var n = variants.length;
    var isStack = ordered.order === 'stackUp' || ordered.order === 'stackDown' || (ordered.order === 'tone' && ordered.grouped);
    var infos = variants.map(variantBounds);

    var unionL = Math.min.apply(null, infos.map(function (b) { return b.l; }));
    var unionT = Math.max.apply(null, infos.map(function (b) { return b.t; }));
    var unionR = Math.max.apply(null, infos.map(function (b) { return b.r; }));
    var unionB = Math.min.apply(null, infos.map(function (b) { return b.b; }));
    var unionCx = (unionL + unionR) / 2, unionCy = (unionT + unionB) / 2;

    var cellW, cellH, offsets;
    if (isStack) {
      cellW = unionR - unionL; cellH = unionT - unionB;
      offsets = infos.map(function () { return [-unionCx, -unionCy]; });
    } else {
      cellW = Math.max.apply(null, infos.map(function (b) { return b.w; }));
      cellH = Math.max.apply(null, infos.map(function (b) { return b.h; }));
      offsets = infos.map(function (b) { return [-b.cx, -b.cy]; });
    }

    var sp = (s.m_sp == null ? 100 : +s.m_sp) / 100;
    var pitchX = Math.max(1e-6, cellW * sp);
    var pitchY = Math.max(1e-6, cellH * sp);

    var layout = s.m_layout || 'hexAuto';
    if (layout === 'hexAuto') layout = cellH > cellW ? 'hexPointy' : 'hexFlat';
    if (layout === 'hexPointy') pitchY *= 0.75;
    if (layout === 'hexFlat') pitchX *= 0.75;

    // after the packing above, so at 100% m_res is the real number of columns.
    // Size scales the cells and how far apart they sit; Spacing only moves them apart.
    var space = (s.m_space == null ? 100 : +s.m_space) / 100;
    var k = (frame[2] - frame[0]) / N * ((s.m_size == null ? 100 : +s.m_size) / 100) * space / pitchX;
    pitchX *= k; pitchY *= k; cellW *= k / space; cellH *= k / space;
    var instScale = k / space * ((s.m_scale == null ? 100 : +s.m_scale) / 100);

    var lat = d.lattice.lattice(frame, {
      pitchX: pitchX, pitchY: pitchY,
      layout: layout === 'hexPointy' ? 'hex' : (layout === 'hexFlat' ? 'hexFlat' : layout),
      angle: +s.m_angle || 0, offX: +s.m_ox || 0, offY: +s.m_oy || 0
    });

    var useAlpha = s.useAlpha !== false;
    var skipLight = !!s.m_skipLight;
    var dither = !!s.m_dither;
    var cm = s.m_cm || 'art';
    if (cm === 'art' && !fromArt) cm = 'ink';
    var out = s.out || 'auto';
    var ink = (ctx.inkPlaceholder && cm === 'ink') ? ctx.inkPlaceholder(s.m_ink, inks) : inkHex(s.m_ink);
    var bins = s.m_bins || 'equal';
    var thr = s.m_thr || null;
    if (bins === 'custom' && thr) {
      var thrOk = thr.length === n - 1;
      if (thrOk) for (var ti = 1; ti < thr.length; ti++) if (!(thr[ti] > thr[ti - 1])) { thrOk = false; break; }
      if (thrOk && thr.length && (thr[0] < 0 || thr[thr.length - 1] > 1)) thrOk = false;
      if (!thrOk) {
        warnings.push('Custom thresholds must be ascending, length N-1, in 0..1 — using equal bins');
        bins = 'equal'; thr = null;
      }
    } else if (bins === 'custom' && (!thr || thr.length !== n - 1)) {
      if (n > 1) { warnings.push('Custom thresholds missing — using equal bins'); bins = 'equal'; }
    }
    var rotMode = s.m_rotMode || 'fixed';
    var rotBase = (+s.m_rot || 0) * Math.PI / 180;
    var jit = (+s.m_jit || 0) / 100;
    var rand = rng(s.m_seed || 1);
    var isHexLayout = layout === 'hexPointy' || layout === 'hexFlat';

    var errMap = {};
    function ekey(row, col) { return row + ':' + col; }
    function addErr(row, col, v) { var key = ekey(row, col); errMap[key] = (errMap[key] || 0) + v; }
    function diffuseFS(row, col, err) {
      addErr(row, col + 1, err * 7 / 16);
      addErr(row + 1, col - 1, err * 3 / 16);
      addErr(row + 1, col, err * 5 / 16);
      addErr(row + 1, col + 1, err * 1 / 16);
    }
    function diffuseHex(row, col, err) {
      var par = ((row % 2) + 2) % 2;
      addErr(row, col + 1, err * 7 / 16);
      addErr(row + 1, col, err * 5 / 16);
      if (par === 1) {
        addErr(row + 1, col - 1, err * 3 / 16);
        addErr(row + 1, col + 1, err * 1 / 16);
      } else {
        addErr(row + 1, col + 1, err * 3 / 16);
        addErr(row + 1, col + 2, err * 1 / 16);
      }
    }

    // A paragraph fills the cells in reading order, and brightness sets the letter size.
    var flow = fromArt && s.m_src === 'text' && s.m_textMode === 'flow';
    var seq = flow ? Array.from(String(s.m_text || '').replace(/\s+/g, ' ')) : [];
    if (flow && !seq.length) flow = false;
    var byChar = {}, seqPos = 0;
    if (flow) variants.forEach(function (v, vi) { byChar[v.ch] = vi; });
    var textMin = Math.max(0, Math.min(100, s.m_textMin == null ? 15 : +s.m_textMin)) / 100;

    var orderedPts = lat.slice().sort(function (a, b) {
      if (a.row === b.row) return a.col - b.col;
      return flow ? b.row - a.row : a.row - b.row;   // rows count upward; text reads from the top
    });
    var symbols = [], paths = [], count = 0;
    // each letter at each size would need its own placed symbol, which is far slower than paths
    var wantSymbols = fromArt && cm === 'art' && out !== 'expanded' && !flow;

    for (var i = 0; i < orderedPts.length; i++) {
      var p = orderedPts[i];
      var a = useAlpha ? ctx.sampleA(p.x, p.y, pitchX / 2, pitchY / 2) : 1;
      if (a < 0.5) continue;
      var dv = ctx.sampleD(p.x, p.y, pitchX / 2, pitchY / 2);
      var cellScale = instScale;
      if (flow) {
        var flowIdx = byChar[seq[seqPos++ % seq.length]];
        if (flowIdx == null) continue;   // a space takes up its cell, so words stay apart
        // 16 sizes are plenty to see, and let Illustrator reuse placed letters
        var size = Math.round((textMin + (1 - textMin) * Math.max(0, dv)) * 16) / 16;
        if (size < 0.06) continue;
        cellScale = instScale * size;
      }
      var adj = dv;
      if (dither && !flow) { adj = Math.max(0, Math.min(1, dv + (errMap[ekey(p.row, p.col)] || 0))); }
      var idx;
      if (flow) {
        idx = flowIdx;
      } else if (bins === 'custom' && thr && thr.length === n - 1) {
        idx = 0;
        while (idx < n - 1 && adj >= thr[idx]) idx++;
      } else {
        idx = Math.min(n - 1, Math.floor(adj * n));
      }
      if (dither && !flow) {
        var err = adj - (idx + 0.5) / n;
        if (isHexLayout) diffuseHex(p.row, p.col, err);
        else diffuseFS(p.row, p.col, err);
      }
      if (skipLight && !flow && idx === 0) continue;

      var rot = rotBase;
      if (rotMode === 'random') rot = rand() * Math.PI * 2;
      else if (rotMode === 'tone') rot = rotBase * dv;
      var jx = 0, jy = 0;
      if (jit > 0) { jx = (rand() - 0.5) * jit * pitchX; jy = (rand() - 0.5) * jit * pitchY; }
      var x = p.x + jx, y = p.y + jy;
      var fill = cm === 'ink' ? ink : (cm === 'image' ? rgbHex(ctx.sampleRGB(x, y, pitchX / 2, pitchY / 2)) : null);

      if (wantSymbols) {
        symbols.push({ v: idx, x: x, y: y, s: cellScale, rot: rot, fill: null });
      } else {
        var v = variants[idx];
        var off = offsets[idx];
        for (var q = 0; q < v.paths.length; q++) {
          var src = v.paths[q];
          var f = cm === 'art' ? (src.fill || (src.stroke ? null : (v.fillHint || ink))) : fill;
          var keepStroke = cm === 'art' && src.stroke;
          var strokeW = keepStroke ? (src.sw || 1) * cellScale : 0;
          if (src.subpaths && src.subpaths.length) {
            var outSubs = [];
            for (var sj = 0; sj < src.subpaths.length; sj++) {
              var sub = src.subpaths[sj], local = [];
              for (var j = 0; j < sub.length; j++) {
                var pt = sub[j];
                local.push([pt[0] + off[0], pt[1] + off[1], pt[2] + off[0], pt[3] + off[1], pt[4] + off[0], pt[5] + off[1]]);
              }
              outSubs.push(d.geom.transformPath(local, cellScale, cellScale, rot, x, y));
            }
            paths.push({ d: outSubs[0], subpaths: outSubs, closed: true, fill: f, stroke: keepStroke ? src.stroke : null, sw: strokeW });
          } else {
            var local2 = [];
            for (var j2 = 0; j2 < src.pts.length; j2++) {
              var pt2 = src.pts[j2];
              local2.push([pt2[0] + off[0], pt2[1] + off[1], pt2[2] + off[0], pt2[3] + off[1], pt2[4] + off[0], pt2[5] + off[1]]);
            }
            var tr = d.geom.transformPath(local2, cellScale, cellScale, rot, x, y);
            paths.push({ d: tr, closed: src.closed !== false, fill: f, stroke: keepStroke ? src.stroke : null, sw: strokeW });
          }
        }
      }
      count++;
    }

    var totalAnchors = 0;
    for (var pi = 0; pi < paths.length; pi++) {
      if (paths[pi].subpaths) {
        for (var sj2 = 0; sj2 < paths[pi].subpaths.length; sj2++) totalAnchors += paths[pi].subpaths[sj2].length;
      } else totalAnchors += (paths[pi].d || []).length;
    }

    return {
      module: 'mosaic', frame: frame.slice(0),
      paths: paths, symbols: symbols,
      variants: variants.map(function (v) { return v.uuid; }),
      variantOffsets: offsets,
      cell: [cellW, cellH],
      order: ordered.order, stack: isStack,
      inks: inks, warnings: warnings,
      stats: { count: count, anchors: totalAnchors }
    };
  }

  return { generate: generate, pointyHex: pointyHex, orderVariants: orderVariants, inkAmount: inkAmount };
});
