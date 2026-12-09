/* devhost.js - fake Illustrator host for testing the panel layout in a browser.
 * Serve the repo root over http and open /index.html. Not shipped (install.bat removes tools/).
 * ?art=none|guides|ramp picks what is "selected"; ?theme=light uses a light panel;
 * ?embedded=1 acts like an embedded image, which has to go through an export. */
(function (global) {
  'use strict';
  var q = new URLSearchParams(location.search), artMode = q.get('art') || 'none';
  var IMG = q.get('img') || 'tests/fixtures/face.png';
  var bw = +q.get('bw') || 400, bh = +q.get('bh') || 500;
  var bounds = [100, 200 + bh, 100 + bw, 200];

  function hexagon(cx, cy, r, fill, uuid, z) {
    var pts = [];
    for (var i = 0; i < 6; i++) { var a = Math.PI / 2 + i * Math.PI / 3, x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r; pts.push([x, y, x, y, x, y]); }
    return { uuid: uuid, bounds: [cx - r, cy + r, cx + r, cy - r], z: z, parentGroup: null, isBlend: false, fillHint: fill, inks: {}, paths: [{ closed: true, fill: fill, stroke: null, sw: 0, pts: pts }] };
  }
  function guide(y, a, uuid) {
    var pts = [];
    for (var i = 0; i < 5; i++) { var x = 60 + i * 120, yy = y + (i % 2 ? a : -a); pts.push([x, yy, x - 40, yy, x + 40, yy]); }
    return { uuid: uuid, bounds: [60, y + a, 540, y - a], z: 0, parentGroup: null, isBlend: false, fillHint: null, inks: {}, paths: [{ closed: false, fill: null, stroke: '#000000', sw: 1, pts: pts }] };
  }
  var ART = {
    none: [],
    guides: [guide(740, 30, 'g1'), guide(450, 15, 'g2'), guide(170, 30, 'g3')],
    ramp: [hexagon(20, 900, 6, '#f4d9c8', 'r1', 0), hexagon(60, 900, 10, '#fde584', 'r2', 1), hexagon(100, 900, 14, '#85a89e', 'r3', 2), hexagon(150, 900, 18, '#2f55a8', 'r4', 3)]
  };

  function b64(path) {
    var x = new XMLHttpRequest();
    x.open('GET', path, false);
    x.overrideMimeType('text/plain; charset=x-user-defined');
    x.send();
    var t = x.responseText, s = '';
    for (var i = 0; i < t.length; i++) s += String.fromCharCode(t.charCodeAt(i) & 255);
    return btoa(s);
  }

  var api = {
    r2v_analyzeSelection: function () {
      return { ok: true, mode: 'fresh', doc: { id: 'dev', colorSpace: q.get('doc') || 'RGB' }, warnings: [],
        image: { uuid: 'img', kind: 'PlacedItem', clipped: false, bounds: bounds, matrix: [1, 0, 0, -1, 0, 0], file: q.get('embedded') ? null : '/' + IMG, embedded: !!q.get('embedded'), fileModified: 1, layerLocked: false, hidden: false },
        art: ART[artMode].map(function (a) { return { uuid: a.uuid, kind: 'PathItem', bounds: a.bounds, z: a.z, closed: a.paths[0].closed, isBlend: false, childCount: 0 }; }) };
    },
    r2v_exportRaster: function () { api._exports = (api._exports || 0) + 1; global.R2V_DEV_EXPORTS = api._exports; return { ok: true }; },
    r2v_listFonts: function () { return { ok: true, fonts: [{ name: 'ArialMT', family: 'Arial', style: 'Regular' }, { name: 'Georgia-Bold', family: 'Georgia', style: 'Bold' }] }; },
    r2v_textGlyphs: function (json) {
      var items = JSON.parse(json).map(function (ch, i) {
        var x = i * 128, h = 30 + (ch.charCodeAt(0) % 16), pts = [[x + 8, 0], [x + 36, 0], [x + 36, h], [x + 8, h]].map(function (p) { return [p[0], p[1], p[0], p[1], p[0], p[1]]; });
        return { uuid: 'text:' + i, ch: ch, builtin: true, z: i, parentGroup: null, isBlend: false, fillHint: '#000000', inks: {}, bounds: [x, 50, x + 44.8, -15.4], paths: [{ closed: true, fill: '#000000', stroke: null, sw: 0, pts: pts }] };
      });
      return { ok: true, items: items, missing: [] };
    },
    r2v_listSwatches: function () { return { ok: true, colorSpace: 'RGB', swatches: [{ name: 'Black', kind: 'process', hex: '#000000' }, { name: 'PANTONE 286', kind: 'spot', hex: '#0033a0' }] }; },
    r2v_readArt: function () { return { ok: true, items: JSON.parse(JSON.stringify(ART[artMode])), missing: 0 }; },
    r2v_tempPath: function (ext) { return { ok: true, path: '/tmp/x' + ext }; },
    r2v_placeSvg: function () { return { ok: true, uuid: 'res', count: 1 }; },
    r2v_symbolsBegin: function () { api._n = 0; return { ok: true, total: api._t }; },
    r2v_symbolsChunk: function (n) { api._n = Math.min(api._t, api._n + n); return { ok: true, done: api._n, total: api._t }; },
    r2v_symbolsEnd: function () { return { ok: true, uuid: 'res', count: 1 }; },
    r2v_symbolsAll: function () { return { ok: true, uuid: 'res', count: 1 }; }
  };

  global.__adobe_cep__ = {
    getHostEnvironment: function () {
      var l = q.get('theme') === 'light';
      return JSON.stringify({ appSkinInfo: { baseFontFamily: 'Segoe UI', baseFontSize: 12, panelBackgroundColor: { color: l ? { red: 240, green: 240, blue: 240 } : { red: 50, green: 50, blue: 50 } } } });
    },
    evalScript: function (script, cb) {
      var m = /^(\w+)\((.*)\)$/.exec(script), fn = api[m[1]], args = [];
      try { args = JSON.parse('[' + m[2] + ']'); } catch (_) {}
      setTimeout(function () { cb(fn ? JSON.stringify(fn.apply(null, args)) : 'EvalScript error.'); }, 0);
    },
    addEventListener: function () {},
    getSystemPath: function (type) { return type === 'extension' ? '' : '/dev-user-data'; }
  };
  global.cep = {
    encoding: { Base64: 'Base64', UTF8: 'UTF-8' },
    fs: {
      readFile: function (p, enc) {
        var path = /x\.png$/.test(p) ? IMG : p.replace(/\\/g, '/');
        if (enc === 'Base64') return { err: 0, data: b64(path) };
        var x = new XMLHttpRequest();
        x.open('GET', path, false);
        x.send();
        return x.status === 200 ? { err: 0, data: x.responseText } : { err: 3 };
      },
      makedir: function () { return { err: 0 }; },
      showSaveDialogEx: function () { return { err: 0, data: '' }; },
      showOpenDialogEx: function () { return { err: 0, data: [] }; },
      writeFile: function (p, t) { api._t = (t.match(/\n/g) || []).length + 1; return { err: 0 }; },
      deleteFile: function () { return { err: 0 }; }
    }
  };
})(window);
