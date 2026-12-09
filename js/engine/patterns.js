/* patterns.js - line patterns where each stroke answers to the image on its own.
 * Flower of life: a honeycomb of pointy hexagons. Diamond "petals" run from each centre to its
 * six corners and along its six edges. A petal's line width and brightness follow the image at
 * that petal, so one hexagon can be bright on one side and fade out on the other. */
(function (root, factory) {
  var deps = (typeof module === 'object' && module.exports)
    ? { lattice: require('./lattice') }
    : { lattice: (root.R2V || {}).lattice };
  var m = factory(deps);
  if (typeof module === 'object' && module.exports) module.exports = m;
  else (root.R2V = root.R2V || {}).patterns = m;
})(typeof window !== 'undefined' ? window : globalThis, function (d) {
  'use strict';

  function hexOf(v) {
    var s = Math.round(Math.max(0, Math.min(255, v))).toString(16);
    return s.length < 2 ? '0' + s : s;
  }
  function mix(a, b, t) {
    var n = function (h, i) { return parseInt(h.substr(i, 2), 16); };
    return '#' + hexOf(n(a, 1) + (n(b, 1) - n(a, 1)) * t) + hexOf(n(a, 3) + (n(b, 3) - n(a, 3)) * t) + hexOf(n(a, 5) + (n(b, 5) - n(a, 5)) * t);
  }
  function inkHex(v, fallback) { return (v && v.hex) ? v.hex : (typeof v === 'string' ? v : fallback); }

  /* A closed diamond from a to b, its waist half-width times the length away from the middle. */
  function petal(a, b, waist) {
    var mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    var nx = -(b[1] - a[1]) * waist, ny = (b[0] - a[0]) * waist;
    return [[a[0], a[1]], [mx + nx, my + ny], [b[0], b[1]], [mx - nx, my - ny]];
  }

  function flowerOfLife(ctx, frame, s) {
    var W = frame[2] - frame[0];
    var cols = Math.max(2, Math.round(+s.l_res || 14));
    // Size scales the flowers and how far apart they sit; Spacing only moves them apart
    var space = (s.l_space == null ? 100 : +s.l_space) / 100;
    var cell = W / cols * (s.l_size == null ? 100 : +s.l_size) / 100;
    var pitch = cell * space, R = cell / Math.sqrt(3);
    var centres = d.lattice.lattice(frame, { pitchX: pitch, pitchY: 1.5 * pitch / Math.sqrt(3), layout: 'hex' });
    var touching = Math.abs(space - 1) < 0.001;
    var waist = (s.l_petal == null ? 14 : +s.l_petal) / 100;
    var maxW = cell * (s.l_th == null ? 3 : +s.l_th) / 100;
    var edgeScale = (s.l_edgeW == null ? 40 : +s.l_edgeW) / 100;
    var minW = Math.max(0.02, s.l_minW == null ? 0.1 : +s.l_minW);
    var resp = s.l_resp == null ? 1 : Math.max(0.1, +s.l_resp);
    var cm = s.l_cm || 'ink';
    var ink = inkHex(s.l_ink, '#e6db9c'), edgeInk = inkHex(s.l_ink2, '#ffffff');
    var paper = s.bg ? inkHex(s.bgInk, '#ffffff') : '#ffffff';
    var useAlpha = s.useAlpha !== false;
    var paths = [], seen = {}, anchors = 0;

    function inFrame(x, y) { return x >= frame[0] && x <= frame[2] && y >= frame[3] && y <= frame[1]; }

    function add(a, b, colour, scale) {
      var mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, r = R * 0.3;
      if (useAlpha && inFrame(mx, my) && ctx.sampleA(mx, my, r, r) < 0.5) return;
      // past the image's edge there is nothing to answer to, so the petal stays at its faintest
      var tone = inFrame(mx, my) ? Math.pow(Math.max(0, ctx.sampleD(mx, my, r, r)), resp) : 0;
      var width = Math.max(minW, (minW + (maxW - minW) * tone) * scale);
      var base = cm === 'image' ? '#' + ctx.sampleRGB(mx, my, r, r).map(function (v) { return hexOf(v * 255); }).join('') : colour;
      // faint lines sink into the background rather than just getting thinner
      var fill = mix(paper, base, Math.min(1, 0.2 + tone * 3));
      paths.push({ d: petal(a, b, waist), closed: true, fill: null, stroke: fill, sw: width, cap: 'butt', join: 'miter' });
      anchors += 4;
    }

    centres.forEach(function (c) {
      var corners = [];
      for (var i = 0; i < 6; i++) {
        var ang = Math.PI / 2 + i * Math.PI / 3;
        corners.push([c.x + Math.cos(ang) * R, c.y + Math.sin(ang) * R]);
      }
      for (var j = 0; j < 6; j++) {
        add([c.x, c.y], corners[j], ink, 1);
        // touching hexagons share edges: draw each one once
        var e = corners[(j + 1) % 6], key = Math.round((corners[j][0] + e[0]) / 2 * 8) + '_' + Math.round((corners[j][1] + e[1]) / 2 * 8);
        if (!touching || !seen[key]) { seen[key] = true; add(corners[j], e, edgeInk, edgeScale); }
      }
    });

    return {
      module: 'lines', frame: frame.slice(0), paths: paths, symbols: [], variants: [], cell: null,
      preset: 'petals', inks: {}, warnings: [], stats: { count: paths.length, anchors: anchors }
    };
  }

  return { flowerOfLife: flowerOfLife };
});
