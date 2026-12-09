/* commit.js - draws finished geometry into the document. */
(function (global) {
  'use strict';

  var host = global.R2VP.host, R2V = global.R2V;
  var CHUNK = 500;
  var WHOLE_MAX = 3000;   // about 4 s of drawing: one undo step is worth more than a progress bar

  function symbolRows(geometry) {
    return geometry.symbols.map(function (s) {
      return [s.v, s.x.toFixed(3), s.y.toFixed(3), s.s.toFixed(4), s.rot.toFixed(4)].join(' ');
    }).join('\n');
  }

  function viaSvg(geometry, job) {
    var path;
    return host.tempPath('.svg').then(function (p) {
      path = p;
      host.writeText(path, R2V.svg.build(geometry));
      return host.call('r2v_placeSvg', path, JSON.stringify(job));
    }).then(function (r) { host.deleteFile(path); return r; }, function (e) {
      if (path) host.deleteFile(path);
      throw e;
    });
  }

  /* Built-in ramp variants (emoji) go to the host as one SVG file each, in ramp order. */
  function writeBuiltinVariants(geometry, items) {
    var byUuid = {}, paths = [];
    (items || []).forEach(function (it) { byUuid[it.uuid] = it; });
    var needed = geometry.variants.map(function (u) { return byUuid[u]; });
    if (!needed.length || !needed[0] || !needed[0].builtin) return Promise.resolve(null);
    return needed.reduce(function (chain, item) {
      return chain.then(function () { return host.tempPath('.svg'); }).then(function (p) {
        host.writeText(p, R2V.svg.variantSvg(item));
        paths.push(p);
      });
    }, Promise.resolve()).then(function () { return paths; });
  }

  function viaSymbols(geometry, job, onProgress, isCancelled, items) {
    var path, svgs = [];
    function cleanup() {
      if (path) host.deleteFile(path);
      svgs.forEach(host.deleteFile);
    }
    return writeBuiltinVariants(geometry, items).then(function (written) {
      if (written) { svgs = written; job.variantSvgs = written; }
      return host.tempPath('.txt');
    }).then(function (p) {
      path = p;
      host.writeText(path, symbolRows(geometry));
      job.symbolsPath = path;
      job.variants = geometry.variants;
      job.stack = !!geometry.stack;
      if (geometry.symbols.length <= WHOLE_MAX) return host.call('r2v_symbolsAll', JSON.stringify(job));
      return host.call('r2v_symbolsBegin', JSON.stringify(job)).then(loop);
    }).then(function (r) { cleanup(); return r; }, function (e) {
      cleanup();
      throw e;
    });

    function loop() {
      if (isCancelled()) {
        return host.call('r2v_symbolsEnd', JSON.stringify({ cancelled: true }));
      }
      return host.call('r2v_symbolsChunk', CHUNK).then(function (r) {
        onProgress(r.done, r.total);
        return r.done < r.total ? loop() : host.call('r2v_symbolsEnd', '{}');
      });
    }
  }

  /* opts: { info, settings, expand, onProgress, isCancelled } */
  function commit(geometry, opts) {
    var info = opts.info, stored = R2V.index.normalise(opts.settings);
    delete stored.docColor;
    delete stored.limitsOff;
    var job = {
      module: geometry.module, frame: geometry.frame, imageUuid: info.image.uuid,
      artUuids: opts.artUuids || [], settings: stored,
      inks: R2V.svg.inkList(geometry.inks), richBlack: !!stored.inkRichBlack,
      srcAfter: stored.srcAfter, expand: !!opts.expand, replace: !!stored.replace,
      clipFrame: !!stored.clipFrame, bg: stored.bg ? stored.bgInk : null, bgPad: +stored.bgPad || 0,
      replaceUuid: info.mode === 'result' ? info.resultUuid : null
    };
    if (geometry.symbols && geometry.symbols.length) return viaSymbols(geometry, job, opts.onProgress, opts.isCancelled, opts.items);
    return viaSvg(geometry, job);
  }

  global.R2VP.commit = { commit: commit };
})(window);
