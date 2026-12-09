/* outline.js - stripes that run parallel to a solid shape's outline, the same number across
 * every stroke, drawn as filled vector bands.
 *
 *   shape -> distance to the outline -> local stroke half-width -> stripe field -> curves
 *
 * Flat stroke ends don't count as outline, so lines run straight off them instead of wrapping
 * around. Dividing by the local half-width is what keeps a line from doubling up where the two
 * sides of a stroke meet: the middle of every stroke lands exactly on a line or exactly on a gap. */
(function (root, factory) {
  var m = factory();
  if (typeof module === 'object' && module.exports) module.exports = m;
  else (root.R2V = root.R2V || {}).outline = m;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  var PAD = 4;                  // empty cells around the shape, so every outline closes
  var GRID_MAX = 2600, CELLS_MAX = 2600000;
  var WIDTH_MIN = 0.6, WIDTH_MAX = 1.3;   // how far line spacing may follow a stroke's width

  /* ---- fields ---- */

  function boxRadius(sigma) { return Math.max(1, Math.round((Math.sqrt(4 * sigma * sigma + 1) - 1) / 2)); }

  /* What three box passes of that radius really add up to. */
  function blurStrength(sigma) {
    if (!(sigma > 0.25)) return 0;
    var r = boxRadius(sigma);
    return Math.sqrt(r * r + r);
  }

  /* Three box passes: a close, fast stand-in for a Gaussian. Works in place. */
  function blur(a, w, h, sigma) {
    if (!(sigma > 0.25)) return a;
    var r = boxRadius(sigma);
    var tmp = new Float32Array(a.length), k = 1 / (2 * r + 1), x, y, i, sum;
    for (var pass = 0; pass < 3; pass++) {
      for (y = 0; y < h; y++) {
        var row = y * w;
        sum = a[row] * (r + 1);
        for (i = 1; i <= r; i++) sum += a[row + Math.min(i, w - 1)];
        for (x = 0; x < w; x++) {
          tmp[row + x] = sum * k;
          sum += a[row + Math.min(x + r + 1, w - 1)] - a[row + Math.max(x - r, 0)];
        }
      }
      for (x = 0; x < w; x++) {
        sum = tmp[x] * (r + 1);
        for (i = 1; i <= r; i++) sum += tmp[x + Math.min(i, h - 1) * w];
        for (y = 0; y < h; y++) {
          a[y * w + x] = sum * k;
          sum += tmp[x + Math.min(y + r + 1, h - 1) * w] - tmp[x + Math.max(y - r, 0) * w];
        }
      }
    }
    return a;
  }

  /* Exact Euclidean nearest-source transform (Felzenszwalb). seeds holds 1 at source cells.
   * Returns, for every cell, the index of its nearest source, or -1 if there are none. */
  function nearest(seeds, w, h) {
    var INF = 1e20, n = Math.max(w, h);
    var colNear = new Int32Array(w * h), g = new Float64Array(w), out = new Int32Array(w * h);
    var v = new Int32Array(n), z = new Float64Array(n + 1), x, y, k, q, s;
    for (x = 0; x < w; x++) {
      var last = -1;
      for (y = 0; y < h; y++) {
        if (seeds[y * w + x]) last = y;
        colNear[y * w + x] = last;
      }
      last = -1;
      for (y = h - 1; y >= 0; y--) {
        if (seeds[y * w + x]) last = y;
        var up = colNear[y * w + x];
        if (last >= 0 && (up < 0 || last - y < y - up)) colNear[y * w + x] = last;
      }
    }
    for (y = 0; y < h; y++) {
      for (x = 0; x < w; x++) {
        var c = colNear[y * w + x];
        g[x] = c < 0 ? INF : (c - y) * (c - y);
      }
      k = -1;
      for (q = 0; q < w; q++) {
        if (g[q] >= INF) continue;
        while (k >= 0) {
          s = ((g[q] + q * q) - (g[v[k]] + v[k] * v[k])) / (2 * (q - v[k]));
          if (s > z[k]) break;
          k--;
        }
        k++;
        v[k] = q;
        z[k] = k === 0 ? -INF : ((g[q] + q * q) - (g[v[k - 1]] + v[k - 1] * v[k - 1])) / (2 * (q - v[k - 1]));
        z[k + 1] = INF;
      }
      if (k < 0) { for (x = 0; x < w; x++) out[y * w + x] = -1; continue; }
      var j = 0;
      for (x = 0; x < w; x++) {
        while (z[j + 1] < x) j++;
        out[y * w + x] = colNear[y * w + v[j]] * w + v[j];
      }
    }
    return out;
  }

  /* ---- marching squares ---- */

  /* Closed loops around f > 0, with the inside always on the same hand, so a nonzero fill
   * gives holes without any nesting work. Each loop is [[x, y], ...] in grid coordinates. */
  function contours(f, w, h) {
    var next = new Int32Array(2 * w * h).fill(-1);
    function H(i, j) { return 2 * (j * w + i); }
    function V(i, j) { return 2 * (j * w + i) + 1; }
    for (var j = 0; j < h - 1; j++) {
      for (var i = 0; i < w - 1; i++) {
        var o = j * w + i;
        var a = f[o] > 0, b = f[o + 1] > 0, c = f[o + w + 1] > 0, e = f[o + w] > 0;
        var code = (a ? 1 : 0) | (b ? 2 : 0) | (c ? 4 : 0) | (e ? 8 : 0);
        if (code === 0 || code === 15) continue;
        var T = H(i, j), R = V(i + 1, j), B = H(i, j + 1), L = V(i, j);
        switch (code) {
          case 1: next[L] = T; break;
          case 2: next[T] = R; break;
          case 3: next[L] = R; break;
          case 4: next[R] = B; break;
          case 6: next[T] = B; break;
          case 7: next[L] = B; break;
          case 8: next[B] = L; break;
          case 9: next[B] = T; break;
          case 11: next[B] = R; break;
          case 12: next[R] = L; break;
          case 13: next[R] = T; break;
          case 14: next[T] = L; break;
          default: {
            var middle = (f[o] + f[o + 1] + f[o + w + 1] + f[o + w]) > 0;
            if (code === 5) {
              if (middle) { next[L] = B; next[R] = T; }
              else { next[L] = T; next[R] = B; }
            } else if (middle) { next[T] = L; next[B] = R; }
            else { next[T] = R; next[B] = L; }
          }
        }
      }
    }
    function point(id) {
      var vertical = id & 1, cell = id >> 1, x = cell % w, y = (cell - x) / w;
      var p = f[cell], q = vertical ? f[cell + w] : f[cell + 1], t = p / (p - q);
      return vertical ? [x, y + t] : [x + t, y];
    }
    var loops = [];
    for (var id = 0; id < next.length; id++) {
      if (next[id] < 0) continue;
      var loop = [], at = id;
      while (next[at] >= 0) {
        loop.push(point(at));
        var to = next[at];
        next[at] = -1;
        at = to;
      }
      if (loop.length > 3) loops.push(loop);
    }
    return loops;
  }

  function loopArea(pts) {
    var s = 0;
    for (var i = 0, n = pts.length; i < n; i++) {
      var a = pts[i], b = pts[(i + 1) % n];
      s += a[0] * b[1] - b[0] * a[1];
    }
    return s / 2;
  }

  /* ---- flat stroke ends ---- */

  function simplifyLoop(pts, tol) {
    // anchor on the two points farthest apart, so the seam isn't treated as a corner
    var n = pts.length, far = 0, best = -1, i;
    for (i = 1; i < n; i++) {
      var dx = pts[i][0] - pts[0][0], dy = pts[i][1] - pts[0][1], dd = dx * dx + dy * dy;
      if (dd > best) { best = dd; far = i; }
    }
    var keep = new Uint8Array(n);
    keep[0] = keep[far] = 1;
    function rec(a, b) {
      var count = b - a;
      if (count < 2) return;
      var pa = pts[a % n], pb = pts[b % n], ux = pb[0] - pa[0], uy = pb[1] - pa[1], len = Math.sqrt(ux * ux + uy * uy) || 1, top = -1, at = -1;
      for (var k = a + 1; k < b; k++) {
        var p = pts[k % n], dist = Math.abs((p[0] - pa[0]) * uy - (p[1] - pa[1]) * ux) / len;
        if (dist > top) { top = dist; at = k; }
      }
      if (top > tol) { keep[at % n] = 1; rec(a, at); rec(at, b); }
    }
    rec(0, far);
    rec(far, n);
    var out = [];
    for (i = 0; i < n; i++) if (keep[i]) out.push(i);
    // a point only there because a loop has to start somewhere would split a straight edge in two
    for (var again = true; again && out.length > 3;) {
      again = false;
      for (i = 0; i < out.length; i++) {
        var u = pts[out[(i - 1 + out.length) % out.length]], c = pts[out[i]], v = pts[out[(i + 1) % out.length]];
        var ax = c[0] - u[0], ay = c[1] - u[1], bx = v[0] - c[0], by = v[1] - c[1];
        var cosA = (ax * bx + ay * by) / (Math.sqrt((ax * ax + ay * ay) * (bx * bx + by * by)) || 1);
        if (cosA > 0.985) { out.splice(i, 1); again = true; break; }
      }
    }
    return out;
  }

  /* Index along the loop, stepping away from `from` until arc length `len` is covered. */
  function walk(pts, from, dir, len) {
    var n = pts.length, at = from, covered = 0;
    while (covered < len) {
      var to = (at + dir + n) % n;
      var dx = pts[to][0] - pts[at][0], dy = pts[to][1] - pts[at][1];
      covered += Math.sqrt(dx * dx + dy * dy);
      at = to;
      if (at === from) break;
    }
    return at;
  }

  /* Runs of the outline that are just where a stroke stops: straight, with both sides heading
   * into the shape, and a body behind them about as wide as the run itself. */
  function flatEnds(loops, field, w, h, tol) {
    var ends = [];
    function inside(x, y) {
      var i = Math.round(x), j = Math.round(y);
      return i >= 0 && j >= 0 && i < w && j < h && field[j * w + i] > 0.5;
    }
    loops.forEach(function (pts) {
      var idx = simplifyLoop(pts, tol), m = idx.length;
      if (m < 4) return;
      for (var q = 0; q < m; q++) {
        var ia = idx[q], ib = idx[(q + 1) % m], a = pts[ia], b = pts[ib];
        var tx = b[0] - a[0], ty = b[1] - a[1], L = Math.sqrt(tx * tx + ty * ty);
        if (L < 6 * tol / 1.5 || L < 8) continue;
        tx /= L; ty /= L;
        var mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
        var nx = -ty, ny = tx;
        if (!inside(mx + nx * 3, my + ny * 3)) { nx = -nx; ny = -ny; }
        if (!inside(mx + nx * 3, my + ny * 3)) continue;
        // both sides leave the corner heading into the shape
        var reach = Math.max(6, L * 0.5);
        var pa = pts[walk(pts, ia, -1, reach)], pb = pts[walk(pts, ib, 1, reach)];
        var ax = pa[0] - a[0], ay = pa[1] - a[1], bx = pb[0] - b[0], by = pb[1] - b[1];
        var al = Math.sqrt(ax * ax + ay * ay) || 1, bl = Math.sqrt(bx * bx + by * by) || 1;
        if ((ax * nx + ay * ny) / al < 0.68 || (bx * nx + by * ny) / bl < 0.68) continue;
        // the stroke carries on behind this edge, at about the same width
        var depth = L * 1.15, cx = mx + nx * depth, cy = my + ny * depth;
        // walked cell by cell: a jump could land in the next letter and look like more stroke
        var solid = true;
        for (var dp = 1; dp <= depth && solid; dp++) solid = inside(mx + nx * dp, my + ny * dp);
        if (!solid) continue;
        var span = 0;
        for (var side = -1; side <= 1; side += 2) {
          for (var st = 0; st < L * 2; st++) {
            if (!inside(cx + tx * side * st, cy + ty * side * st)) break;
            span++;
          }
        }
        if (span > L * 1.75) continue;
        ends.push({ a: a, b: b, tx: tx, ty: ty, L: L, nx: nx, ny: ny, ua: [ax / al, ay / al], ub: [bx / bl, by / bl], pa: pa, pb: pb });
      }
    });
    return ends;
  }

  /* Cleaning an edge rounds its corners, but a stroke's end should be a clean cut. So just behind
   * each flat end, the edge field is rebuilt from the end and the two sides as straight lines. */
  function squareEnds(E, ends, w, h, margin) {
    var depth = margin * 2.5 + 2;
    ends.forEach(function (e) {
      var nA = [-e.ua[1], e.ua[0]], nB = [-e.ub[1], e.ub[0]];
      if (nA[0] * e.tx + nA[1] * e.ty < 0) { nA[0] = -nA[0]; nA[1] = -nA[1]; }
      if (nB[0] * e.tx + nB[1] * e.ty > 0) { nB[0] = -nB[0]; nB[1] = -nB[1]; }
      var xs = [e.a[0], e.b[0], e.a[0] + e.nx * depth, e.b[0] + e.nx * depth];
      var ys = [e.a[1], e.b[1], e.a[1] + e.ny * depth, e.b[1] + e.ny * depth];
      var x0 = Math.max(0, Math.floor(Math.min.apply(null, xs) - margin - 2)), x1 = Math.min(w - 1, Math.ceil(Math.max.apply(null, xs) + margin + 2));
      var y0 = Math.max(0, Math.floor(Math.min.apply(null, ys) - margin - 2)), y1 = Math.min(h - 1, Math.ceil(Math.max.apply(null, ys) + margin + 2));
      for (var y = y0; y <= y1; y++) {
        for (var x = x0; x <= x1; x++) {
          var dx = x - e.a[0], dy = y - e.a[1], dn = dx * e.nx + dy * e.ny;
          if (dn < -margin || dn > depth) continue;
          // measured from further up each side, where it is true: the corner itself is rounded
          var sa = (x - e.pa[0]) * nA[0] + (y - e.pa[1]) * nA[1], sb = (x - e.pb[0]) * nB[0] + (y - e.pb[1]) * nB[1];
          if (sa < -margin || sb < -margin) continue;
          var sd = Math.min(dn, sa, sb) * 0.3;
          E[y * w + x] = sd > 0.5 ? 0.5 : sd < -0.5 ? -0.5 : sd;
        }
      }
    });
  }

  /* Each side of a stroke carries on straight past the end, from just before its corner gets
   * rounded, so lines reach the cut parallel instead of drifting towards it. */
  function extendedSides(ends, margin) {
    var pts = [];
    ends.forEach(function (e) {
      var run = margin * 1.5 + e.L * 0.5;
      [[e.pa, e.ua, e.a], [e.pb, e.ub, e.b]].forEach(function (side) {
        var c = side[0], u = side[1], far = (c[0] - side[2][0]) * u[0] + (c[1] - side[2][1]) * u[1];
        far = Math.abs(far);
        for (var t = Math.max(0, far - margin); t <= far + run; t += 0.75) pts.push([c[0] - u[0] * t, c[1] - u[1] * t]);
      });
    });
    return pts;
  }

  function onAnEnd(p, ends, margin) {
    for (var i = 0; i < ends.length; i++) {
      var e = ends[i], dx = p[0] - e.a[0], dy = p[1] - e.a[1];
      var along = dx * e.tx + dy * e.ty, off = Math.abs(dx * e.nx + dy * e.ny);
      if (along > -margin && along < e.L + margin && off < margin) return true;
    }
    return false;
  }

  /* ---- stroke width ---- */

  /* At each point, the radius of the largest circle inside the shape that covers it. Unlike
   * looking for a stroke's centre line, a faceted edge or a corner can't disturb this. Painted on
   * a coarser grid, biggest circles last, because widths change far more slowly than the shape. */
  function localThickness(dist, E, w, h, rough) {
    var c = Math.max(1, Math.round(rough / 20)), cw = Math.ceil(w / c), ch = Math.ceil(h / c);
    var D = new Float32Array(cw * ch), M = new Uint8Array(cw * ch), x, y, i;
    for (y = 0; y < ch; y++) {
      for (x = 0; x < cw; x++) {
        var o = Math.min(h - 1, y * c + (c >> 1)) * w + Math.min(w - 1, x * c + (c >> 1));
        if (E[o] > 0) { D[y * cw + x] = dist[o] / c; M[y * cw + x] = 1; }
      }
    }
    var peaks = [];
    for (y = 1; y < ch - 1; y++) {
      for (x = 1; x < cw - 1; x++) {
        i = y * cw + x;
        if (!M[i]) continue;
        var v = D[i];
        if (v >= D[i - 1] && v >= D[i + 1] && v >= D[i - cw] && v >= D[i + cw] && v >= D[i - cw - 1] && v >= D[i - cw + 1] && v >= D[i + cw - 1] && v >= D[i + cw + 1]) peaks.push(i);
      }
    }
    peaks.sort(function (a, b) { return D[a] - D[b]; });
    var typical = peaks.length ? D[peaks[peaks.length >> 1]] : 1;
    var T = new Float32Array(cw * ch);
    for (var p = 0; p < peaks.length; p++) {
      var at = peaks[p], r = D[at];
      // the tips of corners make tiny circles that say nothing about the stroke
      if (r < typical * 0.25) continue;
      // a little over, as the coarse grid puts peaks a fraction short of the true centre
      var px = at % cw, py = (at - px) / cw, reach = r + 1.5, r2 = reach * reach, ri = Math.ceil(reach);
      for (var dy = -ri; dy <= ri; dy++) {
        var yy = py + dy;
        if (yy < 0 || yy >= ch) continue;
        for (var dx = -ri; dx <= ri; dx++) {
          var xx = px + dx;
          if (xx < 0 || xx >= cw || dx * dx + dy * dy > r2) continue;
          T[yy * cw + xx] = r;
        }
      }
    }
    // anywhere still uncovered, and the space past the edge, takes the width of the nearest circle
    var painted = new Uint8Array(cw * ch), list = [], wgt = new Float32Array(cw * ch);
    for (i = 0; i < T.length; i++) painted[i] = T[i] > 0 ? 1 : 0;
    var toPainted = nearest(painted, cw, ch);
    for (i = 0; i < T.length; i++) {
      if (!painted[i] && toPainted[i] >= 0) T[i] = T[toPainted[i]];
      if (T[i] < D[i]) T[i] = D[i];
      if (M[i]) { wgt[i] = 1; list.push(T[i]); }
    }
    list.sort(function (a, b) { return a - b; });
    var median = list.length ? list[list.length >> 1] : 1;
    var exact = T.slice(0);
    // a stroke's width changes gradually, even where circles of different sizes meet
    var sigma = Math.max(1, median * 0.3);
    blur(T, cw, ch, sigma);
    blur(wgt, cw, ch, sigma);
    for (i = 0; i < T.length; i++) T[i] = wgt[i] > 1e-3 ? T[i] / wgt[i] : median;
    // back to the full grid, smoothly
    var R = new Float32Array(w * h), Rx = new Float32Array(w * h);
    for (y = 0; y < h; y++) {
      var fy = Math.max(0, Math.min(ch - 1.001, (y - (c >> 1)) / c)), y0 = Math.floor(fy), ty = fy - y0;
      for (x = 0; x < w; x++) {
        var fx = Math.max(0, Math.min(cw - 1.001, (x - (c >> 1)) / c)), x0 = Math.floor(fx), tx = fx - x0;
        var a = T[y0 * cw + x0], b = T[y0 * cw + x0 + 1], g = T[(y0 + 1) * cw + x0], e = T[(y0 + 1) * cw + x0 + 1];
        R[y * w + x] = c * ((a * (1 - tx) + b * tx) * (1 - ty) + (g * (1 - tx) + e * tx) * ty);
        var a2 = exact[y0 * cw + x0], b2 = exact[y0 * cw + x0 + 1], g2 = exact[(y0 + 1) * cw + x0], e2 = exact[(y0 + 1) * cw + x0 + 1];
        Rx[y * w + x] = c * ((a2 * (1 - tx) + b2 * tx) * (1 - ty) + (g2 * (1 - tx) + e2 * tx) * ty);
      }
    }
    return { R: R, exact: Rx, median: median * c };
  }

  /* Half-width at each point: the distance at the nearest cell of the stroke's own centre line.
   * That makes the middle of a stroke land exactly mid-stripe, however much a stem tapers.
   * Centre-line cells in corners, far thinner than the circle covering them, don't count. */
  function strokeWidths(dist, centre, circles, E, w, h, medR) {
    var i, n = dist.length, kept = new Uint8Array(n), along = [];
    for (i = 0; i < n; i++) {
      if (centre[i] && dist[i] > 1.5 && dist[i] >= circles[i] * 0.72) { kept[i] = 1; along.push(dist[i]); }
    }
    var R = new Float32Array(n), wgt = new Float32Array(n);
    if (!along.length) return { R: circles, typical: medR };
    var to = nearest(kept, w, h);
    for (i = 0; i < n; i++) {
      R[i] = to[i] >= 0 ? dist[to[i]] : medR;
      wgt[i] = 1;
    }
    // jumps where the nearest centre line changes would otherwise show up as kinks in the lines
    blur(R, w, h, Math.max(1, medR * 0.25));
    // measured along the strokes' middles: an average over their area leans thin, which would
    // cap ordinary strokes and leave no room for the middle line
    along.sort(function (a, b) { return a - b; });
    return { R: R, typical: along[along.length >> 1] };
  }

  /* ---- reading the shape ---- */

  /* A shape on transparency is its alpha. Otherwise, an opaque picture of a shape is its darks. */
  function shapeSource(ctx) {
    var A = ctx.A, D = ctx.D, n = A.length, clear = 0;
    for (var i = 0; i < n; i += 7) if (A[i] < 0.5) clear++;
    return clear > n / 7 * 0.005 ? A : D;
  }

  /* Everything that only depends on the shape: slow to make, the same for every slider move. */
  var cache = typeof WeakMap === 'function' ? new WeakMap() : null;

  function shapeField(ctx, s) {
    var open = s.l_outOpen !== false, grid = Math.min(GRID_MAX, Math.max(200, Math.round(+s.l_outGrid || GRID_MAX)));
    var clean = s.l_outClean == null ? 1 : Math.max(0, +s.l_outClean);
    var key = [open, grid, clean].join('|');
    var hit = cache && cache.get(ctx.D);
    if (hit && hit.key === key) return hit;

    var src = shapeSource(ctx), sw = ctx.w, sh = ctx.h;
    // a wide word and a square logo should take about the same time, so area has a limit too
    var k = Math.min(1, grid / Math.max(sw, sh), Math.sqrt(CELLS_MAX / (sw * sh)));
    var iw = Math.max(2, Math.round(sw * k)), ih = Math.max(2, Math.round(sh * k));
    var w = iw + 2 * PAD, h = ih + 2 * PAD, S = new Float32Array(w * h), x, y, i;
    // area-average down to the grid, so thin parts of the source don't disappear
    var bx = Math.max(1, Math.round(1 / k)), half = bx >> 1;
    for (y = 0; y < ih; y++) {
      for (x = 0; x < iw; x++) {
        var cx = Math.floor((x + 0.5) / k), cy = Math.floor((y + 0.5) / k), sum = 0, cnt = 0;
        for (var yy = Math.max(0, cy - half); yy <= Math.min(sh - 1, cy + half); yy++) {
          for (var xx = Math.max(0, cx - half); xx <= Math.min(sw - 1, cx + half); xx++) { sum += src[yy * sw + xx]; cnt++; }
        }
        S[(y + PAD) * w + x + PAD] = cnt ? sum / cnt : 0;
      }
    }
    // a hand-drawn or traced edge leaves its jaggies in every line if it isn't cleaned first;
    // letters and shapes read from the document are already clean, so they keep their corners
    var edgeSigma = clean * 2.4 * Math.max(iw, ih) / 1536 * (src === ctx.A ? 0.3 : 1);
    blur(S, w, h, edgeSigma);

    var E = new Float32Array(w * h);
    for (i = 0; i < E.length; i++) E[i] = S[i] - 0.5;
    var outlines = contours(E, w, h);
    var empty = !outlines.length;

    var rough = 0;
    if (!empty) {
      var inward = new Uint8Array(w * h);
      for (i = 0; i < inward.length; i++) if (!(E[i] > 0)) inward[i] = 1;
      var feat0 = nearest(inward, w, h), best = 0;
      for (i = 0; i < E.length; i++) {
        if (E[i] > 0 && feat0[i] >= 0) {
          var fx0 = feat0[i] % w, fy0 = (feat0[i] - fx0) / w, ix = i % w, iy = (i - ix) / w;
          var q0 = (fx0 - ix) * (fx0 - ix) + (fy0 - iy) * (fy0 - iy);
          if (q0 > best) best = q0;
        }
      }
      rough = Math.sqrt(best);
    }

    var tol = Math.max(1.5, Math.min(rough * 0.09, edgeSigma * 2 + 1));
    var ends = open && !empty ? flatEnds(outlines, S, w, h, tol) : [];
    var margin = Math.max(2.5, edgeSigma * 2.5);
    if (ends.length) squareEnds(E, ends, w, h, margin);

    // each letter only answers to its own outline: an i's stem must not bend towards its dot
    var labels = new Int32Array(w * h), comps = 0;
    if (!empty) {
      var stack = [];
      for (i = 0; i < labels.length; i++) {
        if (!(E[i] > 0) || labels[i]) continue;
        comps++;
        labels[i] = comps;
        stack.push(i);
        while (stack.length) {
          var at = stack.pop(), nb = [at - 1, at + 1, at - w, at + w];
          for (var t = 0; t < 4; t++) {
            var v = nb[t];
            if (v >= 0 && v < labels.length && E[v] > 0 && !labels[v]) { labels[v] = comps; stack.push(v); }
          }
        }
      }
    }

    var dist = new Float32Array(w * h), R = new Float32Array(w * h), centre = new Uint8Array(w * h), medR = 1;
    if (!empty) {
      // the empty space belongs to whichever letter is closest
      var solid = new Uint8Array(w * h);
      for (i = 0; i < solid.length; i++) solid[i] = labels[i] ? 1 : 0;
      var toSolid = nearest(solid, w, h), owner = new Int32Array(w * h);
      for (i = 0; i < owner.length; i++) owner[i] = toSolid[i] >= 0 ? labels[toSolid[i]] : 0;

      // the outline's exact points, kept per cell, so distances aren't rounded to the grid
      var seedLists = [], px = new Float32Array(w * h), py = new Float32Array(w * h);
      for (i = 0; i <= comps; i++) seedLists.push([]);
      var addSeed = function (p) {
        var cx = Math.round(p[0]), cy = Math.round(p[1]);
        if (cx < 0 || cy < 0 || cx >= w || cy >= h) return;
        var c = cy * w + cx;
        if (!owner[c]) return;
        px[c] = p[0]; py[c] = p[1];
        seedLists[owner[c]].push(c);
      };
      outlines.forEach(function (loop) {
        loop.forEach(function (p) {
          if (ends.length && onAnEnd(p, ends, margin)) return;
          addSeed(p);
        });
      });
      extendedSides(ends, margin).forEach(addSeed);

      for (var comp = 1; comp <= comps; comp++) {
        var x0 = w, x1 = -1, y0 = h, y1 = -1;
        for (y = 0; y < h; y++) {
          for (x = 0; x < w; x++) {
            if (owner[y * w + x] !== comp) continue;
            if (x < x0) x0 = x;
            if (x > x1) x1 = x;
            if (y < y0) y0 = y;
            if (y > y1) y1 = y;
          }
        }
        var bw = x1 - x0 + 1, bh = y1 - y0 + 1, fg = 0;
        if (bw < 1 || bh < 1) continue;
        var crop = new Uint8Array(bw * bh), list = seedLists[comp];
        for (i = 0; i < list.length; i++) {
          var sc = list[i], sx = sc % w, sy = (sc - sx) / w;
          crop[(sy - y0) * bw + sx - x0] = 1;
        }
        var feat = nearest(crop, bw, bh);
        var gap = function (other) {
          var ox = other % bw, oy = (other - ox) / bw, og = (oy + y0) * w + ox + x0;
          var ax = px[og] - px[fg], ay = py[og] - py[fg];
          return ax * ax + ay * ay;
        };
        for (y = 0; y < bh; y++) {
          for (x = 0; x < bw; x++) {
            var gc = (y + y0) * w + x + x0, fc = feat[y * bw + x];
            if (owner[gc] !== comp || fc < 0) continue;
            var fx = fc % bw, fy = (fc - fx) / bw;
            fg = (fy + y0) * w + fx + x0;
            var ddx = x + x0 - px[fg], ddy = y + y0 - py[fg];
            dist[gc] = Math.sqrt(ddx * ddx + ddy * ddy);
            // a stroke's centre line: next-door cells measure from opposite sides of the stroke
            if (E[gc] > 0) {
              var far = 0;
              if (x + 1 < bw && feat[y * bw + x + 1] >= 0) far = Math.max(far, gap(feat[y * bw + x + 1]));
              if (y + 1 < bh && feat[(y + 1) * bw + x] >= 0) far = Math.max(far, gap(feat[(y + 1) * bw + x]));
              if (far > 2.6 * dist[gc] * dist[gc]) centre[gc] = 1;
            }
          }
        }
      }
      var thick = localThickness(dist, E, w, h, rough);
      medR = thick.median;
      var widths = strokeWidths(dist, centre, thick.exact, E, w, h, medR);
      R = widths.R;
      medR = widths.typical;
    }

    var out = { key: key, w: w, h: h, E: E, dist: dist, R: R, medR: medR, ends: ends.length, empty: empty, cellX: 1 / k, labels: labels, comps: comps, imgW: iw, imgH: ih };
    if (cache) cache.set(ctx.D, out);
    return out;
  }

  /* ---- curves ---- */

  /* Corners are where the band meets the outline: they stay sharp, everything else is smoothed. */
  function cornersOf(pts) {
    var n = pts.length, turn = new Float32Array(n), W = 3, out = [], i;
    for (i = 0; i < n; i++) {
      var a = pts[(i - W + n) % n], b = pts[i], c = pts[(i + W) % n];
      var ux = b[0] - a[0], uy = b[1] - a[1], vx = c[0] - b[0], vy = c[1] - b[1];
      var d = Math.sqrt((ux * ux + uy * uy) * (vx * vx + vy * vy)) || 1;
      turn[i] = Math.acos(Math.max(-1, Math.min(1, (ux * vx + uy * vy) / d)));
    }
    for (i = 0; i < n; i++) {
      if (turn[i] < 0.6) continue;
      var top = true;
      for (var k = 1; k <= W; k++) {
        if (turn[(i + k) % n] > turn[i] || turn[(i - k + n) % n] >= turn[i]) { top = false; break; }
      }
      if (top) out.push(i);
    }
    return out;
  }

  function smoothOpen(p, passes) {
    var a = p.map(function (q) { return q.slice(0); });
    for (var it = 0; it < passes; it++) {
      var prev = a[0];
      for (var i = 1; i < a.length - 1; i++) {
        var cur = a[i], nx = a[i + 1];
        var x = (prev[0] + 2 * cur[0] + nx[0]) / 4, y = (prev[1] + 2 * cur[1] + nx[1]) / 4;
        prev = [cur[0], cur[1]];
        cur[0] = x; cur[1] = y;
      }
    }
    return a;
  }

  function smoothClosed(p, passes) {
    var n = p.length, a = p;
    for (var it = 0; it < passes; it++) {
      var b = new Array(n);
      for (var i = 0; i < n; i++) {
        var u = a[(i - 1 + n) % n], c = a[i], v = a[(i + 1) % n];
        b[i] = [(u[0] + 2 * c[0] + v[0]) / 4, (u[1] + 2 * c[1] + v[1]) / 4];
      }
      a = b;
    }
    return a;
  }

  function unit(x, y) { var l = Math.sqrt(x * x + y * y) || 1; return [x / l, y / l]; }

  /* Least-squares cubic fitting, after Schneider (Graphics Gems, 1990). */
  function fitSpan(pts, t0, t1, err, out, depth) {
    var n = pts.length;
    if (n === 2) {
      var d2 = Math.sqrt(Math.pow(pts[1][0] - pts[0][0], 2) + Math.pow(pts[1][1] - pts[0][1], 2)) / 3;
      out.push([pts[0], [pts[0][0] + t0[0] * d2, pts[0][1] + t0[1] * d2], [pts[1][0] + t1[0] * d2, pts[1][1] + t1[1] * d2], pts[1]]);
      return;
    }
    var u = [0], i;
    for (i = 1; i < n; i++) u.push(u[i - 1] + Math.sqrt(Math.pow(pts[i][0] - pts[i - 1][0], 2) + Math.pow(pts[i][1] - pts[i - 1][1], 2)));
    var tot = u[n - 1] || 1;
    for (i = 0; i < n; i++) u[i] /= tot;
    var bez = solve(pts, u, t0, t1), e = maxError(pts, u, bez);
    if (e.err < err) { out.push(bez); return; }
    if (e.err < err * 16) {
      for (var it = 0; it < 4; it++) {
        u = reparam(pts, u, bez);
        bez = solve(pts, u, t0, t1);
        e = maxError(pts, u, bez);
        if (e.err < err) { out.push(bez); return; }
      }
    }
    var at = Math.max(1, Math.min(n - 2, e.at));
    if (depth > 24) { out.push(bez); return; }
    var pa = pts[Math.max(0, at - 2)], pb = pts[Math.min(n - 1, at + 2)], tc = unit(pa[0] - pb[0], pa[1] - pb[1]);
    fitSpan(pts.slice(0, at + 1), t0, tc, err, out, depth + 1);
    fitSpan(pts.slice(at), [-tc[0], -tc[1]], t1, err, out, depth + 1);
  }

  function solve(pts, u, t0, t1) {
    var n = pts.length, p0 = pts[0], p3 = pts[n - 1];
    var c00 = 0, c01 = 0, c11 = 0, x0 = 0, x1 = 0;
    for (var i = 0; i < n; i++) {
      var t = u[i], s = 1 - t, b0 = s * s * s, b1 = 3 * t * s * s, b2 = 3 * t * t * s, b3 = t * t * t;
      var a0x = t0[0] * b1, a0y = t0[1] * b1, a1x = t1[0] * b2, a1y = t1[1] * b2;
      c00 += a0x * a0x + a0y * a0y;
      c01 += a0x * a1x + a0y * a1y;
      c11 += a1x * a1x + a1y * a1y;
      var rx = pts[i][0] - (p0[0] * (b0 + b1) + p3[0] * (b2 + b3));
      var ry = pts[i][1] - (p0[1] * (b0 + b1) + p3[1] * (b2 + b3));
      x0 += a0x * rx + a0y * ry;
      x1 += a1x * rx + a1y * ry;
    }
    var det = c00 * c11 - c01 * c01, al = 0, be = 0;
    if (Math.abs(det) > 1e-12) { al = (x0 * c11 - x1 * c01) / det; be = (c00 * x1 - c01 * x0) / det; }
    var seg = Math.sqrt(Math.pow(p3[0] - p0[0], 2) + Math.pow(p3[1] - p0[1], 2));
    if (!(al > 1e-3 * seg) || !(be > 1e-3 * seg) || al > seg * 3 || be > seg * 3) al = be = seg / 3;
    return [p0, [p0[0] + t0[0] * al, p0[1] + t0[1] * al], [p3[0] + t1[0] * be, p3[1] + t1[1] * be], p3];
  }

  function evalBez(b, t) {
    var s = 1 - t, c0 = s * s * s, c1 = 3 * t * s * s, c2 = 3 * t * t * s, c3 = t * t * t;
    return [c0 * b[0][0] + c1 * b[1][0] + c2 * b[2][0] + c3 * b[3][0], c0 * b[0][1] + c1 * b[1][1] + c2 * b[2][1] + c3 * b[3][1]];
  }

  function maxError(pts, u, b) {
    var top = -1, at = 0;
    for (var i = 1; i < pts.length - 1; i++) {
      var q = evalBez(b, u[i]), dx = q[0] - pts[i][0], dy = q[1] - pts[i][1], e = dx * dx + dy * dy;
      if (e > top) { top = e; at = i; }
    }
    return { err: Math.max(0, top), at: at };
  }

  function reparam(pts, u, b) {
    var out = new Array(u.length);
    for (var i = 0; i < u.length; i++) {
      var t = u[i], s = 1 - t, q = evalBez(b, t);
      var dx = 3 * (s * s * (b[1][0] - b[0][0]) + 2 * s * t * (b[2][0] - b[1][0]) + t * t * (b[3][0] - b[2][0]));
      var dy = 3 * (s * s * (b[1][1] - b[0][1]) + 2 * s * t * (b[2][1] - b[1][1]) + t * t * (b[3][1] - b[2][1]));
      var ddx = 6 * (s * (b[2][0] - 2 * b[1][0] + b[0][0]) + t * (b[3][0] - 2 * b[2][0] + b[1][0]));
      var ddy = 6 * (s * (b[2][1] - 2 * b[1][1] + b[0][1]) + t * (b[3][1] - 2 * b[2][1] + b[1][1]));
      var ex = q[0] - pts[i][0], ey = q[1] - pts[i][1];
      var den = dx * dx + dy * dy + ex * ddx + ey * ddy;
      out[i] = Math.abs(den) < 1e-12 ? t : Math.max(0, Math.min(1, t - (ex * dx + ey * dy) / den));
    }
    return out;
  }

  function endTangent(pts, fromEnd) {
    var n = pts.length, reach = Math.min(n - 1, 3);
    if (fromEnd) return unit(pts[n - 1 - reach][0] - pts[n - 1][0], pts[n - 1 - reach][1] - pts[n - 1][1]);
    return unit(pts[reach][0] - pts[0][0], pts[reach][1] - pts[0][1]);
  }

  /* A closed loop -> anchors [x, y, inX, inY, outX, outY], in grid coordinates. */
  function loopToAnchors(raw, err, passes) {
    var n = raw.length, corners = cornersOf(raw), segs = [];
    if (!corners.length) {
      var ring = smoothClosed(raw, passes), m = ring.length;
      var t = unit(ring[1][0] - ring[m - 1][0], ring[1][1] - ring[m - 1][1]);
      fitSpan(ring.concat([ring[0]]), t, [-t[0], -t[1]], err, segs, 0);
    } else {
      for (var c = 0; c < corners.length; c++) {
        var from = corners[c], to = corners[(c + 1) % corners.length], span = [], i = from;
        for (;;) {
          span.push(raw[i]);
          if (i === to && span.length > 1) break;
          i = (i + 1) % n;
        }
        if (span.length < 2) continue;
        span = smoothOpen(span, passes);
        fitSpan(span, endTangent(span, false), endTangent(span, true), err, segs, 0);
      }
    }
    var anchors = [], k = segs.length;
    for (var a = 0; a < k; a++) {
      var cur = segs[a], prev = segs[(a - 1 + k) % k];
      anchors.push([cur[0][0], cur[0][1], prev[2][0], prev[2][1], cur[1][0], cur[1][1]]);
    }
    return anchors;
  }

  /* ---- the pattern ---- */

  /* A peak |x| blurred by a Gaussian of width 1 sits at v(x) = sqrt(2/pi) exp(-x^2/2) + x erf(x/sqrt2)
   * below its old top. This table turns that height back into how much the blur took away. */
  var PEAK_REACH = 3.2, PEAK_STEP = 0.02, PEAK_TABLE = (function () {
    function erf(z) {
      var t = 1 / (1 + 0.5 * Math.abs(z));
      var r = 1 - t * Math.exp(-z * z - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806 +
        t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))));
      return z >= 0 ? r : -r;
    }
    var table = [], x = 0;
    for (var v = 0; v <= PEAK_REACH + PEAK_STEP; v += PEAK_STEP) {
      var height = function (q) { return Math.sqrt(2 / Math.PI) * Math.exp(-q * q / 2) + q * erf(q / Math.SQRT2); };
      while (height(x) < v && x < 8) x += 0.002;
      table.push(v < height(0) ? v : v - x);
    }
    return table;
  })();

  function peakLoss(below) {
    if (below <= 0) return 0;
    var at = below / PEAK_STEP, i = Math.floor(at), t = at - i;
    return PEAK_TABLE[i] * (1 - t) + PEAK_TABLE[Math.min(i + 1, PEAK_TABLE.length - 1)] * t;
  }


  function inkHex(v, fallback) { return (v && v.hex) ? v.hex : (typeof v === 'string' ? v : fallback); }

  /* Lines across a whole stroke, at this share of ink. Returns stripe phase at the stroke's middle. */
  function middlePhase(count, weight) { return (count - 1) / 2 + weight / 2; }

  function generate(ctx, frame, s) {
    var f = shapeField(ctx, s), warnings = [], inks = {}, paths = [], anchors = 0;
    var result = {
      module: 'lines', frame: frame.slice(0), paths: paths, symbols: [], variants: [], cell: null,
      preset: 'outline', inks: inks, warnings: warnings, stats: { count: 0, anchors: 0 }
    };
    var ink = ctx.inkPlaceholder ? ctx.inkPlaceholder(s.l_ink, inks) : inkHex(s.l_ink, '#000000');
    if (f.empty) {
      warnings.push('No solid shape was found. Use letters, a filled shape, or a black shape on a light background.');
      return result;
    }
    var w = f.w, h = f.h, n = w * h, i;
    var count = Math.max(1, Math.round(+s.l_outLines || 7));
    var weight = Math.max(0.1, Math.min(0.9, (s.l_outWeight == null ? 56 : +s.l_outWeight) / 100));
    var K = middlePhase(count, weight);
    var phase = new Float32Array(n), slope = new Float32Array(n), dist = f.dist, R = f.R, E = f.E;
    // Spacing follows the stroke, but only within limits: a junction wider than a stroke gets
    // extra lines at the same spacing, and a much thinner part gets fewer, rather than a stretch.
    var lowR = f.medR * WIDTH_MIN, highR = f.medR * WIDTH_MAX;
    for (i = 0; i < n; i++) {
      var r = R[i] > 1e-3 ? R[i] : f.medR;
      r = r < lowR ? lowR : r > highR ? highR : r;
      // the distance carries on past flat ends and edges, so smoothing can't bend lines back there
      var ph0 = dist[i] / r * K;
      // no limit here: lines keep going through a wide junction, so the whole shape is filled
      phase[i] = ph0;
      slope[i] = K / r;
    }
    // this is what makes lines round the bends: a little more smoothing than the shape needs
    var smooth = s.l_outSm == null ? 10 : Math.max(0, +s.l_outSm);
    // never stronger than the lines can take: a blur as wide as a gap would close that gap
    var sigma = Math.min(f.medR * smooth / 100, f.medR / K * 0.2);
    blur(phase, w, h, sigma);
    // Smoothing rounds off the peak at a stroke's middle, which would thin or lose the centre
    // line. Only that peak is put back: lifting everything would squeeze all the other lines.
    var taken = blurStrength(sigma);
    if (taken > 0) {
      for (i = 0; i < n; i++) {
        var soft = slope[i] * taken, below = (K - phase[i]) / soft;
        if (below > 0 && below < PEAK_REACH) phase[i] += peakLoss(below) * soft;
      }
    }

    var band = new Float32Array(n), floor = Math.cos(Math.PI * weight), TWO = Math.PI * 2;
    // the cosine stays continuous through every line, so contours don't break at the wrap
    var gradScale = TWO * K / Math.max(1, f.medR) * Math.sin(Math.PI * weight);
    var edgeScale = 4, firstMiddle = weight / 2;
    for (i = 0; i < n; i++) {
      // the outermost line's outer side is the shape's own edge, never a second contour beside it
      var ph = phase[i] < firstMiddle ? firstMiddle : phase[i];
      var h0 = (Math.cos(TWO * (ph - weight / 2)) - floor) / Math.max(1e-3, gradScale);
      var e0 = E[i] * edgeScale;
      band[i] = h0 < e0 ? h0 : e0;
    }
    var loops = contours(band, w, h);
    var cellW = (frame[2] - frame[0]) / f.imgW, cellH = (frame[1] - frame[3]) / f.imgH;
    var lineWidth = f.medR / K * weight;
    var minArea = Math.max(6, lineWidth * lineWidth * 2.5);
    var byComp = {};
    loops.forEach(function (loop) {
      if (Math.abs(loopArea(loop)) < minArea) return;
      var anchorsOf = loopToAnchors(loop, 0.05, 3);
      if (anchorsOf.length < 2) return;
      var mapped = anchorsOf.map(function (a) {
        return [
          frame[0] + (a[0] - PAD) * cellW, frame[1] - (a[1] - PAD) * cellH,
          frame[0] + (a[2] - PAD) * cellW, frame[1] - (a[3] - PAD) * cellH,
          frame[0] + (a[4] - PAD) * cellW, frame[1] - (a[5] - PAD) * cellH
        ];
      });
      // each letter stays its own compound path, so it can be picked out and moved
      var label = 0, p0 = loop[0];
      for (var ring = 0; ring < 4 && !label; ring++) {
        for (var dy = -ring; dy <= ring && !label; dy++) {
          for (var dx = -ring; dx <= ring && !label; dx++) {
            var c = (Math.round(p0[1]) + dy) * w + Math.round(p0[0]) + dx;
            if (c >= 0 && c < n) label = f.labels[c];
          }
        }
      }
      (byComp[label] = byComp[label] || []).push(mapped);
      anchors += mapped.length;
    });
    Object.keys(byComp).sort(function (a, b) { return a - b; }).forEach(function (key) {
      var subs = byComp[key];
      paths.push({ compound: true, d: subs[0], subpaths: subs, closed: true, fill: ink, stroke: null, sw: 0 });
    });
    result.stats = { count: paths.length, anchors: anchors };
    result.flatEnds = f.ends;
    return result;
  }

  return { generate: generate, contours: contours, nearest: nearest, flatEnds: flatEnds, loopArea: loopArea, shapeSource: shapeSource };
});
