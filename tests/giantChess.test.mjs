import test from 'node:test';
import assert from 'node:assert/strict';
import '../src/js/giantChess.js';

const { create, SHAKE, ROWS } = globalThis.GiantChess;
const make = (seed = 1) => { const log = [], random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, G = create({ random, onLand: (...a) => log.push(['land', ...a]), onTouch: (...a) => log.push(['touch', ...a]) }); G.S.auto = false; return { G, log, run: (s, each) => { for (let i = 0; i < s * 60; i++) { G.step(1 / 60); if (each) each(); } } }; };
const find = (G, name) => G.pieces.find(p => p.name === name);

test('sets up one of each back piece behind four pawns, on the right', () => {
  const { G } = make(); assert.equal(G.pieces.length, 9); assert.deepEqual(G.pieces.filter(p => p.u === 1).map(p => p.name), ['pawn', 'pawn', 'pawn', 'pawn']); assert.deepEqual(G.pieces.filter(p => p.u === 2).map(p => p.name), ['king', 'queen', 'bishop', 'knight', 'rook']);
});
test('a move picks the piece up, touches the near edge first, then lands it flat on its tile', () => {
  const { G, log, run } = make(), q = find(G, 'queen'); assert.equal(G.move(q, [-1, ROWS[1]]), true); assert.equal(G.move(find(G, 'king'), [0, ROWS[0]]), false); let high = 0, lean = 0;
  run(8, () => { high = Math.max(high, q.h); if (q.tip) lean = Math.max(lean, q.r); }); assert.ok(high > 150); assert.ok(lean > .05 && lean < .07);
  assert.deepEqual([q.u, q.y, q.h, q.r, q.tip], [-1, ROWS[1], 0, 0, false]); assert.deepEqual(log.map(l => l.slice(0, 2)), [['touch', 'queen'], ['land', 'queen']]); assert.equal(G.busy, false);
});
test('shake: pawns smallest, king biggest, and it can be turned off', () => {
  const s = Object.values(SHAKE); assert.equal(Math.min(...s), SHAKE.pawn); assert.equal(Math.max(...s), SHAKE.king); assert.ok(SHAKE.queen > SHAKE.rook);
  const peak = (name, set) => { const { G, run } = make(); Object.assign(G.S, set); G.move(find(G, name), [0, ROWS[2]]); let m = 0; run(8, () => { m = Math.max(m, Math.hypot(...G.shake())); }); return m; };
  assert.ok(peak('king') > peak('pawn') * 3); assert.equal(peak('king', { shake: 0 }), 0); assert.equal(peak('king', { still: true }), 0);
});
test('reaching: the hand tips up and opens before it comes down on the piece', () => {
  const { G, run } = make(); G.move(find(G, 'rook'), [0, ROWS[3]]); const seen = []; run(2, () => seen.push(G.hand)); const up = seen.findIndex(h => h.b < 50), wide = Math.max(...seen.map(h => h.gap)); assert.ok(up > 0 && up < 70); assert.ok(wide > 270); assert.ok(seen.at(-1).b > 74 && seen.at(-1).gap < 130);
});
test('playing on her own never stacks two pieces, and the cut end of her arm never shows', () => {
  for (const seed of [3, 11, 29]) { const { G, run } = make(seed); Object.assign(G.S, { auto: true, wait: .1 }); let moves = 0, was = false;
    run(150, () => { if (G.busy && !was) moves++; was = G.busy; for (const [x, y] of G.armEnd()) assert.ok(x >= 1920 || y <= 0, `arm end at ${x | 0}, ${y | 0}`); if (!G.busy) { const spots = G.pieces.map(p => p.u + ':' + p.y); assert.equal(new Set(spots).size, 9); } }); assert.ok(moves > 15); }
});
test('the pen finds pieces and free tiles', () => {
  const { G } = make(), [u, y] = [0, ROWS[2]], x = 960, sy = (y - 219) * 1.92; assert.deepEqual(G.tileAt(x, sy), [u, y]); assert.equal(G.tileAt(x, 300), null); const rook = find(G, 'rook'); assert.equal(G.pieceAt(1455, 860), rook); assert.equal(G.pieceAt(300, 860), null);
});
