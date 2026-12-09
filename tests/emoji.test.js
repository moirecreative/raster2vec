'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const emoji = require('../js/engine/emojiFont.js');
const engine = require('../js/engine/index.js');
const svg = require('../js/engine/svg.js');

const FONT = 'C:/Windows/Fonts/seguiemj.ttf';
const hasFont = fs.existsSync(FONT);

test('code points skip joiners, variation selectors and plain text', () => {
  assert.deepStrictEqual(emoji.codePointsOf('\u{1F344} a\u{1F351}\uFE0F\u200D'), [0x1F344, 0x1F351]);
});

test('reads emoji from the system font as layered vectors', { skip: !hasFont }, () => {
  const r = emoji.ramp(new Uint8Array(fs.readFileSync(FONT)), [0x1F344, 0x1F351, 0x41]);
  assert.strictEqual(r.items.length, 2);
  assert.deepStrictEqual(r.missing, [0x41], 'a letter has no colour layers');
  const it = r.items[0];
  assert.ok(it.builtin);
  assert.ok(new Set(it.paths.map(p => p.fill)).size > 1, 'more than one colour');
  it.paths.forEach(p => p.subpaths.forEach(s => s.forEach(q => { assert.strictEqual(q.length, 6); q.forEach(v => assert.ok(isFinite(v))); })));
  assert.ok(r.items[1].bounds[0] > it.bounds[2], 'later variants sit further right, so left-to-right order holds');
});

test('the bundled font has every default emoji, as layered vectors', () => {
  const bytes = new Uint8Array(fs.readFileSync(path.join(__dirname, '..', 'fonts', 'Twemoji.Mozilla.ttf')));
  const items = emoji.ramp(bytes, emoji.codePointsOf(engine.DEFAULTS.m_emoji)).items;
  assert.strictEqual(items.length, 5);
  items.forEach((it) => {
    assert.ok(new Set(it.paths.map(p => p.fill)).size > 1, 'more than one colour');
    it.paths.forEach(p => p.subpaths.forEach(s => s.forEach(q => q.forEach(v => assert.ok(isFinite(v))))));
  });
  const w = 32, h = 32, rgba = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) { const v = (i % w) * 8; rgba[i * 4] = rgba[i * 4 + 1] = rgba[i * 4 + 2] = v; rgba[i * 4 + 3] = 255; }
  const g = engine.generate({ w, h, rgba, frame: [0, 320, 320, 0] }, items, { module: 'mosaic', m_src: 'emoji', m_res: 8, m_layout: 'brick', m_cm: 'art', m_order: 'tone' });
  assert.strictEqual(new Set(g.symbols.map(s => s.v)).size, 5, 'every emoji gets used across the tones');
});

test('emoji run through the mosaic as symbols, and as paths when recoloured', { skip: !hasFont }, () => {
  const items = emoji.ramp(new Uint8Array(fs.readFileSync(FONT)), emoji.codePointsOf(engine.DEFAULTS.m_emoji)).items;
  assert.strictEqual(items.length, 5);
  const w = 32, h = 32, rgba = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) { const v = (i % w) * 8; rgba[i * 4] = rgba[i * 4 + 1] = rgba[i * 4 + 2] = v; rgba[i * 4 + 3] = 255; }
  const img = { w, h, rgba, frame: [0, 320, 320, 0] };
  const g = engine.generate(img, items, { module: 'mosaic', m_src: 'emoji', m_res: 8, m_layout: 'brick', m_cm: 'art' });
  assert.ok(g.symbols.length > 0);
  assert.strictEqual(new Set(g.symbols.map(s => s.v)).size, 5, 'every emoji gets used across the tones');
  assert.ok(g.variants.every(u => /^emoji:/.test(u)));
  const ink = engine.generate(img, items, { module: 'mosaic', m_src: 'emoji', m_res: 8, m_layout: 'brick', m_cm: 'ink', m_ink: { hex: '#102040' } });
  assert.ok(ink.paths.length > 0);
  assert.strictEqual(ink.symbols.length, 0);
  assert.ok(svg.variantSvg(items[0]).includes('id="r2vframe"'));
});
