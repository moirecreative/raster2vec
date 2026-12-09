/* lattice.js - square / alternating / hex lattices in document coordinates (y-up). */
(function (root, factory) {
  var m = factory();
  if (typeof module === 'object' && module.exports) module.exports = m;
  else (root.R2V = root.R2V || {}).lattice = m;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  function parity(v) { return ((v % 2) + 2) % 2; }

  /* s: { pitchX, pitchY, layout, angle (deg), offX, offY, margin } */
  function lattice(frame, s) {
    var l = frame[0], t = frame[1], r = frame[2], b = frame[3];
    var cx = (l + r) / 2, cy = (t + b) / 2;
    var px = Math.max(1e-6, s.pitchX), py = Math.max(1e-6, s.pitchY);
    var layout = s.layout || 'square';
    var ang = (s.angle || 0) * Math.PI / 180;
    var c = Math.cos(ang), sn = Math.sin(ang);
    var radius = Math.sqrt((r - l) * (r - l) + (t - b) * (t - b)) / 2 + Math.max(px, py);
    var iMax = Math.ceil(radius / px) + 2, jMax = Math.ceil(radius / py) + 2;
    var margin = s.margin || 0;
    var offX = s.offX || 0, offY = s.offY || 0;
    var pts = [];
    for (var j = -jMax; j <= jMax; j++) {
      for (var i = -iMax; i <= iMax; i++) {
        var x = (i + 0.5 + offX) * px;
        var y = (j + 0.5 + offY) * py;
        if ((layout === 'alternating' || layout === 'hex' || layout === 'brick' || layout === 'hexPointy') && parity(j) === 1) x += px / 2;
        if (layout === 'hexFlat' && parity(i) === 1) y += py / 2;
        var rx = x * c - y * sn + cx;
        var ry = x * sn + y * c + cy;
        if (rx < l - margin || rx > r + margin || ry < b - margin || ry > t + margin) continue;
        pts.push({ x: rx, y: ry, row: j, col: i });
      }
    }
    return pts;
  }

  return { lattice: lattice, parity: parity };
});
