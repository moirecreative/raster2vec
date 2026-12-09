/* geom.js - bezier flattening, resampling, simplification, Catmull-Rom -> bezier,
 * variable-width outlines and simple transforms. Document coordinates, y-up.
 */
(function (root, factory) {
  var m = factory();
  if (typeof module === 'object' && module.exports) module.exports = m;
  else (root.R2V = root.R2V || {}).geom = m;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  var EPS = 1e-9;
  var CORNER_COS = Math.cos(35 * Math.PI / 180);

  function dist(a, b) { var dx = a[0] - b[0], dy = a[1] - b[1]; return Math.sqrt(dx * dx + dy * dy); }

  function distToSegment(p, a, b) {
    var dx = b[0] - a[0], dy = b[1] - a[1];
    var len2 = dx * dx + dy * dy;
    if (len2 < EPS) return dist(p, a);
    var t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    return dist(p, [a[0] + t * dx, a[1] + t * dy]);
  }

  /* pts: [[ax,ay,lx,ly,rx,ry], ...]. Returns a polyline. */
  function flattenBezier(pts, closed, tol) {
    tol = tol || 0.1;
    if (!pts || pts.length === 0) return [];
    var out = [[pts[0][0], pts[0][1]]];
    var n = pts.length;
    var segs = closed ? n : n - 1;
    for (var i = 0; i < segs; i++) {
      var a = pts[i], b = pts[(i + 1) % n];
      var p0 = [a[0], a[1]], p1 = [a[4], a[5]], p2 = [b[2], b[3]], p3 = [b[0], b[1]];
      subdivide(p0, p1, p2, p3, tol, 0, out);
    }
    return out;
  }

  function subdivide(p0, p1, p2, p3, tol, depth, out) {
    var d1 = distToSegment(p1, p0, p3), d2 = distToSegment(p2, p0, p3);
    if (depth >= 16 || (d1 <= tol && d2 <= tol)) {
      out.push([p3[0], p3[1]]);
      return;
    }
    var p01 = mid(p0, p1), p12 = mid(p1, p2), p23 = mid(p2, p3);
    var p012 = mid(p01, p12), p123 = mid(p12, p23), p0123 = mid(p012, p123);
    subdivide(p0, p01, p012, p0123, tol, depth + 1, out);
    subdivide(p0123, p123, p23, p3, tol, depth + 1, out);
  }

  function mid(a, b) { return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; }

  function polyLength(poly, closed) {
    var len = 0, n = poly.length;
    for (var i = 1; i < n; i++) len += dist(poly[i - 1], poly[i]);
    if (closed && n > 1) len += dist(poly[n - 1], poly[0]);
    return len;
  }

  /* Resample a polyline to M equally spaced points by arc length. */
  function resample(poly, M) {
    if (!poly || !poly.length) return [];
    if (M <= 1) return [[poly[0][0], poly[0][1]]];
    var n = poly.length, total = polyLength(poly, false);
    if (total < EPS) return new Array(M).fill(0).map(function () { return [poly[0][0], poly[0][1]]; });
    var out = [], seg = 1, segLen = dist(poly[0], poly[1]), acc = 0;
    for (var i = 0; i < M; i++) {
      var target = total * i / (M - 1);
      while (seg < n - 1 && acc + segLen < target) { acc += segLen; seg++; segLen = dist(poly[seg - 1], poly[seg]); }
      var t = segLen > EPS ? (target - acc) / segLen : 0;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      var a = poly[seg - 1], b = poly[seg];
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
    return out;
  }

  /* Douglas-Peucker simplification. */
  function simplify(poly, tol) {
    if (!poly || poly.length < 3 || !(tol > 0)) return poly ? poly.slice() : [];
    var keep = new Uint8Array(poly.length);
    keep[0] = keep[poly.length - 1] = 1;
    simplifyRec(poly, 0, poly.length - 1, tol, keep);
    var out = [];
    for (var i = 0; i < poly.length; i++) if (keep[i]) out.push(poly[i]);
    return out;
  }

  function simplifyRec(poly, first, last, tol, keep) {
    var maxD = 0, idx = -1;
    for (var i = first + 1; i < last; i++) {
      var d = distToSegment(poly[i], poly[first], poly[last]);
      if (d > maxD) { maxD = d; idx = i; }
    }
    if (maxD > tol && idx !== -1) {
      keep[idx] = 1;
      simplifyRec(poly, first, idx, tol, keep);
      simplifyRec(poly, idx, last, tol, keep);
    }
  }

  /* Catmull-Rom polyline -> bezier path points [x,y,ix,iy,ox,oy]. */
  function catmullToBezier(poly, closed) {
    var n = poly.length, out = [];
    if (!n) return out;
    for (var i = 0; i < n; i++) {
      var p = poly[i];
      var prev = closed ? poly[(i - 1 + n) % n] : poly[Math.max(0, i - 1)];
      var next = closed ? poly[(i + 1) % n] : poly[Math.min(n - 1, i + 1)];
      var ax = p[0] - prev[0], ay = p[1] - prev[1], bx = next[0] - p[0], by = next[1] - p[1];
      var la = Math.sqrt(ax * ax + ay * ay), lb = Math.sqrt(bx * bx + by * by);
      // keep corners sharp (butt caps, width steps, zig-zag tips)
      if (la > EPS && lb > EPS && (ax * bx + ay * by) / (la * lb) < CORNER_COS) {
        out.push([p[0], p[1], p[0], p[1], p[0], p[1]]);
        continue;
      }
      // handles follow each side's chord, so uneven spacing after simplify can't overshoot
      var tx = next[0] - prev[0], ty = next[1] - prev[1], len = Math.sqrt(tx * tx + ty * ty);
      if (len < EPS) { out.push([p[0], p[1], p[0], p[1], p[0], p[1]]); continue; }
      tx /= len; ty /= len;
      out.push([p[0], p[1], p[0] - tx * la / 3, p[1] - ty * la / 3, p[0] + tx * lb / 3, p[1] + ty * lb / 3]);
    }
    return out;
  }

  function polyToPath(poly, closed) {
    var out = [];
    for (var i = 0; i < poly.length; i++) out.push([poly[i][0], poly[i][1], poly[i][0], poly[i][1], poly[i][0], poly[i][1]]);
    return out;
  }

  /* Transform bezier path points. */
  function transformPath(pts, sx, sy, rot, tx, ty) {
    var c = Math.cos(rot || 0), s = Math.sin(rot || 0), out = [];
    for (var i = 0; i < pts.length; i++) {
      var p = pts[i], q = [0, 0, 0, 0, 0, 0];
      for (var k = 0; k < 3; k++) {
        var x = p[k * 2] * sx, y = p[k * 2 + 1] * sy;
        q[k * 2] = x * c - y * s + tx;
        q[k * 2 + 1] = x * s + y * c + ty;
      }
      out.push(q);
    }
    return out;
  }

  function bbox(points) {
    var minx = 1e30, miny = 1e30, maxx = -1e30, maxy = -1e30;
    for (var i = 0; i < points.length; i++) {
      var p = points[i];
      if (p[0] < minx) minx = p[0]; if (p[0] > maxx) maxx = p[0];
      if (p[1] < miny) miny = p[1]; if (p[1] > maxy) maxy = p[1];
    }
    return [minx, maxy, maxx, miny];
  }

  function normals(points) {
    var n = points.length, out = [];
    for (var i = 0; i < n; i++) {
      var a = points[Math.max(0, i - 1)], b = points[Math.min(n - 1, i + 1)];
      var tx = b[0] - a[0], ty = b[1] - a[1], len = Math.sqrt(tx * tx + ty * ty);
      if (len < EPS) { tx = 1; ty = 0; len = 1; }
      out.push([-ty / len, tx / len]);
    }
    return out;
  }

  function smoothArray(a, radius) {
    if (!(radius > 0)) return a;
    var r = Math.round(radius), n = a.length, out = new Float32Array(n);
    for (var i = 0; i < n; i++) {
      var s = 0, c = 0;
      for (var j = -r; j <= r; j++) {
        var k = i + j;
        if (k >= 0 && k < n) { s += a[k]; c++; }
      }
      out[i] = s / c;
    }
    return out;
  }

  /* Build one or more closed outlines around a variable-width polyline.
   * opts: { gap, cap:'round'|'butt', simplify, smoothNormals }
   * Returns [{ d, closed:true }, ...]
   */
  function variableOutline(points, widths, opts) {
    opts = opts || {};
    var gap = opts.gap == null ? 0.05 : opts.gap;
    var cap = opts.cap || 'round';
    var simp = opts.simplify || 0;
    var n = points.length;
    if (n < 2) return [];
    var nrm = normals(points);
    if (opts.smoothNormals) nrm = smoothNormals(nrm, opts.smoothNormals);

    var runs = [], start = -1;
    for (var i = 0; i < n; i++) {
      var on = widths[i] >= gap;
      if (on && start < 0) start = i;
      if (!on && start >= 0) { runs.push([start, i - 1]); start = -1; }
    }
    if (start >= 0) runs.push([start, n - 1]);

    var paths = [];
    for (var r = 0; r < runs.length; r++) {
      var a = runs[r][0], b = runs[r][1];
      if (b - a < 1) continue;
      var left = [], right = [];
      for (var k = a; k <= b; k++) {
        var hw = Math.max(0, widths[k]) / 2;
        left.push([points[k][0] + nrm[k][0] * hw, points[k][1] + nrm[k][1] * hw]);
        right.push([points[k][0] - nrm[k][0] * hw, points[k][1] - nrm[k][1] * hw]);
      }
      var outline = left.slice();
      addCap(outline, points[b], nrm[b], widths[b] / 2, cap, true);
      for (var q = right.length - 1; q >= 0; q--) outline.push(right[q]);
      addCap(outline, points[a], nrm[a], widths[a] / 2, cap, false);
      outline = simplify(outline, simp);
      if (outline.length < 3) continue;
      paths.push({ d: catmullToBezier(outline, true), closed: true });
    }
    return paths;
  }

  function smoothNormals(nrm, radius) {
    var r = Math.round(radius), n = nrm.length, out = [];
    for (var i = 0; i < n; i++) {
      var sx = 0, sy = 0, c = 0;
      for (var j = -r; j <= r; j++) {
        var k = i + j;
        if (k >= 0 && k < n) { sx += nrm[k][0]; sy += nrm[k][1]; c++; }
      }
      var len = Math.sqrt(sx * sx + sy * sy) || 1;
      out.push([sx / len, sy / len]);
    }
    return out;
  }

  /* Closed variable-width outline: outer ring + inner ring as one compound
   * path (no caps, no seam). points form a loop (first ≈ last is OK).
   * Falls back to open runs where the width breaks below the gap. */
  function variableOutlineClosed(points, widths, opts) {
    opts = opts || {};
    var gap = opts.gap == null ? 0.05 : opts.gap;
    var simp = opts.simplify || 0;
    var n = points.length;
    if (n < 3) return [];
    // drop duplicate closing point if present
    if (dist(points[0], points[n - 1]) < 1e-9) { n--; points = points.slice(0, n); widths = Array.prototype.slice.call(widths, 0, n); }
    if (n < 3) return [];
    // any width below gap → open runs with caps
    for (var i = 0; i < n; i++) if (!(widths[i] >= gap)) {
      var openP = points.slice(); openP.push(points[0]);
      var openW = Array.prototype.slice.call(widths); openW.push(widths[0]);
      return variableOutline(openP, openW, opts);
    }
    // wrap-around normals
    var nrm = [];
    for (var i2 = 0; i2 < n; i2++) {
      var a = points[(i2 - 1 + n) % n], b = points[(i2 + 1) % n];
      var tx = b[0] - a[0], ty = b[1] - a[1], len = Math.sqrt(tx * tx + ty * ty);
      if (len < EPS) { tx = 1; ty = 0; len = 1; }
      nrm.push([-ty / len, tx / len]);
    }
    if (opts.smoothNormals) nrm = smoothNormals(nrm, opts.smoothNormals);
    var outer = [], inner = [];
    for (var k = 0; k < n; k++) {
      var hw = Math.max(0, widths[k]) / 2;
      outer.push([points[k][0] + nrm[k][0] * hw, points[k][1] + nrm[k][1] * hw]);
      inner.push([points[k][0] - nrm[k][0] * hw, points[k][1] - nrm[k][1] * hw]);
    }
    outer = simplify(outer, simp);
    inner = simplify(inner, simp);
    if (outer.length < 3 || inner.length < 3) return [];
    // reverse inner so nonzero fill leaves a hole
    inner.reverse();
    var outerB = catmullToBezier(outer, true);
    var innerB = catmullToBezier(inner, true);
    return [{ d: outerB, subpaths: [outerB, innerB], closed: true }];
  }

  /* Per-sample spacing: distance from point j of line k to the nearest point
   * on lines k-1 and k+1 (average of the two; one side at the edges). */
  function sampleSpacings(lines) {
    var N = lines.length;
    if (!N) return [];
    var out = [];
    for (var k = 0; k < N; k++) {
      var cur = lines[k], M = cur.length;
      var sp = new Float32Array(M);
      var prev = k > 0 ? lines[k - 1] : null;
      var next = k < N - 1 ? lines[k + 1] : null;
      // measure at most ~96 stations per line and interpolate: this runs on every preview
      var stride = Math.max(1, Math.floor(M / 96));
      var last = -1;
      for (var j = 0; j < M; j = (j === M - 1) ? M : Math.min(M - 1, j + stride)) {
        var t = M > 1 ? j / (M - 1) : 0;
        var d1 = prev ? nearestDist(cur[j], prev, t) : NaN;
        var d2 = next ? nearestDist(cur[j], next, t) : NaN;
        var v;
        if (isFinite(d1) && isFinite(d2)) v = (d1 + d2) / 2;
        else if (isFinite(d1)) v = d1;
        else if (isFinite(d2)) v = d2;
        else v = 0;
        sp[j] = v > 1e-9 ? v : 0;
        if (last >= 0) for (var q = last + 1; q < j; q++) sp[q] = sp[last] + (sp[j] - sp[last]) * (q - last) / (j - last);
        last = j;
      }
      out.push(sp);
    }
    return out;
  }

  /* Nearest distance within a window around the same relative position on the
   * neighbour. Neighbouring lines run alongside each other, so that's where it is. */
  function nearestDist(p, line, t) {
    var best = Infinity, n = line.length;
    var c = Math.round(t * (n - 1)), w = Math.max(4, Math.ceil(n * 0.1));
    var from = Math.max(0, c - w), to = Math.min(n - 1, c + w);
    for (var i = from; i <= to; i++) {
      var dx = p[0] - line[i][0], dy = p[1] - line[i][1];
      var d2 = dx * dx + dy * dy;
      if (d2 < best) best = d2;
    }
    return Math.sqrt(best);
  }

  function meanSpacing(sp) {
    if (!sp || !sp.length) return 0;
    var sum = 0, c = 0;
    for (var i = 0; i < sp.length; i++) if (sp[i] > 0) { sum += sp[i]; c++; }
    return c ? sum / c : 0;
  }

  /* End cap: left -> right, bulging forward (+tangent). */
  function addCap(outline, p, normal, radius, cap, atEnd) {
    if (!(radius > 0) || cap === 'butt') return;
    var base = Math.atan2(normal[1], normal[0]);
    var steps = 6;
    for (var i = 1; i < steps; i++) {
      var ang = atEnd
        ? base - Math.PI * i / steps                 // left -> right through +tangent
        : base + Math.PI - Math.PI * i / steps;      // right -> left through -tangent
      outline.push([p[0] + Math.cos(ang) * radius, p[1] + Math.sin(ang) * radius]);
    }
  }

  /* Rectangle helper, returns bezier path points. */
  function rectPath(l, t, r, b) {
    return polyToPath([[l, t], [r, t], [r, b], [l, b]], true);
  }

  return {
    flattenBezier: flattenBezier,
    resample: resample,
    polyLength: polyLength,
    simplify: simplify,
    catmullToBezier: catmullToBezier,
    polyToPath: polyToPath,
    transformPath: transformPath,
    bbox: bbox,
    normals: normals,
    smoothArray: smoothArray,
    variableOutline: variableOutline,
    variableOutlineClosed: variableOutlineClosed,
    sampleSpacings: sampleSpacings,
    meanSpacing: meanSpacing,
    rectPath: rectPath,
    dist: dist
  };
});
