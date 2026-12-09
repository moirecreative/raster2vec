/* svg.js - Geometry -> SVG string (document coordinates, y-up -> SVG y-down). */
(function (root, factory) {
  var m = factory();
  if (typeof module === 'object' && module.exports) module.exports = m;
  else (root.R2V = root.R2V || {}).svg = m;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  function num(v) {
    var s = (Math.round(v * 100) / 100).toFixed(2);
    s = s.replace(/\.?0+$/, '');
    return s === '-0' ? '0' : s;
  }

  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;'); }

  function subpathD(pts, closed, l, t) {
    if (!pts || !pts.length) return '';
    var out = ['M', num(pts[0][0] - l), num(t - pts[0][1])];
    var bezier = pts[0].length >= 6;
    for (var i = 1; i < pts.length; i++) {
      var a = pts[i - 1], b = pts[i];
      if (bezier) {
        out.push('C', num(a[4] - l), num(t - a[5]), num(b[2] - l), num(t - b[3]), num(b[0] - l), num(t - b[1]));
      } else {
        out.push('L', num(b[0] - l), num(t - b[1]));
      }
    }
    if (closed && bezier && pts.length > 1) {
      // smooth seam: final C from last.out to first.in, then Z
      var last = pts[pts.length - 1], first = pts[0];
      out.push('C', num(last[4] - l), num(t - last[5]), num(first[2] - l), num(t - first[3]), num(first[0] - l), num(t - first[1]));
    }
    if (closed) out.push('Z');
    return out.join(' ');
  }

  function pathD(p, l, t) {
    if (p.subpaths && p.subpaths.length) {
      var parts = [];
      for (var i = 0; i < p.subpaths.length; i++) parts.push(subpathD(p.subpaths[i], true, l, t));
      return parts.join(' ');
    }
    return subpathD(p.d, p.closed !== false, l, t);
  }

  function resolveInk(fill, inks) {
    if (!fill || !inks) return fill;
    var hit = inks[fill];
    return (hit && hit.hex) ? hit.hex : fill;
  }

  /* Exact inks in index order. The SVG tags their paths with <g id="r2vink<i>">
   * and the host swaps in the real colour by that name: colours can't identify
   * them because SVG import converts them in CMYK documents. */
  function inkList(inks) {
    var keys = inks ? Object.keys(inks).sort() : [];
    return keys.map(function (k) { return inks[k]; });
  }

  function pathEl(p, l, t, useGroupFill, inks) {
    var attrs = ['d="' + pathD(p, l, t) + '"'];
    if (!useGroupFill) attrs.push('fill="' + esc(resolveInk(p.fill, inks) || 'none') + '"');
    if (p.stroke) {
      attrs.push('stroke="' + esc(resolveInk(p.stroke, inks)) + '"');
      attrs.push('stroke-width="' + num(p.sw || 1) + '"');
      attrs.push('stroke-linecap="' + (p.cap === 'butt' ? 'butt' : p.cap === 'square' ? 'square' : 'round') + '"');
      attrs.push('stroke-linejoin="' + (p.join === 'miter' ? 'miter' : 'round') + '"');
      if (p.join === 'miter') attrs.push('stroke-miterlimit="10"');
    } else if (!useGroupFill && !p.fill) {
      attrs.push('fill="none"');
    }
    attrs.push('fill-rule="nonzero"');
    return '<path ' + attrs.join(' ') + '/>';
  }

  function build(geometry, opts) {
    opts = opts || {};
    var inks = opts.inks || geometry.inks || null;
    var frame = geometry.frame || [0, 0, 1, 1];
    var l = frame[0], t = frame[1], r = frame[2], b = frame[3];
    var W = r - l, H = t - b;
    var out = [];
    out.push('<?xml version="1.0" encoding="UTF-8"?>');
    out.push('<svg xmlns="http://www.w3.org/2000/svg" width="' + num(W) + '" height="' + num(H) +
      '" viewBox="0 0 ' + num(W) + ' ' + num(H) + '">');
    out.push('<rect id="r2vframe" x="0" y="0" width="' + num(W) + '" height="' + num(H) + '" fill="none" stroke="none"/>');
    var paths = geometry.paths || [], i = 0;
    var inkIndex = {};
    (inks ? Object.keys(inks).sort() : []).forEach(function (k, idx) { inkIndex[k] = idx; });
    function inkOf(p) {
      if (p.fill && inkIndex[p.fill] != null) return p.fill;
      if (p.stroke && inkIndex[p.stroke] != null) return p.stroke;
      return null;
    }
    var openInk = null, runs = 0;
    while (i < paths.length) {
      var p = paths[i], ink = inkOf(p);
      if (ink !== openInk) {
        if (openInk) out.push('</g>');
        if (ink) out.push('<g id="r2vink' + inkIndex[ink] + 'x' + (runs++) + '">');
        openInk = ink;
      }
      if (opts.flat) {
        // no wrapping groups, so an expanded variant isn't a stack of nested one-path groups
        out.push(pathEl(p, l, t, false, inks));
        i++;
      } else if (p.group != null) {
        out.push('<g>');
        while (i < paths.length && paths[i].group === p.group && inkOf(paths[i]) === ink) {
          out.push(pathEl(paths[i], l, t, false, inks));
          i++;
        }
        out.push('</g>');
      } else {
        var fill = resolveInk(p.fill, inks) || 'none';
        out.push('<g fill="' + esc(fill) + '">');
        while (i < paths.length && paths[i].group == null && inkOf(paths[i]) === ink && (resolveInk(paths[i].fill, inks) || 'none') === fill) {
          out.push(pathEl(paths[i], l, t, true, inks));
          i++;
        }
        out.push('</g>');
      }
    }
    if (openInk) out.push('</g>');
    out.push('</svg>');
    return out.join('\n');
  }

  /* One built-in ramp variant as its own file, with a frame the size of its bounds. */
  function variantSvg(item) {
    var paths = item.paths.map(function (p) { return p.d || p.subpaths ? p : Object.assign({}, p, { d: p.pts }); });
    return build({ frame: item.bounds, paths: paths, inks: null }, { flat: true });
  }

  return { build: build, num: num, resolveInk: resolveInk, inkList: inkList, variantSvg: variantSvg };
});
