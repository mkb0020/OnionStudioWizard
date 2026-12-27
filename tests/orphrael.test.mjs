import test from 'node:test';
import assert from 'node:assert/strict';
import '../src/js/orphrael.js';

const make = settings => { const log = [], O = globalThis.Orphrael.create({ settings, onWarn: () => log.push('warn'), onStrike: (x, y) => log.push(['strike', x, y]), onSlam: () => log.push('slam') }); return { O, log, run: s => { for (let i = 0; i < Math.round(s * 60); i++) O.step(1 / 60, 100, 900); } }; };

test('the rings are parallel before the bolt, which goes where it was aimed', () => {
  const { O, log, run } = make(); run(5); assert.equal(O.strike(300, 700), true); assert.equal(O.state, 'warn'); run(.75); assert.deepEqual(log, ['warn']);
  for (const q of O.spin) assert.ok(Math.abs(q.a / Math.PI - Math.round(q.a / Math.PI)) < .06, 'ring at ' + q.a / Math.PI);
  assert.equal(O.strike(0, 0), false); run(.1); assert.deepEqual(log[1], ['strike', 300, 700]); assert.equal(O.state, 'strike'); run(1); assert.equal(O.state, 'idle');
});
test('the shields slam once, peek without a slam, and open for a strike', () => {
  const { O, log, run } = make(); O.S.guard = true; run(1); assert.equal(O.guard, 1); assert.deepEqual(log, ['slam']); O.S.peek = true; run(1.5); assert.ok(Math.abs(O.guard - .8) < .02); assert.equal(O.state, 'peek');
  O.strike(1, 1); assert.equal(O.S.guard, false); run(1.2); assert.ok(O.guard < .02);
});
test('two of him do not share anything', () => { const a = make(), b = make({ warn: 1.5 }); a.O.strike(1, 1); a.run(1); b.run(1); assert.equal(b.log.length, 0); assert.equal(a.O.S.warn, .8); });
