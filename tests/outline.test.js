'use strict';
const test = require('node:test');
const assert = require('node:assert');
const engine = require('../js/engine/index.js');
const svg = require('../js/engine/svg.js');

/* A picture drawn by a function. paint(x, y) says whether a pixel is part of the shape. */
function picture(w, h, paint, opaque) {
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4, on = paint(x, y);
      const v = opaque ? (on ? 0 : 255) : 0;
      rgba[i] = rgba[i + 1] = rgba[i + 2] = v;
      rgba[i + 3] = opaque ? 255 : (on ? 255 : 0);
    }
  }
  return { w, h, rgba, frame: [0, h, w, 0] };
}

function run(img, extra) {
  return engine.generate(img, [], Object.assign({ module: 'lines', l_preset: 'outline', l_ink: { hex: '#000000' } }, extra));
}

/* Flatten a result to a fill test: nonzero winding, the same rule the SVG uses. */
function rings(path) {
  return path.subpaths.map((sub) => {
    const pts = [];
    for (let i = 0; i < sub.length; i++) {
      const a = sub[i], b = sub[(i + 1) % sub.length];
      for (let t = 0; t < 8; t++) {
        const u = t / 8, v = 1 - u;
        pts.push([
          v * v * v * a[0] + 3 * v * v * u * a[4] + 3 * v * u * u * b[2] + u * u * u * b[0],
          v * v * v * a[1] + 3 * v * v * u * a[5] + 3 * v * u * u * b[3] + u * u * u * b[1]
        ]);
      }
    }
    return pts;
  });
}

function inked(geometry, x, y) {
  let wind = 0;
  geometry.paths.forEach((p) => rings(p).forEach((pts) => {
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      if ((a[1] <= y) !== (b[1] <= y)) {
        const cross = a[0] + (y - a[1]) / (b[1] - a[1]) * (b[0] - a[0]);
        if (cross > x) wind += b[1] > a[1] ? 1 : -1;
      }
    }
  }));
  return wind !== 0;
}

/* How many separate runs of ink a horizontal line crosses. */
function runsAcross(geometry, y, from, to) {
  let count = 0, was = false;
  for (let x = from; x <= to; x += 0.25) {
    const on = inked(geometry, x, y);
    if (on && !was) count++;
    was = on;
  }
  return count;
}

// a tall stem, 80 wide, with flat ends, in the middle of the frame
const stem = (x, y) => x >= 160 && x < 240 && y >= 40 && y < 560;

test('a stroke gets the asked-for number of lines across it, in any count', () => {
  [4, 6, 7, 8].forEach((n) => {
    const g = run(picture(400, 600, stem), { l_outLines: n });
    assert.strictEqual(runsAcross(g, 300, 150, 250), n, n + ' lines');
  });
});

/* Widths of the ink and gap runs across a horizontal line. */
function widthsAcross(geometry, y, from, to) {
  const ink = [], gaps = [];
  let was = false, start = from, seen = false;
  for (let x = from; x <= to; x += 0.1) {
    const on = inked(geometry, x, y);
    if (on !== was) {
      if (seen) (was ? ink : gaps).push(x - start);
      start = x; was = on; seen = true;
    }
  }
  return { ink, gaps };
}

test('no gap or line across a stroke is wider than the rest: nothing looks missing', () => {
  // different stroke widths in one picture, as in real letters, each checked in odd and even counts
  const bars = [[40, 70], [140, 90], [260, 110]];
  const shape = (x, y) => y >= 40 && y < 560 && bars.some(([l, wide]) => x >= l && x < l + wide);
  [6, 7, 8].forEach((n) => {
    const g = run(picture(420, 600, shape), { l_outLines: n, l_outWeight: 56 });
    bars.forEach(([l, wide]) => {
      const { ink, gaps } = widthsAcross(g, 300, l - 8, l + wide + 8);
      assert.strictEqual(ink.length, n, n + ' lines in a stroke ' + wide + ' wide, got ' + ink.length);
      const top = (a) => Math.max(...a), mid = (a) => [...a].sort((p, q) => p - q)[a.length >> 1];
      assert.ok(top(gaps) < mid(gaps) * 1.3, 'gaps ' + gaps.map((v) => v.toFixed(1)).join(' '));
      assert.ok(top(ink) < mid(ink) * 1.3, 'lines ' + ink.map((v) => v.toFixed(1)).join(' '));
    });
  });
});

