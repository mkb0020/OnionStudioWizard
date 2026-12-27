import test from 'node:test';
import assert from 'node:assert/strict';
import '../src/js/hangingClouds.js';

const PAIR = [{ art: 0, x: 200, y: 220, size: 240, row: 1 }, { art: 1, x: 500, y: 240, size: 240, row: 1 }, { art: 2, x: 1400, y: 220, size: 240, row: 1 }];
const make = (layout = PAIR) => { const hits = [], M = new globalThis.HangingClouds(layout, { onThunder: (...a) => hits.push(a), random: () => .5 }); return { M, hits, run: (s, o) => { for (let i = 0; i < s * 60; i++) M.step(1 / 60, o); } }; };

test('a gust makes two neighbours thunder, and it dies down again', () => {
  const { M, hits, run } = make(); assert.deepEqual(M.pairs(), [[0, 1]]); M.gust(0, 1); run(3, { wind: 0 });
  assert.ok(hits.length >= 1 && hits.length <= 3); assert.ok(hits[0][0] > 200 && hits[0][0] < 500 && hits[0][2] > 0 && hits[0][2] <= 1);
  run(25, { wind: 0 }); for (const c of M.c) assert.ok(Math.abs(c.a) < .06 && Math.abs(c.v) < .06);
});
test('normal wind never thunders on its own', () => { const { hits, run } = make(); run(120, { wind: 1 }); assert.equal(hits.length, 0); });
test('clouds in different rows, or in row 0, pass each other', () => {
  for (const rows of [[1, 2], [0, 0]]) { const { M, hits, run } = make(PAIR.slice(0, 2).map((c, i) => ({ ...c, row: rows[i] }))); assert.equal(M.pairs().length, 0); M.push(0, 900); run(2); assert.equal(hits.length, 0); }
});
test('wild throws and odd frame times stay on the string', () => {
  const { M } = make(); for (let i = 0; i < 600; i++) { M.push(i % 3, i % 2 ? 4000 : -4000); M.step(i % 5 ? 1 / 60 : 1 / 20, { wind: 4, rain: 4, floor: 980 }); for (const c of M.c) assert.ok(Number.isFinite(c.a + c.v + c.dy + c.tip) && Math.abs(c.a) <= 1.6); }
});
test('rain is capped, lands on the floor and stops when it is turned off', () => {
  const { M, run } = make(); M.wet = 1; run(4, { rain: 4, floor: 980 }); assert.ok(M.drops.length > 20 && M.drops.length <= 260); assert.ok(M.drops.every(d => d.y <= 980)); run(4, { rain: 0, floor: 980 }); assert.equal(M.drops.length, 0);
});
test('weight pulls a cloud down a little and it comes back', () => {
  const { M, run } = make(); const y = M.pos(M.c[0]).y; for (let i = 0; i < 180; i++) { M.c[0].load = 1; M.step(1 / 60, { wind: 0 }); } const low = M.pos(M.c[0]).y; assert.ok(low > y + 8 && low < y + 30); run(4, { wind: 0 }); assert.ok(Math.abs(M.pos(M.c[0]).y - y) < 1);
});
