/* lines.js - guide-driven variable-width lines and presets. */
(function (root, factory) {
  var deps = (typeof module === 'object' && module.exports)
    ? { geom: require('./geom'), presets: require('./linePresets'), flow: require('./flowLines'), patterns: require('./patterns'), outline: require('./outline') }
    : { geom: (root.R2V || {}).geom, presets: (root.R2V || {}).linePresets, flow: (root.R2V || {}).flowLines, patterns: (root.R2V || {}).patterns, outline: (root.R2V || {}).outline };
  var m = factory(deps);
  if (typeof module === 'object' && module.exports) module.exports = m;
  else (root.R2V = root.R2V || {}).lines = m;
})(typeof window !== 'undefined' ? window : globalThis, function (d) {
  'use strict';

  function inkHex(v) { return (v && v.hex) ? v.hex : (typeof v === 'string' ? v : '#102040'); }
  function hex(v) {
    var s = Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16);
    return s.length < 2 ? '0' + s : s;
  }
  function rgbHex(c) { return '#' + hex(c[0]) + hex(c[1]) + hex(c[2]); }
  function lerpHex(a, b, t) {
    var ar = parseInt(a.substr(1, 2), 16), ag = parseInt(a.substr(3, 2), 16), ab = parseInt(a.substr(5, 2), 16);
    var br = parseInt(b.substr(1, 2), 16), bg = parseInt(b.substr(3, 2), 16), bb = parseInt(b.substr(5, 2), 16);
    return '#' + hex((ar + (br - ar) * t) / 255) + hex((ag + (bg - ag) * t) / 255) + hex((ab + (bb - ab) * t) / 255);
  }

  function collectGuides(art) {
    var guides = [], blend = null, closedIgnored = 0;
    if (!art) return { guides: guides, blend: null, closedIgnored: 0 };
    for (var i = 0; i < art.length; i++) {
      var item = art[i], itemGuides = [];
      for (var j = 0; j < (item.paths || []).length; j++) {
        var p = item.paths[j];
        if (p.closed === true) { closedIgnored++; continue; }
        if (p.subpaths && p.subpaths.length) {
          for (var sp = 0; sp < p.subpaths.length; sp++) {
            if (p.subpaths[sp].length > 1) itemGuides.push({ pts: p.subpaths[sp], closed: false });
          }
          continue;
        }
        itemGuides.push({ pts: p.pts, closed: false });
      }
      if (item.isBlend && itemGuides.length) blend = { item: item, guides: itemGuides };
      for (var k = 0; k < itemGuides.length; k++) guides.push(itemGuides[k]);
    }
    return { guides: guides, blend: blend, closedIgnored: closedIgnored };
  }

  function toPolyline(g) { return d.geom.flattenBezier(g.pts, false, 0.1); }

  /* keepOrder: blend steps are already in sequence, and sorting by position would
   * scramble blends that rotate around a centre (the trippygold look). */
  function orderAndOrient(polys, vert, keepOrder) {
    var infos = polys.map(function (p) {
      var b = d.geom.bbox(p);
      return { p: p, cx: (b[0] + b[2]) / 2, cy: (b[1] + b[3]) / 2 };
    });
    if (!keepOrder) infos.sort(function (a, b) {
      if (vert) return a.cx - b.cx;
      return b.cy - a.cy;
    });
    for (var i = 1; i < infos.length; i++) {
      var prev = infos[i - 1].p, cur = infos[i].p;
      if (d.geom.dist(cur[0], prev[0]) > d.geom.dist(cur[cur.length - 1], prev[0])) infos[i].p = cur.slice().reverse();
    }
    return infos.map(function (o) { return o.p; });
  }

  function interpolate(guides, N, M) {
    var G = guides.length, out = [];
    if (G === 1) return null;
    var rs = guides.map(function (g) { return d.geom.resample(g, M); });
    for (var k = 0; k < N; k++) {
      var u = N === 1 ? 0 : k / (N - 1) * (G - 1);
      var i = Math.min(G - 2, Math.floor(u)), f = u - i;
      var line = [];
      for (var j = 0; j < M; j++) {
        line.push([
          rs[i][j][0] + (rs[i + 1][j][0] - rs[i][j][0]) * f,
          rs[i][j][1] + (rs[i + 1][j][1] - rs[i][j][1]) * f
        ]);
      }
      out.push(line);
    }
    return out;
  }

  function translateCopies(guide, N, frame, vert) {
    var M = Math.max(64, 200), base = d.geom.resample(guide, M), out = [];
    var cross = vert ? (frame[2] - frame[0]) : (frame[1] - frame[3]);
    var spacing = N > 1 ? cross / (N - 1) : cross;
    for (var k = 0; k < N; k++) {
      var off = (k - (N - 1) / 2) * spacing, line = [];
      for (var j = 0; j < M; j++) {
        line.push(vert ? [base[j][0] + off, base[j][1]] : [base[j][0], base[j][1] + off]);
      }
      out.push(line);
    }
    return { lines: out, spacing: spacing };
  }

  function makeSegments(points, rgb, widths, stepLen, segLenPt, colSteps) {
    var n = points.length, segs = [], start = 0;
    var levels = Math.max(2, colSteps | 0);
    function key(c) {
      return Math.floor(c[0] * levels) + ',' + Math.floor(c[1] * levels) + ',' + Math.floor(c[2] * levels);
    }
    var lastKey = key(rgb[0]), len = 0;
    for (var i = 1; i < n; i++) {
      len += stepLen;
      var k = key(rgb[i]);
      if ((k !== lastKey && len >= segLenPt) || len >= segLenPt * 4) {
        segs.push({ from: start, to: i, len: len });
        start = i; len = 0; lastKey = k;
      }
    }
    if (start < n - 1) segs.push({ from: start, to: n - 1, len: len });
    for (var s = 0; s < segs.length; s++) {
      var r = 0, g = 0, b = 0, c = 0;
      for (var q = segs[s].from; q <= segs[s].to; q++) { r += rgb[q][0]; g += rgb[q][1]; b += rgb[q][2]; c++; }
      segs[s].rgb = [r / c, g / c, b / c];
    }
    return segs;
  }

  var STEP_MAX_ACC = 64, STEP_SUB = 4;

  function generate(ctx, art) {
    var s = ctx.settings, frame = ctx.frame;
    var N = Math.max(1, Math.round(+s.l_res || 40));
    var vert = !!s.l_vert;
    var acc = Math.max(8, Math.round(+s.l_acc || 200));
    var found = collectGuides(art);
    var warnings = [];
    if (found.closedIgnored) warnings.push(found.closedIgnored + ' closed path' + (found.closedIgnored === 1 ? '' : 's') + ' ignored');
    var inks = {};
    var lines = [], closedLines = [], spacing = 1, presetName = null, noNeighbours = false;

    if (found.blend && found.blend.guides.length >= 2 && s.l_blendSteps !== false) {
      var bp = orderAndOrient(found.blend.guides.map(toPolyline), vert, true);
      lines = bp.map(function (p) { return d.geom.resample(p, Math.max(64, acc)); });
      var crosses = [];
      for (var bi = 1; bi < lines.length; bi++) crosses.push(d.geom.dist(lines[bi][0], lines[bi - 1][0]));
      crosses.sort(function (a, b) { return a - b; });
      spacing = crosses.length ? crosses[Math.floor(crosses.length / 2)] : 1;
    } else if (found.guides.length) {
      var polys = orderAndOrient(found.guides.map(toPolyline), vert);
      if (polys.length === 1) {
        var tc = translateCopies(polys[0], N, frame, vert);
        lines = tc.lines; spacing = tc.spacing;
      } else {
        lines = interpolate(polys, N, Math.max(64, acc));
        var cross = vert ? (frame[2] - frame[0]) : (frame[1] - frame[3]);
        spacing = N > 1 ? cross / (N - 1) : cross;
      }
    } else {
      presetName = s.l_preset || null;
      if (!presetName) return { needsPreset: true, warnings: warnings };
      if (presetName === 'petals') return d.patterns.flowerOfLife(ctx, frame, s);
      if (presetName === 'outline') return d.outline.generate(ctx, frame, s);
      var pr = presetName === 'flow' ? d.flow.generate(ctx, frame, s) : d.presets.generate(presetName, frame, s);
      if (!pr.lines.length) return { needsPreset: true, warnings: warnings };
      noNeighbours = !!pr.noNeighbours;
      lines = pr.lines.map(function (o) { return o.pts; });
      closedLines = pr.lines.map(function (o) { return !!o.closed; });
      spacing = pr.spacing || 1;
    }

    // Per-sample spacing when lines converge/diverge (fit to spacing).
    // Flowing lines have no ordered neighbours to measure against.
    var spacings = noNeighbours ? [] : d.geom.sampleSpacings(lines);

    var cm = s.l_cm || 'ink';
    var ink = (ctx.inkPlaceholder && cm === 'ink') ? ctx.inkPlaceholder(s.l_ink, inks) : inkHex(s.l_ink);
    var ink2 = inkHex(s.l_ink2 || s.l_ink);
    var fit = s.l_fit !== false;
    var sm = Math.max(0, +s.l_sm || 0);
    var th = s.l_th == null ? 90 : +s.l_th;
    var minW = s.l_minW == null ? 0.1 : Math.max(0, +s.l_minW);
    var resp = s.l_resp == null ? 1 : Math.max(0.1, +s.l_resp);
    var bunch = Math.max(0, +s.l_bunch || 0);
    var clip = s.l_clip || 'auto';
    // guides run past the image in the references; presets are built to fill it
    if (clip === 'auto') clip = presetName ? 'image' : 'none';
    var frameSpan = Math.max(1e-6, Math.max(frame[2] - frame[0], frame[1] - frame[3]));
    var stepped = sm === 0 && acc <= STEP_MAX_ACC;
    var cap = s.l_cap || 'round';
    var simp = Math.max(0, s.l_simp == null ? 0.05 : +s.l_simp);
    var gap = Math.max(0, s.l_gap == null ? 0.05 : +s.l_gap);
    var segLen = Math.max(1, +s.l_segLen || 6);
    var colSteps = Math.max(2, Math.round(+s.l_colSteps || 8));
    var paths = [], totalAnchors = 0;

    function maxWidthFor(sp) {
      if (!fit) return Math.max(0.05, th);
      var base = sp > 0 ? sp : spacing;
      return base * th / 100;
    }

    /* set: { lines, closed, spacings, spacing, toneMap, clip }. Draws one family of lines. */
    function emitSet(set) {
    var lines = set.lines, closedLines = set.closed || [], spacings = set.spacings, spacing = set.spacing, toneMap = set.toneMap, setClip = set.clip || clip;
    var groupBase = groupNext;
    groupNext += lines.length;
    for (var li = 0; li < lines.length; li++) {
      // Accuracy is samples per image span, so long lines (spiral, big rings) stay smooth.
      var lineLen = d.geom.polyLength(lines[li], false);
      var nSamples = Math.max(acc, Math.min(20000, Math.round(acc * lineLen / frameSpan)));
      if (stepped) nSamples *= STEP_SUB;
      var raw = d.geom.resample(lines[li], nSamples);
      var closed = !!closedLines[li];
      // recompute per-sample spacing on the resampled points
      var spArr = new Float32Array(nSamples);
      if (spacings[li] && spacings[li].length) {
        for (var spi = 0; spi < nSamples; spi++) {
          var srcJ = Math.min(spacings[li].length - 1, Math.round(spi / Math.max(1, nSamples - 1) * (spacings[li].length - 1)));
          spArr[spi] = spacings[li][srcJ];
        }
      }
      var stepLen = lineLen / Math.max(1, nSamples - 1);
      var nrm = d.geom.normals(raw);
      var points = raw.map(function (p) { return [p[0], p[1]]; });
      if (closed && points.length > 1 &&
        d.geom.dist(points[0], points[points.length - 1]) < 1e-9) {
        points.pop();
      }
      var nPts = points.length;
      var dvals = new Float32Array(nPts), avals = new Float32Array(nPts);
      for (var i = 0; i < nPts; i++) {
        var halfSp = (spArr[i] || spacing) / 2;
        var halfAlong = stepped ? Math.max(halfSp, stepLen * STEP_SUB / 2) : halfSp;
        dvals[i] = ctx.sampleD(points[i][0], points[i][1], halfAlong, halfSp);
        avals[i] = ctx.sampleA(points[i][0], points[i][1], halfAlong, halfSp);
      }
      if (stepped) {
        // constant width per Accuracy cell: the hard steps of the justlines reference
        for (var st = 0; st < nPts; st++) {
          dvals[st] = dvals[Math.min(nPts - 1, Math.floor(st / STEP_SUB) * STEP_SUB + (STEP_SUB >> 1))];
        }
      }

      if (bunch > 0) {
        var dx = new Float32Array(nPts), dy = new Float32Array(nPts);
        for (var b = 0; b < nPts; b++) {
          var disp = (dvals[b] - 0.5) * bunch * (spArr[b] || spacing);
          dx[b] = nrm[b][0] * disp; dy[b] = nrm[b][1] * disp;
        }
        var rr = Math.round(sm / Math.max(1e-6, stepLen));
        if (rr > 0) { dx = d.geom.smoothArray(dx, rr); dy = d.geom.smoothArray(dy, rr); }
        for (var q = 0; q < nPts; q++) { points[q][0] += dx[q]; points[q][1] += dy[q]; }
        nrm = d.geom.normals(points);
      }

      var widths = new Float32Array(nPts);
      var inFrame = function (p) {
        return p[0] >= frame[0] && p[0] <= frame[2] && p[1] >= frame[3] && p[1] <= frame[1];
      };
      for (var w = 0; w < nPts; w++) {
        var maxW = maxWidthFor(spArr[w]);
        // outside the image there is nothing to sample
        var tone = inFrame(points[w]) ? Math.max(0, dvals[w]) : 0;
        if (toneMap) { tone = toneMap(tone); if (tone <= 0) { widths[w] = 0; continue; } }
        widths[w] = minW + (maxW - minW) * Math.pow(tone, resp);
      }
      if (sm > 0) {
        var rad = Math.round(sm / Math.max(1e-6, stepLen));
        if (rad > 0) widths = d.geom.smoothArray(widths, rad);
      }
      // clip after smoothing, otherwise lines bleed past the edge they should stop at
      if (setClip === 'image' || setClip === 'alpha') {
        for (var cw = 0; cw < nPts; cw++) {
          if (setClip === 'image' ? !inFrame(points[cw]) : avals[cw] < 0.5) widths[cw] = 0;
        }
      }

      var meanD = 0;
      for (var m = 0; m < nPts; m++) meanD += dvals[m];
      meanD /= Math.max(1, nPts);

      if (stepped) {
        // repeat each cell's last point with the next cell's width, so widths jump in a hard edge
        var stepP = [], stepW = [];
        for (var sj = 0; sj < nPts; sj++) {
          stepP.push(points[sj]); stepW.push(widths[sj]);
          if (sj + 1 < nPts && widths[sj + 1] !== widths[sj]) { stepP.push(points[sj + 1]); stepW.push(widths[sj]); }
        }
        points = stepP; widths = stepW; nPts = points.length;
      }

      var baseOpts = { gap: gap, cap: cap, simplify: simp, smoothNormals: 2 };
      var linePaths = [];

      if (cm === 'image') {
        var rgb = [];
        for (var c = 0; c < nPts; c++) rgb.push(ctx.sampleRGB(points[c][0], points[c][1], (spArr[c] || spacing) / 2, (spArr[c] || spacing) / 2));
        var segs = makeSegments(points, rgb, widths, stepLen, segLen, colSteps);
        var overlap = Math.min(0.5, Math.max(0.05, maxWidthFor(d.geom.meanSpacing(spArr)) / 2));
        var ext = Math.max(1, Math.round(overlap / Math.max(1e-6, stepLen)));
        for (var si = 0; si < segs.length; si++) {
          var from = Math.max(0, segs[si].from - ext), to = Math.min(nPts - 1, segs[si].to + ext);
          if (to - from < 1) continue;
          var sub = points.slice(from, to + 1), subW = Array.prototype.slice.call(widths, from, to + 1);
          var outlines = d.geom.variableOutline(sub, subW, { gap: gap, cap: 'butt', simplify: simp, smoothNormals: 2 });
          for (var oi = 0; oi < outlines.length; oi++) {
            outlines[oi].fill = rgbHex(segs[si].rgb);
            outlines[oi].stroke = null; outlines[oi].sw = 0;
            outlines[oi].group = groupBase + li;
            linePaths.push(outlines[oi]);
          }
        }
      } else {
        var fill = cm === 'duo' ? lerpHex(ink, ink2, meanD) : ink;
        var flat = true;
        for (var f = 1; f < nPts; f++) if (Math.abs(widths[f] - widths[0]) > 1e-4) { flat = false; break; }
        if (closed) {
          if (flat && widths[0] > gap) {
            linePaths.push({ d: d.geom.polyToPath(points, true), closed: true, fill: null, stroke: fill, sw: widths[0], group: groupBase + li, cap: cap });
          } else {
            var outsC = d.geom.variableOutlineClosed(points, widths, baseOpts);
            for (var oc = 0; oc < outsC.length; oc++) {
              outsC[oc].fill = fill; outsC[oc].stroke = null; outsC[oc].sw = 0; outsC[oc].group = groupBase + li;
              linePaths.push(outsC[oc]);
            }
          }
        } else if (flat && widths[0] > gap) {
          linePaths.push({ d: d.geom.polyToPath(points, false), closed: false, fill: null, stroke: fill, sw: widths[0], group: groupBase + li, cap: cap });
        } else {
          var outs = d.geom.variableOutline(points, widths, baseOpts);
          for (var o = 0; o < outs.length; o++) {
            outs[o].fill = fill; outs[o].stroke = null; outs[o].sw = 0; outs[o].group = groupBase + li;
            linePaths.push(outs[o]);
          }
        }
      }
      for (var lp = 0; lp < linePaths.length; lp++) {
        paths.push(linePaths[lp]);
        var pth = linePaths[lp];
        if (pth.subpaths) {
          for (var subi = 0; subi < pth.subpaths.length; subi++) totalAnchors += pth.subpaths[subi].length;
        } else totalAnchors += (pth.d || []).length;
      }
    }
    }

    var groupNext = 0;
    emitSet({ lines: lines, closed: closedLines, spacings: spacings, spacing: spacing });

    function turned(list, deg) {
      var rad = deg * Math.PI / 180, c = Math.cos(rad), sn = Math.sin(rad);
      var cx = (frame[0] + frame[2]) / 2, cy = (frame[1] + frame[3]) / 2;
      return list.map(function (line) {
        return line.map(function (q) {
          var x = q[0] - cx, y = q[1] - cy;
          return [cx + x * c - y * sn, cy + x * sn + y * c];
        });
      });
    }

    /* Parallel lines across the whole image at any angle, reaching its corners. */
    function coverLines(deg, gap) {
      var w = frame[2] - frame[0], h = frame[1] - frame[3];
      var diag = Math.sqrt(w * w + h * h), count = Math.ceil(diag / gap) + 1, list = [], M = Math.max(64, acc);
      var cx = (frame[0] + frame[2]) / 2, cy = (frame[1] + frame[3]) / 2;
      for (var k = 0; k < count; k++) {
        var off = (k - (count - 1) / 2) * gap, line = [];
        for (var u = 0; u < M; u++) line.push([cx - diag / 2 + diag * u / (M - 1), cy + off]);
        list.push(line);
      }
      return turned(list, deg);
    }

    var typicalGap = spacing > 0 ? spacing : frameSpan / N;
    if (s.l_moire) {
      // the same lines again, turned slightly: where the two sets cross they make the moire
      var angle = +s.l_moireAngle || 4, second = lines;
      if (presetName === 'straight' || presetName === 'waves') {
        // reach the corners once turned
        var pad = Math.sin(Math.abs(angle) * Math.PI / 180) * frameSpan + typicalGap;
        var bigFrame = [frame[0] - pad, frame[1] + pad, frame[2] + pad, frame[3] - pad];
        var bigS = Object.assign({}, s, { l_res: Math.round(N * (bigFrame[1] - bigFrame[3]) / (frame[1] - frame[3])) });
        if (vert) bigS.l_res = Math.round(N * (bigFrame[2] - bigFrame[0]) / (frame[2] - frame[0]));
        second = d.presets.generate(presetName, bigFrame, bigS).lines.map(function (o) { return o.pts; });
      }
      second = turned(second, angle);
      emitSet({ lines: second, closed: closedLines, spacings: noNeighbours ? [] : d.geom.sampleSpacings(second), spacing: spacing, clip: presetName ? 'image' : clip });
    }
    if (s.l_hatch) {
      // a second direction that only appears in the darks, as in engraving
      var thr = Math.max(0, Math.min(0.95, s.l_hatchThr == null ? 0.55 : +s.l_hatchThr));
      var hatch = coverLines(s.l_hatchAngle == null ? 90 : +s.l_hatchAngle, typicalGap);
      emitSet({
        lines: hatch, spacings: [], spacing: typicalGap, clip: 'image',
        toneMap: function (v) { return v <= thr ? 0 : (v - thr) / (1 - thr); }
      });
    }

    return {
      module: 'lines', frame: frame.slice(0),
      paths: paths, symbols: [], variants: [], cell: null,
      preset: presetName, inks: inks, warnings: warnings,
      stats: { count: paths.length, anchors: totalAnchors }
    };
  }

  return { generate: generate, collectGuides: collectGuides };
});
