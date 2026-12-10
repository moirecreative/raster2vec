'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

test('the version shown in the panel matches the manifest and package', () => {
  const shown = /var VERSION = '([^']+)'/.exec(read('js/panel/main.js'))[1];
  assert.strictEqual(shown, /<Extension Id="studio\.moirecreative\.raster2vec" Version="([^"]+)"/.exec(read('CSXS/manifest.xml'))[1]);
  assert.strictEqual(shown, JSON.parse(read('package.json')).version);
});

test('the About box carries the studio, its site and its contact', () => {
  const html = read('index.html');
  assert.ok(html.includes('Created by moiré creative studio'));
  assert.ok(html.includes('&copy; 2026 moiré creative studio'));
  assert.ok(html.includes('href="http://moirecreative.studio/"'));
  assert.ok(html.includes('href="mailto:moirecreativestudio26@gmail.com"'));
});

test('every brand file the panel uses exists and every installer ships it', () => {
  const html = read('index.html');
  const files = [...html.matchAll(/src="(assets\/[^"]+)"/g)].map((m) => m[1]);
  assert.ok(files.length >= 2);
  files.forEach((f) => assert.ok(fs.existsSync(path.join(root, f)), f));
  ['install.bat', 'install.sh', 'build/zxp.bat'].forEach((f) => assert.ok(/\bassets\b/.test(read(f)), f + ' copies assets'));
});

test('moiré studio comes first, and moiré is never capitalised', () => {
  const settings = read('js/panel/settings.js');
  const firstPreset = /BUILTIN_PRESETS = \{[\s\S]*?'([^']+)': \{ tab:/.exec(settings)[1];
  assert.strictEqual(firstPreset, 'moir\\u00e9 studio');
  ['index.html', 'js/panel/settings.js', 'js/panel/main.js', 'README.md', 'DEVELOPMENT.md', 'CHANGELOG.md'].forEach((f) => {
    assert.ok(!/Moir(é|\\u00e9|e\b)/.test(read(f)), f);
  });
});

test('the extension ID is the public one, everywhere it is set', () => {
  const id = 'studio.moirecreative.raster2vec';
  const manifest = read('CSXS/manifest.xml');
  assert.strictEqual([...manifest.matchAll(/<Extension Id="([^"]+)"/g)].filter((m) => m[1] === id).length, 2);
  assert.ok(read('.debug').includes('<Extension Id="' + id + '">'));
  ['CSXS/manifest.xml', '.debug'].forEach((f) => assert.ok(!read(f).includes('com.r2v'), f));
});

test('the licence ships with the panel and the About box points to it', () => {
  const licence = read('LICENSE');
  assert.ok(licence.includes('© 2026 moiré creative studio'));
  assert.ok(licence.includes('Created by moiré creative studio'));
  assert.ok(licence.includes('https://moirecreative.studio'));
  ['install.bat', 'install.sh', 'build/zxp.bat'].forEach((f) => assert.ok(/\bLICENSE\b/.test(read(f)), f + ' copies LICENSE'));
  const html = read('index.html');
  assert.ok(html.includes('id="licenceBtn"'));
  assert.ok(/Free to use, change and share[^<]*Not for sale\./.test(html));
  assert.ok(read('js/panel/main.js').includes("'/LICENSE'"));
  assert.ok(read('README.md').includes('## License'));
});

test('ref/ is not part of the repository, and the doc cases use the fixture', () => {
  assert.ok(/^ref\/$/m.test(read('.gitignore')));
  const cases = JSON.parse(read('tools/e2e/cases_doc.json'));
  cases.forEach((c) => {
    assert.ok(!/ref\//.test(c.image), c.name);
    assert.ok(fs.existsSync(path.join(root, c.image)), c.image);
  });
});

test('panel actions report failures instead of doing nothing', () => {
  const main = read('js/panel/main.js');
  // the only empty catches left are optional extras: thumbnails, the theme hook and the emoji font search
  assert.ok(!/writeText\([^;]*\);\s*\}\s*catch \(_\) \{\}/.test(main), 'saving presets must report a failure');
  for (const guard of ['if (!i) return;', 'if (!items) return;', 'if (!name) return;', 'if (!state.info) return;']) {
    assert.ok(!main.includes(guard), 'silent guard left: ' + guard);
  }
  assert.ok(/listFonts'\)\.then\([\s\S]{0,400}status\(/.test(main), 'a failed font list must be reported');
  assert.ok(/r\.missing && !r\.items\.length/.test(main), 'deleted shapes must be reported');
  assert.ok(read('jsx/host.jsx').includes('the most is 2,000'));
});
