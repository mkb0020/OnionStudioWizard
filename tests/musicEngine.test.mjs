// RUN WITH: npm test   (node --test tests/)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import '../src/js/musicEngine.js';

const { RateClock, pickNext, normalizeMix, defaultSnapshots } = globalThis.MusicEngine.util;
const MANIFEST_URL = new URL('../src/assets/audio/music_ogg/manifest.json', import.meta.url);
const manifest = JSON.parse(readFileSync(MANIFEST_URL, 'utf8'));
const S = manifest.sectionSeconds;
const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test('manifest: 30 sections, id = group*5 + pattern + 1, every file exists', () => {
  assert.equal(manifest.sections.length, 30);
  const groups = ['Lunar bars01-16', 'Lunar bars17-24', 'Lunar bars25-32', 'Sanctum bars01-16', 'Sanctum bars17-24', 'Sanctum bars25-32'];
  for (const s of manifest.sections) {
    const g = Math.floor((s.id - 1) / 5), p = (s.id - 1) % 5;
    assert.equal(`${s.mood} ${s.chords}`, groups[g]);
    assert.equal(s.drums, globalThis.MusicEngine.PATTERNS[p]);
    for (const l of ['808', 'midbass', 'pad', 'arp', 'lead']) assert.ok(existsSync(new URL(s[l], MANIFEST_URL)), s[l]);
  }
  for (const f of Object.values(manifest.drums)) assert.ok(existsSync(new URL(f, MANIFEST_URL)), f);
  near(S, 8 * 4 * 60 / 140);
});

test('RateClock: rate 1 is the identity, grid stays exact across many sections', () => {
  const k = new RateClock(10, 0, 1);
  near(k.timeAt(100 * S), 10 + 100 * S);
  near(k.pos(10 + 37 * S), 37 * S);
});

test('RateClock: glide then hold, pos and timeAt are inverses', () => {
  const k = new RateClock(0, 0, 1);
  k.setRate(5, 0.5, 2);                    // FROM t=5, GLIDE 1 -> 0.5 OVER 2 s
  near(k.pos(5), 5);
  near(k.pos(7), 5 + 1.5);                 // AVERAGE RATE 0.75 OVER 2 s
  near(k.pos(9), 6.5 + 1);                 // THEN 0.5
  near(k.rateAt(6), 0.75);
  for (const p of [5.2, 5.9, 6.4, 6.5, 8, 30]) near(k.pos(k.timeAt(p)), p, 1e-9);
  k.setRate(6, 1.3, 1);                    // RE-GLIDE MID-RAMP
  for (const p of [5.6, 6, 7, 40]) near(k.pos(k.timeAt(p)), p, 1e-9);
  near(k.rateAt(6), 0.75);
  near(k.rateAt(7.5), 1.3);
});

test('pickNext: stays in mood, never repeats, forces a breakdown after breakEvery', () => {
  let seed = 3; const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const st = { mood: 'Sanctum', intensity: 0.5, history: [], sinceBreak: 0, breakEvery: 6 };
  let since = 0, maxSince = 0, prev = null;
  for (let i = 0; i < 400; i++) {
    const id = pickNext(manifest.sections, st, rng); const s = manifest.sections[id - 1];
    assert.equal(s.mood, 'Sanctum'); assert.notEqual(id, prev);
    st.history.push(id); prev = id;
    since = s.drums === 'E_breakdown' ? 0 : since + 1; st.sinceBreak = since; maxSince = Math.max(maxSince, since);
  }
  assert.ok(maxSince <= 7, 'breakdown came too late: ' + maxSince);
});

test('pickNext: intensity moves the drum pattern mix', () => {
  const count = (lvl) => {
    let seed = 11; const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const st = { mood: 'Lunar', intensity: lvl, history: [], sinceBreak: 0, breakEvery: 99 }, c = {};
    for (let i = 0; i < 600; i++) { const id = pickNext(manifest.sections, st, rng); st.history.push(id); const d = manifest.sections[id - 1].drums; c[d] = (c[d] || 0) + 1; }
    return c;
  };
  const lo = count(0.1), hi = count(0.95);
  assert.ok((lo.B_explore || 0) > (hi.B_explore || 0));
  assert.ok((hi.D_tension || 0) + (hi.C_bounce || 0) > (lo.D_tension || 0) + (lo.C_bounce || 0));
});

test('mix: old / partial preset files fill in, snapshots are complete', () => {
  const m = normalizeMix({ layers: { arp: { vol: 0.9 } }, reverb: { space: 'nope' } });
  assert.equal(m.layers.arp.vol, 0.9); assert.equal(m.layers.drums.vol, 0.5); assert.equal(m.reverb.space, 'cavern');
  const snaps = defaultSnapshots();
  assert.deepEqual(Object.keys(snaps), ['Explore', 'Tension', 'Sanctum', 'Cutscene', 'TimeSlow']);
  assert.equal(snaps.Explore.layers.lead.on, false);   // THE MELODY IS HELD BACK WHILE EXPLORING
});

test('fx: every layer has wobble / mod / duck, bad values fall back, built-in snapshots show them off', () => {
  const m = normalizeMix({ layers: { midbass: { wob: { on: true, div: '7' } }, arp: { mod: { mode: 'phaser' } } } });
  assert.equal(m.layers.midbass.wob.on, true); assert.equal(m.layers.midbass.wob.div, '8'); assert.equal(m.layers.midbass.wob.cutoff, 900);
  assert.equal(m.layers.arp.mod.mode, 'off');
  assert.equal(m.layers.pad.duck, 0.25); assert.equal(m.layers.drums.duck, 0);
  const s = defaultSnapshots();
  assert.equal(s.Tension.layers.midbass.wob.on, true);
  assert.equal(s.Sanctum.layers.arp.mod.mode, 'flanger');
  assert.equal(s.Explore.layers.midbass.wob.on, false);
});

test('engine: resume() is callable (a field of the same name used to hide it)', () => {
  assert.equal(typeof globalThis.MusicEngine.create().resume, 'function');
});

test('engine: a cut landing on a section boundary counts as 0 s in, however far along the music is', () => {
  const e = globalThis.MusicEngine.create(); e.sectionSeconds = S; const bar = S / 8;
  let start = 0;
  for (let k = 0; k < 500; k++) {
    for (let i = 1; i <= 8; i++) {
      const barPos = Math.ceil((start + (i - 0.5) * bar) / bar - 1e-6) * bar;
      near(e.intoSection(barPos, start), i === 8 ? 0 : i * bar, 1e-6);
    }
    start += S;
  }
});
