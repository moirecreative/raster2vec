'use strict';
const test = require('node:test');
const assert = require('node:assert');
const engine = require('../js/engine/index.js');
const mosaic = require('../js/engine/mosaic.js');
const svg = require('../js/engine/svg.js');

function radial(w, h, colour) {
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = x / w - 0.5, dy = y / h - 0.5, v = Math.min(255, Math.sqrt(dx * dx + dy * dy) * 2 * 255);
    const i = (y * w + x) * 4;
    rgba[i] = colour ? v : v; rgba[i + 1] = colour ? 255 - v : v; rgba[i + 2] = colour ? 120 : v; rgba[i + 3] = 255;
  }
  return { w, h, rgba, frame: [0, h, w, 0] };
}
const box = (p) => {
  const pts = p.subpaths ? p.subpaths.flat() : p.d;
  return [Math.min(...pts.map(q => q[0])), Math.max(...pts.map(q => q[1])), Math.max(...pts.map(q => q[0])), Math.min(...pts.map(q => q[1]))];
};

test('moire draws a second family of lines, turned', () => {
  const one = engine.generate(radial(200, 200), null, { module: 'lines', l_res: 10, l_preset: 'straight', l_sm: 0 });
  const two = engine.generate(radial(200, 200), null, { module: 'lines', l_res: 10, l_preset: 'straight', l_sm: 0, l_moire: true, l_moireAngle: 5 });
  assert.ok(two.paths.length >= one.paths.length * 1.5, one.paths.length + ' vs ' + two.paths.length);
  const groups = new Set(two.paths.map(p => p.group));
  assert.ok(groups.size > new Set(one.paths.map(p => p.group)).size, 'each line keeps its own group');
  two.paths.forEach(p => { const b = box(p); assert.ok(b[0] > -6 && b[2] < 206 && b[3] > -6 && b[1] < 206, 'stays inside the image: ' + b); });
});

test('cross-hatching appears only in the darks', () => {
  const g = engine.generate(radial(200, 200), null, { module: 'lines', l_res: 12, l_preset: 'straight', l_hatch: true, l_hatchThr: 0.6, l_sm: 0, l_gap: 0.05, autoLv: false });
  const base = engine.generate(radial(200, 200), null, { module: 'lines', l_res: 12, l_preset: 'straight', l_sm: 0, autoLv: false });
  const extra = g.paths.length - base.paths.length;
  assert.ok(extra > 0, 'hatch lines exist');
  const hatch = g.paths.slice(base.paths.length);
  hatch.forEach(p => { const b = box(p); const cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2; assert.ok(Math.hypot(cx - 100, cy - 100) < 80, 'dark centre only, got ' + cx + ',' + cy); });
});

test('flow lines follow the image: around a round shape they curve', () => {
  const g = engine.generate(radial(200, 200), null, { module: 'lines', l_res: 20, l_preset: 'flow', l_sm: 0 });
  assert.ok(g.paths.length > 8, 'lines: ' + g.paths.length);
  const tall = g.paths.filter(p => { const b = box(p); return b[1] - b[3] > 30 && b[2] - b[0] > 30; });
  assert.ok(tall.length > 2, 'some lines bend in both directions');
});

test('flow lines keep their distance', () => {
  const engineLines = require('../js/engine/flowLines.js');
  const ctx = engine.prep(radial(200, 200), engine.normalise({ module: 'lines' }));
  const r = engineLines.generate(ctx, [0, 200, 200, 0], { l_res: 20 });
  assert.ok(r.lines.length > 8);
  const pts = [];
  r.lines.forEach((l, k) => l.pts.forEach((q, i) => { if (i % 3 === 0) pts.push([q[0], q[1], k]); }));
  let closest = 1e9;
  for (let i = 0; i < pts.length; i += 7) for (let j = 0; j < pts.length; j += 3) {
    if (pts[i][2] !== pts[j][2]) closest = Math.min(closest, Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]));
  }
  assert.ok(closest > r.spacing * 0.45, 'closest ' + closest + ' spacing ' + r.spacing);
});

test('CMYK halftone makes four exact, multiplying inks', () => {
  const g = engine.generate(radial(120, 120, true), null, { module: 'spots', s_res: 20, s_shape: 'circle', s_cm: 'cmyk', s_merge: true, docColor: 'CMYK' });
  const list = svg.inkList(g.inks);
  assert.strictEqual(list.length, 4);
  list.forEach(i => { assert.ok(i.cmyk && i.multiply); });
  assert.strictEqual(new Set(g.paths.map(p => p.fill)).size, g.paths.length, 'one merged path per ink');
  assert.ok(g.paths.length >= 3, 'a coloured image uses several inks: ' + g.paths.length);
});