test('lines run straight off flat stroke ends instead of wrapping around them', () => {
  const g = run(picture(400, 600, stem));
  // right by the top end, there are as many separate lines as mid-stem: nothing closes across
  const y = 600 - 42;
  assert.strictEqual(runsAcross(g, y, 150, 250), 7);
  assert.ok(g.flatEnds === 2, 'both ends are found, got ' + g.flatEnds);
  // and with the option off, the end is treated as outline and the lines close there
  const shut = run(picture(400, 600, stem), { l_outOpen: false });
  assert.ok(runsAcross(shut, y, 150, 250) < 7);
});

test('a letter does not bend towards a neighbour above it', () => {
  // an i: a stem with its dot a small gap above
  const i = (x, y) => stem(x, y) || (Math.hypot(x - 200, y - 18) < 16);
  const shifted = (x, y) => i(x, y + 20);
  const g = run(picture(400, 620, shifted));
  assert.strictEqual(g.paths.length, 2, 'stem and dot are separate objects');
  assert.strictEqual(runsAcross(g, 620 - 26, 150, 250), 7, 'still open right by the dot');
});

/* Side of the largest square of all-ink or all-gap inside a box. */
function largestSquare(geometry, x0, y0, x1, y1, want) {
  let best = 0, prev = [];
  for (let y = y0; y <= y1; y++) {
    const row = [];
    for (let x = x0; x <= x1; x++) {
      const i = x - x0;
      const v = inked(geometry, x, y) === want ? 1 + Math.min(row[i - 1] || 0, prev[i] || 0, prev[i - 1] || 0) : 0;
      row[i] = v;
      if (v > best) best = v;
    }
    prev = row;
  }
  return best;
}

test('a wide junction is filled with lines: no solid block and no empty hole', () => {
  // two bars crossing: the middle is far wider than either bar
  const cross = (x, y) => (x >= 160 && x < 240 && y >= 40 && y < 560) || (y >= 260 && y < 340 && x >= 40 && x < 360);
  [7, 8].forEach((n) => {
    const g = run(picture(400, 600, cross), { l_outLines: n });
    const pitch = 80 / (n - 1 + 0.56);
    // inside the crossing, as seen from y-up document coordinates
    const empty = largestSquare(g, 165, 265, 235, 335, false), solid = largestSquare(g, 165, 265, 235, 335, true);
    assert.ok(empty < pitch * 1.4, n + ' lines: an empty area ' + empty + ' across, pitch ' + pitch.toFixed(1));
    // where two centre lines cross, the crossing itself is a little heavier than one line
    assert.ok(solid < pitch * 2.2, n + ' lines: a solid area ' + solid + ' across, pitch ' + pitch.toFixed(1));
  });
});

test('the outermost line follows the shape exactly, with no gap at the edge', () => {
  const circle = (x, y) => Math.hypot(x - 200, y - 200) < 160;
  const g = run(picture(400, 400, circle));
  for (let a = 0; a < 360; a += 15) {
    const r = 158, x = 200 + Math.cos(a * Math.PI / 180) * r, y = 200 + Math.sin(a * Math.PI / 180) * r;
    assert.ok(inked(g, x, 400 - y), 'ink just inside the edge at ' + a + '°');
    const out = 164, xo = 200 + Math.cos(a * Math.PI / 180) * out, yo = 200 + Math.sin(a * Math.PI / 180) * out;
    assert.ok(!inked(g, xo, 400 - yo), 'no ink outside the edge at ' + a + '°');
  }
});

test('the same shape gives the same stripes on transparency and as black on white', () => {
  const a = run(picture(400, 600, stem, false)), b = run(picture(400, 600, stem, true));
  assert.strictEqual(runsAcross(a, 300, 150, 250), runsAcross(b, 300, 150, 250));
  assert.strictEqual(a.paths.length, b.paths.length);
});

test('every separate shape is its own compound path, as smooth curves that export', () => {
  const two = (x, y) => (x >= 40 && x < 120 && y >= 40 && y < 460) || (x >= 240 && x < 320 && y >= 40 && y < 460);
  const g = run(picture(400, 500, two));
  assert.strictEqual(g.paths.length, 2);
  g.paths.forEach((p) => {
    assert.ok(p.subpaths.length >= 7);
    p.subpaths.forEach((sub) => sub.forEach((q) => {
      assert.strictEqual(q.length, 6);
      q.forEach((v) => assert.ok(Number.isFinite(v)));
    }));
  });
  const out = svg.build(g);
  assert.ok(out.includes('C '), 'curves, not straight segments');
  assert.ok(!/NaN|Infinity/.test(out));
  assert.ok(g.stats.anchors < 3000, 'a light result: ' + g.stats.anchors + ' anchors');
});

test('a picture with no solid shape says so rather than failing', () => {
  const g = run(picture(100, 100, () => false, true));
  assert.strictEqual(g.paths.length, 0);
  assert.ok(g.warnings.length === 1 && /No solid shape/.test(g.warnings[0]));
});
