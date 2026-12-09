/* host.js - calls into jsx/host.jsx and the CEP file API. */
(function (global) {
  'use strict';

  var cs = null;
  function iface() { return cs || (cs = new CSInterface()); }

  var FRIENDLY = {
    NO_DOC: 'Open a document first.',
    NO_IMAGE: 'Select an image, letters or shapes.',
    TOO_MANY: 'Too many objects are selected.',
    LOCKED: 'The image\'s layer is locked or hidden. Unlock it and try again.'
  };

  function HostError(code, msg) {
    this.code = code;
    this.message = FRIENDLY[code] && !msg ? FRIENDLY[code] : (msg || FRIENDLY[code] || code);
  }
  HostError.prototype = Object.create(Error.prototype);

  /* Arguments go through JSON.stringify, so paths and job text need no hand escaping. */
  function call(fn) {
    var args = Array.prototype.slice.call(arguments, 1).map(function (a) {
      // ASCII only: the emoji in a job's settings must survive the trip into ExtendScript
      return JSON.stringify(a).replace(/[\u007f-\uffff]/g, function (c) { return '\\u' + ('0000' + c.charCodeAt(0).toString(16)).slice(-4); });
    });
    return new Promise(function (resolve, reject) {
      iface().evalScript(fn + '(' + args.join(',') + ')', function (res) {
        if (res === 'EvalScript error.' || res === undefined || res === '') {
          reject(new HostError('HOST', 'Illustrator did not answer. It may be busy, or a dialog is open.'));
          return;
        }
        var parsed;
        try { parsed = JSON.parse(res); }
        catch (e) { reject(new HostError('HOST', 'Unexpected answer from Illustrator: ' + String(res).slice(0, 80))); return; }
        if (parsed.ok) resolve(parsed);
        else reject(new HostError(parsed.code || 'HOST', parsed.msg));
      });
    });
  }

  function isWindows() { return /^Win/.test((global.navigator && global.navigator.platform) || ''); }

  function nativePath(p) { return isWindows() ? String(p).replace(/\//g, '\\') : String(p); }

  /* The panel's own folder, with forward slashes and no trailing slash. */
  function extensionPath() {
    return iface().getSystemPath('extension').replace(/\\/g, '/').replace(/\/$/, '');
  }

  function fsApi() {
    if (!global.cep || !global.cep.fs) throw new HostError('HOST', 'The CEP file API is unavailable.');
    return global.cep.fs;
  }

  function readBase64(path) {
    var enc = (global.cep.encoding && global.cep.encoding.Base64) || 'Base64';
    var r = fsApi().readFile(nativePath(path), enc);
    if (r.err) throw new HostError('HOST', 'Cannot read ' + path + ' (error ' + r.err + ').');
    return r.data;
  }

  function writeText(path, text) {
    var enc = (global.cep.encoding && global.cep.encoding.UTF8) || 'UTF8';
    var r = fsApi().writeFile(nativePath(path), text, enc);
    if (r.err) throw new HostError('HOST', 'Cannot write ' + path + ' (error ' + r.err + ').');
  }

  function deleteFile(path) {
    try { fsApi().deleteFile(nativePath(path)); } catch (_) {}
  }

  function tempPath(ext) {
    return call('r2v_tempPath', ext).then(function (r) { return r.path; });
  }

  function readText(path) {
    var enc = (global.cep.encoding && global.cep.encoding.UTF8) || 'UTF8';
    var r = fsApi().readFile(nativePath(path), enc);
    if (r.err) throw new HostError('HOST', 'Cannot read ' + path + ' (error ' + r.err + ').');
    return r.data;
  }

  /* Presets live in a file, so they survive reinstalling the panel and can be shared. */
  function presetsPath() {
    var base = iface().getSystemPath('userData').replace(/\\/g, '/').replace(/\/$/, '') + '/raster2vec';
    try { fsApi().makedir(nativePath(base)); } catch (_) {}
    return base + '/presets.json';
  }

  function chooseSavePath(title, name) {
    var r = fsApi().showSaveDialogEx(title, '', ['json'], name);
    return (r && !r.err && r.data) ? String(r.data) : null;
  }

  function chooseOpenPath(title) {
    var r = fsApi().showOpenDialogEx(false, false, title, '', ['json']);
    return (r && !r.err && r.data && r.data.length) ? String(r.data[0]) : null;
  }

  function readBytes(path) {
    var bin = atob(readBase64(path)), out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function theme(apply) {
    function read() {
      var env = iface().getHostEnvironment();
      if (env && env.appSkinInfo) apply(env.appSkinInfo);
    }
    read();
    iface().addEventListener('com.adobe.csxs.events.ThemeColorChanged', read);
  }

  function onDocumentChange(fn) {
    iface().addEventListener('documentAfterActivate', fn);
  }

  /* A link leaves the panel: the panel's own page must never navigate away. */
  function openExternal(url) {
    if (global.cep && global.cep.util && global.cep.util.openURLInDefaultBrowser) global.cep.util.openURLInDefaultBrowser(url);
    else global.open(url, '_blank');
  }

  global.R2VP = global.R2VP || {};
  global.R2VP.host = {
    call: call, readBase64: readBase64, readBytes: readBytes, readText: readText,
    presetsPath: presetsPath, chooseSavePath: chooseSavePath, chooseOpenPath: chooseOpenPath, writeText: writeText, deleteFile: deleteFile,
    tempPath: tempPath, theme: theme, onDocumentChange: onDocumentChange, HostError: HostError,
    isWindows: isWindows, extensionPath: extensionPath, openExternal: openExternal
  };
})(window);
