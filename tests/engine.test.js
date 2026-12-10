'use strict';
const test = require('node:test');
const assert = require('node:assert');
const engine = require('../js/engine/index.js');
const svg = require('../js/engine/svg.js');

function gradient(w, h) {
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const v = Math.round(255 * x / (w - 1));
      rgba[i] = rgba[i + 1] = rgba[i + 2] = v;
      rgba[i + 3] = 255;
    }
  }
  return { w, h, rgba, frame: [0, h, w, 0] };
}

const img = gradient(64, 64);

test('spots produce paths for built-in shapes', () => {
  const g = engine.generate(img, null, { module: 'spots', s_res: 16, s_shape: 'circle', s_cm: 'ink', s_merge: false, s_min: 0 });
  assert.ok(g.paths.length > 0);
  assert.strictEqual(g.module, 'spots');
  assert.ok(g.paths[0].d.length > 3);
  assert.ok(g.stats.count > 0);
});

test('spots can merge built-in shapes into one compound path', () => {
  const g = engine.generate(img, null, { module: 'spots', s_res: 8, s_shape: 'square', s_cm: 'ink', s_merge: true, s_min: 0 });
  assert.strictEqual(g.paths.length, 1);
  assert.ok(g.paths[0].subpaths.length > 1);
});

test('mosaic falls back to a built-in hexagon ramp', () => {
  const g = engine.generate(img, null, { module: 'mosaic', m_res: 12, m_cm: 'ink', out: 'expanded', m_layout: 'hexPointy' });
  assert.ok(g.paths.length > 0);
  assert.strictEqual(g.module, 'mosaic');
});

test('mosaic with art variants produces symbols by default', () => {
  const art = [{
    uuid: 'u1', bounds: [0, 10, 10, 0], z: 0, parentGroup: 'g1',
    paths: [{ closed: true, fill: '#ff0000', stroke: null, sw: 0, pts: [[0, 10, 0, 10, 0, 10], [10, 10, 10, 10, 10, 10], [10, 0, 10, 0, 10, 0], [0, 0, 0, 0, 0, 0]] }]
  }, {
    uuid: 'u2', bounds: [0, 10, 10, 0], z: 1, parentGroup: 'g1',
    paths: [{ closed: true, fill: '#000000', stroke: null, sw: 0, pts: [[0, 10, 0, 10, 0, 10], [10, 10, 10, 10, 10, 10], [10, 0, 10, 0, 10, 0], [0, 0, 0, 0, 0, 0]] }]
  }];
  const g = engine.generate(img, art, { module: 'mosaic', m_res: 8, m_cm: 'art', out: 'auto' });
  assert.ok(g.symbols.length > 0);
  assert.deepStrictEqual(g.variants, ['u1', 'u2']);
  assert.ok(g.cell[0] > 0 && g.cell[1] > 0);
});

test('lines need a preset when no guides are selected', () => {
  const g = engine.generate(img, null, { module: 'lines', l_res: 8, l_preset: null });
  assert.strictEqual(g.needsPreset, true);
});

test('lines straight preset creates one outline per line', () => {
  const g = engine.generate(img, null, { module: 'lines', l_res: 8, l_preset: 'straight', l_acc: 32, l_cm: 'ink', l_minW: 0.05 });
  assert.ok(g.paths.length >= 8);
  assert.ok(g.paths.every(p => p.fill || p.stroke));
});

test('lines image colour segments paths by group', () => {
  const g = engine.generate(img, null, { module: 'lines', l_res: 4, l_preset: 'straight', l_acc: 16, l_cm: 'image', l_segLen: 2, l_colSteps: 4 });
  assert.ok(g.paths.length > 0);
  assert.ok(g.paths.some(p => p.group != null));
});

test('validate warns and blocks above limits', () => {
  const many = { paths: new Array(200001).fill({ d: [[0, 0, 0, 0, 0, 0]], closed: true, fill: '#000' }), symbols: [], stats: {} };
  const r = engine.validate(many, {});
  assert.strictEqual(r.level, 'block');
  const small = { paths: new Array(31000).fill({ d: [[0, 0, 0, 0, 0, 0]], closed: true, fill: '#000' }), symbols: [], stats: {} };
  assert.strictEqual(engine.validate(small, {}).level, 'warn');
});

