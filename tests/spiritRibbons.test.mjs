import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
// THE REPO'S src/js FILES ARE PLAIN SCRIPTS: RUN IT THE WAY A PAGE DOES
const win = {}; new Function('window', 'module', readFileSync(new URL('../src/js/spiritRibbons.js', import.meta.url), 'utf8'))(win, undefined);
const SR = win.SpiritRibbons, data = JSON.parse(readFileSync(new URL('../src/json_files/critters/ossryah_ribbons.json', import.meta.url)));

const far = (R, S) => { let m = 0; R.pieces.forEach((p, i) => p.spines.forEach((sp, k) => S.chains[i][k].forEach((o, j) => { m = Math.max(m, Math.hypot(o.x - sp.rest[j][0], o.y - sp.rest[j][1])); }))); return m; };

test('at rest the outline is exactly the drawing', () => {
  const R = SR.build(data), P = SR.pose(R, SR.newState(R), 1);
  R.pieces.forEach((p, i) => { const pts = SR.skin(p.outline, P[i]); for (const [x, y] of data.pieces[i].outline) assert.ok(pts.some(q => Math.hypot(q[0] - x, q[1] - y) < 0.01)); });
});
test('trails behind a drift, then comes back, and never blows up', () => {
  const R = SR.build(data, { wave: { amp: 0 }, ripple: { amp: 0 } }), S = SR.newState(R), tip = S.chains[0][0].at(-1), x0 = tip.x;
  for (let i = 0; i < 150; i++) SR.step(R, S, 0.02, { dx: 2.5, dy: 0 });
  assert.ok(tip.x < x0 - 10); assert.ok(far(R, S) < 120);
  SR.kick(S, -400, 200); for (let i = 0; i < 1000; i++) SR.step(R, S, 0.02, {});
  assert.ok(far(R, S) < 0.5);
});
