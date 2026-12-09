/* linePresets.js - guide-line presets (straight, waves, concentric, radial, spiral, zigzag). */
(function (root, factory) {
  var m = factory();
  if (typeof module === 'object' && module.exports) module.exports = m;
  else (root.R2V = root.R2V || {}).linePresets = m;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  function tri(x) { return 2 * Math.abs(2 * (x - Math.floor(x + 0.5))) - 1; }
  function frac(v) { return v - Math.floor(v); }

  function centre(frame, s) {
    var l = frame[0], t = frame[1], r = frame[2], b = frame[3];
    var size = Math.max(r - l, t - b);
    return { cx: (l + r) / 2 + (+s.l_cx || 0) * size / 2, cy: (t + b) / 2 + (+s.l_cy || 0) * size / 2 };
  }

  function generate(name, frame, s) {
    var l = frame[0], t = frame[1], r = frame[2], b = frame[3];
    var W = r - l, H = t - b;
    var N = Math.max(1, Math.round(+s.l_res || 40));
    var vert = !!s.l_vert;
    var c = centre(frame, s);
    var maxR = Math.sqrt(W * W + H * H) / 2;
    var hole = Math.max(0, s.l_hole == null ? 0.05 : +s.l_hole) * maxR;
    var lines = [];
    var k, i;

    if (name === 'straight' || name === 'waves') {
      var M = Math.max(64, Math.round(+s.l_acc || 200));
      var amp = (s.l_amp == null ? 0.05 : +s.l_amp) * (vert ? W : H);
      var freq = s.l_freq == null ? 2 : +s.l_freq;
      var phase = (+s.l_phase || 0) * Math.PI * 2;
      var spacing = (vert ? W : H) / N;
      for (k = 0; k < N; k++) {
        var pts = [];
        for (i = 0; i < M; i++) {
          var u = i / (M - 1);
          var off = name === 'waves' ? amp * Math.sin(Math.PI * 2 * freq * u + phase * k) : 0;
          if (vert) pts.push([l + (k + 0.5) * spacing + off, t - u * H]);
          else pts.push([l + u * W, t - (k + 0.5) * spacing + off]);
        }
        lines.push({ pts: pts, spacing: spacing });
      }
      return { lines: lines, spacing: spacing };
    }

    if (name === 'concentric') {
      var radial = (maxR - hole) / N;
      var segs = Math.max(32, Math.round(+s.l_acc || 200));
      for (k = 0; k < N; k++) {
        var rad = hole + (k + 1) * radial;
        var pts = [];
        for (i = 0; i <= segs; i++) {
          var a = Math.PI * 2 * i / segs;
          pts.push([c.cx + Math.cos(a) * rad, c.cy + Math.sin(a) * rad]);
        }
        lines.push({ pts: pts, spacing: radial, closed: true });
      }
      return { lines: lines, spacing: radial, closed: true };
    }

    if (name === 'radial' || name === 'zigzagRadial') {
      var teeth = s.l_teeth == null ? 6 : +s.l_teeth;
      var zamp = (s.l_amp == null ? 0.04 : +s.l_amp) * maxR;
      var midR = (hole + maxR) / 2;
      var spacing = Math.PI * 2 * midR / N;
      var segs2 = Math.max(16, Math.round(+s.l_acc || 200));
      var alt = !!s.l_zzAlt;
      for (k = 0; k < N; k++) {
        var base = Math.PI * 2 * k / N + Math.PI / 2;
        var pts = [];
        for (i = 0; i <= segs2; i++) {
          var u = i / segs2;
          var rr = hole + (maxR - hole) * u;
          var sign = alt ? (k % 2 ? 1 : -1) : 1;
          // the swing grows with the radius, like a zig-zag spoke rotated around the centre
          var off = name === 'zigzagRadial'
            ? zamp * tri(teeth * u) * sign * (rr / maxR)
            : 0;
          var ang = base;
          pts.push([c.cx + Math.cos(ang) * rr - Math.sin(ang) * off,
            c.cy + Math.sin(ang) * rr + Math.cos(ang) * off]);
        }
        lines.push({ pts: pts, spacing: spacing });
      }
      return { lines: lines, spacing: spacing };
    }

    if (name === 'spiral') {
      var turns = Math.max(1, Math.min(100, Math.round(+s.l_res || 10)));
      var segs3 = Math.max(128, turns * 64);
      var pts = [];
      for (i = 0; i <= segs3; i++) {
        var u = i / segs3;
        var ang = Math.PI * 2 * turns * u;
        var rad = hole + (maxR - hole) * u;
        pts.push([c.cx + Math.cos(ang) * rad, c.cy + Math.sin(ang) * rad]);
      }
      var sp = (maxR - hole) / turns;
      return { lines: [{ pts: pts, spacing: sp }], spacing: sp };
    }

    return { lines: [], spacing: 1 };
  }

  return { generate: generate, tri: tri };
});
