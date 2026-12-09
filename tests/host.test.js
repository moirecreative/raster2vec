'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const SOURCE = fs.readFileSync(path.join(__dirname, '..', 'js', 'panel', 'host.js'), 'utf8');

/* Loads the panel's host.js as if it were running on the given system. */
function load(platform, extension) {
  const seen = [];
  const window = {
    navigator: { platform },
    cep: {
      encoding: { Base64: 'Base64', UTF8: 'UTF-8' },
      fs: {
        readFile(p) { seen.push(p); return { err: 0, data: '' }; },
        writeFile(p) { seen.push(p); return { err: 0 }; },
        deleteFile(p) { seen.push(p); return { err: 0 }; },
        makedir(p) { seen.push(p); return { err: 0 }; }
      }
    }
  };
  class CSInterface { getSystemPath() { return extension; } }
  vm.runInNewContext(SOURCE, { window, CSInterface });
  return { host: window.R2VP.host, seen };
}

test('Windows file paths use backslashes', () => {
  const { host, seen } = load('Win32', 'C:/ext/raster2vec/');
  assert.strictEqual(host.isWindows(), true);
  host.readBase64('C:/Windows/Fonts/seguiemj.ttf');
  assert.strictEqual(seen[0], 'C:\\Windows\\Fonts\\seguiemj.ttf');
  assert.strictEqual(host.extensionPath(), 'C:/ext/raster2vec');
});

test('Mac file paths keep their forward slashes, for reads, writes, deletes and folders', () => {
  const ext = '/Users/me/Library/Application Support/Adobe/CEP/extensions/raster2vec';
  const { host, seen } = load('MacIntel', ext + '/');
  assert.strictEqual(host.isWindows(), false);
  assert.strictEqual(host.extensionPath(), ext);
  const font = host.extensionPath() + '/fonts/Twemoji.Mozilla.ttf';
  host.readBase64(font);
  host.readText('/tmp/a.json');
  host.writeText('/tmp/b.json', 'x');
  host.deleteFile('/tmp/c.json');
  assert.deepStrictEqual(seen, [font, '/tmp/a.json', '/tmp/b.json', '/tmp/c.json']);
  assert.ok(host.presetsPath().startsWith(ext + '/raster2vec'));
  assert.ok(!seen.some((p) => p.includes('\\')));
});
