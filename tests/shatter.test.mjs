import test from 'node:test';
import assert from 'node:assert/strict';
import '../src/js/shatter.js';

const { cells, Burst } = globalThis.Shatter;
const rng = (s = 7) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const area = p => Math.abs(p.reduce((t, a, i) => { const b = p[(i + 1) % p.length]; return t + a[0] * b[1] - b[0] * a[1]; }, 0)) / 2;
const box = (x, y, w, h) => ({ x, y, cx: w / 2, cy: h / 2, r: Math.sqrt(w * h / Math.PI), hull: [[w / 2, h / 2], [-w / 2, h / 2], [w / 2, -h / 2], [-w / 2, -h / 2]] });

test('the pieces tile the sprite exactly: no gaps, no overlaps', () => {
  for (let s = 1; s < 40; s++) { const c = cells(180, 160, { x: s * 4, y: 80, count: 18, random: rng(s) }); assert.ok(c.length >= 14); assert.ok(Math.abs(c.reduce((t, p) => t + area(p), 0) - 180 * 160) < 1); }
});
test('pieces near the blow are smaller', () => {
  let near = 0, far = 0; for (let s = 1; s < 60; s++) { const c = cells(200, 200, { x: 0, y: 100, count: 18, random: rng(s) }), m = p => p.reduce((t, q) => t + q[0], 0) / p.length; const avg = l => l.reduce((t, p) => t + area(p), 0) / (l.length || 1); near += avg(c.filter(p => m(p) < 70)); far += avg(c.filter(p => m(p) > 130)); }
  assert.ok(near < far * 0.8);
});
test('shards land on the floor, come to rest flat, then clean themselves up', () => {
  const cut = { pieces: [box(20, 20, 30, 10), box(60, 40, 12, 26), box(90, 70, 20, 20)], hit: { x: 0, y: 40 }, w: 100, h: 80 }, B = new Burst(cut, { x: 0, y: 0, dir: 1, random: rng(3) }); 
  for (let i = 0; i < 175; i++) { B.step(1 / 50, () => 200); for (const p of B.p) assert.ok(p.y + B.foot(p)[1] <= 200.01); }
  for (const p of B.p) { assert.ok(p.rest); assert.ok(Math.abs(p.y + B.foot(p)[1] - 200) < 0.5); const q = Math.abs(p.rot % (Math.PI / 2)); assert.ok(Math.min(q, Math.PI / 2 - q) < 0.2, 'tilt ' + q); }
  for (let i = 0; i < 200; i++) B.step(1 / 50, () => 200); assert.ok(B.done);
});
