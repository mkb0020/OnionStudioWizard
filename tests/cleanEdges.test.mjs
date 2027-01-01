import test from 'node:test';
import assert from 'node:assert/strict';
import '../src/js/cleanEdges.js';
const { findSpecks, removeSpecks, smoothEdges } = globalThis.CleanEdges;
const make = (w, h, fn) => { const d = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = fn(x, y); if (a) d.set([120, 40, 200, a], (y * w + x) * 4); } return d; };
const alpha = (d, w, x, y) => d[(y * w + x) * 4 + 3], area = d => { let n = 0; for (let i = 3; i < d.length; i += 4) n += d[i] / 255; return n; };
// HOW FAR THE OUTLINE OF A ROUND SHAPE STRAYS FROM THE CIRCLE, MEASURED AS COVERED LENGTH ALONG RAYS
const rough = (d, w, c) => { const r = []; for (let k = 0; k < 360; k++) { let n = 0; for (let t = 0; t < c - 1; t += 0.25) n += d[(Math.floor(c + Math.sin(k * Math.PI / 180) * t) * w + Math.floor(c + Math.cos(k * Math.PI / 180) * t)) * 4 + 3] / 255 * 0.25; r.push(n); } const m = r.reduce((a, b) => a + b) / 360; return Math.sqrt(r.reduce((a, b) => a + (b - m) ** 2, 0) / 360); };

test('finds small and faint islands, leaves the drawing and its soft edge', () => {
  const d = make(60, 60, (x, y) => x >= 20 && x < 40 && y >= 20 && y < 40 ? 255 : x === 40 && y >= 20 && y < 40 ? 6 : (x === 5 && y === 5) || (x === 6 && y === 6) ? 255 : x >= 45 && x < 55 && y < 10 ? 5 : 0);
  const f = findSpecks(d, 60, 60, { size: 12, faint: 0.05 });
  assert.equal(f.list.length, 2); assert.deepEqual(f.list.map(s => s.n).sort((a, b) => a - b), [2, 100]);
  assert.equal(removeSpecks(d, f, s => s.n === 2), 1);
  assert.equal(alpha(d, 60, 5, 5), 255); assert.equal(alpha(d, 60, 48, 3), 0); assert.equal(alpha(d, 60, 40, 30), 6); assert.equal(alpha(d, 60, 30, 30), 255);
});

test('a bumpy circle gets round without shrinking', () => {
  const w = 200, d = make(w, w, (x, y) => { const a = Math.atan2(y - 100, x - 100); return Math.hypot(x + 0.5 - 100, y + 0.5 - 100) < 70 + 2 * Math.sin(a * 55) ? 255 : 0; });
  const o = smoothEdges(d, w, w, { amount: 4 });
  assert.ok(rough(o, w, 100) < rough(d, w, 100) * 0.4, rough(d, w, 100) + ' -> ' + rough(o, w, 100));
  assert.ok(Math.abs(area(o) / area(d) - 1) < 0.01);
});

test('corners stay when asked, get rounded when not', () => {
  const d = make(100, 100, (x, y) => x >= 20 && x < 80 && y >= 20 && y < 80 ? 255 : 0);
  const k = smoothEdges(d, 100, 100, { amount: 5, corners: true }), r = smoothEdges(d, 100, 100, { amount: 5, corners: false });
  assert.ok(alpha(k, 100, 21, 21) > 230, 'kept ' + alpha(k, 100, 21, 21)); assert.ok(alpha(r, 100, 20, 20) < 90, 'rounded ' + alpha(r, 100, 20, 20));
  assert.ok(Math.abs(area(k) - 3600) < 25, area(k));
});

test('thin lines keep their width', () => {
  const d = make(200, 40, (x, y) => x > 10 && x < 190 && Math.abs(y - 20 - Math.round(1.2 * Math.sin(x))) < 2 ? 255 : 0), o = smoothEdges(d, 200, 40, { amount: 6 });
  assert.ok(Math.abs(area(o) / area(d) - 1) < 0.06, area(d) + ' -> ' + area(o));
});

test('soft brush edges, paint cut by the canvas edge, and inside pixels are untouched', () => {
  const soft = make(120, 120, (x, y) => Math.max(0, Math.min(255, Math.round((50 - Math.hypot(x - 60, y - 60)) * 8))));
  const o = smoothEdges(soft, 120, 120, { amount: 6 }); let worst = 0; for (let i = 3; i < o.length; i += 4) worst = Math.max(worst, Math.abs(o[i] - soft[i]));
  assert.ok(worst < 30, 'soft ' + worst);
  const full = make(50, 50, () => 255); assert.deepEqual(smoothEdges(full, 50, 50, { amount: 8 }), full);
});

test('see-through paint keeps its opacity', () => {
  const o = smoothEdges(make(80, 80, (x, y) => Math.hypot(x - 40, y - 40) < 25 ? 120 : 0), 80, 80, { amount: 4 });
  let m = 0; for (let i = 3; i < o.length; i += 4) m = Math.max(m, o[i]); assert.equal(m, 120);
});
