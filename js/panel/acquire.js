/* acquire.js - gets the selected image's pixels, directly from a linked file when
 * possible, otherwise through an export. Keeps the last image so generating again is instant. */
(function (global) {
  'use strict';

  var host = global.R2VP.host;
  var SIZES = [1100, 1600, 2400, 3200, 4096];
  var cached = null;

  function bucket(px) {
    for (var i = 0; i < SIZES.length; i++) if (px <= SIZES[i]) return SIZES[i];
    return SIZES[SIZES.length - 1];
  }

  function neededPx(tab, s) {
    if (tab !== 'lines') return bucket(global.R2V.index.across(s, tab) * 8);
    // lines that follow an outline are only as smooth as the shape they're read from
    if (s.l_preset === 'outline') return 3200;
    return bucket(Math.max(s.l_acc, global.R2V.index.across(s, tab) * 6));
  }

  /* A linked jpg/png shown whole and unrotated can be decoded directly: no scratch document, no flicker. */
  function canReadDirectly(image) {
    if (!image.file || image.embedded || image.clipped) return false;
    if (!/\.(jpe?g|png)$/i.test(image.file)) return false;
    var m = image.matrix;
    return Math.abs(m[1]) < 1e-6 && Math.abs(m[2]) < 1e-6 && m[0] > 0 && m[3] < 0;
  }

  /* Size is left out: moving or scaling the image keeps its pixels, only the frame changes. */
  function keyOf(image) {
    var b = image.bounds, ratio = ((b[2] - b[0]) / Math.max(1e-6, b[1] - b[3])).toFixed(3);
    return [image.uuid, ratio, image.fileModified].join('|');
  }

  function isCached(image, px) {
    return !!cached && cached.key === keyOf(image) && cached.px >= px;
  }

  function decode(mime, b64, px) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () {
        var w = img.naturalWidth, h = img.naturalHeight, k = Math.min(1, px / Math.max(w, h));
        var c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(w * k));
        c.height = Math.max(1, Math.round(h * k));
        var ctx = c.getContext('2d');
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, c.width, c.height);
        resolve({ w: c.width, h: c.height, rgba: ctx.getImageData(0, 0, c.width, c.height).data, canvas: c });
      };
      img.onerror = function () { reject(new host.HostError('HOST', 'The image could not be decoded.')); };
      img.src = 'data:' + mime + ';base64,' + b64;
    });
  }

  function viaExport(image, px) {
    var path;
    return host.tempPath('.png').then(function (p) {
      path = p;
      return host.call('r2v_exportRaster', image.uuid, path, px);
    }).then(function () {
      return decode('image/png', host.readBase64(path), px);
    }).then(function (res) {
      host.deleteFile(path);
      return res;
    }, function (e) {
      if (path) host.deleteFile(path);
      throw e;
    });
  }

  function viaFile(image, px) {
    var mime = /\.png$/i.test(image.file) ? 'image/png' : 'image/jpeg';
    return decode(mime, host.readBase64(image.file), px);
  }

  function acquire(image, px) {
    if (isCached(image, px)) {
      cached.img.frame = image.bounds.slice(0);
      return Promise.resolve(cached.img);
    }
    var work = canReadDirectly(image)
      ? Promise.resolve().then(function () { return viaFile(image, px); }).catch(function () { return viaExport(image, px); })
      : viaExport(image, px);
    return work.then(function (res) {
      res.frame = image.bounds.slice(0);
      cached = { key: keyOf(image), px: px, img: res };
      return res;
    });
  }

  /* Whatever is already in memory, at any size: the preview is too small to need more. */
  function current(image) {
    if (!cached || !image || cached.key !== keyOf(image)) return null;
    cached.img.frame = image.bounds.slice(0);
    return cached.img;
  }

  global.R2VP.acquire = {
    acquire: acquire, neededPx: neededPx, canReadDirectly: canReadDirectly, isCached: isCached, current: current,
    clear: function () { cached = null; }
  };
})(window);
