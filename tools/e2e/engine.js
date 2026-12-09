#!/usr/bin/env node
/* e2e helper: exported PNG + art + settings -> SVG / symbol list + commit job. */
'use strict';
const fs = require('fs');
const png = require('../png');
const engine = require('../../js/engine/index.js');
const svg = require('../../js/engine/svg.js');

const input = JSON.parse(fs.readFileSync(process.argv[2], 'utf8').replace(/^﻿/, ''));
const art = JSON.parse(fs.readFileSync(process.argv[3], 'utf8').replace(/^﻿/, ''));
const decoded = png.readPNG(fs.readFileSync(input.png));
if (decoded.channels !== 4) throw new Error('expected RGBA export, got ' + decoded.channels + ' channels');
const rgba = new Uint8ClampedArray(decoded.data.buffer, decoded.data.byteOffset, decoded.data.length);
const settings = Object.assign({}, input.settings, { docColor: input.docColor });
let items = art.filter(Boolean);
if (settings.m_src === 'emoji') {
  const emoji = require('../../js/engine/emojiFont.js');
  const text = settings.m_emoji || engine.DEFAULTS.m_emoji;
  // The bundled Twemoji font (CC BY 4.0) by default, so pictures made here can be published with a credit.
  // Set R2V_EMOJI_FONT to test another font, such as C:/Windows/Fonts/seguiemj.ttf.
  const font = process.env.R2V_EMOJI_FONT || require('path').join(__dirname, '../../fonts/Twemoji.Mozilla.ttf');
  items = emoji.ramp(new Uint8Array(fs.readFileSync(font)), emoji.codePointsOf(text)).items;
}
const geometry = engine.generate({ w: decoded.width, h: decoded.height, rgba, frame: input.frame }, items, settings);
if (geometry.needsPreset) throw new Error('needsPreset');

const job = {
  module: settings.module, frame: input.frame, imageUuid: input.imageUuid,
  artUuids: items.filter(i => !i.builtin).map(i => i.uuid).filter(Boolean), settings: input.settings,
  inks: svg.inkList(geometry.inks), srcAfter: input.srcAfter || 'leave', expand: !!input.expand,
  replace: true, richBlack: false, clipFrame: !!settings.clipFrame, bg: settings.bg ? settings.bgInk : null, bgPad: +settings.bgPad || 0
};
const out = { paths: geometry.paths.length, symbols: geometry.symbols.length, anchors: geometry.stats.anchors || 0, ms: geometry.stats.ms, warnings: geometry.warnings };
if (geometry.symbols.length) {
  job.variants = geometry.variants;
  job.stack = !!geometry.stack;
  job.symbolsPath = input.out + '.sym.txt';
  if (items.length && items[0].builtin) {
    job.variantSvgs = geometry.variants.map((uuid, i) => {
      const p = input.out + '.v' + i + '.svg';
      fs.writeFileSync(p, svg.variantSvg(items.find(it => it.uuid === uuid)));
      return p;
    });
  }
  fs.writeFileSync(job.symbolsPath, geometry.symbols.map(s => [s.v, s.x.toFixed(3), s.y.toFixed(3), s.s.toFixed(4), s.rot.toFixed(4)].join(' ')).join('\n'));
} else {
  out.svg = input.out + '.svg';
  fs.writeFileSync(out.svg, svg.build(geometry));
}
out.job = input.out + '.job.json';
fs.writeFileSync(out.job, JSON.stringify(job));
process.stdout.write(JSON.stringify(out));
