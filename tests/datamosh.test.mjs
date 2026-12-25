import test from 'node:test';
import assert from 'node:assert/strict';
import '../src/js/datamosh.js';

const calls = [];
const makeCanvas = (w, h) => ({ width: w, height: h, getContext: () => ({ drawImage: (...a) => calls.push(a) }) });
const make = () => new globalThis.Datamosh(200, 105, { block: 10, makeCanvas });
const scene = { scene: true };

test('a stamp only moshes blocks inside its circle, and they heal', () => {
  const D = make(); D.stamp(100, 50, 20, 4, 0); D.step(0.01, scene, { heal: 1, patches: 0 });
  assert.ok(D.active > 4 && D.active < 25);
  for (let i = 0; i < 110; i++) D.step(0.01, scene, { heal: 1, patches: 0 });
  assert.equal(D.active, 0);
});
test('patches make some blocks heal before others', () => {
  const D = make(); D.breakRoom(100, 50, { stagger: 0 }); for (let i = 0; i < 5; i++) D.step(0.1, scene, { heal: 1, patches: 0.9 });
  assert.ok(D.active > 0 && D.active < D.cols * D.rows);
});
test('copies never read outside the picture, even with huge pushes', () => {
  const D = make(); D.breakRoom(0, 0, { swirl: 900, push: -900 }); calls.length = 0; D.step(0.01, scene, { patches: 0, ghost: 0 });
  const blocks = calls.filter(a => a.length === 9); assert.equal(blocks.length, D.cols * D.rows);
  for (const [, sx, sy, w, h] of blocks) assert.ok(sx >= 0 && sy >= 0 && w > 0 && h > 0 && sx + w <= 200 && sy + h <= 105);
});
