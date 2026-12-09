#!/usr/bin/env node
/* CLI renderer: image + settings -> SVG. No Illustrator required.
 * Usage: node tools/render.js <image.png> <spots|lines|mosaic> [settings.json] [art.json] > out.svg
 */
'use strict';

var fs = require('fs');
var png = require('./png');
var engine = require('../js/engine/index.js');
var svg = require('../js/engine/svg.js');

function toRGBA(decoded) {
  var w = decoded.width, h = decoded.height, c = decoded.channels, src = decoded.data;
  if (c === 4) return new Uint8ClampedArray(src.buffer, src.byteOffset, src.length);
  var out = new Uint8ClampedArray(w * h * 4);
  for (var i = 0, p = 0; i < w * h; i++, p += c) {
    var r, g, b, a = 255;
    if (c === 3) { r = src[p]; g = src[p + 1]; b = src[p + 2]; }
    else if (c === 2) { r = g = b = src[p]; a = src[p + 1]; }
    else { r = g = b = src[p]; }
    out[i * 4] = r; out[i * 4 + 1] = g; out[i * 4 + 2] = b; out[i * 4 + 3] = a;
  }
  return out;
}

function readJSON(file, fallback) {
  if (!file) return fallback;
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); }
  catch (e) { console.error('cannot read ' + file + ': ' + e.message); process.exit(2); }
}

function main() {
  var args = process.argv.slice(2);
  if (args.length < 2) {
    console.error('usage: node tools/render.js <image.png> <spots|lines|mosaic> [settings.json] [art.json] > out.svg');
    process.exit(2);
  }
  var imgPath = args[0], module = args[1];
  var settings = readJSON(args[2], {});
  settings.module = module;
  var art = readJSON(args[3], null);

  var decoded = png.readPNG(fs.readFileSync(imgPath));
  var img = { w: decoded.width, h: decoded.height, rgba: toRGBA(decoded), frame: [0, decoded.height, decoded.width, 0] };
  var geometry = engine.generate(img, art, settings);
  if (geometry.needsPreset) {
    console.error('lines: no guides and no preset (set l_preset in settings.json)');
    process.exit(3);
  }
  process.stdout.write(svg.build(geometry) + '\n');
  console.error(module + ': ' + (geometry.stats.count || 0) + ' objects, ' + geometry.stats.ms + ' ms');
}

main();