test('stipple keeps one dot size and places fewer dots where the image is light', () => {
  const g = engine.generate(radial(200, 200), null, { module: 'spots', s_res: 30, s_shape: 'circle', s_cm: 'ink', s_merge: false, s_place: 'random', s_min: 0, autoLv: false });
  const sizes = new Set(g.paths.map(p => { const b = box(p); return Math.round((b[2] - b[0]) * 100); }));
  assert.ok(sizes.size <= 2, 'sizes ' + [...sizes]);
  const centre = g.paths.filter(p => { const b = box(p); return Math.hypot((b[0] + b[2]) / 2 - 100, (b[1] + b[3]) / 2 - 100) < 40; }).length;
  const area = Math.PI * 40 * 40, rest = g.paths.length - centre;
  assert.ok(centre / area > rest / (200 * 200 - area) * 1.5, 'denser in the dark centre');
  const again = engine.generate(radial(200, 200), null, { module: 'spots', s_res: 30, s_shape: 'circle', s_cm: 'ink', s_merge: false, s_place: 'random', s_min: 0, autoLv: false });
  assert.deepStrictEqual(box(again.paths[3]), box(g.paths[3]), 'same seed, same dots');
});

test('moire spots draw two screens', () => {
  const one = engine.generate(radial(100, 100), null, { module: 'spots', s_res: 12, s_shape: 'circle', s_cm: 'ink', s_merge: false, s_min: 0 });
  const two = engine.generate(radial(100, 100), null, { module: 'spots', s_res: 12, s_shape: 'circle', s_cm: 'ink', s_merge: false, s_min: 0, s_moire: true });
  assert.ok(two.paths.length > one.paths.length * 1.6);
});

function square(i, size, fill) {
  const x = i * 100, c = (a, b) => [a, b, a, b, a, b];
  return { uuid: 'v' + i, z: i, bounds: [x, size, x + size, 0], fillHint: fill,
    paths: [{ closed: true, fill, stroke: null, sw: 0, pts: [c(x, 0), c(x + size, 0), c(x + size, size), c(x, size)] }] };
}

test('automatic ramp order sorts by real ink, not by position', () => {
  const items = [square(0, 20, '#000000'), square(1, 20, '#ffffff'), square(2, 20, '#808080'), square(3, 4, '#000000')];
  const order = mosaic.orderVariants(items, { m_order: 'tone' }).list.map(v => v.uuid);
  assert.deepStrictEqual(order, ['v1', 'v3', 'v2', 'v0']);
});

test('automatic order sees holes in compound art', () => {
  const c = (a, b) => [a, b, a, b, a, b];
  const solid = square(0, 20, '#000000');
  const ring = { uuid: 'r', z: 1, bounds: [100, 20, 120, 0], paths: [{ compound: true, fill: '#000000', subpaths: [
    [c(100, 0), c(120, 0), c(120, 20), c(100, 20)], [c(102, 2), c(118, 2), c(118, 18), c(102, 18)]] }] };
  assert.deepStrictEqual(mosaic.orderVariants([solid, ring], { m_order: 'tone' }).list.map(v => v.uuid), ['r', 'v0']);
});

test('pictures cannot be measured, so they keep their position order', () => {
  const pic = (i) => ({ uuid: 'p' + i, z: i, bounds: [i * 100, 20, i * 100 + 20, 0], paths: [] });
  assert.deepStrictEqual(mosaic.orderVariants([pic(1), pic(0)], { m_order: 'tone' }).list.map(v => v.uuid), ['p0', 'p1']);
});

test('built-in mosaic cells can be square or round', () => {
  const g = engine.generate(radial(100, 100), null, { module: 'mosaic', m_res: 10, m_cm: 'ink', m_shape: 'square', m_layout: 'square' });
  assert.ok(g.paths.length > 0 && g.paths[0].d.length === 4);
  const r = engine.generate(radial(100, 100), null, { module: 'mosaic', m_res: 10, m_cm: 'ink', m_shape: 'circle', m_layout: 'square' });
  assert.ok(r.paths[0].d[0][3] !== r.paths[0].d[0][1], 'circle has curve handles');
});

test('built-in mosaic cells in an ink show tone through their size', () => {
  const g = engine.generate(radial(100, 100), null, { module: 'mosaic', m_res: 12, m_cm: 'ink', m_shape: 'square', m_layout: 'square' });
  const widths = g.paths.map((p) => {
    const xs = p.d.map((a) => a[0]);
    return Math.round((Math.max(...xs) - Math.min(...xs)) * 1000) / 1000;
  });
  assert.ok(new Set(widths).size >= 3, 'several sizes: ' + [...new Set(widths)].join(', '));
  const c = engine.generate(radial(100, 100), null, { module: 'mosaic', m_res: 12, m_cm: 'image', m_shape: 'square', m_layout: 'square' });
  const full = c.paths.map((p) => { const xs = p.d.map((a) => a[0]); return Math.round((Math.max(...xs) - Math.min(...xs)) * 1000) / 1000; });
  assert.strictEqual(new Set(full).size, 1, 'colour cells stay one size');
});