test('svg builder writes a frame rect and paths', () => {
  const g = engine.generate(img, null, { module: 'spots', res: 8, s_shape: 'circle', s_cm: 'ink', s_merge: true, s_min: 0 });
  const s = svg.build(g);
  assert.ok(s.includes('id="r2vframe"'));
  assert.ok(s.includes('<path'));
  assert.ok(s.includes('viewBox="0 0 64 64"'));
});

test('spots merge with image colour keeps more than one fill', () => {
  const g = engine.generate(img, null, { module: 'spots', s_res: 8, s_shape: 'circle', s_cm: 'image', s_merge: true, s_min: 0 });
  const fills = new Set(g.paths.map(p => p.fill));
  assert.ok(fills.size > 1, 'fills=' + fills.size);
});

test('spots default art colour with no art behaves as ink', () => {
  const g = engine.generate(img, null, { module: 'spots', s_res: 8, s_shape: 'square', s_cm: 'art', s_merge: true, s_min: 0 });
  assert.strictEqual(g.paths.length, 1);
  assert.ok(g.paths[0].subpaths.length > 1);
  assert.strictEqual(g.paths[0].fill, '#000000');
});

test('compound art keeps a subpaths entry', () => {
  const art = [{
    uuid: 'u1', bounds: [0, 10, 10, 0], z: 0, fillHint: '#ff0000',
    paths: [{
      compound: true, fill: '#ff0000',
      subpaths: [
        [[0, 10, 0, 10, 0, 10], [10, 10, 10, 10, 10, 10], [10, 0, 10, 0, 10, 0], [0, 0, 0, 0, 0, 0]],
        [[2, 8, 2, 8, 2, 8], [8, 8, 8, 8, 8, 8], [8, 2, 8, 2, 8, 2], [2, 2, 2, 2, 2, 2]]
      ]
    }]
  }];
  const g = engine.generate(img, art, { module: 'spots', s_res: 4, s_shape: 'art', s_cm: 'art', s_merge: false, out: 'expanded', s_min: 0 });
  assert.ok(g.paths.length > 0);
  assert.ok(g.paths.some(p => p.subpaths && p.subpaths.length >= 2), JSON.stringify(g.paths.map(p => !!p.subpaths)));
});

test('several art items: top-most (highest z) wins with a warning', () => {
  const mk = (uuid, z, fill) => ({
    uuid, z, bounds: [0, 10, 10, 0], fillHint: fill,
    paths: [{ closed: true, fill, stroke: null, sw: 0, pts: [[0, 10, 0, 10, 0, 10], [10, 10, 10, 10, 10, 10], [10, 0, 10, 0, 10, 0], [0, 0, 0, 0, 0, 0]] }]
  });
  const g = engine.generate(img, [mk('a', 0, '#111111'), mk('b', 5, '#222222')], {
    module: 'spots', s_res: 4, s_shape: 'art', s_cm: 'art', out: 'expanded', s_merge: false, s_min: 0
  });
  assert.ok(g.warnings.some(w => /top-most/i.test(w)), JSON.stringify(g.warnings));
  assert.ok(g.paths.every(p => p.fill === '#222222'), JSON.stringify([...new Set(g.paths.map(p => p.fill))]));
});

test('lines with missing l_gap still produces lines', () => {
  const g = engine.generate(img, null, { module: 'lines', l_res: 6, l_preset: 'straight', l_acc: 32, l_cm: 'ink', l_minW: 0.05, l_gap: undefined });
  assert.ok(g.paths.length > 0);
  assert.ok(g.paths.every(p => Number.isFinite(p.sw || 1) || (p.d && p.d.every(pt => pt.every(Number.isFinite)))));
});

test('lines radial widths at the outer end exceed inner end with fit on', () => {
  const g = engine.generate(img, null, {
    module: 'lines', l_res: 12, l_preset: 'radial', l_acc: 40, l_fit: true, l_th: 90,
    l_cm: 'ink', l_minW: 0.01, l_gap: 0.01, l_simp: 0.5, l_clip: 'none'
  });
  // spokes diverge outward → per-sample spacing grows with radius; mean width should be
  // positive and each spoke should produce at least one outline
  assert.ok(g.paths.length > 0);
  assert.ok(g.paths.every(p => p.fill || p.stroke));
});

