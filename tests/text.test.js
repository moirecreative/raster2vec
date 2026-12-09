'use strict';
const test = require('node:test');
const assert = require('node:assert');
const engine = require('../js/engine/index.js');

function glyph(ch, i, fill) {
  const x = i * 128, c = (a, b) => [a, b, a, b, a, b];
  return { uuid: 'text:' + i, ch, builtin: true, z: i, fillHint: '#000000', bounds: [x, 50, x + 44.8, -15.4],
    paths: [{ closed: true, fill: fill || '#000000', stroke: null, sw: 0, pts: [c(x + 8, 0), c(x + 36, 0), c(x + 36, 40), c(x + 8, 40)] }] };
}
function halfDark(w, h) {
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, v = x < w / 2 ? 0 : 255;
    rgba[i] = rgba[i + 1] = rgba[i + 2] = v; rgba[i + 3] = 255;
  }
  return { w, h, rgba, frame: [0, 100, 100, 0] };
}
const flow = { module: 'mosaic', m_src: 'text', m_textMode: 'flow', m_res: 4, m_layout: 'square', m_cm: 'art', autoLv: false };

test('a paragraph fills cells in reading order from the top, spaces included', () => {
  const items = [glyph('a', 0, '#ff0000'), glyph('b', 1, '#0000ff')];
  const g = engine.generate(halfDark(32, 32), items, Object.assign({}, flow, { m_text: 'ab b', m_textMin: 100 }));
  assert.strictEqual(g.symbols.length, 0, 'a paragraph is drawn as paths');
  const cell = p => ({ x: Math.min(...p.d.map(q => q[0])), y: Math.min(...p.d.map(q => q[1])), fill: p.fill });
  const cells = g.paths.map(cell), topY = Math.max(...cells.map(c => c.y));
  const top = cells.filter(c => Math.abs(c.y - topY) < 1).sort((a, b) => a.x - b.x);
  assert.deepStrictEqual(top.map(c => c.fill), ['#ff0000', '#0000ff', '#0000ff'], 'a, b, gap, b');
  assert.ok(top[2].x - top[1].x > top[1].x - top[0].x + 1, 'the space left an empty cell');
});

test('darker cells get bigger letters, down to the smallest size setting', () => {
  const g = engine.generate(halfDark(32, 32), [glyph('a', 0)], Object.assign({}, flow, { m_text: 'a', m_textMin: 25 }));
  const wide = p => Math.max(...p.d.map(q => q[0])) - Math.min(...p.d.map(q => q[0]));
  const at = (geo, dark) => geo.paths.filter(p => (Math.min(...p.d.map(q => q[0])) < 50) === dark);
  assert.ok(wide(at(g, true)[0]) > wide(at(g, false)[0]) * 3);
  const none = engine.generate(halfDark(32, 32), [glyph('a', 0)], Object.assign({}, flow, { m_text: 'a', m_textMin: 0 }));
  assert.strictEqual(at(none, false).length, 0, 'at 0% the white side stays empty');
});

test('recoloured text comes out as paths, scaled per cell', () => {
  const g = engine.generate(halfDark(32, 32), [glyph('a', 0)], Object.assign({}, flow, { m_text: 'a', m_cm: 'ink', m_textMin: 25 }));
  assert.ok(g.paths.length > 0 && !g.symbols.length);
  const wide = p => Math.max(...p.d.map(q => q[0])) - Math.min(...p.d.map(q => q[0]));
  assert.ok(Math.max(...g.paths.map(wide)) > Math.min(...g.paths.map(wide)) * 3);
});

test('letters by brightness use the ramp like any other variants', () => {
  const items = [glyph('.', 0), glyph('#', 1)];
  const g = engine.generate(halfDark(32, 32), items, { module: 'mosaic', m_src: 'text', m_textMode: 'ramp', m_res: 4, m_layout: 'square', m_cm: 'art', m_order: 'ltr', autoLv: false });
  assert.ok(g.symbols.filter(s => s.x < 50).every(s => s.v === 1), 'dark side uses the last letter');
  assert.ok(g.symbols.filter(s => s.x >= 50).every(s => s.v === 0));
});
