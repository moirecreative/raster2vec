/* flowLines.js - evenly spaced lines that follow the shapes in the image.
 * Lines run along the image's contours, perpendicular to how its brightness changes. Where
 * the image is flat they relax toward one steady direction. New lines start one spacing away
 * from existing ones and stop when they get too close to another. */
(function (root, factory) {
  var m = factory();
  if (typeof module === 'object' && module.exports) module.exports = m;
  else (root.R2V = root.R2V || {}).flowLines = m;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  var GRID_W = 160, MAX_LINES = 3000;

  function buildField(ctx, frame, base) {
    var l = frame[0], t = frame[1], W = frame[2] - l, H = t - frame[3];
    var gw = GRID_W, gh = Math.max(4, Math.round(gw * H / W));
    var cx = W / gw, cy = H / gh, r = Math.max(cx, cy) * 7;
    var D = new Float32Array(gw * gh), x, y;
    for (y = 0; y < gh; y++) for (x = 0; x < gw; x++) D[y * gw + x] = ctx.sampleD(l + (x + 0.5) * cx, t - (y + 0.5) * cy, r, r);
    var tx = new Float32Array(gw * gh), ty = new Float32Array(gw * gh), maxMag = 1e-6;
    var gx = new Float32Array(gw * gh), gy = new Float32Array(gw * gh);
    for (y = 0; y < gh; y++) for (x = 0; x < gw; x++) {
      var xa = Math.max(0, x - 1), xb = Math.min(gw - 1, x + 1), ya = Math.max(0, y - 1), yb = Math.min(gh - 1, y + 1);
      var i = y * gw + x;
      gx[i] = (D[y * gw + xb] - D[y * gw + xa]) / ((xb - xa) * cx);
      gy[i] = (D[ya * gw + x] - D[yb * gw + x]) / ((yb - ya) * cy);   // grid rows run downward, y runs up
      var mag = Math.sqrt(gx[i] * gx[i] + gy[i] * gy[i]);
      if (mag > maxMag) maxMag = mag;
    }
    var calm = maxMag * 0.3;
    for (i = 0; i < gw * gh; i++) {
      var m = Math.sqrt(gx[i] * gx[i] + gy[i] * gy[i]);
      var cxx = -gy[i], cyy = gx[i];
      if (cxx * base[0] + cyy * base[1] < 0) { cxx = -cxx; cyy = -cyy; }
      var w = m / (m + calm), vx = cxx / Math.max(m, 1e-9) * w + base[0] * (1 - w), vy = cyy / Math.max(m, 1e-9) * w + base[1] * (1 - w);
      var len = Math.sqrt(vx * vx + vy * vy) || 1;
      tx[i] = vx / len; ty[i] = vy / len;
    }
    return {
      at: function (px, py) {
        var ix = Math.max(0, Math.min(gw - 1, Math.floor((px - l) / cx))), iy = Math.max(0, Math.min(gh - 1, Math.floor((t - py) / cy)));
        return [tx[iy * gw + ix], ty[iy * gw + ix]];
      }
    };
  }

  function Occupancy(frame, cell) {
    var cols = Math.ceil((frame[2] - frame[0]) / cell) + 1, rows = Math.ceil((frame[1] - frame[3]) / cell) + 1, cells = {};
    function key(x, y) {
      return Math.floor((y - frame[3]) / cell) * cols + Math.floor((x - frame[0]) / cell);
    }
    return {
      add: function (pts) { pts.forEach(function (p) { var k = key(p[0], p[1]); (cells[k] = cells[k] || []).push(p); }); },
      near: function (x, y, dist) {
        var d2 = dist * dist, reach = Math.ceil(dist / cell), base = key(x, y);
        for (var a = -reach; a <= reach; a++) for (var b = -reach; b <= reach; b++) {
          var list = cells[base + a * cols + b];
          if (!list) continue;
          for (var i = 0; i < list.length; i++) {
            var dx = list[i][0] - x, dy = list[i][1] - y;
            if (dx * dx + dy * dy < d2) return true;
          }
        }
        return false;
      }
    };
  }

  function generate(ctx, frame, s) {
    var W = frame[2] - frame[0], H = frame[1] - frame[3];
    var N = Math.max(2, Math.round(+s.l_res || 40));
    var vert = !!s.l_vert;
    var sep = (vert ? W : H) / N, step = sep / 2, tooClose = sep * 0.7, maxSteps = Math.ceil(4 * (W + H) / step);
    var field = buildField(ctx, frame, vert ? [0, -1] : [1, 0]);
    var occ = Occupancy(frame, sep), lines = [];
    function inside(x, y) { return x >= frame[0] && x <= frame[2] && y >= frame[3] && y <= frame[1]; }

    function trace(x0, y0, dir) {
      var out = [], x = x0, y = y0, prev = null;
      for (var i = 0; i < maxSteps; i++) {
        var t = field.at(x, y), vx = t[0] * dir, vy = t[1] * dir;
        if (prev && vx * prev[0] + vy * prev[1] < 0) { vx = -vx; vy = -vy; }
        // midpoint step, so curves stay smooth
        var m = field.at(x + vx * step / 2, y + vy * step / 2), ux = m[0], uy = m[1];
        if (ux * vx + uy * vy < 0) { ux = -ux; uy = -uy; }
        x += ux * step; y += uy * step;
        if (!inside(x, y) || occ.near(x, y, tooClose)) break;
        out.push([x, y]);
        prev = [ux, uy];
      }
      return out;
    }

    function tryLine(x, y) {
      if (!inside(x, y) || occ.near(x, y, sep * 0.95)) return null;
      var back = trace(x, y, -1), fwd = trace(x, y, 1);
      var pts = back.reverse().concat([[x, y]], fwd);
      if (pts.length < 6) return null;
      occ.add(pts);
      lines.push({ pts: pts, spacing: sep });
      return pts;
    }

    // start in the middle, then grow outward from each new line
    var queue = [[frame[0] + W / 2, frame[3] + H / 2]], scanY = 0, scanX = 0;
    while (lines.length < MAX_LINES) {
      var seed = queue.pop();
      if (!seed) {
        // gaps the neighbours didn't reach
        if (scanY > H) break;
        seed = [frame[0] + scanX, frame[3] + scanY];
        scanX += sep * 2;
        if (scanX > W) { scanX = 0; scanY += sep * 2; }
      }
      var pts = tryLine(seed[0], seed[1]);
      if (!pts) continue;
      for (var j = 0; j < pts.length; j += 5) {
        var a = pts[Math.max(0, j - 1)], b = pts[Math.min(pts.length - 1, j + 1)];
        var dx = b[0] - a[0], dy = b[1] - a[1], len = Math.sqrt(dx * dx + dy * dy) || 1;
        queue.unshift([pts[j][0] - dy / len * sep, pts[j][1] + dx / len * sep]);
        queue.unshift([pts[j][0] + dy / len * sep, pts[j][1] - dx / len * sep]);
      }
      if (queue.length > 20000) queue.length = 20000;
    }
    return { lines: lines, spacing: sep, noNeighbours: true };
  }

  return { generate: generate };
});
