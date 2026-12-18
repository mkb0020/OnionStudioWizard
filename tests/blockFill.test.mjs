import test from 'node:test';
import assert from 'node:assert/strict';
import '../src/js/blockFill.js';
const { fillRun, layBlocks, layRoom, layPlatform, layCave, sheetRect, rng } = globalThis.BlockFill;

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

const countCover = (C, R, m, list) => { const n = new Uint8Array(C * R * 4); for (const b of list) for (let y = Math.max(0, b.y); y < Math.min(R * 2, b.y + b.h); y++) for (let x = Math.max(0, b.x); x < Math.min(C * 2, b.x + b.w); x++) { assert.ok(m[y >> 1][x >> 1], 'piece over air'); n[y * C * 2 + x]++; } return n; };

test('fancy room with a ledge and a doorway: every half tile covered exactly once', () => {
  const C = 48, R = 27, m = Array.from({ length: R }, () => Array(C).fill(true)), air = (x, y, w, h) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) m[j][i] = false; };
  air(5, 4, 38, 13); air(14, 17, 29, 5); air(43, 17, 5, 5);
  for (let seed = 0; seed < 30; seed++) {
    const list = layRoom(C, R, (x, y) => m[y][x], seed), n = countCover(C, R, m, list);
    for (let y = 0; y < R * 2; y++) for (let x = 0; x < C * 2; x++) if (m[y >> 1][x >> 1]) assert.equal(n[y * C * 2 + x], 1, `${x},${y}`);
    assert.ok(list.filter(b => b.sheet === 'dark').every(b => b.h === 2), 'fill rows are whole tiles');
  }
});

test('fancy room: every crop stays on its own sheet', () => {
  const size = { light: [16, 24], dark: [16, 12], trim: [16, 12] }, seen = new Set();
  for (let seed = 0; seed < 30; seed++) for (const b of layRoom(48, 27, (x, y) => x < 5 || x >= 43 || y < 4 || y >= 22 || (x < 14 && y >= 17), seed)) {
    const [x, y, w, h] = b.src, [W, H] = size[b.sheet]; seen.add(b.sheet + (b.sheet === 'trim' ? Math.floor(y / 4) : ''));
    assert.ok(x >= 0 && y >= 0 && x + w <= W && y + h <= H, `${b.sheet} ${b.src}`);
  }
  assert.deepEqual([...seen].sort(), ['dark', 'light', 'trim0', 'trim1', 'trim2']);
});

test('fancy room: any scribble is fully covered and nothing lands on air', () => {
  for (let seed = 0; seed < 150; seed++) {
    const r = rng(seed), C = 36, R = 26, m = Array.from({ length: R }, () => Array(C).fill(true));
    for (let k = 0; k < 4; k++) { const x = Math.floor(r() * 30), y = Math.floor(r() * 20), w = 1 + Math.floor(r() * 12), h = 1 + Math.floor(r() * 8); for (let j = y; j < Math.min(R, y + h); j++) for (let i = x; i < Math.min(C, x + w); i++) m[j][i] = false; }
    const n = countCover(C, R, m, layRoom(C, R, (x, y) => m[y][x], seed));
    for (let y = 0; y < R * 2; y++) for (let x = 0; x < C * 2; x++) if (m[y >> 1][x >> 1]) assert.ok(n[y * C * 2 + x] >= 1, `gap ${seed} ${x},${y}`);
  }
});

test('long platforms: right width, ends at the ends, left art never right of right art', () => {
  for (let w = 2; w <= 40; w++) {
    const p = layPlatform(w), side = p.map(([, row]) => row);
    assert.equal(p.length, w); assert.deepEqual(p[0], [0, 2]); assert.deepEqual(p[w - 1], [3, 3]);
    assert.deepEqual(side, [...side].sort());
    if (w >= 4) { const i = side.indexOf(3); assert.deepEqual([p[i - 1], p[i]], [[3, 2], [0, 3]]); assert.equal(p.filter(([c, r]) => (c === 3 && r === 2) || (c === 0 && r === 3)).length, 2); }
  }
  assert.deepEqual(layPlatform(8), [[0, 2], [1, 2], [2, 2], [3, 2], [0, 3], [1, 3], [2, 3], [3, 3]]);   // EXACTLY AS DRAWN
});

test('cave platforms: right width, ends only at the ends, no middle twice in a row', () => {
  for (let seed = 0; seed < 50; seed++) for (let w = 2; w <= 24; w++) {
    const n = layCave(w, seed).map(([c, r]) => r * 4 + c + 1);
    assert.equal(n.length, w); assert.equal(n[0], 3); assert.equal(n[w - 1], 8);
    n.slice(1, -1).forEach((t, i, m) => { assert.ok(t !== 3 && t !== 8); assert.ok(i === 0 || t !== m[i - 1]); });
  }
});
