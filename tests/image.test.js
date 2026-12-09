'use strict';
const test = require('node:test');
const assert = require('node:assert');
const image = require('../js/engine/image.js');

function px(list) {
  const a = new Uint8ClampedArray(list.length * 4);
  list.forEach((v, i) => { a[i * 4] = a[i * 4 + 1] = a[i * 4 + 2] = v; a[i * 4 + 3] = 255; });
  return a;
}

test('luminance of known greys', () => {
  const rgba = px([0, 255, 128]);
  const L = image.luminance(rgba, 3, 1);
  assert.ok(Math.abs(L[0] - 0) < 1e-6);
  assert.ok(Math.abs(L[1] - 1) < 1e-6);
  assert.ok(Math.abs(L[2] - 128 / 255) < 1e-6);
});

test('tone identity at contrast 1, brightness 0, gamma 1', () => {
  const L = new Float32Array([0, 0.25, 0.5, 0.75, 1]);
  const D = image.tone(L, { con: 1, bri: 0, black: 0, white: 1, gam: 1, inv: false });
  for (let i = 0; i < L.length; i++) assert.ok(Math.abs(D[i] - (1 - L[i])) < 1e-6);
});

test('tone invert flips darkness', () => {
  const L = new Float32Array([0.2, 0.8]);
  const D = image.tone(L, { con: 1, gam: 1, inv: true });
  assert.ok(Math.abs(D[0] - 0.2) < 1e-6);
  assert.ok(Math.abs(D[1] - 0.8) < 1e-6);
});

test('bilinear sampling at pixel centres', () => {
  const src = new Float32Array([0, 1, 1, 0]);
  assert.ok(Math.abs(image.sampleBilinear(src, 2, 2, 0, 0) - 0) < 1e-6);
  assert.ok(Math.abs(image.sampleBilinear(src, 2, 2, 1, 1) - 0) < 1e-6);
  assert.ok(Math.abs(image.sampleBilinear(src, 2, 2, 0.5, 0.5) - 0.5) < 1e-6);
});

test('box mean via SAT', () => {
  const src = new Float32Array([0, 0, 0, 1, 1, 1, 0, 0, 0]);
  const S = image.sat(src, 3, 3);
  const m = image.sampleBox(S, 3, 3, 1.5, 1.5, 1.5, 1.5);
  assert.ok(Math.abs(m - 3 / 9) < 1e-6);
});

test('blur keeps a constant image constant', () => {
  const src = new Float32Array(25).fill(0.4);
  const out = image.blur(src, 5, 5, 1);
  for (let i = 0; i < out.length; i++) assert.ok(Math.abs(out[i] - 0.4) < 1e-6);
});

test('auto levels finds the black and white points', () => {
  const L = new Float32Array(100);
  for (let i = 0; i < 100; i++) L[i] = 0.1 + 0.8 * (i / 99);
  const r = image.autoLevels(L, null, 0.01, 0.99);
  assert.ok(r.black >= 0.1 && r.black < 0.15);
  assert.ok(r.white > 0.85 && r.white <= 0.9);
});
