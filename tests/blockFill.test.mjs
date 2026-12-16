import test from 'node:test';
import assert from 'node:assert/strict';
import '../src/js/blockFill.js';
const { fillRun, layBlocks, sheetRect, rng } = globalThis.BlockFill;

test('runs always add up exactly', () => {
  const r = rng(1);
  for (let n = 1; n <= 40; n++) for (let k = 0; k < 50; k++) {
    const run = fillRun(n, r);
    assert.equal(run.reduce((a, b) => a + b, 0), n * 2);
    assert.ok(run.every(s => s >= 2 && s <= 4));
  }
});

test('blocks cover every solid cell once and never cover air', () => {
  for (let seed = 0; seed < 200; seed++) {
    const r = rng(seed), C = 14, R = 11, m = Array.from({ length: R }, () => Array.from({ length: C }, () => r() < 0.65));
    const hit = new Map();
    for (const b of layBlocks(C, R, (x, y) => m[y][x], seed)) for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) {
      if (y < R * 2) assert.ok(m[y >> 1][x >> 1], 'block over air');
      const k = x + ',' + y; assert.ok(!hit.has(k), 'overlap'); hit.set(k, 1);
    }
    for (let y = 0; y < R * 2; y++) for (let x = 0; x < C * 2; x++) if (m[y >> 1][x >> 1]) assert.ok(hit.has(x + ',' + y), 'gap');
  }
});

test('sheet slots stay inside the 16 x 24 sheet', () => {
  for (const kind of ['floor', 'wall']) for (const w of [2, 3, 4]) for (let variant = 0; variant < 4; variant++) {
    const s = sheetRect({ kind, w, h: kind === 'floor' ? 3 : 2, variant });
    assert.ok(s.x + s.w <= 16 && s.y >= 0 && s.y + s.h <= 24);
  }
});
