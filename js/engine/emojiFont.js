/* emojiFont.js - reads colour emoji from a font file as vector ramp variants.
 * Uses the font's flat colour layers (COLR version 0), which give each emoji as stacked,
 * single-colour TrueType shapes. The panel picks the font file; see readEmojiFont in main.js. */
(function (root, factory) {
  var m = factory();
  if (typeof module === 'object' && module.exports) module.exports = m;
  else (root.R2V = root.R2V || {}).emojiFont = m;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  var CELL = 64;   // points per em in the generated art

  function parse(bytes) {
    var view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    var u16 = function (o) { return view.getUint16(o); }, i16 = function (o) { return view.getInt16(o); }, u32 = function (o) { return view.getUint32(o); };
    var tables = {}, count = u16(4);
    for (var i = 0; i < count; i++) {
      var rec = 12 + i * 16;
      tables[String.fromCharCode(bytes[rec], bytes[rec + 1], bytes[rec + 2], bytes[rec + 3])] = u32(rec + 8);
    }
    ['cmap', 'head', 'loca', 'glyf', 'COLR', 'CPAL'].forEach(function (t) {
      if (tables[t] == null) throw new Error('This font has no ' + t + ' table.');
    });
    var unitsPerEm = u16(tables.head + 18), longLoca = i16(tables.head + 50) === 1;
    return { u16: u16, i16: i16, u32: u32, view: view, tables: tables, unitsPerEm: unitsPerEm, longLoca: longLoca, cmapGroups: findCmap(u16, u32, tables.cmap) };
  }

  /* Format 12 subtable: the one that reaches emoji above U+FFFF. */
  function findCmap(u16, u32, base) {
    var n = u16(base + 2);
    for (var i = 0; i < n; i++) {
      var sub = base + u32(base + 4 + i * 8 + 4);
      if (u16(sub) === 12) return { offset: sub + 16, count: u32(sub + 12) };
    }
    throw new Error('This font has no full Unicode character map.');
  }

  function glyphId(f, cp) {
    var lo = 0, hi = f.cmapGroups.count - 1;
    while (lo <= hi) {
      var mid = (lo + hi) >> 1, g = f.cmapGroups.offset + mid * 12;
      var start = f.u32(g), end = f.u32(g + 4);
      if (cp < start) hi = mid - 1;
      else if (cp > end) lo = mid + 1;
      else return f.u32(g + 8) + cp - start;
    }
    return 0;
  }

  function colorLayers(f, gid) {
    var c = f.tables.COLR, n = f.u16(c + 2), base = c + f.u32(c + 4), layers = c + f.u32(c + 8);
    var lo = 0, hi = n - 1;
    while (lo <= hi) {
      var mid = (lo + hi) >> 1, rec = base + mid * 6, g = f.u16(rec);
      if (gid < g) hi = mid - 1;
      else if (gid > g) lo = mid + 1;
      else {
        var out = [], first = f.u16(rec + 2), count = f.u16(rec + 4);
        for (var i = 0; i < count; i++) {
          var l = layers + (first + i) * 4;
          out.push({ gid: f.u16(l), color: f.u16(l + 2) });
        }
        return out;
      }
    }
    return null;
  }

  function paletteColor(f, index) {
    if (index === 0xFFFF) return { hex: '#000000', a: 255 };
    var p = f.tables.CPAL, rec = p + f.u32(p + 8) + f.u16(p + 12) * 4 + index * 4;
    var v = f.view, b = v.getUint8(rec), g = v.getUint8(rec + 1), r = v.getUint8(rec + 2), a = v.getUint8(rec + 3);
    var h = function (x) { return (x < 16 ? '0' : '') + x.toString(16); };
    return { hex: '#' + h(r) + h(g) + h(b), a: a };
  }

  function glyphRange(f, gid) {
    var l = f.tables.loca, a, b;
    if (f.longLoca) { a = f.u32(l + gid * 4); b = f.u32(l + gid * 4 + 4); }
    else { a = f.u16(l + gid * 2) * 2; b = f.u16(l + gid * 2 + 2) * 2; }
    return b > a ? f.tables.glyf + a : -1;
  }

  /* Returns contours of {x, y, on}. */
  function contours(f, gid, depth) {
    var o = glyphRange(f, gid);
    if (o < 0 || depth > 6) return [];
    var n = f.i16(o);
    return n >= 0 ? simpleGlyph(f, o, n) : compositeGlyph(f, o, depth);
  }

  function simpleGlyph(f, o, n) {
    if (n === 0) return [];
    var bytes = f.view, p = o + 10, ends = [];
    for (var i = 0; i < n; i++) { ends.push(f.u16(p)); p += 2; }
    var total = ends[n - 1] + 1;
    p += 2 + f.u16(p);   // skip hinting
    var flags = [];
    while (flags.length < total) {
      var fl = bytes.getUint8(p++);
      flags.push(fl);
      if (fl & 8) { var rep = bytes.getUint8(p++); while (rep--) flags.push(fl); }
    }
    var read = function (shortBit, sameBit) {
      var out = [], v = 0;
      for (var j = 0; j < total; j++) {
        var f2 = flags[j];
        if (f2 & shortBit) { var d = bytes.getUint8(p++); v += (f2 & sameBit) ? d : -d; }
        else if (!(f2 & sameBit)) { v += f.i16(p); p += 2; }
        out.push(v);
      }
      return out;
    };
    var xs = read(2, 16), ys = read(4, 32), result = [], start = 0;
    for (var c = 0; c < n; c++) {
      var pts = [];
      for (var k = start; k <= ends[c]; k++) pts.push({ x: xs[k], y: ys[k], on: !!(flags[k] & 1) });
      start = ends[c] + 1;
      if (pts.length > 1) result.push(pts);
    }
    return result;
  }

  function compositeGlyph(f, o, depth) {
    var p = o + 10, out = [], flags;
    do {
      flags = f.u16(p);
      var sub = f.u16(p + 2);
      p += 4;
      var dx = 0, dy = 0;
      if (flags & 1) { dx = f.i16(p); dy = f.i16(p + 2); p += 4; }
      else { dx = f.view.getInt8(p); dy = f.view.getInt8(p + 1); p += 2; }
      var a = 1, b = 0, c = 0, d = 1, fx = function (at) { return f.i16(at) / 16384; };
      if (flags & 8) { a = d = fx(p); p += 2; }
      else if (flags & 0x40) { a = fx(p); d = fx(p + 2); p += 4; }
      else if (flags & 0x80) { a = fx(p); b = fx(p + 2); c = fx(p + 4); d = fx(p + 6); p += 8; }
      if (!(flags & 2)) { dx = 0; dy = 0; }   // point-matching placement isn't used by emoji
      contours(f, sub, depth + 1).forEach(function (ct) {
        out.push(ct.map(function (q) { return { x: a * q.x + c * q.y + dx, y: b * q.x + d * q.y + dy, on: q.on }; }));
      });
    } while (flags & 0x20);
    return out;
  }

  /* TrueType quadratic contour -> cubic path points [x, y, inX, inY, outX, outY]. */
  function toCubic(ct, k, shiftX) {
    var n = ct.length, seq = [], i;
    for (i = 0; i < n; i++) {
      var q = ct[i], next = ct[(i + 1) % n];
      seq.push(q);
      if (!q.on && !next.on) seq.push({ x: (q.x + next.x) / 2, y: (q.y + next.y) / 2, on: true });
    }
    var first = 0;
    while (first < seq.length && !seq[first].on) first++;
    if (first === seq.length) return [];
    var ordered = seq.slice(first).concat(seq.slice(0, first)), out = [];
    var X = function (v) { return v * k + shiftX; }, Y = function (v) { return v * k; };
    for (i = 0; i < ordered.length; i++) {
      var p = ordered[i];
      if (!p.on) continue;
      var prev = ordered[(i - 1 + ordered.length) % ordered.length], nx = ordered[(i + 1) % ordered.length];
      var ix = X(p.x), iy = Y(p.y), ox = ix, oy = iy;
      if (!prev.on) { ix = X(p.x + (prev.x - p.x) * 2 / 3); iy = Y(p.y + (prev.y - p.y) * 2 / 3); }
      if (!nx.on) { ox = X(p.x + (nx.x - p.x) * 2 / 3); oy = Y(p.y + (nx.y - p.y) * 2 / 3); }
      out.push([X(p.x), Y(p.y), ix, iy, ox, oy]);
    }
    return out;
  }

  /* Index sets the variant's place in the ramp: variants sit side by side, left to right. */
  function emojiItem(f, cp, index) {
    var gid = glyphId(f, cp);
    var layers = gid ? colorLayers(f, gid) : null;
    if (!layers) return null;
    var k = CELL / f.unitsPerEm, shiftX = index * CELL * 2;
    var paths = [], l = 1e30, r = -1e30, t = -1e30, b = 1e30, inks = {};
    layers.forEach(function (layer) {
      var col = paletteColor(f, layer.color);
      if (col.a === 0) return;
      var subs = contours(f, layer.gid, 0).map(function (ct) { return toCubic(ct, k, shiftX); }).filter(function (s) { return s.length > 1; });
      if (!subs.length) return;
      subs.forEach(function (s) {
        s.forEach(function (q) {
          for (var v = 0; v < 6; v += 2) {
            if (q[v] < l) l = q[v]; if (q[v] > r) r = q[v];
            if (q[v + 1] > t) t = q[v + 1]; if (q[v + 1] < b) b = q[v + 1];
          }
        });
      });
      paths.push({ compound: true, closed: true, fill: col.hex, stroke: null, sw: 0, subpaths: subs });
    });
    if (!paths.length) return null;
    return { uuid: 'emoji:' + cp.toString(16), bounds: [l, t, r, b], z: index, parentGroup: null, isBlend: false, paths: paths, inks: inks, fillHint: paths[0].fill, builtin: true };
  }

  /* One ramp from a list of code points, in the order given. */
  function ramp(bytes, codePoints) {
    var f = parse(bytes), out = [], missing = [];
    codePoints.forEach(function (cp) {
      var it = emojiItem(f, cp, out.length);
      if (it) out.push(it); else missing.push(cp);
    });
    return { items: out, missing: missing };
  }

  /* Text like "🍄🍑" -> code points. Skips variation selectors and joiners. */
  function codePointsOf(text) {
    return Array.from(String(text)).map(function (ch) { return ch.codePointAt(0); }).filter(function (c) {
      return c > 0x2000 && c !== 0xFE0F && c !== 0x200D && !(c >= 0x1F3FB && c <= 0x1F3FF);
    });
  }

  return { parse: parse, ramp: ramp, codePointsOf: codePointsOf };
});
