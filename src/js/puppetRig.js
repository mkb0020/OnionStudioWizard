/* ======================================================================
   PUPPET RIG CORE: live, all-code puppet animation (first critter: the Spindler)
   Plain script, no DOM needed except canvases. Exposes window.PuppetRig.
   Used by tools/puppetRig.html (tuning bench) AND tools/play.html (live in the level),
   so what you tune is exactly what plays.

   BODY PLAN ("puppet quad"): body, neck, head, tail, two front legs of 2 pieces
   (top, bottom) and two back legs of 4 pieces (thigh, shin, foot, toe). Near and far
   legs are separate art (the far ones drawn darker by hand), each with its own joints.

   ART: one sheet, a grid of cols x rows square cells, each part drawn IN PLACE on the
   full standing pose (so the parts stacked together = the full critter). Parts are named
   in the rig JSON (parts: { name: cell index }, index read left->right, top->bottom from 0).
   Art space = px of one cell (F), x right, y down, facing right. groundY = where feet touch.

   ANGLES: radians in code, degrees in the JSON / sliders. Canvas convention: + = clockwise
   on screen. A part is drawn by mapping its rest pivot onto the live joint and turning it,
   so lengths never change and the art never stretches.
   ====================================================================== */
(function () {
  'use strict';
  const D2R = Math.PI / 180, TAU = Math.PI * 2;
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1]], add = (a, b) => [a[0] + b[0], a[1] + b[1]], mul = (a, k) => [a[0] * k, a[1] * k];
  const len = a => Math.hypot(a[0], a[1]), ang = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]), dir = t => [Math.cos(t), Math.sin(t)];
  const rot = (p, c, t) => { const s = Math.sin(t), k = Math.cos(t), x = p[0] - c[0], y = p[1] - c[1]; return [c[0] + x * k - y * s, c[1] + x * s + y * k]; };
  const cross = (a, b) => a[0] * b[1] - a[1] * b[0];
  const fr = x => x - Math.floor(x), smooth = s => s * s * (3 - 2 * s), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rand = ([a, b]) => a + Math.random() * (b - a), pick = arr => arr[Math.floor(Math.random() * arr.length)];
  const wrapPI = t => { while (t > Math.PI) t -= TAU; while (t < -Math.PI) t += TAU; return t; };
  const clone = o => JSON.parse(JSON.stringify(o));

  /* ---------- the skeleton (fixed for this body plan) ---------- */
  const FRONT = ['nf', 'ff'], BACK = ['nb', 'fb'], LEGS = ['nb', 'nf', 'fb', 'ff'];
  const LEG_NAME = { nf: 'near front', ff: 'far front', nb: 'near back', fb: 'far back' };
  const PIVOTS = [   // [key, label]: the joint list the pivot editor shows, in this order
    ['body', 'Body turn point'], ['neckBase', 'Neck base (neck turns here)'], ['headJoint', 'Head joint (head turns here)'], ['tailBase', 'Tail base'],
    ['nfShoulder', 'Near front: shoulder'], ['nfKnee', 'Near front: knee'], ['nfTip', 'Near front: foot tip'],
    ['ffShoulder', 'Far front: shoulder'], ['ffKnee', 'Far front: knee'], ['ffTip', 'Far front: foot tip'],
    ['nbHip', 'Near back: hip'], ['nbKnee', 'Near back: knee'], ['nbAnkle', 'Near back: ankle'], ['nbBall', 'Near back: toe joint'],
    ['fbHip', 'Far back: hip'], ['fbKnee', 'Far back: knee'], ['fbAnkle', 'Far back: ankle'], ['fbBall', 'Far back: toe joint']];
  const CHAINS = [['neckBase', 'headJoint'], ['nfShoulder', 'nfKnee', 'nfTip'], ['ffShoulder', 'ffKnee', 'ffTip'], ['nbHip', 'nbKnee', 'nbAnkle', 'nbBall'], ['fbHip', 'fbKnee', 'fbAnkle', 'fbBall']];
  const DEFAULT_LAYERS = ['ffBot', 'ffTop', 'fbToe', 'fbFoot', 'fbShin', 'fbThigh', 'neck', 'head', 'body', 'nbToe', 'nbFoot', 'nbShin', 'nbThigh', 'nfBot', 'nfTop', 'tail'];

  const GAIT_DEFAULTS = {
    cycleSec: 2.4, duty: 0.72, stride: 70, frontLag: 0.25, swingPeak: 0.35, farPhase: 0.5, autoSink: 1,
    bob: 3, bobPhase: 0.1, pitch: 1.5, bodyY: 0, neckSway: 4, headNod: 3, headLag: 0.1, tailSway: 5, tailLag: 0.2,
    fLift: 55, fReach: 0, bLift: 45, bReach: 0, footLean: 0.3, footFold: 45, toeCurl: 35,
    idleSec: 3.2, breathe: 3, idleNeck: 4, idleHead: 3, idleTail: 4,
  };
  /* GLITCHES: the weird stuff. chances are relative weights (which one fires); every = seconds between glitches
     (divided by amount); fps = how often glitch motion updates (low = stop-motion snaps, no easing). */
  const GLITCH_DEFAULTS = {
    amount: 1, fps: 10, every: [1.4, 3.8],
    kneeFlip: 1, kneeFlipTime: [0.8, 2.4],                 // knees snap to bend the wrong way (feet stay planted)
    spin: 0.5, spinTime: [0.7, 1.3], spinLift: 0.7,        // one leg lifts and its lower part spins a full 360 round the knee
    headSpin: 0.25, headSpinTime: [0.6, 1.1],              // head spins a full 360
    headFlip: 0.35, headFlipAngle: [150, 200], headFlipTime: [0.8, 2.2],   // head snaps upside down, hangs there, snaps back
    crouch: 0.5, crouchDepth: [30, 60], crouchTime: [1, 3], // body drops low and stays there (legs fold up more)
    shiver: 0.6, shiverTime: [0.4, 1], shiverBody: 2.5, shiverNeck: 6, shiverTail: 10, shiverPx: 1.5,
    neckCrane: 0.5, neckCraneAngle: [18, 38], neckCraneTime: [0.7, 2],     // neck snaps up or down and holds
    twitch: 1, twitchEvery: [0.6, 2.4], twitchAngle: [6, 18], twitchHold: [0.12, 0.7],   // head twitches (separate from the glitches above)
  };
  const GLITCH_TYPES = ['kneeFlip', 'spin', 'headSpin', 'headFlip', 'crouch', 'shiver', 'neckCrane'];
  const STOP_DEFAULTS = { poses: 12, idlePoses: 8 };   // stop-motion: poses per walk cycle / per idle cycle (PLAY's creep steps through these)

  /* ---------- loading ---------- */
  function loadImg(src) { return new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error('could not load ' + src)); im.src = src; }); }

  /* make a rig from a parsed JSON config (+ optional stored tuning) */
  function fromConfig(cfg, stored) {
    const R = {
      cfg, name: cfg.name || 'critter',
      G: Object.assign({}, GAIT_DEFAULTS, cfg.gait), GL: Object.assign(clone(GLITCH_DEFAULTS), clone(cfg.glitch || {})), stop: Object.assign({}, STOP_DEFAULTS, cfg.stop),   // cloned: the range arrays get edited by sliders
      PIV: cfg.pivots ? clone(cfg.pivots) : null, pivFrame: cfg.frame || null, pivotsSet: !!cfg.pivots,
      layers: cfg.layers || DEFAULT_LAYERS.slice(), PARTS: {}, ghost: null, F: cfg.frame || 500, groundY: cfg.groundY ?? null, anchorX: cfg.anchorX ?? null, REST: null,
    };
    R.base = baseOf(R);
    if (stored && JSON.stringify(stored.base) === JSON.stringify(R.base)) applyStored(R, stored);
    return R;
  }
  function baseOf(R) { const c = R.cfg; return clone({ gait: c.gait || {}, glitch: c.glitch || {}, stop: c.stop || {}, pivots: c.pivots || null, frame: c.frame || null, groundY: c.groundY ?? null }); }
  function applyStored(R, s) {
    if (s.gait) Object.assign(R.G, s.gait); if (s.glitch) Object.assign(R.GL, s.glitch); if (s.stop) Object.assign(R.stop, s.stop);
    if (s.pivots) { R.PIV = clone(s.pivots); R.pivFrame = s.frame || R.pivFrame; R.pivotsSet = true; }
    if (s.groundY != null) R.groundY = s.groundY;
  }
  function readStore(key) { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) { return null; } }
  function storeOut(R) { return { base: R.base, gait: R.G, glitch: R.GL, stop: R.stop, pivots: R.pivotsSet ? R.PIV : null, frame: R.F, groundY: R.groundY, saved: Date.now() }; }
  function save(R, key) { try { localStorage.setItem(key, JSON.stringify(storeOut(R))); } catch (e) { /* storage full / blocked: tuning just isn't remembered */ } }
  /* the JSON to write back to json_files/critters/<name>_rig.json */
  function configOut(R) {
    const o = clone(R.cfg); o.gait = clone(R.G); o.glitch = clone(R.GL); o.stop = clone(R.stop); o.pivots = R.pivotsSet ? roundPiv(R.PIV) : null; o.frame = R.F; o.groundY = R.groundY;
    o.meta = Object.assign({}, o.meta || {}, { exported: new Date().toISOString() }); return o;
  }
  const roundPiv = P => { const o = {}; for (const k in P) o[k] = [Math.round(P[k][0] * 2) / 2, Math.round(P[k][1] * 2) / 2]; return o; };

  /* fetch the JSON, the sheet and the ghost. opts: { storeKey, base (url prefix for assets, default ''), fallback (config used if fetch fails) } */
  async function load(url, opts = {}) {
    let cfg;
    try { const r = await fetch(url, { cache: 'no-store' }); if (!r.ok) throw new Error(r.status); cfg = await r.json(); }
    catch (e) { if (!opts.fallback) throw new Error('could not load ' + url + ' (' + e.message + ')'); cfg = clone(opts.fallback); }
    const R = fromConfig(cfg, opts.storeKey ? readStore(opts.storeKey) : null);
    R.storeKey = opts.storeKey || null;
    await loadArt(R, opts.base || '');
    return R;
  }
  async function loadArt(R, base) {
    const c = R.cfg, im = await loadImg(base + c.sheet + '?v=' + Date.now());
    const cols = c.cols || 4, rows = c.rows || Math.ceil(Object.keys(c.parts).length / cols), cell = im.naturalWidth / cols;
    R.sheetInfo = { w: im.naturalWidth, h: im.naturalHeight, cols, rows, cell };
    R.F = Math.round(cell);
    if (R.PIV && R.pivFrame && R.pivFrame !== R.F) { const k = R.F / R.pivFrame; for (const key in R.PIV) R.PIV[key] = mul(R.PIV[key], k); if (R.groundY != null) R.groundY *= k; }   // pivots saved at another cell size
    R.pivFrame = R.F;
    cutParts(R, im, cols, cell);
    if (c.ghost) try { const g = await loadImg(base + c.ghost + '?v=' + Date.now()); const v = document.createElement('canvas'); v.width = v.height = R.F; v.getContext('2d').drawImage(g, 0, 0, R.F, R.F); R.ghost = v; } catch (e) { R.ghost = null; }
    if (R.groundY == null) R.groundY = autoGround(R);
    if (!R.PIV) { R.PIV = guessPivots(R); R.pivotsSet = false; }
    fillMissingPivots(R);
    derive(R);
    if (R.anchorX == null) R.anchorX = restAnchorX(R);
    return R;
  }
  /* each part cropped to its bounding box once: PARTS[name] = { c: canvas, x, y } in art px. Anything under alpha 8 counts as empty */
  function cutParts(R, im, cols, cell) {
    R.PARTS = {}; R.tint = {}; const F = R.F;
    for (const [name, idx] of Object.entries(R.cfg.parts)) {
      const c = document.createElement('canvas'); c.width = c.height = F; const x = c.getContext('2d', { willReadFrequently: true });
      x.imageSmoothingQuality = 'high';
      x.drawImage(im, (idx % cols) * cell, Math.floor(idx / cols) * cell, cell, cell, 0, 0, F, F);
      const d = x.getImageData(0, 0, F, F).data; let x0 = F, y0 = F, x1 = -1, y1 = -1;
      for (let y = 0; y < F; y++) for (let i = 0; i < F; i++) if (d[(y * F + i) * 4 + 3] > 8) { if (i < x0) x0 = i; if (i > x1) x1 = i; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      if (x1 < 0) { R.PARTS[name] = null; continue; }
      x0 = Math.max(0, x0 - 2); y0 = Math.max(0, y0 - 2); x1 = Math.min(F - 1, x1 + 2); y1 = Math.min(F - 1, y1 + 2);
      const o = document.createElement('canvas'); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1; o.getContext('2d').drawImage(c, -x0, -y0);
      R.PARTS[name] = { c: o, x: x0, y: y0 };
    }
  }
  function partPixels(R, name, minA = 60) {   // -> [[x,y], ...] opaque pixels of a part in art px (cached)
    R._px = R._px || {}; if (R._px[name]) return R._px[name];
    const p = R.PARTS[name]; if (!p) return (R._px[name] = []);
    const d = p.c.getContext('2d').getImageData(0, 0, p.c.width, p.c.height).data, out = [];
    for (let y = 0; y < p.c.height; y++) for (let x = 0; x < p.c.width; x++) if (d[(y * p.c.width + x) * 4 + 3] > minA) out.push([p.x + x, p.y + y]);
    return (R._px[name] = out);
  }
  function autoGround(R) {   // lowest opaque row of any leg part = the floor
    let g = 0; for (const [n, p] of Object.entries(R.PARTS)) if (p && /Bot$|Toe$|Foot$/.test(n)) g = Math.max(g, p.y + p.c.height - 3);
    return g || R.F - 1;
  }

  /* ---------- GUESS JOINTS from the art ----------
     joint between two pieces = middle of where they overlap (or of their closest points if they only touch).
     shoulder / hip = the far end of the top piece (away from the knee), nudged a little inside it.
     foot tip = the far end of the front bottom piece. Body turn point = middle of the body. */
  function centroid(pts) { if (!pts.length) return null; let x = 0, y = 0; for (const p of pts) { x += p[0]; y += p[1]; } return [x / pts.length, y / pts.length]; }
  function jointOf(R, a, b) {
    const A = partPixels(R, a), B = partPixels(R, b); if (!A.length || !B.length) return null;
    const set = new Set(B.map(p => p[0] + ',' + p[1])), both = A.filter(p => set.has(p[0] + ',' + p[1]));
    if (both.length > 8) return centroid(both);
    const sa = A.filter((_, i) => i % Math.max(1, Math.floor(A.length / 500)) === 0), sb = B.filter((_, i) => i % Math.max(1, Math.floor(B.length / 500)) === 0);
    let best = Infinity, m = null; for (const p of sa) for (const q of sb) { const d = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2; if (d < best) { best = d; m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; } }
    return m;
  }
  function farEnd(R, name, from, frac = 0.06, inset = 0.05) {   // centroid of the pixels farthest from `from`, nudged back toward it
    const P = partPixels(R, name); if (!P.length || !from) return null;
    const ds = P.map(p => (p[0] - from[0]) ** 2 + (p[1] - from[1]) ** 2), sorted = ds.slice().sort((a, b) => b - a), cut = sorted[Math.max(0, Math.floor(P.length * frac) - 1)];
    const e = centroid(P.filter((_, i) => ds[i] >= cut)); return e ? add(e, mul(sub(from, e), inset)) : null;
  }
  function guessPivots(R) {
    const P = {}, j = (a, b) => jointOf(R, a, b);
    P.body = centroid(partPixels(R, 'body')) || [R.F / 2, R.F / 3];
    P.neckBase = j('neck', 'body'); P.headJoint = j('head', 'neck'); P.tailBase = j('tail', 'body');
    for (const s of FRONT) { P[s + 'Knee'] = j(s + 'Top', s + 'Bot'); P[s + 'Shoulder'] = farEnd(R, s + 'Top', P[s + 'Knee']); P[s + 'Tip'] = farEnd(R, s + 'Bot', P[s + 'Knee'], 0.04, 0.02); }
    for (const s of BACK) { P[s + 'Knee'] = j(s + 'Thigh', s + 'Shin'); P[s + 'Ankle'] = j(s + 'Shin', s + 'Foot'); P[s + 'Ball'] = j(s + 'Foot', s + 'Toe'); P[s + 'Hip'] = farEnd(R, s + 'Thigh', P[s + 'Knee']); }
    for (const k in P) if (!P[k]) delete P[k]; else P[k] = [Math.round(P[k][0] * 2) / 2, Math.round(P[k][1] * 2) / 2];
    return P;
  }
  function fillMissingPivots(R) {   // any joint the guess couldn't place: drop it somewhere sane so nothing is NaN
    const F = R.F, P = R.PIV, gy = R.groundY ?? F - 1, def = {
      body: [F * .45, F * .3], neckBase: [F * .58, F * .2], headJoint: [F * .66, F * .15], tailBase: [F * .25, F * .38],
      nfShoulder: [F * .56, F * .38], nfKnee: [F * .62, F * .62], nfTip: [F * .7, gy], ffShoulder: [F * .52, F * .38], ffKnee: [F * .56, F * .62], ffTip: [F * .62, gy],
      nbHip: [F * .3, F * .4], nbKnee: [F * .36, F * .58], nbAnkle: [F * .3, F * .8], nbBall: [F * .34, gy - 4], fbHip: [F * .26, F * .4], fbKnee: [F * .32, F * .58], fbAnkle: [F * .26, F * .8], fbBall: [F * .3, gy - 4] };
    for (const [k] of PIVOTS) if (!P[k] || !isFinite(P[k][0]) || !isFinite(P[k][1])) P[k] = def[k];
  }

  /* ---------- rest-pose numbers from the pivots ---------- */
  function derive(R) {
    const P = R.PIV, L = {};
    for (const s of FRONT) L[s] = { up: len(sub(P[s + 'Knee'], P[s + 'Shoulder'])), lo: len(sub(P[s + 'Tip'], P[s + 'Knee'])),
      bend: Math.sign(cross(sub(P[s + 'Tip'], P[s + 'Shoulder']), sub(P[s + 'Knee'], P[s + 'Shoulder']))) || 1 };
    for (const s of BACK) L[s] = { th: len(sub(P[s + 'Knee'], P[s + 'Hip'])), sh: len(sub(P[s + 'Ankle'], P[s + 'Knee'])), ft: len(sub(P[s + 'Ball'], P[s + 'Ankle'])),
      aFoot: ang(P[s + 'Ankle'], P[s + 'Ball']), bend: Math.sign(cross(sub(P[s + 'Ankle'], P[s + 'Hip']), sub(P[s + 'Knee'], P[s + 'Hip']))) || 1 };
    R.REST = L;
  }
  function restAnchorX(R) { const P = R.PIV; return (P.nfTip[0] + P.ffTip[0] + P.nbBall[0] + P.fbBall[0]) / 4; }   // the middle of his feet = his x in the level

  /* 2-bone IK: from A, bones L1 then L2, reach for T. bend = +1 / -1 side the middle joint goes. -> { j, e, ok } */
  function ik2(A, T, L1, L2, bend) {
    const v = sub(T, A); let d = len(v); const d0 = d, lo = Math.abs(L1 - L2) + 1e-3, hi = L1 + L2 - 1e-3;
    if (d > hi) d = hi; if (d < lo) d = lo;
    const ok = Math.abs(d - d0) < 0.75;   // misses under 3/4 px don't count (invisible)
    const base = Math.atan2(v[1], v[0]), a = Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
    return { j: add(A, mul(dir(base + bend * a), L1)), e: add(A, mul(dir(base), d)), ok };
  }

  /* foot path over one cycle (p 0..1): planted + sliding back for duty, then lifts and arcs forward.
     swing = fold / curl amount (peaks early, flat again by 80% so the foot reaches out before it lands) */
  function footPath(G, p, lift, reach) {
    const du = G.duty, s = G.stride;
    if (p < du) return { x: reach + s * (0.5 - p / du), y: 0, swing: 0, planted: true };
    const q = (p - du) / (1 - du), pk = G.swingPeak, w = q < pk ? 0.5 * q / pk : 0.5 + 0.5 * (q - pk) / (1 - pk);
    return { x: reach + s * (-0.5 + smooth(q)), y: -lift * Math.sin(Math.PI * w), swing: q < 0.8 ? Math.sin(Math.PI * q / 0.8) : 0, planted: false };
  }

  /* ---------- THE POSE ----------
     opts: { mode: 'walk' | 'idle' | 'rest', phase: 0..1 (of a walk cycle or an idle cycle), gl: glitch.out, headExtra: degrees }
     -> { xf: { part: { A0, A, th } }, joints for the bones view, legs: [{ key, ok, planted, target }] } */
  function pose(R, opts = {}) {
    const G = R.G, P = R.PIV, L = R.REST, mode = opts.mode || 'walk', t = fr(opts.phase || 0), gl = opts.gl || null, walk = mode === 'walk';
    let bodyDy = G.bodyY, bodyRot = 0, neckRot = 0, headRot = 0, tailRot = 0, jx = 0;
    if (walk) {
      const bt = fr(t - G.bobPhase); bodyDy += G.bob * 0.5 * (1 - Math.cos(4 * Math.PI * bt)) - G.bob * 0.5;   // lowest twice a cycle (two footfalls)
      bodyRot = G.pitch * D2R * Math.sin(TAU * t);
      neckRot = G.neckSway * D2R * Math.sin(TAU * fr(t - G.headLag));
      headRot = G.headNod * D2R * Math.sin(4 * Math.PI * fr(t - G.headLag - G.bobPhase));
      tailRot = G.tailSway * D2R * Math.sin(TAU * fr(t - G.tailLag));
    } else if (mode === 'idle') {
      bodyDy += G.breathe * 0.5 * (1 - Math.cos(TAU * t));
      neckRot = G.idleNeck * D2R * Math.sin(TAU * fr(t - 0.15));
      headRot = G.idleHead * D2R * Math.sin(TAU * fr(t - 0.3));
      tailRot = G.idleTail * D2R * Math.sin(TAU * fr(t - 0.25));
    }
    if (gl) { bodyDy += gl.bodyY || 0; bodyRot += (gl.bodyRot || 0) * D2R; neckRot += (gl.neck || 0) * D2R; headRot += (gl.head || 0) * D2R; tailRot += (gl.tail || 0) * D2R; jx = gl.jx || 0; }
    headRot += (opts.headExtra || 0) * D2R;
    const build = sink => {
      const dy = bodyDy + sink, bodyAt = add(P.body, [jx, dy]);
      const B = p => add(rot(p, P.body, bodyRot), [jx, dy]);                    // body transform
      const neckAt = B(P.neckBase), N = p => rot(B(p), neckAt, neckRot);        // neck transform
      const headAt = N(P.headJoint);
      const xf = {
        body: { A0: P.body, A: bodyAt, th: bodyRot },
        neck: { A0: P.neckBase, A: neckAt, th: bodyRot + neckRot },
        head: { A0: P.headJoint, A: headAt, th: bodyRot + neckRot + headRot },
        tail: { A0: P.tailBase, A: B(P.tailBase), th: bodyRot + tailRot },
      };
      const o = { xf, mode, bodyDy: dy, sink, bodyRot, neckAt, headAt, legs: [] };
      for (const s of LEGS) {
        const far = s[0] === 'f', front = s[1] === 'f';
        const ph = t - (far ? G.farPhase : 0) - (front ? G.frontLag : 0);
        const f = walk ? footPath(G, fr(ph), front ? G.fLift : G.bLift, front ? G.fReach : G.bReach) : { x: 0, y: 0, swing: 0, planted: true };
        const flip = gl && gl.flip && gl.flip[s] ? -1 : 1, spin = gl && gl.spin && gl.spin.leg === s ? gl.spin : null;
        if (spin) { f.y -= spin.lift * (front ? G.fLift + 40 : G.bLift + 40); f.planted = false; }
        const L = front ? frontLeg(R, s, B, f, flip, spin, xf) : backLeg(R, s, B, f, flip, spin, xf);
        L.spin = !!spin; if (spin) L.ok = true; o.legs.push(L);   // a spinning leg is off the floor on purpose
      }
      return o;
    };
    let o = build(0);
    /* AUTO SINK: his legs are nearly straight, so a stretched leg can't reach its foot. Drop the body just enough that every
       foot can (a stiff-legged lurch). autoSink 0 = off (feet float instead), 1 = always reach */
    if (G.autoSink > 0) {
      let need = 0;
      for (const L of o.legs) { if (L.spin) continue; const dx = L.reachTo[0] - L.root[0], dy = L.reachTo[1] - L.root[1], hi2 = L.hi * L.hi;
        if (dy > 0 && hi2 > dx * dx) need = Math.max(need, dy - Math.sqrt(hi2 - dx * dx)); }
      if (need > 0.25) o = build(need * G.autoSink);
    }
    return o;
  }
  function frontLeg(R, s, B, f, flip, spin, xf) {
    const P = R.PIV, L = R.REST[s], S0 = P[s + 'Shoulder'], K0 = P[s + 'Knee'], T0 = P[s + 'Tip'];
    const S = B(S0), T = [T0[0] + f.x, T0[1] + f.y];
    const k = ik2(S, T, L.up, L.lo, L.bend * flip);
    let K = k.j, E = k.e, aLo = ang(K, E);
    if (spin) { aLo += spin.ang; E = add(K, mul(dir(aLo), L.lo)); }
    xf[s + 'Top'] = { A0: S0, A: S, th: ang(S, K) - ang(S0, K0) };
    xf[s + 'Bot'] = { A0: K0, A: K, th: aLo - ang(K0, T0) };
    return { key: s, front: true, ok: k.ok, planted: f.planted, target: T, pts: [S, K, E], root: S, reachTo: T, hi: L.up + L.lo - 2e-3 };
  }
  function backLeg(R, s, B, f, flip, spin, xf) {
    const G = R.G, P = R.PIV, L = R.REST[s], H0 = P[s + 'Hip'], K0 = P[s + 'Knee'], A0 = P[s + 'Ankle'], B0 = P[s + 'Ball'];
    const H = B(H0), T = [B0[0] + f.x, B0[1] + f.y];
    const lean = wrapPI(ang(H, T) - ang(H0, B0));                                    // how far the whole leg leans from its rest line
    let aFoot = L.aFoot + G.footLean * lean + G.footFold * D2R * f.swing;            // foot angle: leans with the leg, folds back in the swing
    const At = sub(T, mul(dir(aFoot), L.ft));                                        // ankle target
    const k = ik2(H, At, L.th, L.sh, L.bend * flip);
    let K = k.j, An = k.e, aSh = ang(K, An), Bl = add(An, mul(dir(aFoot), L.ft)), toe = G.toeCurl * D2R * f.swing;
    if (spin) { aSh += spin.ang; aFoot += spin.ang; An = add(K, mul(dir(aSh), L.sh)); Bl = add(An, mul(dir(aFoot), L.ft)); toe += spin.ang; }
    else toe += (aFoot - L.aFoot) * (f.planted ? 0 : 1);                             // planted: toe stays flat on the floor
    xf[s + 'Thigh'] = { A0: H0, A: H, th: ang(H, K) - ang(H0, K0) };
    xf[s + 'Shin'] = { A0: K0, A: K, th: aSh - ang(K0, A0) };
    xf[s + 'Foot'] = { A0: A0, A: An, th: aFoot - L.aFoot };
    xf[s + 'Toe'] = { A0: B0, A: Bl, th: toe };
    return { key: s, front: false, ok: k.ok, planted: f.planted, target: T, pts: [H, K, An, Bl], root: H, reachTo: At, hi: L.th + L.sh - 2e-3 };
  }

  /* ---------- drawing ---------- */
  function tinted(R, name, color, amt) {
    const key = color + '|' + amt, t = R.tint[name]; if (t && t.key === key) return t;
    const p = R.PARTS[name]; if (!p) return null; const c = document.createElement('canvas'); c.width = p.c.width; c.height = p.c.height; const x = c.getContext('2d');
    x.drawImage(p.c, 0, 0); x.globalCompositeOperation = 'source-atop'; x.globalAlpha = amt; x.fillStyle = color; x.fillRect(0, 0, c.width, c.height);
    return (R.tint[name] = { c, x: p.x, y: p.y, key });
  }
  /* draw the whole puppet onto ctx (already in art space: 1 unit = 1 art px, facing right). opts: { far: false to hide far legs, highlight: part name } */
  function draw(ctx, R, o, opts = {}) {
    for (const name of R.layers) {
      if (opts.far === false && (name[0] === 'f' && (name[1] === 'f' || name[1] === 'b'))) continue;
      const x = o.xf[name], p = opts.highlight && opts.highlight !== name ? tinted(R, name, '#170032', 0.55) : R.PARTS[name]; if (!x || !p) continue;
      ctx.save(); ctx.translate(x.A[0], x.A[1]); ctx.rotate(x.th); ctx.translate(-x.A0[0], -x.A0[1]); ctx.drawImage(p.c, p.x, p.y); ctx.restore();
    }
  }
  function drawRest(ctx, R, alpha = 0.85) { ctx.globalAlpha = alpha; for (const n of R.layers) { const p = R.PARTS[n]; if (p) ctx.drawImage(p.c, p.x, p.y); } ctx.globalAlpha = 1; }

  /* ---------- GLITCHES ----------
     state = newGlitch(); stepGlitch(R, state, dt, amount) each tick; pass state.out to pose().
     Motion only updates GL.fps times a second (hard snaps, stop-motion). amount 0 = calm (no glitches, no twitch). */
  function newGlitch() { return { acc: 0, next: 0.8 + Math.random() * 1.5, ev: [], tw: { a: 0, t: 0.5 + Math.random(), q: [] }, out: blankOut(), label: '' }; }
  function blankOut() { return { flip: {}, spin: null, head: 0, neck: 0, bodyY: 0, bodyRot: 0, tail: 0, jx: 0 }; }
  function startGlitch(R, g, type) {
    const C = R.GL, sg = Math.random() < 0.5 ? -1 : 1; let e = { type, t: 0 };
    if (type === 'kneeFlip') { const r = Math.random(); e.legs = r < 0.45 ? [pick(LEGS)] : r < 0.65 ? FRONT.slice() : r < 0.85 ? BACK.slice() : LEGS.slice(); e.dur = rand(C.kneeFlipTime); }
    else if (type === 'spin') { e.leg = Math.random() < 0.7 ? pick(['nf', 'nb']) : pick(['ff', 'fb']); e.sg = sg; e.dur = rand(C.spinTime); }
    else if (type === 'headSpin') { e.sg = sg; e.dur = rand(C.headSpinTime); }
    else if (type === 'headFlip') { e.angle = sg * rand(C.headFlipAngle); e.dur = rand(C.headFlipTime); }
    else if (type === 'crouch') { e.depth = rand(C.crouchDepth); e.dur = rand(C.crouchTime); }
    else if (type === 'shiver') { e.dur = rand(C.shiverTime); }
    else if (type === 'neckCrane') { e.angle = (Math.random() < 0.5 ? -1 : 1) * rand(C.neckCraneAngle); e.dur = rand(C.neckCraneTime); }
    else return null;
    g.ev = g.ev.filter(x => x.type !== type && !(type === 'headSpin' && x.type === 'headFlip') && !(type === 'headFlip' && x.type === 'headSpin'));
    g.ev.push(e); return e;
  }
  function stepGlitch(R, g, dt, amount = 1, opts = {}) {   // opts.calm: start no new glitches (running ones and the twitch carry on)
    const C = R.GL, tick = 1 / Math.max(1, C.fps), a = (C.amount ?? 1) * amount;
    g.acc += dt; if (g.acc < tick) return g.out;
    const n = Math.min(10, Math.floor(g.acc / tick)); g.acc -= n * tick; const step = n * tick;
    for (const e of g.ev) e.t += step;
    g.ev = g.ev.filter(e => e.t < e.dur);
    if (a > 0 && !opts.calm) {
      g.next -= step;
      if (g.next <= 0) {
        const w = GLITCH_TYPES.map(k => g.ev.some(e => e.type === k) ? 0 : Math.max(0, C[k] || 0)), sum = w.reduce((s, x) => s + x, 0);
        if (sum > 0) { let r = Math.random() * sum, i = 0; while (r > w[i] && i < w.length - 1) { r -= w[i]; i++; } startGlitch(R, g, GLITCH_TYPES[i]); }
        g.next = rand(C.every) / Math.max(0.2, a);
      }
    } else if (a <= 0) g.ev.length = 0;
    // twitch: straight for a while, snap to an angle, hold, snap back (or on to another angle)
    const T = g.tw;
    if (a > 0 && C.twitch > 0) {
      T.t -= step;
      if (T.t <= 0) {
        if (T.q.length) { T.a = T.q.shift(); T.t = T.q.length ? 0.05 : rand(C.twitchHold); }
        else if (T.a && Math.random() < 0.6) { T.a = 0; T.t = rand(C.twitchEvery) / Math.max(0.3, a * C.twitch); }
        else if (Math.random() < 0.2) { const b = T.a; for (let i = 0, m = 3 + Math.floor(Math.random() * 4); i < m; i++) T.q.push(b + (i % 2 ? -1 : 1) * rand([2, 6])); T.q.push(b); T.t = 0; }
        else { T.a = (Math.random() < 0.5 ? -1 : 1) * rand(C.twitchAngle) * Math.min(1, a); T.t = rand(C.twitchHold); }
      }
    } else { T.a = 0; T.q.length = 0; }
    // build the output from whatever is running
    const o = blankOut(); o.head = T.a; const names = [];
    for (const e of g.ev) {
      const u = clamp(e.t / e.dur, 0, 1); names.push(e.type);
      if (e.type === 'kneeFlip') for (const l of e.legs) o.flip[l] = true;
      else if (e.type === 'spin') o.spin = { leg: e.leg, ang: e.sg * TAU * clamp((u - 0.15) / 0.7, 0, 1), lift: C.spinLift * Math.min(1, u * 6, (1 - u) * 6) };
      else if (e.type === 'headSpin') o.head += e.sg * 360 * u;
      else if (e.type === 'headFlip') o.head += e.angle;
      else if (e.type === 'crouch') { o.bodyY += e.depth; o.bodyRot += 4; }
      else if (e.type === 'shiver') { const r = () => Math.random() * 2 - 1; o.bodyRot += r() * C.shiverBody; o.neck += r() * C.shiverNeck; o.tail += r() * C.shiverTail; o.jx += r() * C.shiverPx; }
      else if (e.type === 'neckCrane') o.neck += e.angle;
    }
    g.out = o; g.label = names.join(' + '); return o;
  }

  /* walking speed numbers: art px a planted foot slides per second / per stop-motion pose */
  const groundSpeed = R => R.G.stride / R.G.duty / R.G.cycleSec;
  const stepPx = R => R.G.stride / R.G.duty / R.stop.poses;

  /* live updates: when another tool (Puppet Rig) saves to localStorage, re-apply here. cb(R) after. */
  function watch(R, cb) {
    if (!R.storeKey || typeof addEventListener !== 'function') return;
    addEventListener('storage', e => {
      if (e.key !== R.storeKey || !e.newValue) return;
      try { const s = JSON.parse(e.newValue); if (JSON.stringify(s.base) !== JSON.stringify(R.base)) return; applyStored(R, s);
        if (s.frame && s.frame !== R.F && s.pivots) { const k = R.F / s.frame; for (const key in R.PIV) R.PIV[key] = mul(R.PIV[key], k); }
        fillMissingPivots(R); derive(R); R.anchorX = R.cfg.anchorX ?? restAnchorX(R); if (cb) cb(R); } catch (err) { console.warn('[puppetRig] bad stored tuning', err); }
    });
  }

  window.PuppetRig = {
    PIVOTS, CHAINS, LEGS, LEG_NAME, FRONT, BACK, DEFAULT_LAYERS, GAIT_DEFAULTS, GLITCH_DEFAULTS, GLITCH_TYPES, STOP_DEFAULTS,
    load, loadArt, fromConfig, save, readStore, configOut, storeOut, guessPivots, fillMissingPivots, derive, restAnchorX, autoGround,
    pose, draw, drawRest, newGlitch, stepGlitch, startGlitch, groundSpeed, stepPx, watch, footPath, ik2,
    util: { sub, add, mul, len, ang, dir, rot, fr, clamp, clone },
  };
})();
