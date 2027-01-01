import test from 'node:test';
import assert from 'node:assert/strict';
import '../src/js/crispScale.js';
const { scale } = globalThis.CrispScale;
const make = (w, h, fn) => { const d = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) d.set(fn(x, y), (y * w + x) * 4); return d; };

test('flat color stays exactly the same color, all the way to the edges', () => {
  const o = scale(make(10, 8, () => [90, 20, 200, 255]), 10, 8, 20, 16);
  assert.equal(o.length, 20 * 16 * 4);
  for (let i = 0; i < o.length; i += 4) assert.deepEqual([...o.subarray(i, i + 4)], [90, 20, 200, 255]);
});

test('empty stays empty', () => assert.ok(scale(make(9, 9, () => [0, 0, 0, 0]), 9, 9, 18, 18).every(v => v === 0)));

test('clear pixels never tint the edge of a shape', () => {
  const o = scale(make(12, 12, x => x < 6 ? [200, 40, 120, 255] : [0, 255, 0, 0]), 12, 12, 24, 24);
  for (let i = 0; i < o.length; i += 4) if (o[i + 3] > 8) { assert.ok(Math.abs(o[i] - 200) < 12); assert.ok(Math.abs(o[i + 1] - 40) < 12); }
});

test('sharpening narrows an edge and never overshoots', () => {
  const src = make(20, 4, x => { const v = x < 10 ? 50 : 200; return [v, v, v, 255]; });
  const mid = k => { const o = scale(src, 20, 4, 40, 8, k); let n = 0; for (let x = 0; x < 40; x++) { const v = o[(3 * 40 + x) * 4]; assert.ok(v >= 50 && v <= 200); if (v > 58 && v < 192) n++; } return n; };
  assert.ok(mid(1.5) < mid(0) || mid(1.5) <= 2);
});

test('any size works, not only 2x', () => assert.equal(scale(make(10, 10, () => [1, 2, 3, 255]), 10, 10, 19, 19).length, 19 * 19 * 4));

test('skipping the empty space gives exactly the same picture', () => {
  for (const [tw, th] of [[60, 48], [57, 46]]) {
    const src = make(30, 24, (x, y) => x >= 9 && x <= 17 && y >= 6 && y <= 15 ? [x * 9, y * 12, 200, 120 + x * 7] : [0, 0, 0, 0]);
    assert.deepEqual(scale(src, 30, 24, tw, th, 1.5, { x0: 9, y0: 6, x1: 17, y1: 15 }), scale(src, 30, 24, tw, th, 1.5));
  }
});