test('saved shapes with plain point lists export for symbols', () => {
  const c = (a, b) => [a, b, a, b, a, b];
  const s = svg.variantSvg({ bounds: [0, 10, 10, 0], paths: [{ closed: true, fill: '#112233', pts: [c(0, 0), c(10, 0), c(10, 10)] }] });
  assert.ok(s.includes('#112233') && /<path d="M 0 10/.test(s));
});

test('flower of life: petals answer to the image one by one', () => {
  const w = 200, h = 200, rgba = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, v = x < 100 ? 255 : 0;
    rgba[i] = rgba[i + 1] = rgba[i + 2] = v; rgba[i + 3] = 255;
  }
  const g = engine.generate({ w, h, rgba, frame: [0, h, w, 0] }, null, { module: 'lines', l_preset: 'petals', l_res: 6, inv: true, l_ink: { hex: '#e6db9c' }, l_ink2: { hex: '#ffffff' }, bg: true, bgInk: { hex: '#46090b' }, autoLv: false });
  assert.ok(g.paths.length > 50);
  g.paths.forEach(p => { assert.strictEqual(p.d.length, 4); assert.strictEqual(p.fill, null); assert.strictEqual(p.join, 'miter'); });
  const midX = p => (p.d[0][0] + p.d[2][0]) / 2;
  const bright = g.paths.filter(p => midX(p) < 70 && p.stroke === '#e6db9c');
  const dark = g.paths.filter(p => midX(p) > 130 && midX(p) < 200);
  assert.ok(bright.length > 5, 'bright side has full-colour petals');
  assert.ok(Math.min(...bright.map(p => p.sw)) > Math.max(...dark.map(p => p.sw)) * 3, 'bright is thick, dark is thin');
  dark.forEach(p => { assert.notStrictEqual(p.stroke, '#e6db9c'); });
});

test('flower of life: neighbouring hexagons share their edges', () => {
  const g = engine.generate(radial(200, 200), null, { module: 'lines', l_preset: 'petals', l_res: 6, l_th: 3 });
  const keys = g.paths.map(p => { const a = p.d[0], b = p.d[2]; const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; return Math.round(m[0] * 4) + '_' + Math.round(m[1] * 4); });
  assert.strictEqual(new Set(keys).size, keys.length, 'no petal is drawn twice');
});

test('stroked petals keep sharp corners in the SVG', () => {
  const g = engine.generate(radial(100, 100), null, { module: 'lines', l_preset: 'petals', l_res: 4 });
  const s = svg.build(g);
  assert.ok(s.includes('stroke-linejoin="miter"'));
});

/* Size and Spacing, the same on every design that repeats a shape. */
const solid = () => {
  const w = 300, h = 300, rgba = new Uint8ClampedArray(w * h * 4).fill(0);
  for (let i = 3; i < rgba.length; i += 4) rgba[i] = 255;
  return { w, h, rgba, frame: [0, h, w, 0] };
};
const widthOf = (geo) => {
  const xs = geo.paths[0].d.map((p) => p[0]);
  return Math.max(...xs) - Math.min(...xs);
};
function sizeAndSpacing(name, base, sizeKey, spaceKey) {
  test(name + ': Size scales the shapes, Spacing only moves them apart', () => {
    const one = engine.generate(solid(), null, base);
    const big = engine.generate(solid(), null, Object.assign({}, base, { [sizeKey]: 200 }));
    const far = engine.generate(solid(), null, Object.assign({}, base, { [spaceKey]: 200 }));
    assert.ok(Math.abs(widthOf(big) / widthOf(one) - 2) < 0.01, 'twice the size');
    assert.ok(big.paths.length < one.paths.length * 0.5, 'and fewer of them');
    assert.ok(Math.abs(widthOf(far) - widthOf(one)) < 0.01, 'spacing leaves each shape its size');
    assert.ok(far.paths.length < one.paths.length * 0.5, 'fewer fit when further apart');
  });
}
sizeAndSpacing('flower of life', { module: 'lines', l_preset: 'petals', l_res: 10, autoLv: false }, 'l_size', 'l_space');
sizeAndSpacing('mosaic', { module: 'mosaic', m_res: 10, m_layout: 'square', m_shape: 'square', m_cm: 'image', autoLv: false }, 'm_size', 'm_space');
sizeAndSpacing('spots', { module: 'spots', s_shape: 'square', s_res: 10, s_layout: 'square', s_cm: 'ink', s_merge: false, autoLv: false }, 's_size', 's_space');

test('across counts what fits once Size and Spacing apply', () => {
  assert.strictEqual(engine.across({ m_res: 40, m_size: 200, m_space: 100 }, 'mosaic'), 20);
  assert.strictEqual(engine.across({ s_res: 40, s_size: 100, s_space: 200 }, 'spots'), 20);
  assert.strictEqual(engine.across({ l_res: 14, l_size: 50, l_space: 100, l_preset: 'petals' }, 'lines'), 28);
  assert.strictEqual(engine.across({ l_res: 14, l_size: 50, l_preset: 'waves' }, 'lines'), 14);
});
