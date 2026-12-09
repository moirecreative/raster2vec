/* compute.js - runs the engine on a background thread, so the panel never freezes while it
 * works. The worker is built from the engine files themselves, because Chromium won't start
 * a worker from a file:// address. If that fails, the engine runs here instead. */
(function (global) {
  'use strict';

  var host = global.R2VP.host, R2V = global.R2V;
  var FILES = ['image', 'geom', 'lattice', 'linePresets', 'flowLines', 'patterns', 'outline', 'spots', 'lines', 'mosaic', 'svg', 'index'];
  var worker = null, failed = false, pending = {}, nextId = 1;
  var sentImages = typeof WeakSet === 'function' ? new WeakSet() : null;

  var WORKER_MAIN = [
    'var r2vImage = null;',
    'self.onmessage = function (e) {',
    '  var m = e.data;',
    '  try {',
    '    if (m.img) r2vImage = m.img;',
    '    r2vImage.frame = m.frame;',
    '    self.postMessage({ id: m.id, geometry: R2V.index.generate(r2vImage, m.items, m.settings) });',
    '  } catch (err) {',
    '    self.postMessage({ id: m.id, error: String(err && err.message || err) });',
    '  }',
    '};'
  ].join('\n');

  function extensionRoot() {
    var p = decodeURI(global.location.pathname);
    p = p.substring(0, p.lastIndexOf('/') + 1);
    return /^\/[A-Za-z]:/.test(p) ? p.substring(1) : p;
  }

  function direct(img, items, settings) {
    return R2V.index.generate(img, items, settings);
  }

  function fallBack() {
    failed = true;
    worker = null;
    var list = pending;
    pending = {};
    Object.keys(list).forEach(function (id) {
      var job = list[id];
      try { job.resolve(direct(job.img, job.items, job.settings)); } catch (e) { job.reject(e); }
    });
  }

  function start() {
    if (worker || failed) return;
    try {
      var root = extensionRoot();
      var source = FILES.map(function (f) { return host.readText(root + 'js/engine/' + f + '.js'); }).join('\n;\n') + '\n;\n' + WORKER_MAIN;
      worker = new Worker(URL.createObjectURL(new Blob([source], { type: 'text/javascript' })));
      worker.onmessage = function (e) {
        var job = pending[e.data.id];
        if (!job) return;
        delete pending[e.data.id];
        if (e.data.error) job.reject(new Error(e.data.error));
        else job.resolve(e.data.geometry);
      };
      worker.onerror = function (e) {
        if (e && e.preventDefault) e.preventDefault();
        fallBack();
      };
    } catch (_) {
      failed = true;
      worker = null;
    }
  }

  /* Resolves with the geometry. Only one job at a time should run: main.js sees to that. */
  function run(img, items, settings) {
    start();
    if (!worker) {
      // give the panel a moment to paint first, as this blocks it
      return new Promise(function (resolve, reject) {
        setTimeout(function () {
          try { resolve(direct(img, items, settings)); } catch (e) { reject(e); }
        }, 0);
      });
    }
    return new Promise(function (resolve, reject) {
      var id = nextId++;
      pending[id] = { resolve: resolve, reject: reject, img: img, items: items, settings: settings };
      var msg = { id: id, items: items, settings: settings, frame: img.frame };
      // the pixels only need sending once per image
      if (!sentImages || !sentImages.has(img)) {
        msg.img = { w: img.w, h: img.h, rgba: img.rgba };
        if (sentImages) sentImages.add(img);
      }
      try {
        worker.postMessage(msg);
      } catch (e) {
        delete pending[id];
        fallBack();
        try { resolve(direct(img, items, settings)); } catch (e2) { reject(e2); }
      }
    });
  }

  global.R2VP.compute = { run: run, isBackground: function () { start(); return !!worker; } };
})(window);
