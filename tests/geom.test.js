'use strict';
const test = require('node:test');
const assert = require('node:assert');
const geom = require('../js/engine/geom.js');

const K = 0.5522847498;

function circle(r) {
  return [
    [r, 0, r, -K * r, r, K * r],
    [0, r, K * r, r, -K * r, r],
    [-r, 0, -r, K * r, -r, -K * r],
    [0, -r, -K * r, -r, K * r, -r]
  ];
}

test('flattened bezier circle length ~ 2*pi*r', () => {
  const poly = geom.flattenBezier(circle(100), true, 0.01);
  const len = geom.polyLength(poly, false);
  const expected = 2 * Math.PI * 100;
  assert.ok(Math.abs(len - expected) / expected < 0.005, 'len=' + len);
});

test('resample produces equally spaced points', () => {
  const poly = geom.resample([[0, 0], [10, 0], [10, 10]], 11);
  assert.strictEqual(poly.length, 11);
  const step = geom.dist(poly[0], poly[1]);
  for (let i = 2; i < poly.length; i++) {
    assert.ok(Math.abs(geom.dist(poly[i - 1], poly[i]) - step) < 1e-6);
  }
});

test('simplify removes collinear points', () => {
  const poly = [[0, 0], [1, 0], [2, 0], [3, 0], [3, 3]];
  const out = geom.simplify(poly, 0.01);
  assert.deepStrictEqual(out, [[0, 0], [3, 0], [3, 3]]);
});

test('variable outline is closed and non-empty', () => {
  const pts = [];
  for (let i = 0; i <= 20; i++) pts.push([i, 0]);
  const widths = new Array(21).fill(2);
  const paths = geom.variableOutline(pts, widths, { gap: 0.05, cap: 'round', simplify: 0.01 });
  assert.ok(paths.length === 1);
  assert.strictEqual(paths[0].closed, true);
  assert.ok(paths[0].d.length > 4);
});

test('variable outline splits where width is below the gap', () => {
  const pts = [];
  for (let i = 0; i <= 10; i++) pts.push([i, 0]);
  const widths = [2, 2, 2, 0, 0, 0, 2, 2, 2, 2, 2];
  const paths = geom.variableOutline(pts, widths, { gap: 0.05, cap: 'butt' });
  assert.ok(paths.length >= 2);
});

test('catmull-rom converts to bezier handles', () => {
  const out = geom.catmullToBezier([[0, 0], [1, 1], [2, 0]], false);
  assert.strictEqual(out.length, 3);
  assert.strictEqual(out[0].length, 6);
});

test('variableOutlineClosed builds outer+inner rings', () => {
  const pts = [];
  for (let i = 0; i < 32; i++) {
    const a = i / 32 * Math.PI * 2;
    pts.push([Math.cos(a) * 10, Math.sin(a) * 10]);
  }
  const widths = new Array(32).fill(2);
  const out = geom.variableOutlineClosed(pts, widths, { gap: 0.05, simplify: 0.01 });
  assert.strictEqual(out.length, 1);
  assert.strictEqual(out[0].closed, true);
  assert.strictEqual(out[0].subpaths.length, 2);
});

test('variableOutlineClosed falls back to open runs below the gap', () => {
  const pts = [];
  for (let i = 0; i < 32; i++) {
    const a = i / 32 * Math.PI * 2;
    pts.push([Math.cos(a) * 10, Math.sin(a) * 10]);
  }
  const widths = new Array(32).fill(2);
  widths[10] = 0; widths[11] = 0; widths[12] = 0;
  const out = geom.variableOutlineClosed(pts, widths, { gap: 0.05, cap: 'butt' });
  assert.ok(out.length >= 2, 'open runs=' + out.length);
});

test('sampleSpacings averages neighbour distances, one side at the edges', () => {
  const a = [[0, 0], [10, 0], [20, 0]];
  const b = [[0, 5], [10, 5], [20, 5]];
  const c = [[0, 11], [10, 11], [20, 11]];
  const sp = geom.sampleSpacings([a, b, c]);
  assert.strictEqual(sp.length, 3);
  // edge line a: only b side → 5
  assert.ok(Math.abs(sp[0][1] - 5) < 1e-6, String(sp[0][1]));
  // middle: (5+6)/2 = 5.5
  assert.ok(Math.abs(sp[1][1] - 5.5) < 1e-6, String(sp[1][1]));
  // edge line c: only b side → 6
  assert.ok(Math.abs(sp[2][1] - 6) < 1e-6, String(sp[2][1]));
});

test('uneven points do not overshoot, corners stay sharp', () => {
  const out = geom.catmullToBezier([[0, 0], [1, 0], [100, 1], [200, 0]], false);
  assert.ok(out[1][2] >= 0, 'in-handle must not pass the previous point: ' + out[1][2]);
  const corner = geom.catmullToBezier([[0, 0], [10, 0], [10, 10]], false)[1];
  assert.deepStrictEqual(corner, [10, 0, 10, 0, 10, 0]);
});

test('spacing stations are fast and interpolate on long lines', () => {
  const mk = (y) => Array.from({ length: 2000 }, (_, i) => [i, y]);
  const lines = Array.from({ length: 300 }, (_, k) => mk(k * 4));
  const t0 = Date.now();
  const sp = geom.sampleSpacings(lines);
  assert.ok(Date.now() - t0 < 1500, 'too slow');
  assert.ok(Math.abs(sp[5][1000] - 4) < 0.01);
  assert.ok(Math.abs(sp[5][1999] - 4) < 0.01);
});