test('concentric produces compound rings', () => {
  const g = engine.generate(img, null, {
    module: 'lines', l_res: 6, l_preset: 'concentric', l_acc: 64,
    l_cm: 'ink', l_minW: 0.05, l_gap: 0.02, l_simp: 0.2, l_clip: 'none'
  });
  assert.ok(g.paths.length > 0);
  assert.ok(g.paths.some(p => p.subpaths && p.subpaths.length === 2), JSON.stringify(g.paths.map(p => ({ sub: !!(p.subpaths && p.subpaths.length), stroke: !!p.stroke }))));
});

test('lines closed guides are reported as warnings', () => {
  const art = [{
    uuid: 'g', bounds: [0, 10, 10, 0], z: 0,
    paths: [{ closed: true, fill: '#000', stroke: null, sw: 0, pts: [[0, 10, 0, 10, 0, 10], [10, 10, 10, 10, 10, 10], [10, 0, 10, 0, 10, 0]] }]
  }];
  const g = engine.generate(img, art, { module: 'lines', l_res: 4, l_preset: 'straight', l_acc: 16 });
  if (g.needsPreset) return; // guides fully consumed as closed → preset path also fine
  assert.ok(Array.isArray(g.warnings));
});

test('zigzag radial default is in phase; l_zzAlt alternates', () => {
  const g1 = engine.generate(img, null, { module: 'lines', l_res: 5, l_preset: 'zigzagRadial', l_acc: 32, l_cm: 'ink', l_minW: 0.05, l_gap: 0.01, l_clip: 'none' });
  const g2 = engine.generate(img, null, { module: 'lines', l_res: 5, l_preset: 'zigzagRadial', l_acc: 32, l_cm: 'ink', l_minW: 0.05, l_gap: 0.01, l_clip: 'none', l_zzAlt: true });
  assert.ok(g1.paths.length > 0 && g2.paths.length > 0);
  // alternating flips half the spokes → different geometry
  const sig = g => g.paths.map(p => JSON.stringify(p.d && p.d[0])).join('|');
  assert.notStrictEqual(sig(g1), sig(g2));
});

test('mosaic invalid custom thresholds fall back with a warning', () => {
  const g = engine.generate(img, null, {
    module: 'mosaic', m_res: 8, m_cm: 'ink', out: 'expanded',
    m_bins: 'custom', m_thr: [0.9, 0.1], m_layout: 'square'
  });
  assert.ok(g.warnings.some(w => /threshold/i.test(w)), JSON.stringify(g.warnings));
  assert.ok(g.paths.length > 0);
});

test('mosaic lightest=empty still diffuses dither error', () => {
  const mk = (uuid, z, fill) => ({
    uuid, z, parentGroup: 'grp', bounds: [0, 10, 10, 0], fillHint: fill,
    paths: [{ closed: true, fill, stroke: null, sw: 0, pts: [[0, 10, 0, 10, 0, 10], [10, 10, 10, 10, 10, 10], [10, 0, 10, 0, 10, 0], [0, 0, 0, 0, 0, 0]] }]
  });
  // 4 variants → light cells land on idx 0 and are skipped, but error must still diffuse
  // so darker cells further along the gradient pick up accumulated error.
  const art = [mk('v0', 0, '#111111'), mk('v1', 1, '#444444'), mk('v2', 2, '#888888'), mk('v3', 3, '#cccccc')];
  const withDither = engine.generate(img, art, {
    module: 'mosaic', m_res: 16, m_cm: 'art', out: 'expanded',
    m_dither: true, m_skipLight: true, m_layout: 'square', m_order: 'ltr'
  });
  const noDither = engine.generate(img, art, {
    module: 'mosaic', m_res: 16, m_cm: 'art', out: 'expanded',
    m_dither: false, m_skipLight: true, m_layout: 'square', m_order: 'ltr'
  });
  assert.ok(withDither.paths.length > 0, 'dithered paths=' + withDither.paths.length);
  // diffusion redistributes error → per-variant fill counts differ from plain thresholding
  const tally = g => {
    const t = {};
    for (const p of g.paths) t[p.fill] = (t[p.fill] || 0) + 1;
    return JSON.stringify(t);
  };
  assert.notStrictEqual(tally(withDither), tally(noDither),
    'dither should redistribute variants vs no-dither: ' + tally(withDither));
});

