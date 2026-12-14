/* ======================================================================
   PUPPET RIG CORE v2: live, all-code puppet animation for critters (the Spindler, Swarm, ...)
   Plain script, no DOM needed except canvases. Exposes window.PuppetRig.
   Used by tools/puppetRig.html (tuning bench), tools/play.html (live in the level) and tools/swarmLab.html,
   so what you tune is exactly what plays.

   ART: one sheet, a grid of cols x rows square cells, each part drawn IN PLACE on the full standing pose
   (stacked together = the full critter), facing right. Parts are named in the rig JSON (parts: { name: cell index },
   index read left->right, top->bottom from 0). Art space = px of one cell (F), x right, y down. groundY = floor.

   SKELETON (rig JSON "skeleton"): a list of BONES, each drawing one part and turning round its joint:
     { id, part, parent, joint: 'pivotKey', end: 'pivotKey' (only where a length is needed), role: neck|head|tail, label }
     copies:  { id, copyOf: 'boneId', rot: deg, scale, z }   same art again, turned round the same joint (fingers, toes)
     chain:   { id, chain: { part, end, tip, tipJoint, tipEnd }, parent, joint, role: 'tail' }
              the drawn bone, then copies laid end to end, each tailTaper x the last, bending toward the drawn tip piece
   LEGS: { id, label, group: front|back, ik: [upper, lower], foot (optional), digits: [...] (optional), far: true }
     2-bone IK from the parent to the lower bone's end (no foot) or to the ankle (foot angle chosen first, then IK),
     digits (toes / claws) ride the end: flat on the floor while planted, curl in the swing.
   FAR LIMBS: legs drawn by hand (the Spindler) OR  "far": { from: [legIds] } = copies of the near limbs, darker,
     shifted by farDx / farDy, half a cycle apart (Swarm).
   PIVOTS: every joint / end is a named point in art px (JSON "pivots"); null = guessed from where the parts overlap.
   v3 (the Manticore), all optional, old rigs move exactly as before:
     BLADE: leg { blade: boneId } = a shoulder-blade bone between the body and the leg's upper bone (it may have no art yet).
       It swings with the leg (bladeSwing) and rises while the leg holds weight (bladeLift, peak at bladePeak): the lion shoulder roll.
     SPINE: role 'chest' / 'rump' bones rock with the front / back legs (chestRock / rumpRock); headSteady keeps the head level.
     FRONT FOOT: a front leg with a foot (wrist + paw) uses fFootLean / fFootFold / fToeCurl.
     WINGS: skeleton.wings [{ id, arm, fingers: [..], panels: [{ from, to, lobes }], color, edge }]; bones with role
       'wingArm' / 'wingFinger' (k = finger index) sway with the walk; the webbing between bones is DRAWN IN CODE
       (follows the bones' centre lines, scalloped trailing edge). Far wing = darker copy (wingFarDark > 0).
     CORDS: skeleton.cords [{ id, from, a, to, b, w0, w1, color, alpha, beads }] = a bendy stroke DRAWN IN CODE from pivot a
       (riding bone `from`) to pivot b (riding bone `to`); each end leaves along its bone's turn, so the spine / neck curve smoothly
       when the bones rock instead of looking like stiff sticks. beads = knobs along it (vertebrae). Its id can go in "layers".
     SHEETS: cfg.sheets [{ sheet, cols, parts }] = extra art sheets (same cell size / in-place drawing as the main one), e.g. muscles.
     RIDERS: bone { rider: true } = rides its parent with no turn of its own (a muscle on a bone); riders on a leg get far copies.
     SOFTS: skeleton.softs [{ id, color, alpha, group, pts: [[bone, x, y], ...] }] = a soft closed shape DRAWN IN CODE through
       points that each ride their own bone, so it stretches between bones (belly, lat, neck muscles). Its id can go in "layers".
     FLEX: rider { flex: boneId, flexAmt } = squash and stretch: the more the joint between its bone and `flex` bends,
       the shorter and fatter the muscle gets (along / across its own long axis, about its middle): muscleSquash / muscleBulge.
       soft { far: true } also gets a darker copy riding the far legs.
     GROUPS: bone / cord / soft { group: 'muscle' } fades with muscleAlpha, { group: 'skin' } with skinAlpha, everything else with boneAlpha (both 1 = as before).
     DESPECK: cfg.despeck = drop stray islands smaller than this many px from each part (eraser crumbs that would orbit).

   ANGLES: radians in code, degrees in the JSON / sliders. Canvas convention: + = clockwise on screen.
   A bone's pose is an affine matrix W (rest space -> world); its art is drawn with W x R0 (R0 = where a copy sits).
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
  /* affine matrices like canvas: [a, b, c, d, e, f] -> x' = a x + c y + e, y' = b x + d y + f */
  const M_I = [1, 0, 0, 1, 0, 0];
  const mm = (A, B) => [A[0] * B[0] + A[2] * B[1], A[1] * B[0] + A[3] * B[1], A[0] * B[2] + A[2] * B[3], A[1] * B[2] + A[3] * B[3], A[0] * B[4] + A[2] * B[5] + A[4], A[1] * B[4] + A[3] * B[5] + A[5]];
  const mT = (x, y) => [1, 0, 0, 1, x, y], mR = t => { const c = Math.cos(t), s = Math.sin(t); return [c, s, -s, c, 0, 0]; };
  const mApply = (M, p) => [M[0] * p[0] + M[2] * p[1] + M[4], M[1] * p[0] + M[3] * p[1] + M[5]];
  const rotAbout = (J, t) => t ? mm(mT(J[0], J[1]), mm(mR(t), mT(-J[0], -J[1]))) : M_I;
  const place = (A, t, J) => mm(mT(A[0], A[1]), mm(mR(t), mT(-J[0], -J[1])));            // rest point J lands on A, turned t
  const placeS = (A, t, s, J) => mm(mT(A[0], A[1]), mm(mR(t), mm([s, 0, 0, s, 0, 0], mT(-J[0], -J[1]))));

  /* ---------- the Spindler's skeleton (also the fallback when a config has no skeleton block) ---------- */
  const SPINDLER_SKELETON = {
    bones: [
      { id: 'body', part: 'body', joint: 'body', label: 'Body turn point' },
      { id: 'neck', part: 'neck', parent: 'body', joint: 'neckBase', role: 'neck', label: 'Neck base (neck turns here)' },
      { id: 'head', part: 'head', parent: 'neck', joint: 'headJoint', role: 'head', label: 'Head joint (head turns here)' },
      { id: 'tail', part: 'tail', parent: 'body', joint: 'tailBase', role: 'tail', label: 'Tail base' },
      { id: 'nfTop', part: 'nfTop', parent: 'body', joint: 'nfShoulder', label: 'Near front: shoulder' }, { id: 'nfBot', part: 'nfBot', parent: 'nfTop', joint: 'nfKnee', end: 'nfTip', label: 'Near front: knee', endLabel: 'Near front: foot tip' },
      { id: 'ffTop', part: 'ffTop', parent: 'body', joint: 'ffShoulder', label: 'Far front: shoulder' }, { id: 'ffBot', part: 'ffBot', parent: 'ffTop', joint: 'ffKnee', end: 'ffTip', label: 'Far front: knee', endLabel: 'Far front: foot tip' },
      { id: 'nbThigh', part: 'nbThigh', parent: 'body', joint: 'nbHip', label: 'Near back: hip' }, { id: 'nbShin', part: 'nbShin', parent: 'nbThigh', joint: 'nbKnee', label: 'Near back: knee' },
      { id: 'nbFoot', part: 'nbFoot', parent: 'nbShin', joint: 'nbAnkle', label: 'Near back: ankle' }, { id: 'nbToe', part: 'nbToe', parent: 'nbFoot', joint: 'nbBall', label: 'Near back: toe joint' },
      { id: 'fbThigh', part: 'fbThigh', parent: 'body', joint: 'fbHip', label: 'Far back: hip' }, { id: 'fbShin', part: 'fbShin', parent: 'fbThigh', joint: 'fbKnee', label: 'Far back: knee' },
      { id: 'fbFoot', part: 'fbFoot', parent: 'fbShin', joint: 'fbAnkle', label: 'Far back: ankle' }, { id: 'fbToe', part: 'fbToe', parent: 'fbFoot', joint: 'fbBall', label: 'Far back: toe joint' },
    ],
    legs: [
      { id: 'nb', label: 'near back', group: 'back', ik: ['nbThigh', 'nbShin'], foot: 'nbFoot', digits: ['nbToe'] },
      { id: 'nf', label: 'near front', group: 'front', ik: ['nfTop', 'nfBot'] },
      { id: 'fb', label: 'far back', group: 'back', ik: ['fbThigh', 'fbShin'], foot: 'fbFoot', digits: ['fbToe'], far: true },
      { id: 'ff', label: 'far front', group: 'front', ik: ['ffTop', 'ffBot'], far: true },
    ],
  };
  const DEFAULT_LAYERS = ['ffBot', 'ffTop', 'fbToe', 'fbFoot', 'fbShin', 'fbThigh', 'neck', 'head', 'body', 'nbToe', 'nbFoot', 'nbShin', 'nbThigh', 'nfBot', 'nfTop', 'tail'];

  const GAIT_DEFAULTS = {
    cycleSec: 2.4, duty: 0.72, stride: 70, frontLag: 0.25, swingPeak: 0.35, farPhase: 0.5, autoSink: 1,
    bob: 3, bobPhase: 0.1, pitch: 1.5, bodyY: 0, neckSway: 4, headNod: 3, headLag: 0.1, tailSway: 5, tailLag: 0.2,
    fLift: 55, fReach: 0, bLift: 45, bReach: 0, footLean: 0.3, footFold: 45, toeCurl: 35,
    idleSec: 3.2, breathe: 3, idleNeck: 4, idleHead: 3, idleTail: 4,
    // v2: only used by rigs that have the matching bits
    fDrop: 0, bDrop: 0, fCurl: 30,                     // drop = planted feet / claws sit this much lower than drawn; fCurl = claw curl in the swing (legs with no foot)
    tailTaper: 0.85, tailWave: 0.08, tailWaveAmp: 0.7, // tail chain: each bone x taper; wave = lag per bone; amp = sway per bone after the first (x tailSway)
    farDx: -14, farDy: -6, farDark: 0.45, spread: 1,   // copied far limbs: shift + darkness; spread x the fingers' / toes' angles
    // v3: only used by rigs that have the matching bits (front feet, blades, chest / rump roles, wings)
    fFootLean: 0.3, fFootFold: 60, fToeCurl: 30,
    fLegDx: 0, fLegDy: 0, bLegDx: 0, bLegDy: 0,          // slide a whole leg (on top of the JSON leg "shift")       // front leg with a wrist + paw: paw flips back in the swing
    bladeSwing: 0, bladeLift: 0, bladePeak: 0.6, neckCarry: 0, headCarry: 0,       // shoulder blade: swings with the leg, rises while it holds weight
    chestRock: 0, rumpRock: 0, headSteady: 0,          // spine rock with the front / back legs; head keeps level (0..1)
    wingOpen: 0, wingSpread: 0, wingSway: 0, wingLag: 0.12, wingFlex: 0, wingRipple: 0.06, wingIdle: 0,
    wingFarDark: 0, wingFarDx: 0, wingFarDy: 0,        // far wing: 0 = none
    webAlpha: 1, boneAlpha: 1, muscleAlpha: 1, muscleSquash: 0, muscleBulge: 1, skinAlpha: 1, webSag: 0.1, webLobes: 2, webLobeDepth: 6, webShade: 0.35, webEdge: 2.5, webInset: 0,
  };
  const GLITCH_DEFAULTS = {
    amount: 1, fps: 10, every: [1.4, 3.8],
    kneeFlip: 1, kneeFlipTime: [0.8, 2.4], spin: 0.5, spinTime: [0.7, 1.3], spinLift: 0.7,
    headSpin: 0.25, headSpinTime: [0.6, 1.1], headFlip: 0.35, headFlipAngle: [150, 200], headFlipTime: [0.8, 2.2],
    crouch: 0.5, crouchDepth: [30, 60], crouchTime: [1, 3], shiver: 0.6, shiverTime: [0.4, 1], shiverBody: 2.5, shiverNeck: 6, shiverTail: 10, shiverPx: 1.5,
    neckCrane: 0.5, neckCraneAngle: [18, 38], neckCraneTime: [0.7, 2],
    twitch: 1, twitchEvery: [0.6, 2.4], twitchAngle: [6, 18], twitchHold: [0.12, 0.7],
  };
  const GLITCH_TYPES = ['kneeFlip', 'spin', 'headSpin', 'headFlip', 'crouch', 'shiver', 'neckCrane'];
  const STOP_DEFAULTS = { poses: 12, idlePoses: 8 };

  /* ---------- config -> rig ---------- */
  function loadImg(src) { return new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error('could not load ' + src)); im.src = src; }); }
  function fromConfig(cfg, stored) {
    const R = {
      cfg, name: cfg.name || 'critter', SK: cfg.skeleton || SPINDLER_SKELETON,
      G: Object.assign({}, GAIT_DEFAULTS, cfg.gait), GL: Object.assign(clone(GLITCH_DEFAULTS), clone(cfg.glitch || {})), stop: Object.assign({}, STOP_DEFAULTS, cfg.stop),
      PIV: cfg.pivots ? clone(cfg.pivots) : null, pivFrame: cfg.frame || null, pivotsSet: !!cfg.pivots,
      layers: cfg.layers || (cfg.skeleton ? null : DEFAULT_LAYERS.slice()), PARTS: {}, ghost: null, F: cfg.frame || 500, groundY: cfg.groundY ?? null, anchorX: cfg.anchorX ?? null,
    };
    buildKeys(R);
    R.base = baseOf(R);
    if (stored && JSON.stringify(stored.base) === JSON.stringify(R.base)) applyStored(R, stored);
    return R;
  }
  /* the editable points (PIVOTS: [key, label]) and the lines the pivot editor draws between them */
  function buildKeys(R) {
    const SK = R.SK, P = [], seen = new Set(), lines = [], partOf = {}, B = {};
    const addKey = (k, label, part) => { if (!k || seen.has(k)) return; seen.add(k); P.push([k, label || k]); if (part) partOf[k] = part; };
    for (const b of SK.bones) { B[b.id] = b; if (b.copyOf) continue;
      const nm = b.label || b.id;
      if (b.chain) { addKey(b.joint, nm + ': base', b.chain.part); addKey(b.chain.end, nm + ': first bone end', b.chain.part); addKey(b.chain.tipJoint, nm + ': tip joint', b.chain.tip); addKey(b.chain.tipEnd, nm + ': tip end', b.chain.tip); lines.push([b.joint, b.chain.end], [b.chain.end, b.chain.tipJoint], [b.chain.tipJoint, b.chain.tipEnd]); }
      else { addKey(b.joint, b.label || (b.id + ': joint'), b.part); if (b.end) addKey(b.end, b.endLabel || (b.id + ': end'), b.part); if (b.end) lines.push([b.joint, b.end]); }
      if (b.parent && B[b.parent] && !b.chain) { const pb = B[b.parent], pk = pb.copyOf ? B[pb.copyOf].joint : pb.joint; if (pk !== b.joint) lines.push([pk, b.joint]); }
      else if (b.chain && b.parent && B[b.parent]) lines.push([B[b.parent].joint, b.joint]);
    }
    if (SK.labels) for (const row of P) if (SK.labels[row[0]]) row[1] = SK.labels[row[0]];
    R.PIVOTS = P; R.LINES = lines; R.keyPart = partOf;
  }
  function baseOf(R) { const c = R.cfg; return clone({ gait: c.gait || {}, glitch: c.glitch || {}, stop: c.stop || {}, pivots: c.pivots || null, frame: c.frame || null, groundY: c.groundY ?? null }); }
  function applyStored(R, s) {
    if (s.gait) Object.assign(R.G, s.gait); if (s.glitch) Object.assign(R.GL, s.glitch); if (s.stop) Object.assign(R.stop, s.stop);
    if (s.pivots) { R.PIV = clone(s.pivots); R.pivFrame = s.frame || R.pivFrame; R.pivotsSet = true; }
    if (s.groundY != null) R.groundY = s.groundY;
  }
  function readStore(key) { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) { return null; } }
  function storeOut(R) { return { base: R.base, gait: R.G, glitch: R.GL, stop: R.stop, pivots: R.pivotsSet ? R.PIV : null, frame: R.F, groundY: R.groundY, saved: Date.now() }; }
  function save(R, key) { try { localStorage.setItem(key || R.storeKey, JSON.stringify(storeOut(R))); } catch (e) { /* storage full / blocked */ } }
  function configOut(R) {
    const o = clone(R.cfg); o.gait = clone(R.G); o.glitch = clone(R.GL); o.stop = clone(R.stop); o.pivots = R.pivotsSet ? roundPiv(R.PIV) : null; o.frame = R.F; o.groundY = R.groundY;
    o.meta = Object.assign({}, o.meta || {}, { exported: new Date().toISOString() }); return o;
  }
  const roundPiv = P => { const o = {}; for (const k in P) o[k] = [Math.round(P[k][0] * 2) / 2, Math.round(P[k][1] * 2) / 2]; return o; };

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
    const cols = c.cols || 4, cell = im.naturalWidth / cols, rows = c.rows || Math.round(im.naturalHeight / cell);
    R.sheetInfo = { w: im.naturalWidth, h: im.naturalHeight, cols, rows, cell };
    R.F = Math.round(cell);
    if (R.PIV && R.pivFrame && R.pivFrame !== R.F) { const k = R.F / R.pivFrame; for (const key in R.PIV) R.PIV[key] = mul(R.PIV[key], k); if (R.groundY != null) R.groundY *= k; }
    R.pivFrame = R.F; R._px = null; R._wl = null; R._ax = null;
    cutParts(R, im, cols, cell);
    for (const sh of c.sheets || []) {   // extra sheets (muscles...): cut at their own cell size into the same 1-cell art space
      try { const im2 = await loadImg(base + sh.sheet + '?v=' + Date.now()), c2 = sh.cols || cols; cutParts(R, im2, c2, im2.naturalWidth / c2, sh.parts || {}, true); }
      catch (e) { console.warn('puppetRig: could not load sheet', sh.sheet); }
    }
    if (c.ghost) try { const g = await loadImg(base + c.ghost + '?v=' + Date.now()); const v = document.createElement('canvas'); v.width = v.height = R.F; v.getContext('2d').drawImage(g, 0, 0, R.F, R.F); R.ghost = v; } catch (e) { R.ghost = null; }
    if (R.groundY == null) R.groundY = autoGround(R);
    if (!R.PIV) { R.PIV = guessPivots(R); R.pivotsSet = false; }
    fillMissingPivots(R);
    derive(R);
    if (R.cfg.anchorX == null) R.anchorX = restAnchorX(R);
    return R;
  }
  function cutParts(R, im, cols, cell, parts = R.cfg.parts, keep = false) {
    if (!keep) { R.PARTS = {}; R.tint = {}; } const F = R.F;
    for (const [name, idx] of Object.entries(parts)) {
      const c = document.createElement('canvas'); c.width = c.height = F; const x = c.getContext('2d', { willReadFrequently: true });
      x.imageSmoothingQuality = 'high';
      x.drawImage(im, (idx % cols) * cell, Math.floor(idx / cols) * cell, cell, cell, 0, 0, F, F);
      if (R.cfg.despeck > 0) despeck(x, F, R.cfg.despeck);
      const d = x.getImageData(0, 0, F, F).data; let x0 = F, y0 = F, x1 = -1, y1 = -1;
      for (let y = 0; y < F; y++) for (let i = 0; i < F; i++) if (d[(y * F + i) * 4 + 3] > 8) { if (i < x0) x0 = i; if (i > x1) x1 = i; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      if (x1 < 0) { R.PARTS[name] = null; continue; }
      x0 = Math.max(0, x0 - 2); y0 = Math.max(0, y0 - 2); x1 = Math.min(F - 1, x1 + 2); y1 = Math.min(F - 1, y1 + 2);
      const o = document.createElement('canvas'); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1; o.getContext('2d').drawImage(c, -x0, -y0);
      R.PARTS[name] = { c: o, x: x0, y: y0 };
    }
  }
  /* a part's middle + long axis (art px), from its pixels: muscles squash along this */
  function partAxis(R, name) {
    R._ax = R._ax || {}; if (name in R._ax) return R._ax[name];
    const P = partPixels(R, name); if (P.length < 10) return (R._ax[name] = null);
    let cx = 0, cy = 0; for (const p of P) { cx += p[0]; cy += p[1]; } cx /= P.length; cy /= P.length;
    let xx = 0, xy = 0, yy = 0; for (const p of P) { const dx = p[0] - cx, dy = p[1] - cy; xx += dx * dx; xy += dx * dy; yy += dy * dy; }
    const a = 0.5 * Math.atan2(2 * xy, xx - yy); return (R._ax[name] = { c: [cx, cy], u: [Math.cos(a), Math.sin(a)] });
  }
  /* scale by `along` on axis u and `across` on its normal, keeping point c still (canvas matrix) */
  function squashAbout(c, u, along, across) {
    const v = [-u[1], u[0]], a = along * u[0] * u[0] + across * v[0] * v[0], b = along * u[0] * u[1] + across * v[0] * v[1], d = along * u[1] * u[1] + across * v[1] * v[1];
    return [a, b, b, d, c[0] - (a * c[0] + b * c[1]), c[1] - (b * c[0] + d * c[1])];
  }
  /* clear every island of pixels (alpha > 8, 8-connected) smaller than minArea: stray eraser crumbs would orbit the joint */
  function despeck(x, F, minArea) {
    const img = x.getImageData(0, 0, F, F), d = img.data, N = F * F, lab = new Int32Array(N), stack = new Int32Array(N);
    let changed = false;
    for (let s = 0; s < N; s++) {
      if (lab[s] || d[s * 4 + 3] <= 8) continue;
      let top = 0, n = 0; stack[top++] = s; lab[s] = 1; const members = [];
      while (top) { const i = stack[--top]; n++; if (n <= minArea) members.push(i);
        const px = i % F, py = (i - px) / F;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const qx = px + dx, qy = py + dy;
          if (qx < 0 || qy < 0 || qx >= F || qy >= F) continue; const j = qy * F + qx; if (!lab[j] && d[j * 4 + 3] > 8) { lab[j] = 1; stack[top++] = j; } } }
      if (n < minArea) { for (const i of members) d[i * 4 + 3] = 0; changed = true; }
    }
    if (changed) x.putImageData(img, 0, 0);
  }
  function partPixels(R, name, minA = 60) {
    R._px = R._px || {}; if (R._px[name]) return R._px[name];
    const p = R.PARTS[name]; if (!p) return (R._px[name] = []);
    const d = p.c.getContext('2d').getImageData(0, 0, p.c.width, p.c.height).data, out = [];
    for (let y = 0; y < p.c.height; y++) for (let x = 0; x < p.c.width; x++) if (d[(y * p.c.width + x) * 4 + 3] > minA) out.push([p.x + x, p.y + y]);
    return (R._px[name] = out);
  }
  /* lowest opaque row of any leg-end part = the floor */
  function autoGround(R) {
    const ends = new Set(); for (const L of R.SK.legs) { const B = boneDefs(R); const last = L.digits && L.digits.length ? L.digits : [L.foot || L.ik[1]];
      for (const id of last) { const b = B[id]; if (b) ends.add(b.copyOf ? B[b.copyOf].part : b.part); } }
    let g = 0; for (const n of ends) { const p = R.PARTS[n]; if (p) g = Math.max(g, p.y + p.c.height - 3); }
    return g || R.F - 1;
  }
  const boneDefs = R => R._defs || (R._defs = Object.fromEntries(R.SK.bones.map(b => [b.id, b])));

  /* ---------- GUESS JOINTS from the art ---------- */
  function centroid(pts) { if (!pts.length) return null; let x = 0, y = 0; for (const p of pts) { x += p[0]; y += p[1]; } return [x / pts.length, y / pts.length]; }
  function jointOf(R, a, b) {
    const A = partPixels(R, a), Bp = partPixels(R, b); if (!A.length || !Bp.length) return null;
    const set = new Set(Bp.map(p => p[0] + ',' + p[1])), both = A.filter(p => set.has(p[0] + ',' + p[1]));
    if (both.length > 8) return centroid(both);
    const sa = A.filter((_, i) => i % Math.max(1, Math.floor(A.length / 500)) === 0), sb = Bp.filter((_, i) => i % Math.max(1, Math.floor(Bp.length / 500)) === 0);
    let best = Infinity, m = null; for (const p of sa) for (const q of sb) { const d = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2; if (d < best) { best = d; m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; } }
    return m;
  }
  function farEnd(R, name, from, frac = 0.06, inset = 0.05) {
    const P = partPixels(R, name); if (!P.length || !from) return null;
    const ds = P.map(p => (p[0] - from[0]) ** 2 + (p[1] - from[1]) ** 2), sorted = ds.slice().sort((a, b) => b - a), cut = sorted[Math.max(0, Math.floor(P.length * frac) - 1)];
    const e = centroid(P.filter((_, i) => ds[i] >= cut)); return e ? add(e, mul(sub(from, e), inset)) : null;
  }
  function nearEnd(R, name, to, frac = 0.06) {   // centroid of the pixels closest to `to`
    const P = partPixels(R, name); if (!P.length || !to) return null;
    const ds = P.map(p => (p[0] - to[0]) ** 2 + (p[1] - to[1]) ** 2), sorted = ds.slice().sort((a, b) => a - b), cut = sorted[Math.max(0, Math.floor(P.length * frac) - 1)];
    return centroid(P.filter((_, i) => ds[i] <= cut));
  }
  function guessPivots(R) {
    const P = {}, B = boneDefs(R), SK = R.SK, partOf = id => { const b = B[id]; return b ? (b.copyOf ? B[b.copyOf].part : b.chain ? b.chain.part : b.part) : null; };
    const set = (k, v) => { if (k && v && P[k] == null) P[k] = v; };
    const legOf = {}; for (const L of SK.legs) if (!L.copyOf) { for (const id of L.ik) legOf[id] = L; if (L.foot) legOf[L.foot] = L; for (const d of L.digits || []) legOf[d] = L; if (L.blade) legOf[L.blade] = L; }
    for (const L of SK.legs) {
      const b1 = B[L.ik[0]], b2 = B[L.ik[1]]; if (!b1 || !b2) continue;
      const knee = jointOf(R, b1.part, b2.part); set(b2.joint, knee); set(b1.joint, farEnd(R, b1.part, knee));
      if (L.blade && B[L.blade]) { const bb = B[L.blade], S = P[b1.joint];   // blade top: far end of its art, or (no art yet) half an upper bone above the shoulder
        if (bb.part && R.PARTS[bb.part]) set(bb.joint, farEnd(R, bb.part, S));
        else if (S && knee) set(bb.joint, [S[0] + 4, S[1] - 0.5 * len(sub(knee, S))]); }
      const digits = (L.digits || []).map(id => B[id]).filter(d => d && !d.copyOf);
      if (L.foot) { const f = B[L.foot], ankle = jointOf(R, b2.part, f.part); set(f.joint, ankle);
        if (digits.length) for (const d of digits) set(d.joint, jointOf(R, f.part, d.part)); else set(f.end, farEnd(R, f.part, ankle, 0.04, 0.02)); }
      else if (digits.length) for (const d of digits) set(d.joint, jointOf(R, b2.part, d.part));
      else set(b2.end, farEnd(R, b2.part, knee, 0.04, 0.02));
    }
    for (const b of SK.bones) {
      if (b.copyOf || legOf[b.id]) continue;
      if (!b.parent) { set(b.joint, centroid(partPixels(R, b.part))); continue; }
      const pp = partOf(b.parent);
      if (b.chain) { const c = b.chain, j = nearEnd(R, c.part, jointOf(R, c.part, pp), 0.03); set(b.joint, j);   // on the bone itself, so copies laid end to end don't leave gaps
        const e = farEnd(R, c.part, j); set(c.end, e); const tj = nearEnd(R, c.tip, e); set(c.tipJoint, tj); set(c.tipEnd, farEnd(R, c.tip, tj, 0.06, 0)); }
      else { set(b.joint, jointOf(R, b.part, pp)); if (b.end) set(b.end, farEnd(R, b.part, P[b.joint])); }
    }
    if (!P.body && R.PIVOTS.some(r => r[0] === 'body')) P.body = [R.F / 2, R.F / 3];
    for (const k in P) P[k] = [Math.round(P[k][0] * 2) / 2, Math.round(P[k][1] * 2) / 2];
    return P;
  }
  function fillMissingPivots(R) {   // any joint the guess couldn't place: the middle of its part, so nothing is NaN
    const P = R.PIV, F = R.F;
    for (const [k] of R.PIVOTS) if (!P[k] || !isFinite(P[k][0]) || !isFinite(P[k][1])) { const part = R.keyPart[k], p = part && R.PARTS[part]; P[k] = p ? [p.x + p.c.width / 2, p.y + p.c.height / 2] : [F / 2, F / 2]; }
  }

  /* ---------- DERIVE: expand the skeleton for the current pivots + sliders ----------
     R.bones: [{ id, part, parent, J (rest joint), R0 (art -> rest placement), z, dark, far, role, chainK, leg }], parents first
     R.legs:  [{ id, label, group, far, ik, foot, digits, L (lengths), P0 (rest plant point), E0 }] */
  function derive(R) {
    const SK = R.SK, P = R.PIV, G = R.G, defs = boneDefs(R), bones = [], byId = {};
    const z0 = {}; (R.layers || []).forEach((id, i) => z0[id] = i * 10);
    const zOf = (id, i) => z0[id] ?? (R.layers ? 1000 + i : i * 10);
    const add = b => { bones.push(b); byId[b.id] = b; return b; };
    SK.bones.forEach((d, i) => {
      if (d.copyOf) { const s = byId[d.copyOf]; if (!s) return; const rr = (d.rot || 0) * D2R * G.spread, sc = d.scale || 1;
        add({ id: d.id, part: s.part, parent: d.parent || s.parent, J: s.J, R0: mm(placeS(s.J, rr, sc, s.J), s.R0), z: (d.z != null ? s.z + d.z : s.z + 0.001), role: s.role, copyOf: s.id, dark: 0 }); return; }
      if (d.chain) { chainBones(R, d, zOf(d.id, i)).forEach(add); return; }
      const nb = add({ id: d.id, part: d.part, parent: d.parent || null, J: P[d.joint], R0: M_I, z: zOf(d.id, i), role: d.role || null, dark: 0, endKey: d.end || null });
      if (d.k != null) nb.wk = d.k; if (d.rider) nb.rider = true; if (d.group) nb.grp = d.group; if (d.flex) { nb.flex = d.flex; nb.flexAmt = d.flexAmt ?? 1; }
    });
    // legs
    const legs = [];
    // leg shift: slide a whole drawn leg (art + joints + plant spot) without redrawing it. JSON leg "shift": [dx, dy] + the fLegDx / bLegDx sliders
    const legOff = Ld => { const front = Ld.group === 'front', s0 = Ld.shift || [0, 0]; return [s0[0] + (front ? G.fLegDx : G.bLegDx), s0[1] + (front ? G.fLegDy : G.bLegDy)]; };
    for (const Ld of SK.legs) { const off = legOff(Ld); if (!off[0] && !off[1]) continue; const T = mT(off[0], off[1]);
      for (const id of [...(Ld.blade ? [Ld.blade] : []), ...Ld.ik, ...(Ld.foot ? [Ld.foot] : []), ...(Ld.digits || [])]) { const b = byId[id]; if (!b || b._shifted) continue;
        b.J = add2(b.J, off); b.R0 = mm(T, b.R0); b._shifted = true; } }
    for (const Ld of SK.legs) legs.push(makeLeg(R, Ld, byId, legOff(Ld)));
    // auto far limbs: copies of near limbs, shifted + darker, drawn behind everything
    if (SK.far && SK.far.from) {
      const off = [G.farDx, G.farDy], T = mT(off[0], off[1]), mapId = id => 'f' + id.slice(1);
      for (const nid of SK.far.from) { const Ln = legs.find(l => l.id === nid); if (!Ln) continue;
        const ids = [...(Ln.blade ? [Ln.blade] : []), ...Ln.ik, ...(Ln.foot ? [Ln.foot] : []), ...Ln.digits], inLeg = new Set(ids);
        for (let grew = true; grew;) { grew = false; for (const b of bones) if (b.rider && !b.far && !inLeg.has(b.id) && inLeg.has(b.parent)) { ids.push(b.id); inLeg.add(b.id); grew = true; } }   // muscles riding this leg
        for (const id of ids) { const b = byId[id]; const fb = add({ id: mapId(id), part: b.part, parent: inLeg.has(b.parent) ? mapId(b.parent) : b.parent, J: add2(b.J, off), R0: mm(T, b.R0), z: b.z - 100000, role: null, dark: G.farDark, far: true, copyOf: b.copyOf ? mapId(b.copyOf) : null }); if (b.grp) fb.grp = b.grp; if (b.flex) { fb.flex = inLeg.has(b.flex) ? mapId(b.flex) : b.flex; fb.flexAmt = b.flexAmt; } }
        const Lf = { id: mapId(Ln.id), label: (Ln.label || Ln.id).replace(/^near/, 'far'), group: Ln.group, far: true, ik: Ln.ik.map(mapId), foot: Ln.foot ? mapId(Ln.foot) : null, digits: Ln.digits.map(mapId),
          blade: Ln.blade ? mapId(Ln.blade) : null, L: Ln.L, P0: add2(Ln.P0, off), E0: add2(Ln.E0, off), auto: true };
        legs.push(Lf);
      }
    }
    // wings: far wing = darker copy behind everything; membranes go in the draw list just under their wing's bones
    const wings = [];
    for (const wd of SK.wings || []) {
      const mk = (map, dark, far) => { const ids = [wd.arm, ...wd.fingers], z = Math.min(...ids.map(id => byId[map(id)] ? byId[map(id)].z : 1e9)) - 0.5;
        const poly = id => ({ bone: map(id), out: wingLine(R, byId[id], id === wd.arm) });
        return { id: map(wd.id), far, dark, z, color: wd.color || '#1c0646', edge: wd.edge || '#0e0229', lines: Object.fromEntries(ids.map(id => [id, poly(id)])),
          panels: (wd.panels || []).map(p => ({ from: p.from, to: p.to, lobes: p.lobes })), wrist: { bone: map(wd.arm), p: P[defs[wd.arm].end] } }; };
      wings.push(mk(id => id, 0, false));
      if (G.wingFarDark > 0 && wd.far !== false) {
        const off = [G.wingFarDx, G.wingFarDy], T = mT(off[0], off[1]), mapId = id => 'f' + id.slice(1), ids = new Set([wd.arm, ...wd.fingers]);
        for (const id of ids) { const b = byId[id]; add({ id: mapId(id), part: b.part, parent: ids.has(b.parent) ? mapId(b.parent) : b.parent, J: add2(b.J, off), R0: mm(T, b.R0), z: b.z - 200000, role: b.role, wk: b.wk, dark: G.wingFarDark, far: true }); }
        const fw = mk(mapId, G.wingFarDark, true); fw.shift = off; wings.push(fw);
      }
    }
    for (const b of bones) if (b.parent && !byId[b.parent]) b.parent = null;
    R.bones = topo(bones); R.B = byId; R.legs = legs; R.wings = wings;
    R.legOf = {}; for (const L of legs) { for (const id of L.ik) R.legOf[id] = L; if (L.foot) R.legOf[L.foot] = L; for (const id of L.digits) R.legOf[id] = L; if (L.blade) R.legOf[L.blade] = L; }
    R.drawOrder = bones.slice().sort((a, b) => a.z - b.z);
    const nb0 = SK.bones.length, cords = (SK.cords || []).filter(c => byId[c.from] && byId[c.to] && P[c.a] && P[c.b])
      .map((c, i) => ({ cord: true, id: c.id, from: c.from, to: c.to, A: P[c.a], B: P[c.b], w0: c.w0 ?? 16, w1: c.w1 ?? c.w0 ?? 16, color: c.color || '#00ddf5', alpha: c.alpha ?? 1, beads: c.beads || 0, z: zOf(c.id, nb0 + i) }));
    R.cords = cords;
    const nb1 = nb0 + cords.length, softs = (SK.softs || []).map((sd, i) => ({ soft: true, id: sd.id, color: sd.color || '#a55aff', alpha: sd.alpha ?? 1, grp: sd.group || 'muscle',
      pts: (sd.pts || []).filter(q => byId[q[0]]).map(q => ({ bone: q[0], p: [q[1], q[2]] })), z: zOf(sd.id, nb1 + i) })).filter(sf => sf.pts.length >= 3);
    for (const c of cords) { const d = (SK.cords || []).find(q => q.id === c.id); if (d && d.group) c.grp = d.group; }
    for (const [i, sd] of (SK.softs || []).entries()) { if (!sd.far) continue;   // far copy: points ride the far legs' copies, darker, behind the body
      const sf = softs.find(q => q.id === sd.id); if (!sf) continue; const mapF = id => { const f = 'f' + id.slice(1); return byId[f] && byId[f].far ? f : id; };
      softs.push(Object.assign({}, sf, { id: sf.id + '_far', far: true, color: mixHex(sf.color, '#170032', G.farDark), pts: sf.pts.map(q => ({ bone: mapF(q.bone), p: q.p })), z: sf.z - 100000 })); }
    R.softs = softs;
    R.drawList = (wings.length || cords.length || softs.length) ? [...R.drawOrder, ...wings.map(w => ({ web: w, z: w.z })), ...cords, ...softs].sort((a, b) => a.z - b.z) : R.drawOrder;
    R.root = bones.find(b => !b.parent) || bones[0];
    R.roles = { neck: bones.filter(b => b.role === 'neck'), head: bones.filter(b => b.role === 'head'), tail: bones.filter(b => b.role === 'tail' && !b.isTip || b.role === 'tail') };
    R.tailChain = bones.filter(b => b.role === 'tail');
    R.REST = true;
  }
  const add2 = (a, b) => [a[0] + b[0], a[1] + b[1]];
  /* centre line of a wing bone's art, art px, ordered from the wrist outward (finger: joint -> end; arm: end -> joint).
     The art is cut into slices across the joint->end line; each slice's middle is one point. Webbing hangs off these. */
  function wingLine(R, b, isArm) {
    const J = b.J, E = R.PIV[b.endKey]; if (!J || !E) return [];
    const key = b.part + '|' + J.join() + '|' + E.join(); R._wl = R._wl || {}; if (R._wl[key]) return R._wl[key];
    const P = partPixels(R, b.part), u = sub(E, J), L2 = u[0] * u[0] + u[1] * u[1] || 1, N = 12, sx = new Float64Array(N), sy = new Float64Array(N), n = new Float64Array(N);
    for (const p of P) { const s = ((p[0] - J[0]) * u[0] + (p[1] - J[1]) * u[1]) / L2; if (s < 0 || s >= 1) continue; const i = Math.floor(s * N); sx[i] += p[0]; sy[i] += p[1]; n[i]++; }
    const pts = [J]; for (let i = 1; i < N - 1; i++) if (n[i] > 3) pts.push([sx[i] / n[i], sy[i] / n[i]]); pts.push(E);
    if (isArm) pts.reverse();
    return (R._wl[key] = pts);
  }
  function topo(bones) { const by = Object.fromEntries(bones.map(b => [b.id, b])), out = [], seen = new Set();
    const visit = b => { if (seen.has(b.id)) return; seen.add(b.id); if (b.parent && by[b.parent]) visit(by[b.parent]); out.push(b); };
    bones.forEach(visit); return out; }
  /* tail chain: the drawn bone, then copies end to end (each tailTaper x the last) bending toward the tip piece, then the tip */
  function chainBones(R, d, z) {
    const P = R.PIV, c = d.chain, G = R.G, J0 = P[d.joint], E0 = P[c.end], tipJ = P[c.tipJoint], tipE = P[c.tipEnd];
    const L0 = Math.max(1, len(sub(E0, J0))), axis0 = ang(J0, E0), out = [];
    out.push({ id: d.id, part: c.part, parent: d.parent, J: J0, R0: M_I, z, role: d.role || 'tail', chainK: 0, dark: 0 });
    let pos = E0, dirPrev = axis0, prev = d.id, k = 1;
    for (; k < 30; k++) {
      const Lk = L0 * Math.pow(G.tailTaper, k), toT = sub(tipJ, pos), dT = len(toT); if (dT < Lk * 0.6 || Lk < 1.5) break;
      const want = Math.atan2(toT[1], toT[0]), dk = dirPrev + wrapPI(want - dirPrev) * 0.5, id = d.id + k;
      out.push({ id, part: c.part, parent: prev, J: pos, R0: placeS(pos, dk - axis0, Math.pow(G.tailTaper, k), J0), z: z + k * 0.01, role: d.role || 'tail', chainK: k, dark: 0 });
      pos = add(pos, mul(dir(dk), Lk)); dirPrev = dk; prev = id;
    }
    const tipAxis = ang(tipJ, tipE);
    out.push({ id: d.id + 'Tip', part: c.tip, parent: prev, J: pos, R0: place(pos, wrapPI(dirPrev - tipAxis), tipJ), z: z + k * 0.01, role: d.role || 'tail', chainK: k, isTip: true, dark: 0 });
    return out;
  }
  function makeLeg(R, Ld, byId, off = [0, 0]) {
    const P = R.PIV, Pe = k => P[k] ? add2(P[k], off) : P[k], b1 = byId[Ld.ik[0]], b2 = byId[Ld.ik[1]], digits = (Ld.digits || []).filter(id => byId[id]), foot = Ld.foot && byId[Ld.foot] ? Ld.foot : null;
    const S0 = b1.J, K0 = b2.J; let E0, P0, L;
    if (foot) { const A0 = byId[foot].J; P0 = digits.length ? byId[digits[0]].J : Pe(boneDefs(R)[foot].end); E0 = A0;
      L = { up: len(sub(K0, S0)), lo: len(sub(A0, K0)), ft: len(sub(P0, A0)), aFoot: ang(A0, P0), bend: Math.sign(cross(sub(A0, S0), sub(K0, S0))) || 1 }; }
    else { E0 = digits.length ? byId[digits[0]].J : Pe(b2.endKey); P0 = E0;
      L = { up: len(sub(K0, S0)), lo: len(sub(E0, K0)), bend: Math.sign(cross(sub(E0, S0), sub(K0, S0))) || 1 }; }
    return { id: Ld.id, label: Ld.label || Ld.id, group: Ld.group || 'back', far: !!Ld.far, ik: Ld.ik.slice(), foot, digits, blade: Ld.blade && byId[Ld.blade] ? Ld.blade : null, L, P0, E0 };
  }
  function restAnchorX(R) { let s = 0; for (const L of R.legs) s += L.P0[0]; return R.legs.length ? s / R.legs.length : R.F / 2; }

  /* 2-bone IK: from A, bones L1 then L2, reach for T. bend = +1 / -1 side the middle joint goes. -> { j, e, ok } */
  function ik2(A, T, L1, L2, bend) {
    const v = sub(T, A); let d = len(v); const d0 = d, lo = Math.abs(L1 - L2) + 1e-3, hi = L1 + L2 - 1e-3;
    if (d > hi) d = hi; if (d < lo) d = lo;
    const ok = Math.abs(d - d0) < 0.75;
    const base = Math.atan2(v[1], v[0]), a = Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
    return { j: add(A, mul(dir(base + bend * a), L1)), e: add(A, mul(dir(base), d)), ok };
  }
  function footPath(G, p, lift, reach) {
    const du = G.duty, s = G.stride;
    if (p < du) return { x: reach + s * (0.5 - p / du), y: 0, swing: 0, planted: true };
    const q = (p - du) / (1 - du), pk = G.swingPeak, w = q < pk ? 0.5 * q / pk : 0.5 + 0.5 * (q - pk) / (1 - pk);
    return { x: reach + s * (-0.5 + smooth(q)), y: -lift * Math.sin(Math.PI * w), swing: q < 0.8 ? Math.sin(Math.PI * q / 0.8) : 0, planted: false };
  }

  /* ---------- THE POSE ----------
     opts: { mode: 'walk' | 'idle' | 'rest', phase: 0..1, gl: glitch.out, headExtra: degrees }
     -> { xf: { boneId: { W, M } }, legs: [{ key, ok, planted, target, pts }], dots: [[x,y]...], sink, ... } */
  function pose(R, opts = {}) {
    const G = R.G, mode = opts.mode || 'walk', t = fr(opts.phase || 0), gl = opts.gl || null, walk = mode === 'walk';
    let bodyDy = G.bodyY, bodyRot = 0, neckRot = 0, headRot = 0, tailRot = 0, jx = 0, tailT = 0, tailAmp = 0;
    let chestRot = 0, rumpRot = 0, wArm = 0; const wFing = [0, 0, 0, 0, 0, 0];
    if (walk) {
      const bt = fr(t - G.bobPhase); bodyDy += G.bob * 0.5 * (1 - Math.cos(4 * Math.PI * bt)) - G.bob * 0.5;
      bodyRot = G.pitch * D2R * Math.sin(TAU * t);
      neckRot = G.neckSway * D2R * Math.sin(TAU * fr(t - G.headLag));
      headRot = G.headNod * D2R * Math.sin(4 * Math.PI * fr(t - G.headLag - G.bobPhase));
      tailT = t - G.tailLag; tailAmp = G.tailSway;
      chestRot = G.chestRock * D2R * Math.sin(TAU * fr(t - G.frontLag)); rumpRot = G.rumpRock * D2R * Math.sin(TAU * t);
      const wt = t - G.bobPhase - G.wingLag;   // wings ride the bob (twice a cycle), a little late; each finger later again
      wArm = (G.wingOpen + G.wingSway * Math.sin(4 * Math.PI * fr(wt))) * D2R;
      for (let k = 0; k < wFing.length; k++) wFing[k] = (G.wingSpread * (k ? 0.5 : 1) + G.wingFlex * (k ? 0.75 : 1) * Math.sin(4 * Math.PI * fr(wt - (k + 1) * G.wingRipple))) * D2R;
    } else if (mode === 'idle') {
      bodyDy += G.breathe * 0.5 * (1 - Math.cos(TAU * t));
      neckRot = G.idleNeck * D2R * Math.sin(TAU * fr(t - 0.15));
      headRot = G.idleHead * D2R * Math.sin(TAU * fr(t - 0.3));
      tailT = t - 0.25; tailAmp = G.idleTail;
      wArm = (G.wingOpen + G.wingIdle * Math.sin(TAU * fr(t - 0.2))) * D2R;
      for (let k = 0; k < wFing.length; k++) wFing[k] = (G.wingSpread * (k ? 0.5 : 1) + G.wingIdle * 0.6 * Math.sin(TAU * fr(t - 0.3 - k * 0.12))) * D2R;
    }
    tailRot = tailAmp * D2R * Math.sin(TAU * fr(tailT));
    let gTail = 0;
    if (gl) { bodyDy += gl.bodyY || 0; bodyRot += (gl.bodyRot || 0) * D2R; neckRot += (gl.neck || 0) * D2R; headRot += (gl.head || 0) * D2R; gTail = (gl.tail || 0) * D2R; jx = gl.jx || 0; }
    headRot += (opts.headExtra || 0) * D2R;
    if (!R.roles.neck.length) headRot += neckRot;   // no neck bone: the head gets the neck sway too
    const steady = G.headSteady || 0, carry = mode === 'rest' ? 0 : 1, carryN = carry * G.neckCarry * D2R, carryH = carry * G.headCarry * D2R;   // carry: how the neck / head are held (not in the rest pose)
    const local = (b, pw) => {
      if (b.role === 'neck') return neckRot + carryN;
      if (b.role === 'head') return (steady ? headRot - steady * Math.atan2(pw[1], pw[0]) : headRot) + carryH;   // steady: cancel the parents' tilt
      if (b.role === 'chest') return chestRot;
      if (b.role === 'rump') return rumpRot;
      if (b.role === 'wingArm') return wArm;
      if (b.role === 'wingFinger') return wFing[b.wk || 0] || 0;
      if (b.role === 'tail') { if (b.isTip && b.chainK === 0) return 0; const k = b.chainK || 0; if (k === 0) return tailRot + gTail;
        return (b.isTip ? 0.6 : 1) * tailAmp * G.tailWaveAmp * D2R * Math.sin(TAU * fr(tailT - k * G.tailWave)); }
      return 0;
    };
    const build = sink => {
      const dy = bodyDy + sink, W = {}, o = { xf: {}, mode, bodyDy: dy, sink, bodyRot, legs: [], dots: [] };
      const root = R.root; W[root.id] = mm(mT(jx, dy), rotAbout(root.J, bodyRot));
      const fk = b => { if (W[b.id]) return; const pw = b.parent ? W[b.parent] : M_I; if (!pw) return; W[b.id] = mm(pw, rotAbout(b.J, local(b, pw))); };
      for (const b of R.bones) if (!R.legOf[b.id] && b !== root) fk(b);
      for (const L of R.legs) {
        const far = L.far, front = L.group === 'front';
        const ph = t - (far ? G.farPhase : 0) - (front ? G.frontLag : 0);
        const f = walk ? footPath(G, fr(ph), front ? G.fLift : G.bLift, front ? G.fReach : G.bReach) : { x: 0, y: 0, swing: 0, planted: true };
        const flip = gl && gl.flip && gl.flip[L.id] ? -1 : 1, spin = gl && gl.spin && gl.spin.leg === L.id ? gl.spin : null;
        if (spin) { f.y -= spin.lift * (front ? G.fLift + 40 : G.bLift + 40); f.planted = false; }
        if (L.blade) {   // shoulder blade: swings with the leg (bottom forward when the paw is forward), rises while the leg holds weight
          const bb = R.B[L.blade], pw = W[bb.parent] || M_I; let rotB = 0, lift = 0;
          if (walk) { const s2 = (G.stride / 2) || 1, u = clamp((f.x - (front ? G.fReach : G.bReach)) / s2, -1.3, 1.3), p = fr(ph), du = G.duty;
            rotB = -G.bladeSwing * D2R * u;
            if (p < du) { const w = p / du, pk = clamp(G.bladePeak, 0.05, 0.95); lift = G.bladeLift * Math.sin(Math.PI * (w < pk ? 0.5 * w / pk : 0.5 + 0.5 * (w - pk) / (1 - pk))); } }
          W[bb.id] = mm(pw, mm(mT(0, -lift), rotAbout(bb.J, rotB)));
        }
        const res = legPose(R, L, W, f, flip, spin); res.spin = !!spin; if (spin) res.ok = true; o.legs.push(res);
      }
      for (const b of R.bones) fk(b);   // anything hanging off a leg bone
      for (const b of R.bones) { const w = W[b.id]; if (w) o.xf[b.id] = { W: w, M: mm(w, b.R0) }; }
      if (G.muscleSquash > 0) for (const b of R.bones) { if (!b.flex || !o.xf[b.id] || !W[b.flex] || !W[b.parent]) continue;   // muscle squash: joint bend -> shorter + fatter
        const th = Math.abs(wrapPI(Math.atan2(W[b.flex][1], W[b.flex][0]) - Math.atan2(W[b.parent][1], W[b.parent][0])));
        const sq = clamp(G.muscleSquash * b.flexAmt * th * 0.5, 0, 0.4); if (sq < 1e-4) continue; const ax = partAxis(R, b.part); if (!ax) continue;
        o.xf[b.id].M = mm(o.xf[b.id].M, squashAbout(ax.c, ax.u, 1 - sq, 1 + sq * G.muscleBulge)); }
      o.dots.push(mApply(W[root.id], root.J)); for (const b of R.bones) if (b.role && !b.chainK && W[b.id]) o.dots.push(mApply(W[b.id], b.J));
      return o;
    };
    let o = build(0);
    if (G.autoSink > 0) {   // stretched straight legs: drop the body just enough that every foot reaches
      let need = 0;
      for (const L of o.legs) { if (L.spin) continue; const dx = L.reachTo[0] - L.root[0], dy = L.reachTo[1] - L.root[1], hi2 = L.hi * L.hi;
        if (dy > 0 && hi2 > dx * dx) need = Math.max(need, dy - Math.sqrt(hi2 - dx * dx)); }
      if (need > 0.25) o = build(need * G.autoSink);
    }
    return o;
  }
  function legPose(R, L, W, f, flip, spin) {
    const G = R.G, B = R.B, b1 = B[L.ik[0]], b2 = B[L.ik[1]], pw = W[b1.parent] || M_I, front = L.group === 'front';
    const S0 = b1.J, K0 = b2.J, S = mApply(pw, S0), drop = front ? G.fDrop : G.bDrop, Ls = L.L;
    const digitsAt = (parentId, rotW) => { for (const id of L.digits) { const d = B[id]; W[id] = place(mApply(W[parentId], d.J), rotW, d.J); } };
    if (L.foot) {
      const fb = B[L.foot], A0 = fb.J, P0 = L.P0, T = [P0[0] + f.x, P0[1] + f.y + drop];
      const lean = wrapPI(ang(S, T) - ang(S0, P0)), fLean = front ? G.fFootLean : G.footLean, fFold = front ? G.fFootFold : G.footFold;
      let aFoot = Ls.aFoot + fLean * lean + fFold * D2R * f.swing;
      const At = sub(T, mul(dir(aFoot), Ls.ft)), k = ik2(S, At, Ls.up, Ls.lo, Ls.bend * flip);
      let K = k.j, An = k.e, aLo = ang(K, An), Bl = add(An, mul(dir(aFoot), Ls.ft)), toe = (front ? G.fToeCurl : G.toeCurl) * D2R * f.swing;
      if (spin) { aLo += spin.ang; aFoot += spin.ang; An = add(K, mul(dir(aLo), Ls.lo)); Bl = add(An, mul(dir(aFoot), Ls.ft)); toe += spin.ang; }
      else toe += (aFoot - Ls.aFoot) * (f.planted ? 0 : 1);
      W[b1.id] = place(S, ang(S, K) - ang(S0, K0), S0); W[b2.id] = place(K, aLo - ang(K0, A0), K0); W[fb.id] = place(An, aFoot - Ls.aFoot, A0);
      digitsAt(fb.id, toe);
      return { key: L.id, front, ok: k.ok, planted: f.planted, target: T, pts: [S, K, An, Bl], root: S, reachTo: At, hi: Ls.up + Ls.lo - 2e-3 };
    }
    const E0 = L.E0, T = [E0[0] + f.x, E0[1] + f.y + drop], k = ik2(S, T, Ls.up, Ls.lo, Ls.bend * flip), a0 = ang(K0, E0);
    let K = k.j, E = k.e, aLo = ang(K, E);
    if (spin) { aLo += spin.ang; E = add(K, mul(dir(aLo), Ls.lo)); }
    W[b1.id] = place(S, ang(S, K) - ang(S0, K0), S0); W[b2.id] = place(K, aLo - a0, K0);
    if (L.digits.length) {   // claws: flat on the floor while planted, follow the forearm + curl in the swing
      const follow = spin ? 1 : f.planted ? 0 : smooth(Math.min(1, f.swing * 2));
      digitsAt(b2.id, (aLo - a0) * (follow - 1) + G.fCurl * D2R * f.swing * (spin ? 0 : 1));
    }
    return { key: L.id, front, ok: k.ok, planted: f.planted, target: T, pts: [S, K, E], root: S, reachTo: T, hi: Ls.up + Ls.lo - 2e-3 };
  }

  /* ---------- drawing ---------- */
  function tinted(R, name, color, amt) {
    const key = name + '|' + color + '|' + amt, t = R.tint[key]; if (t) return t;
    const p = R.PARTS[name]; if (!p) return null; const c = document.createElement('canvas'); c.width = p.c.width; c.height = p.c.height; const x = c.getContext('2d');
    x.drawImage(p.c, 0, 0); x.globalCompositeOperation = 'source-atop'; x.globalAlpha = amt; x.fillStyle = color; x.fillRect(0, 0, c.width, c.height);
    return (R.tint[key] = { c, x: p.x, y: p.y });
  }
  const isFar = (R, b) => b.far || (R.legOf[b.id] && R.legOf[b.id].far);
  /* draw the whole puppet onto ctx (in art space). opts: { far: false hides far limbs, highlight: bone id, tint: '#hex' + tintAmt } */
  const grpAlpha = (R, b) => { const a = b.grp === 'muscle' ? R.G.muscleAlpha : b.grp === 'skin' ? R.G.skinAlpha : R.G.boneAlpha; return a == null ? 1 : a; };
  function draw(ctx, R, o, opts = {}) {
    for (const b of R.drawList || R.drawOrder) {
      if (b.web) { if (!(opts.far === false && b.web.far) && opts.web !== false) drawWeb(ctx, R, b.web, o); continue; }
      const ga = grpAlpha(R, b); if (ga <= 0) continue;
      if (ga !== 1) { ctx.save(); ctx.globalAlpha *= ga; }
      if (b.cord) drawCord(ctx, R, b, o, opts);
      else if (b.soft) drawSoft(ctx, R, b, o, opts);
      else if (!(opts.far === false && isFar(R, b))) { const x = o.xf[b.id];
        const p = !x ? null : opts.highlight && opts.highlight !== b.id ? tinted(R, b.part, '#170032', 0.55) : b.dark ? tinted(R, b.part, '#170032', b.dark) : R.PARTS[b.part];
        if (p) { const M = x.M; ctx.save(); ctx.transform(M[0], M[1], M[2], M[3], M[4], M[5]); ctx.drawImage(p.c, p.x, p.y); ctx.restore(); } }
      if (ga !== 1) ctx.restore();
    }
  }
  /* a soft (code-drawn muscle): smooth closed curve (Catmull-Rom) through points that each ride their own bone */
  function drawSoft(ctx, R, sf, o, opts = {}) {
    const P = []; for (const q of sf.pts) { const x = o.xf[q.bone]; if (!x) return; P.push(mApply(x.M, q.p)); }
    const n = P.length; ctx.save(); ctx.globalAlpha *= sf.alpha * (opts.highlight ? 0.3 : 1); ctx.fillStyle = sf.color; ctx.beginPath(); ctx.moveTo(P[0][0], P[0][1]);
    for (let i = 0; i < n; i++) { const p0 = P[(i - 1 + n) % n], p1 = P[i], p2 = P[(i + 1) % n], p3 = P[(i + 2) % n];
      ctx.bezierCurveTo(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]); }
    ctx.closePath(); ctx.fill(); ctx.restore();
  }
  /* ---------- wing webbing, drawn in code between the wing bones ---------- */
  const hexRgb = h => { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); };
  const mixHex = (a, b, k) => { const A = hexRgb(a), B = hexRgb(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * clamp(k, 0, 1)).toString(16).padStart(2, '0')).join(''); };
  function drawWeb(ctx, R, w, o) {
    const G = R.G, tf = (bone, p) => { const x = o.xf[bone]; return x ? mApply(x.M, p) : null; }, wrist = tf(w.wrist.bone, w.wrist.p); if (!wrist || !(G.webAlpha > 0)) return;
    ctx.save(); ctx.globalAlpha *= Math.min(1, G.webAlpha);
    const dk = w.dark || 0, col = dk ? mixHex(w.color, '#170032', dk) : w.color, edge = dk ? mixHex(w.edge, '#170032', dk) : w.edge;
    const light = mixHex(col, '#3a1a9a', G.webShade * 0.6);
    for (const pn of w.panels) {
      const A = w.lines[pn.from], B = w.lines[pn.to]; if (!A || !B || !o.xf[A.bone] || !o.xf[B.bone]) continue;
      const a = A.out.map(p => tf(A.bone, p)), b = B.out.map(p => tf(B.bone, p)); if (a.length < 2 || b.length < 2) continue;
      const P0 = a[a.length - 1], P1 = b[b.length - 1], edgePts = scallop(P0, P1, wrist, G.webSag, Math.max(1, Math.round(pn.lobes ?? G.webLobes)), G.webLobeDepth);
      ctx.beginPath(); ctx.moveTo(a[0][0], a[0][1]); for (const p of a) ctx.lineTo(p[0], p[1]);
      for (const q of edgePts) ctx.quadraticCurveTo(q[0], q[1], q[2], q[3]);
      for (let i = b.length - 1; i >= 0; i--) ctx.lineTo(b[i][0], b[i][1]); ctx.closePath();
      const r1 = Math.max(len(sub(P0, wrist)), len(sub(P1, wrist)), 1), gr = ctx.createRadialGradient(wrist[0], wrist[1], 0, wrist[0], wrist[1], r1);
      gr.addColorStop(0, light); gr.addColorStop(0.55, col); gr.addColorStop(1, mixHex(w.color, '#000000', Math.min(1, dk + G.webShade)));
      ctx.fillStyle = gr; ctx.fill();
      if (G.webEdge > 0) { ctx.beginPath(); ctx.moveTo(P0[0], P0[1]); for (const q of edgePts) ctx.quadraticCurveTo(q[0], q[1], q[2], q[3]);
        ctx.strokeStyle = edge; ctx.lineWidth = G.webEdge; ctx.lineJoin = ctx.lineCap = 'round'; ctx.stroke(); }
    }
    ctx.restore();
  }
  /* a cord (code-drawn spine / neck): cubic from A to B, each end's tangent turned with its own bone, tapered w0 -> w1 */
  function cordPts(R, c, o, n = 24) {
    const xa = o.xf[c.from], xb = o.xf[c.to]; if (!xa || !xb) return null;
    const A = mApply(xa.M, c.A), B = mApply(xb.M, c.B), d0 = sub(c.B, c.A), L = len(d0) || 1, u = mul(d0, 1 / L);
    const ra = Math.atan2(xa.M[1], xa.M[0]), rb = Math.atan2(xb.M[1], xb.M[0]), rot = (v, a) => [v[0] * Math.cos(a) - v[1] * Math.sin(a), v[0] * Math.sin(a) + v[1] * Math.cos(a)];
    const C1 = add(A, mul(rot(u, ra), L / 3)), C2 = sub(B, mul(rot(u, rb), L / 3)), out = [];
    for (let i = 0; i <= n; i++) { const t = i / n, s = 1 - t; out.push([s * s * s * A[0] + 3 * s * s * t * C1[0] + 3 * s * t * t * C2[0] + t * t * t * B[0], s * s * s * A[1] + 3 * s * s * t * C1[1] + 3 * s * t * t * C2[1] + t * t * t * B[1]]); }
    return out;
  }
  function drawCord(ctx, R, c, o, opts = {}) {
    const pts = cordPts(R, c, o); if (!pts) return; const n = pts.length - 1, left = [], right = [];
    for (let i = 0; i <= n; i++) { const p = pts[i], q = pts[Math.min(n, i + 1)], r = pts[Math.max(0, i - 1)], t = sub(q, r), tl = len(t) || 1, nv = [-t[1] / tl, t[0] / tl], w = (c.w0 + (c.w1 - c.w0) * i / n) / 2;
      left.push(add(p, mul(nv, w))); right.push(sub(p, mul(nv, w))); }
    ctx.save(); ctx.globalAlpha *= c.alpha * (opts.highlight ? 0.3 : 1); ctx.fillStyle = c.color;
    ctx.beginPath(); left.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); for (let i = n; i >= 0; i--) ctx.lineTo(right[i][0], right[i][1]); ctx.closePath(); ctx.fill();
    for (const e of [0, n]) { ctx.beginPath(); ctx.arc(pts[e][0], pts[e][1], (e ? c.w1 : c.w0) / 2, 0, TAU); ctx.fill(); }   // round ends
    if (c.beads > 0) for (let k = 0; k <= c.beads; k++) { const f = k / c.beads, i = Math.round(f * n), w = c.w0 + (c.w1 - c.w0) * f;   // vertebra knobs
      ctx.beginPath(); ctx.arc(pts[i][0], pts[i][1], w * 0.62, 0, TAU); ctx.fill(); }
    ctx.restore();
  }
  /* trailing edge from P0 to P1: one curve sagging toward the wrist, made of `lobes` little outward bulges -> [[cx, cy, x, y]...] */
  function scallop(P0, P1, wrist, sag, lobes, depth) {
    const mid = mul(add(P0, P1), 0.5), C = add(mid, mul(sub(wrist, mid), sag)), Q = s => { const u = 1 - s; return [u * u * P0[0] + 2 * u * s * C[0] + s * s * P1[0], u * u * P0[1] + 2 * u * s * C[1] + s * s * P1[1]]; };
    const out = [];
    for (let i = 0; i < lobes; i++) {
      const qa = Q(i / lobes), qb = Q((i + 1) / lobes), qm = Q((i + 0.5) / lobes), cm = mul(add(qa, qb), 0.5), nv = sub(qm, wrist), nl = len(nv) || 1;
      const c = add(add(cm, mul(sub(qm, cm), 2)), mul(nv, 2 * depth / nl)); out.push([c[0], c[1], qb[0], qb[1]]);
    }
    return out;
  }
  function drawRest(ctx, R, alpha = 0.85) {
    ctx.globalAlpha = alpha;
    const rx = { xf: Object.fromEntries(R.bones.map(b => [b.id, { M: b.R0 }])) };   // rest: every bone sits as drawn (cords need it)
    for (const b of R.drawList || R.drawOrder) { if (b.web) continue; const ga = grpAlpha(R, b); if (ga <= 0) continue; ctx.globalAlpha = alpha * ga;
      if (b.cord) { drawCord(ctx, R, b, rx); continue; } if (b.soft) { drawSoft(ctx, R, b, rx); continue; }
      const p = b.dark ? tinted(R, b.part, '#170032', b.dark) : R.PARTS[b.part]; if (!p) continue; const M = b.R0; ctx.save(); ctx.transform(M[0], M[1], M[2], M[3], M[4], M[5]); ctx.drawImage(p.c, p.x, p.y); ctx.restore(); }
    ctx.globalAlpha = 1;
  }

  /* ---------- GLITCHES (stop-motion snaps: motion updates GL.fps times a second) ---------- */
  function newGlitch() { return { acc: 0, next: 0.8 + Math.random() * 1.5, ev: [], tw: { a: 0, t: 0.5 + Math.random(), q: [] }, out: blankOut(), label: '' }; }
  function blankOut() { return { flip: {}, spin: null, head: 0, neck: 0, bodyY: 0, bodyRot: 0, tail: 0, jx: 0 }; }
  function startGlitch(R, g, type) {
    const C = R.GL, sg = Math.random() < 0.5 ? -1 : 1, ids = R.legs.map(l => l.id), near = R.legs.filter(l => !l.far).map(l => l.id), farL = R.legs.filter(l => l.far).map(l => l.id);
    const front = R.legs.filter(l => l.group === 'front').map(l => l.id), back = R.legs.filter(l => l.group !== 'front').map(l => l.id);
    let e = { type, t: 0 };
    if (type === 'kneeFlip') { const r = Math.random(); e.legs = r < 0.45 ? [pick(ids)] : r < 0.65 ? front : r < 0.85 ? back : ids.slice(); e.dur = rand(C.kneeFlipTime); }
    else if (type === 'spin') { e.leg = Math.random() < 0.7 || !farL.length ? pick(near.length ? near : ids) : pick(farL); e.sg = sg; e.dur = rand(C.spinTime); }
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
    g.out = o; g.ver = (g.ver || 0) + 1; g.label = names.join(' + '); return o;   // ver: changes whenever the glitch output does (ghost layers cache on it)
  }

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
    SPINDLER_SKELETON, DEFAULT_LAYERS, GAIT_DEFAULTS, GLITCH_DEFAULTS, GLITCH_TYPES, STOP_DEFAULTS,
    load, loadArt, fromConfig, save, readStore, configOut, storeOut, guessPivots, fillMissingPivots, derive, restAnchorX, autoGround,
    pose, draw, drawRest, newGlitch, stepGlitch, startGlitch, groundSpeed, stepPx, watch, footPath, ik2, partPixels,
    util: { sub, add, mul, len, ang, dir, rot, fr, clamp, clone, mm, mApply, mT, mR, place },
  };
})();
