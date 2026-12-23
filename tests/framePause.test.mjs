import test from 'node:test';
import assert from 'node:assert/strict';
import { installFramePause } from '../src/js/framePause.js';

function setup() {
  let q = new Map(), n = 1;
  const win = { requestAnimationFrame: (cb) => { q.set(n, cb); return n++; }, cancelAnimationFrame: (id) => { q.delete(id); } };
  const s = { win, hidden: false, frame() { const now = q; q = new Map(); for (const cb of now.values()) cb(0); } };
  s.pause = installFramePause(win, () => s.hidden);
  return s;
}

test('a loop stops while hidden and carries on once, not twice, when shown', () => {
  const s = setup(); let n = 0;
  const loop = () => { n++; s.win.requestAnimationFrame(loop); };
  s.win.requestAnimationFrame(loop);
  s.frame(); s.frame(); assert.equal(n, 2);
  s.hidden = true; s.frame(); s.frame(); s.frame(); assert.equal(n, 2);
  s.hidden = false; s.pause.resume(); s.pause.resume();
  s.frame(); assert.equal(n, 3); s.frame(); assert.equal(n, 4);
});

test('cancel works on live, parked and resumed callbacks', () => {
  const s = setup(); let n = 0; const cb = () => n++;
  s.win.cancelAnimationFrame(s.win.requestAnimationFrame(cb)); s.frame();
  s.hidden = true; const a = s.win.requestAnimationFrame(cb), b = s.win.requestAnimationFrame(cb);
  s.win.cancelAnimationFrame(a); s.hidden = false; s.pause.resume(); s.win.cancelAnimationFrame(b); s.frame();
  assert.equal(n, 0);
});