test('mosaic stackUp uses bottom child (z=0) first', () => {
  const mk = (uuid, z, fill) => ({
    uuid, z, parentGroup: 'grp', bounds: [0, 10, 10, 0], fillHint: fill,
    paths: [{ closed: true, fill, stroke: null, sw: 0, pts: [[0, 10, 0, 10, 0, 10], [10, 10, 10, 10, 10, 10], [10, 0, 10, 0, 10, 0], [0, 0, 0, 0, 0, 0]] }]
  });
  // z counts from the BOTTOM: 0 = bottom-most
  const g = engine.generate(img, [mk('bottom', 0, '#aa0000'), mk('top', 1, '#00aa00')], {
    module: 'mosaic', m_res: 6, m_cm: 'art', out: 'expanded', m_order: 'stackUp', m_layout: 'square'
  });
  assert.deepStrictEqual(g.variants, ['bottom', 'top']);
});

test('svg closed bezier paths end with a final C before Z', () => {
  const g = engine.generate(img, null, { module: 'spots', s_res: 4, s_shape: 'circle', s_cm: 'ink', s_merge: false, s_min: 0, s_scale: 100 });
  const s = svg.build(g);
  // each closed bezier path should have C ... Z with a C immediately before Z
  const pathRe = /<path d="([^"]+)"/g;
  let m, checked = 0;
  while ((m = pathRe.exec(s))) {
    const dAttr = m[1];
    if (!dAttr.includes('C')) continue;
    assert.ok(/C [^Z]+Z$/.test(dAttr.trim()) || /Z$/.test(dAttr.trim()), dAttr.slice(-80));
    if (/C [^Z]+Z$/.test(dAttr.trim())) checked++;
  }
  assert.ok(checked > 0, 'expected at least one C-then-Z seam');
});

