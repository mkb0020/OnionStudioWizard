import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const win = {}; new Function('window', 'module', readFileSync(new URL('../src/js/inbetween.js', import.meta.url), 'utf8'))(win, undefined);

const W = 80, H = 60, box = x0 => { const d = new Uint8ClampedArray(W * H * 4); for (let y = 20; y < 40; y++) for (let x = x0; x < x0 + 24; x++) d.set([90, 20, 200, 255], (y * W + x) * 4); return d; };

test('halfway between two drawings is one solid shape halfway along, not two faded ones', async () => {
  const out = []; await win.Inbetween.compute([box(20), box(28)], W, H, 1, undefined, (f, k, d) => { out[f] = d; });
  assert.equal(out.length, 2);
  const row = Array.from({ length: W }, (_, x) => out[0][(30 * W + x) * 4 + 3]), solid = row.map((a, x) => a > 200 ? x : -1).filter(x => x >= 0);
  assert.ok(Math.abs(solid[0] - 24) <= 1 && Math.abs(solid.at(-1) - 47) <= 1, 'spans ' + solid[0] + '..' + solid.at(-1));
  assert.ok(row.filter(a => a > 20 && a < 200).length <= 4, 'no see-through edges');
});
