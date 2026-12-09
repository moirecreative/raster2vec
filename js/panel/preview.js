/* preview.js - draws the image and generated geometry on the panel canvas. Drawing runs in
 * short slices on a hidden canvas, so a big job can't lock up the panel, and the visible
 * canvas swaps over only when the picture is complete. */
(function (global) {
  'use strict';

  var R2V = global.R2V;
  var SLICE_MS = 10;
  var drawToken = 0;
  var compiled = typeof WeakMap === 'function' ? new WeakMap() : null;

  function addSub(path, pts, closed) {
    if (!pts || !pts.length) return;
    path.moveTo(pts[0][0], pts[0][1]);
    var bez = pts[0].length >= 6;
    for (var i = 1; i < pts.length; i++) {
      var a = pts[i - 1], b = pts[i];
      if (bez) path.bezierCurveTo(a[4], a[5], b[2], b[3], b[0], b[1]);
      else path.lineTo(b[0], b[1]);
    }
    if (closed) {
      if (bez && pts.length > 1) {
        var last = pts[pts.length - 1], first = pts[0];
        path.bezierCurveTo(last[4], last[5], first[2], first[3], first[0], first[1]);
      }
      path.closePath();
    }
  }

  function toPath2D(p) {
    var path = new Path2D();
    if (p.subpaths && p.subpaths.length) p.subpaths.forEach(function (s) { addSub(path, s, true); });
    else addSub(path, p.d || p.pts, p.closed !== false);
    return path;
  }

  function paint(ctx, p, path, inks) {
    var fill = R2V.svg.resolveInk(p.fill, inks), stroke = R2V.svg.resolveInk(p.stroke, inks);
    var multiply = !!(inks && p.fill && inks[p.fill] && inks[p.fill].multiply);
    if (multiply) ctx.globalCompositeOperation = 'multiply';
    if (fill) { ctx.fillStyle = fill; ctx.fill(path, 'nonzero'); }
    if (stroke && p.sw > 0) {
      ctx.strokeStyle = stroke; ctx.lineWidth = p.sw; ctx.lineCap = p.cap === 'butt' ? 'butt' : 'round'; ctx.lineJoin = p.join === 'miter' ? 'miter' : 'round';
      ctx.stroke(path);
    }
    if (multiply) ctx.globalCompositeOperation = 'source-over';
  }

  function compile(item) {
    var c = compiled && compiled.get(item);
    if (c) return c;
    c = (item.paths || []).map(function (p) { return { p: p, path: toPath2D(p) }; });
    // pictures and other art with no readable paths show as a grey box; the result uses the real art
    if (!c.length) {
      var b = item.bounds, box = { fill: '#b8b8b8', closed: true, d: [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]] };
      c = [{ p: box, path: toPath2D(box) }];
    }
    if (compiled) compiled.set(item, c);
    return c;
  }

  function drawVariant(ctx, item, offset) {
    ctx.save();
    ctx.translate(offset[0], offset[1]);
    compile(item).forEach(function (c) { paint(ctx, c.p, c.path, null); });
    ctx.restore();
  }

  /* Filling one path gets far slower as it grows: 12,500 dots as one path took 14 times as
   * long as drawn apart. Merged spots have no holes, so large ones can safely draw piece by piece. */
  var WHOLE_LIMIT = 64;

  function taskList(geometry, artItems) {
    var tasks = [], inks = geometry.inks;
    (geometry.paths || []).forEach(function (p) {
      if (p.subpaths && p.subpaths.length > WHOLE_LIMIT) {
        p.subpaths.forEach(function (sub) {
          tasks.push(function (ctx) {
            var one = new Path2D();
            addSub(one, sub, true);
            paint(ctx, p, one, inks);
          });
        });
      } else {
        tasks.push(function (ctx) { paint(ctx, p, toPath2D(p), inks); });
      }
    });
    if (geometry.symbols && geometry.symbols.length) {
      var byUuid = {};
      (artItems || []).forEach(function (it) { byUuid[it.uuid] = it; });
      geometry.symbols.forEach(function (sym) {
        var item = byUuid[geometry.variants[sym.v]];
        if (!item) return;
        var off = geometry.variantOffsets ? geometry.variantOffsets[sym.v]
          : [-(item.bounds[0] + item.bounds[2]) / 2, -(item.bounds[1] + item.bounds[3]) / 2];
        tasks.push(function (ctx) {
          ctx.save();
          ctx.translate(sym.x, sym.y);
          if (sym.rot) ctx.rotate(sym.rot);
          ctx.scale(sym.s, sym.s);
          drawVariant(ctx, item, off);
          ctx.restore();
        });
      });
    }
    return tasks;
  }

  /* Guide lines may run well past the image, and the view should show them. */
  function viewOf(frame, geometry, opts) {
    var v = frame.slice(0);
    if (!geometry || geometry.module !== 'lines' || opts.clip) return v;
    (geometry.paths || []).forEach(function (p) {
      (p.subpaths || [p.d]).forEach(function (s) {
        for (var i = 0; i < s.length; i += 4) {
          if (s[i][0] < v[0]) v[0] = s[i][0]; if (s[i][0] > v[2]) v[2] = s[i][0];
          if (s[i][1] > v[1]) v[1] = s[i][1]; if (s[i][1] < v[3]) v[3] = s[i][1];
        }
      });
    });
    return v;
  }

  /* opts: { width, maxHeight, zoom, clip, bg, onDone } */
  function draw(canvas, img, geometry, artItems, opts) {
    var token = ++drawToken;
    var frame = (img && img.frame) || (geometry && geometry.frame);
    if (!frame) {
      canvas.width = Math.max(1, opts.width); canvas.height = 60;
      canvas.style.width = opts.width + 'px'; canvas.style.height = '60px';
      canvas.getContext('2d').clearRect(0, 0, canvas.width, 60);
      return;
    }
    var view = viewOf(frame, geometry, opts);
    if (geometry && opts.bg && opts.bgPad > 0) {
      var pad = (frame[2] - frame[0]) * opts.bgPad / 100;
      view = [view[0] - pad, view[1] + pad, view[2] + pad, view[3] - pad];
    }
    var vw = Math.max(1e-6, view[2] - view[0]), vh = Math.max(1e-6, view[1] - view[3]);
    var dpr = global.devicePixelRatio || 1, zoom = opts.zoom || 1;
    var fit = Math.min(Math.max(80, opts.width) / vw, opts.maxHeight / vh);
    var k = Math.min(fit * zoom * dpr, 8192 / Math.max(vw, vh));
    var W = Math.max(1, Math.round(vw * k)), H = Math.max(1, Math.round(vh * k));

    var work = document.createElement('canvas');
    work.width = W; work.height = H;
    var ctx = work.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, W, H);

    var fx = (frame[0] - view[0]) * k, fy = (view[1] - frame[1]) * k, fw = (frame[2] - frame[0]) * k, fh = (frame[1] - frame[3]) * k;
    if (geometry && opts.bg) {
      ctx.fillStyle = opts.bg;
      if (opts.bgPad > 0) ctx.fillRect(0, 0, W, H);
      else ctx.fillRect(fx, fy, fw, fh);
    }
    if (img && img.canvas) {
      // a faint source helps judge a picture, but under solid letters it only reads as a grey fill
      ctx.globalAlpha = geometry ? (opts.bg || geometry.preset === 'outline' ? 0 : 0.2) : 1;
      ctx.drawImage(img.canvas, fx, fy, fw, fh);
      ctx.globalAlpha = 1;
    }
    if (geometry && opts.clip) { ctx.beginPath(); ctx.rect(fx, fy, fw, fh); ctx.clip(); }
    ctx.setTransform(k, 0, 0, -k, -view[0] * k, view[1] * k);

    var tasks = geometry ? taskList(geometry, artItems) : [], i = 0;
    function finish() {
      canvas.width = W; canvas.height = H;
      canvas.style.width = Math.round(W / dpr) + 'px';
      canvas.style.height = Math.round(H / dpr) + 'px';
      canvas.getContext('2d').drawImage(work, 0, 0);
      if (opts.onDone) opts.onDone();
    }
    (function slice() {
      if (token !== drawToken) return;   // a newer picture has been asked for
      var t = Date.now();
      while (i < tasks.length && Date.now() - t < SLICE_MS) tasks[i++](ctx);
      if (i < tasks.length) setTimeout(slice, 0);
      else finish();
    })();
  }

  /* Small and all at once, for preset thumbnails. */
  function drawSmall(canvas, geometry, artItems, frame, bg) {
    var ctx = canvas.getContext('2d'), k = Math.min(canvas.width / (frame[2] - frame[0]), canvas.height / (frame[1] - frame[3]));
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = bg || '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.beginPath();
    ctx.rect(0, 0, canvas.width, canvas.height);
    ctx.clip();
    ctx.setTransform(k, 0, 0, -k, -frame[0] * k, frame[1] * k);
    taskList(geometry, artItems).forEach(function (t) { t(ctx); });
  }

  /* One ramp thumbnail, the variant fitted to the cell. */
  function drawThumb(canvas, item) {
    var size = canvas.width, ctx = canvas.getContext('2d'), b = item.bounds;
    var w = b[2] - b[0], h = b[1] - b[3], k = (size - 4) / Math.max(w, h, 1e-6);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, size, size);
    ctx.setTransform(k, 0, 0, -k, size / 2 - (b[0] + b[2]) / 2 * k, size / 2 + (b[1] + b[3]) / 2 * k);
    drawVariant(ctx, item, [0, 0]);
  }

  global.R2VP.preview = { draw: draw, drawSmall: drawSmall, drawThumb: drawThumb };
})(window);