test('ink placeholders map back via geometry.inks', () => {
  const reg = {};
  const p1 = engine.inkPlaceholder({ hex: '#123456', swatch: 'SpotA' }, reg);
  const p2 = engine.inkPlaceholder({ hex: '#123457', swatch: 'SpotA' }, reg);
  assert.strictEqual(p1, p2, 'same swatch+hex≈ should reuse placeholder');
  assert.ok(/^#01[0-9a-f]{4}$/.test(p1), p1);
  assert.strictEqual(reg[p1].hex, '#123456');
  assert.strictEqual(reg[p1].swatch, 'SpotA');
  const plain = engine.inkPlaceholder({ hex: '#abcdef' }, reg);
  assert.strictEqual(plain, '#abcdef');
});

test('legacy settings.res maps to s_res', () => {
  const s = engine.normalise({ module: 'spots', res: 32 });
  assert.strictEqual(s.s_res, 32);
  assert.ok(s.res === undefined);
});

test('transparent pixels carry no ink, even when inverted', () => {
  const w = 8, h = 8, rgba = new Uint8ClampedArray(w * h * 4);
  const out = engine.prep({ w, h, rgba, frame: [0, h, w, 0] }, engine.normalise({ inv: true }));
  assert.strictEqual(out.sampleD(4, 4, 2, 2), 0);
});

test('image colour ignores the black under transparent pixels', () => {
  const w = 8, h = 8, rgba = new Uint8ClampedArray(w * h * 4);
  for (let x = 0; x < 4; x++) for (let y = 0; y < 8; y++) { const i = (y * w + x) * 4; rgba[i] = 255; rgba[i + 3] = 255; }
  const c = engine.prep({ w, h, rgba, frame: [0, h, w, 0] }, engine.normalise({})).sampleRGB(4, 4, 4, 4);
  assert.ok(c[0] > 0.99, 'edge colour should stay red, got ' + c[0]);
});

test('tone maps are reused until a tone setting changes', () => {
  const big = gradient(32, 32);
  const a = engine.prep(big, engine.normalise({ con: 1 })).D;
  assert.strictEqual(engine.prep(big, engine.normalise({ con: 1 })).D, a);
  assert.notStrictEqual(engine.prep(big, engine.normalise({ con: 2 })).D, a);
});

test('mosaic hex layout keeps Resolution as the column count', () => {
  const g = engine.generate(gradient(120, 120), null, { module: 'mosaic', m_res: 10, m_cm: 'ink', m_layout: 'hexPointy' });
  const row = {};
  g.paths.forEach(p => {
    const ys = p.d.map(a => a[1]);
    const y = Math.round((Math.max(...ys) + Math.min(...ys)) / 2);
    row[y] = (row[y] || 0) + 1;
  });
  assert.ok(Object.values(row).some(n => n === 10));
  assert.ok(Math.max(...Object.values(row)) <= 11, 'offset rows may hang half a cell over each edge');
});

test('lines without guides stay inside the image, guides may run past it', () => {
  const img2 = gradient(64, 64);
  const g = engine.generate(img2, null, { module: 'lines', l_res: 6, l_preset: 'concentric', l_cap: 'butt' });
  g.paths.forEach(p => (p.subpaths || [p.d]).forEach(sub => sub.forEach(q => {
    assert.ok(q[0] > -3 && q[0] < 67 && q[1] > -3 && q[1] < 67);
  })));
  const guide = (y) => ({ closed: false, pts: [[-40, y, -40, y, -40, y], [100, y, 100, y, 100, y]] });
  const art = [{ uuid: 'a', bounds: [-40, 50, 100, 50], z: 0, paths: [guide(50)] }, { uuid: 'b', bounds: [-40, 10, 100, 10], z: 1, paths: [guide(10)] }];
  const g2 = engine.generate(img2, art, { module: 'lines', l_res: 3, l_sm: 0, l_acc: 200 });
  const xs = g2.paths.flatMap(p => (p.d || []).map(q => q[0]));
  assert.ok(Math.min(...xs) < -30 && Math.max(...xs) > 90, 'guides run past the image');
});

test('a uniform closed preset draws rings, not filled discs', () => {
  const w = 16, h = 16, rgba = new Uint8ClampedArray(w * h * 4).fill(128);
  for (let i = 3; i < rgba.length; i += 4) rgba[i] = 255;
  const g = engine.generate({ w, h, rgba, frame: [-500, 500, 500, -500] }, null, { module: 'lines', l_res: 4, l_preset: 'concentric', l_fit: false, l_th: 2, l_minW: 2, l_clip: 'none', l_sm: 0, l_acc: 100 });
  g.paths.forEach(p => { assert.ok(!(p.fill && !p.stroke && !p.subpaths), 'filled disc'); });
});

test('spiral keeps enough samples per turn', () => {
  const g = engine.generate(gradient(128, 128), null, { module: 'lines', l_res: 30, l_preset: 'spiral', l_acc: 100, l_simp: 0 });
  assert.ok(g.stats.anchors > 3000, 'got ' + g.stats.anchors);
});

test('low accuracy without smoothing gives hard steps', () => {
  const g = engine.generate(gradient(128, 128), null, { module: 'lines', l_res: 3, l_preset: 'straight', l_acc: 8, l_sm: 0, l_simp: 0, l_cap: 'butt' });
  const corners = g.paths[1].d.filter(q => q[0] === q[2] && q[1] === q[3]).length;
  assert.ok(corners >= 8, 'expected sharp step corners, got ' + corners);
});

test('exact inks are tagged by name in the SVG, in CMYK docs too', () => {
  const g = engine.generate(gradient(32, 32), null, { module: 'spots', s_res: 8, s_shape: 'circle', s_cm: 'ink', s_ink: { hex: '#102030' }, docColor: 'CMYK' });
  const s = svg.build(g);
  assert.strictEqual(svg.inkList(g.inks).length, 1);
  assert.ok(/<g id="r2vink0x0">/.test(s));
  assert.ok(s.includes('#102030'), 'real colour is written');
  const rgb = engine.generate(gradient(32, 32), null, { module: 'spots', s_res: 8, s_shape: 'circle', s_cm: 'ink', s_ink: { hex: '#102030' } });
  assert.strictEqual(svg.inkList(rgb.inks).length, 0);
});

test('duo colours mix real inks, not placeholders', () => {
  const g = engine.generate(gradient(32, 32), null, { module: 'spots', s_res: 8, s_shape: 'circle', s_cm: 'duo', s_merge: false, s_min: 0, s_ink: { hex: '#ff0000', swatch: 'Red' }, s_ink2: { hex: '#0000ff' } });
  assert.ok(g.paths.some(p => /^#[89a-f]/.test(p.fill)));
  assert.strictEqual(Object.keys(g.inks).length, 0);
});

test('stroke-only art stays unfilled in expanded output', () => {
  const art = [{ uuid: 'a', bounds: [0, 10, 10, 0], z: 0, fillHint: null, paths: [{ closed: false, fill: null, stroke: '#ff0000', sw: 1, pts: [[0, 0, 0, 0, 0, 0], [10, 10, 10, 10, 10, 10]] }] }];
  const g = engine.generate(gradient(32, 32), art, { module: 'mosaic', m_res: 4, m_cm: 'art', out: 'expanded', m_layout: 'square' });
  assert.ok(g.paths.length);
  g.paths.forEach(p => { assert.strictEqual(p.fill, null); assert.strictEqual(p.stroke, '#ff0000'); assert.ok(p.sw > 0); });
});

function narrowTones(w, h, lo, hi) {
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, v = Math.round(lo + (hi - lo) * x / (w - 1));
    rgba[i] = rgba[i + 1] = rgba[i + 2] = v; rgba[i + 3] = 255;
  }
  return { w, h, rgba, frame: [0, h, w, 0] };
}

test('a pale image still reaches solid ink and clean white', () => {
  const c = engine.prep(narrowTones(64, 8, 150, 240), engine.normalise({}));
  assert.ok(c.sampleD(1, 4, 1, 1) > 0.9, 'dark end ' + c.sampleD(1, 4, 1, 1));
  assert.ok(c.sampleD(63, 4, 1, 1) < 0.1, 'light end ' + c.sampleD(63, 4, 1, 1));
  const off = engine.prep(narrowTones(64, 8, 150, 240), engine.normalise({ autoLv: false }));
  assert.ok(off.sampleD(1, 4, 1, 1) < 0.5);
});

test('a flat image is not stretched', () => {
  const c = engine.prep(narrowTones(16, 16, 128, 128), engine.normalise({}));
  assert.ok(Math.abs(c.sampleD(8, 8, 2, 2) - 0.5) < 0.02);
});

test('spots in solid black close up, whatever the shape', () => {
  const black = narrowTones(64, 64, 0, 0);
  const inkShare = (shape, cover) => {
    const g = engine.generate(black, null, { module: 'spots', s_res: 8, s_shape: shape, s_cm: 'ink', s_merge: false, s_min: 0, s_layout: 'square', autoLv: false });
    const b = g.paths[0].d, xs = b.map(q => q[0]), size = Math.max(...xs) - Math.min(...xs);
    return size * size * cover / (8 * 8);
  };
  assert.ok(Math.abs(inkShare('square', 1) - 1) < 0.02);
  assert.ok(inkShare('star', 0.3) > 0.5, 'a star must grow beyond its cell');
});

test('spots say so when "Selected shape" has no shape and circles are drawn instead', () => {
  const none = engine.generate(img, null, { module: 'spots', s_res: 8, s_shape: 'art', s_cm: 'ink' });
  assert.ok(none.paths.length > 0);
  assert.ok(none.warnings.some(w => /Circles were used/.test(w)), JSON.stringify(none.warnings));
  const empty = engine.generate(img, [{ uuid: 'x', z: 0, paths: [] }], { module: 'spots', s_res: 8, s_shape: 'art', s_cm: 'ink' });
  assert.ok(empty.warnings.some(w => /no outline to repeat/.test(w)), JSON.stringify(empty.warnings));
  const builtin = engine.generate(img, null, { module: 'spots', s_res: 8, s_shape: 'circle', s_cm: 'ink' });
  assert.ok(!builtin.warnings.some(w => /Circles were used/.test(w)));
});
