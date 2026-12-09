'use strict';
const test = require('node:test');
const assert = require('node:assert');
const lattice = require('../js/engine/lattice.js');

test('square lattice covers a 100x100 frame with 10pt pitch', () => {
  const pts = lattice.lattice([0, 100, 100, 0], { pitchX: 10, pitchY: 10, layout: 'square' });
  assert.strictEqual(pts.length, 100);
  const xs = new Set(pts.map(p => Math.round(p.x * 1000) / 1000));
  assert.strictEqual(xs.size, 10);
});

test('alternating lattice keeps the same point count (edge rows may differ)', () => {
  const pts = lattice.lattice([0, 100, 100, 0], { pitchX: 10, pitchY: 10, layout: 'alternating' });
  assert.ok(pts.length >= 90 && pts.length <= 110, 'count=' + pts.length);
});

test('hex lattice is vertically compressed and shifted', () => {
  const sq = lattice.lattice([0, 100, 100, 0], { pitchX: 10, pitchY: 10, layout: 'square' });
  const hex = lattice.lattice([0, 100, 100, 0], { pitchX: 10, pitchY: 10 * Math.sqrt(3) / 2, layout: 'hex' });
  assert.ok(hex.length > sq.length);
  const rows = new Set(hex.map(p => p.row));
  assert.ok(rows.size > 10);
});

test('offsets move the lattice phase', () => {
  const a = lattice.lattice([0, 100, 100, 0], { pitchX: 10, pitchY: 10, layout: 'square' });
  const b = lattice.lattice([0, 100, 100, 0], { pitchX: 10, pitchY: 10, layout: 'square', offX: 0.5 });
  const aHasEdge = a.some(p => Math.abs(p.x) < 1e-6);
  const bHasEdge = b.some(p => Math.abs(p.x) < 1e-6);
  assert.strictEqual(aHasEdge, false);
  assert.strictEqual(bHasEdge, true);
});

test('rotated lattice keeps centres inside the frame', () => {
  const pts = lattice.lattice([0, 100, 100, 0], { pitchX: 10, pitchY: 10, layout: 'square', angle: 30 });
  for (const p of pts) {
    assert.ok(p.x >= -1e-6 && p.x <= 100 + 1e-6);
    assert.ok(p.y >= -1e-6 && p.y <= 100 + 1e-6);
  }
});
