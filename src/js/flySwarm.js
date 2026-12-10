/* ======================================================================
   FLY SWARM CORE: code-animated fly swarms + the dissolving "ghost" skeleton (SWARM, "We are swarm").
   Plain script, exposes window.FlySwarm. Used by tools/swarmLab.html (test bench) and tools/play.html (the level),
   so the swarm you tune in Swarm Lab is the one that plays.

   new FlySwarm.Swarm(C, opts)   C = live settings object (Swarm Lab passes its slider object, PLAY a copy of K.swarm):
     count, specks, size, depth, buzzFps, sideFlip, speed, steer, radius, spin, dart, dartEvery, sep, sepR, drag,
     formJitter, formSpeed, farFlies.   opts: { max, maxSpecks, bg (colour back flies fade toward) }
     .setArt(fliesImg)            flies.png: 2 x 2 cells, top row front view, bottom row side view (facing right), 2 wing frames each
     .setCounts()                 follow C.count / C.specks (new flies start round the current goal)
     .cloud(x, y, { swirl })      goal: a cloud round (x, y)
     .setRig(rig)                 every fly / speck gets a random opaque pixel of one rig bone (bigger bones get more; far limbs x farFlies)
     .bones(pose, place)          goal: ride those pixels on the posed rig. place = { x, y, dir, s } = feet x / y in world, facing, art -> world scale
     .scatter(x, y, power)        burst outward; they ignore the goal for scatterTime seconds
     .step(dt)  .draw(ctx)        world coords (whatever ctx transform the caller has set)
     .cov                          0..1 how many flies have reached their bone spot (smoothed)
   new FlySwarm.Ghost()
     .draw(ctx, rig, pose, place, formed, { ghost, glitch, sharpness, dpr, key })   the posed skeleton through a noise dissolve
                                   (formed 0 = gone, 1 = whole) with a glowing burn edge, cyan / magenta split and slice tears.
                                   key = anything that changes when the pose does (stop-motion pose index + glitch version):
                                   while it and the dissolve level stay the same, the layer is reused, not rebuilt (most frames)
     .step(dt, glitch)             slice-tear timing
   PERFORMANCE: fly art shrunk once into an atlas (one drawImage per fly, whole-pixel coords), typed arrays,
   neighbour grid for personal space, specks batched into one path, ghost = a few whole-layer composites (no per-pixel JS).
   ====================================================================== */
(function () {
  'use strict';
  const rnd = (a, b) => a + Math.random() * (b - a);

  /* ---------- fly art: shrunk once, in halving steps (crisp) ---------- */
  function shrink(src, sx, sy, sw, sh, w, h) {
    let c = document.createElement('canvas'); c.width = sw; c.height = sh; c.getContext('2d').drawImage(src, sx, sy, sw, sh, 0, 0, sw, sh);
    while (c.width / 2 >= w && c.height / 2 >= h) { const d = document.createElement('canvas'); d.width = Math.max(1, c.width >> 1); d.height = Math.max(1, c.height >> 1); const x = d.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, d.width, d.height); c = d; }
    const o = document.createElement('canvas'); o.width = w; o.height = h; const x = o.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, w, h); return o;
  }

  class Swarm {
    constructor(C, opts = {}) {
      this.C = C; this.max = opts.max || 3000; this.maxS = opts.maxSpecks || 4000; this.bg = opts.bg || '#170032';
      const M = this.max, S = this.maxS;
      this.X = new Float32Array(M); this.Y = new Float32Array(M); this.VX = new Float32Array(M); this.VY = new Float32Array(M);
      this.OA = new Float32Array(M); this.OR = new Float32Array(M); this.OW = new Float32Array(M); this.DT = new Float32Array(M); this.PH = new Float32Array(M);
      this.DEP = new Uint8Array(M); this.VIEW = new Uint8Array(M);   // depth 0 back / 1 mid / 2 front; view 0 front / 1 side right / 2 side left
      this.FB = new Int16Array(M); this.FPX = new Float32Array(M); this.FPY = new Float32Array(M);
      this.SX = new Float32Array(S); this.SY = new Float32Array(S); this.SA = new Float32Array(S); this.SR = new Float32Array(S); this.SW = new Float32Array(S);
      this.SB = new Int16Array(S); this.SPX = new Float32Array(S); this.SPY = new Float32Array(S);
      this.gNext = new Int32Array(M); this.gHead = null;
      this.n = 0; this.ns = 0; this.T = 0; this.scatterT = 0; this.cov = 0; this.floorY = Infinity;
      this.goal = { type: 'cloud', x: 0, y: 0, swirl: false }; this.BM = new Float32Array(0); this.BONES = []; this.rig = null;
      this.atlas = null; this.AT = null; this.speckColor = '#1a1440';
    }
    /* ---- art ---- */
    setArt(img) { this.img = img; this.measureSpeckColor(); this.buildAtlas(); }
    buildAtlas() {   // 3 views (front, side R, side L) x 2 wing frames x 3 depths, each in a square slot
      const C = this.C, F = this.img; if (!F) return;
      const cell = F.naturalWidth / 2, depthScale = [1 - 0.4 * C.depth, 1 - 0.18 * C.depth, 1], depthDark = [0.55 * C.depth, 0.25 * C.depth, 0];
      const slot = Math.ceil(C.size) + 2, atlas = document.createElement('canvas'); atlas.width = slot * 6; atlas.height = slot * 3; const a = atlas.getContext('2d');
      this.AT = { slot }; this.atlas = atlas;
      for (let d = 0; d < 3; d++) { const s = Math.max(2, Math.round(C.size * depthScale[d]));
        for (let v = 0; v < 3; v++) for (let f = 0; f < 2; f++) {
          const row = v === 0 ? 0 : 1, flip = (v === 2) !== !!C.sideFlip, sm = shrink(F, f * cell, row * cell, cell, cell, s, s);
          const dx = (v * 2 + f) * slot, dy = d * slot; a.save();
          if (flip) { a.translate(dx + slot, dy); a.scale(-1, 1); a.drawImage(sm, (slot - s) / 2, (slot - s) / 2); } else a.drawImage(sm, dx + (slot - s) / 2, dy + (slot - s) / 2);
          a.restore();
          if (depthDark[d] > 0) { a.save(); a.globalCompositeOperation = 'source-atop'; a.globalAlpha = depthDark[d]; a.fillStyle = this.bg; a.fillRect(dx, dy, slot, slot); a.restore(); }
        } }
    }
    measureSpeckColor() {   // average colour of the fly body = colour for the specks
      const F = this.img, c = document.createElement('canvas'), cell = F.naturalWidth / 2; c.width = c.height = cell; const x = c.getContext('2d'); x.drawImage(F, 0, 0, cell, cell, 0, 0, cell, cell);
      const d = x.getImageData(0, 0, cell, cell).data; let r = 0, g = 0, b = 0, k = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { r += d[i]; g += d[i + 1]; b += d[i + 2]; k++; }
      if (k) this.speckColor = 'rgb(' + (r / k | 0) + ',' + (g / k | 0) + ',' + (b / k | 0) + ')';
    }
    /* ---- population ---- */
    spawnFly(i) {
      const C = this.C, gx = this.goal.x, gy = this.goal.y, a = Math.random() * 6.283, r = Math.sqrt(Math.random());
      this.X[i] = gx + Math.cos(a) * r * C.radius * 1.5; this.Y[i] = gy + Math.sin(a) * r * C.radius; this.VX[i] = rnd(-50, 50); this.VY[i] = rnd(-50, 50);
      this.OA[i] = Math.random() * 6.283; this.OR[i] = Math.sqrt(Math.random()); this.OW[i] = (Math.random() < 0.5 ? -1 : 1) * rnd(0.4, 1.6);
      this.DT[i] = Math.random() * C.dartEvery; this.PH[i] = Math.random() * 2; this.VIEW[i] = 0;
      const k = i % 10; this.DEP[i] = k < 3 ? 0 : k < 7 ? 1 : 2;
    }
    spawnSpeck(i) { const C = this.C; this.SA[i] = Math.random() * 6.283; this.SR[i] = Math.sqrt(Math.random()); this.SW[i] = (Math.random() < 0.5 ? -1 : 1) * rnd(0.2, 1.2);
      this.SX[i] = this.goal.x + Math.cos(this.SA[i]) * this.SR[i] * C.radius * 1.8; this.SY[i] = this.goal.y + Math.sin(this.SA[i]) * this.SR[i] * C.radius * 1.3; }
    setCounts() { const c = Math.min(this.max, this.C.count | 0), s = Math.min(this.maxS, this.C.specks | 0);
      for (let i = this.n; i < c; i++) this.spawnFly(i); for (let i = this.ns; i < s; i++) this.spawnSpeck(i); this.n = c; this.ns = s; }
    place(x, y) { for (let i = 0; i < this.n; i++) { this.X[i] += x - this.goal.x; this.Y[i] += y - this.goal.y; } for (let i = 0; i < this.ns; i++) { this.SX[i] += x - this.goal.x; this.SY[i] += y - this.goal.y; } this.goal.x = x; this.goal.y = y; }
    /* ---- goals ---- */
    cloud(x, y, o = {}) { const g = this.goal; g.type = 'cloud'; g.x = x; g.y = y; g.swirl = !!o.swirl; g.rMul = o.rMul || 1; }
    setRig(rig) {   // every fly / speck owns a random opaque pixel of one bone
      this.rig = rig; const C = this.C, BONES = this.BONES = rig.drawOrder.map(b => b.id); this.BM = new Float32Array(BONES.length * 6);
      const px = BONES.map(id => window.PuppetRig.partPixels(rig, rig.B[id].part)), w = BONES.map((id, i) => px[i].length * (rig.B[id].dark || rig.B[id].far ? (C.farFlies ?? 0.6) : 1));
      const cum = []; let tot = 0; for (const x of w) cum.push(tot += x); if (!tot) return;
      const pickTo = (I, PX, PY, i) => { const r = Math.random() * tot; let b = 0; while (cum[b] < r) b++; const P = px[b], p = P[(Math.random() * P.length) | 0]; I[i] = b; PX[i] = p[0]; PY[i] = p[1]; };
      for (let i = 0; i < this.max; i++) pickTo(this.FB, this.FPX, this.FPY, i);
      for (let i = 0; i < this.maxS; i++) pickTo(this.SB, this.SPX, this.SPY, i);
    }
    bones(pose, place) {   // art -> world per bone, packed for the fly loop
      const rig = this.rig; if (!rig || !pose) return; this.goal.type = 'bones'; this.goal.x = place.x; this.goal.y = place.y - 100 * place.s;
      const s = place.s, a = place.dir * s, e0 = place.x - a * rig.anchorX, f0 = place.y - s * rig.groundY, BM = this.BM;
      for (let i = 0; i < this.BONES.length; i++) { const x = pose.xf[this.BONES[i]]; if (!x) continue; const M = x.M, k = i * 6;
        BM[k] = a * M[0]; BM[k + 1] = s * M[1]; BM[k + 2] = a * M[2]; BM[k + 3] = s * M[3]; BM[k + 4] = a * M[4] + e0; BM[k + 5] = s * M[5] + f0; }
    }
    scatter(x, y, power = 1, time = 0.9) {
      if (x == null) { x = 0; y = 0; for (let i = 0; i < this.n; i++) { x += this.X[i]; y += this.Y[i]; } x /= this.n || 1; y /= this.n || 1; }
      for (let i = 0; i < this.n; i++) { const dx = this.X[i] - x, dy = this.Y[i] - y, d = Math.hypot(dx, dy) || 1, k = rnd(500, 1100) * power; this.VX[i] += dx / d * k; this.VY[i] += dy / d * k - 150 * power; }
      this.scatterT = time;
    }
    /* ---- simulation ---- */
    buildGrid() {
      const C = this.C, n = this.n; let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (let i = 0; i < n; i++) { const x = this.X[i], y = this.Y[i]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      const cell = Math.max(6, C.sepR * 1.5), cols = Math.min(400, Math.ceil((x1 - x0) / cell) + 3), rows = Math.min(400, Math.ceil((y1 - y0) / cell) + 3);
      this.g = { x0: x0 - cell, y0: y0 - cell, cell, cols, rows };
      if (!this.gHead || this.gHead.length < cols * rows) this.gHead = new Int32Array(cols * rows); this.gHead.fill(-1, 0, cols * rows);
      for (let i = 0; i < n; i++) { const k = this.cellOf(this.X[i], this.Y[i]); this.gNext[i] = this.gHead[k]; this.gHead[k] = i; }
    }
    cellOf(x, y) { const g = this.g, cx = Math.min(g.cols - 1, Math.max(0, ((x - g.x0) / g.cell) | 0)), cy = Math.min(g.rows - 1, Math.max(0, ((y - g.y0) / g.cell) | 0)); return cy * g.cols + cx; }
    step(dt) {
      const C = this.C, G = this.goal, n = this.n, X = this.X, Y = this.Y, VX = this.VX, VY = this.VY, OA = this.OA, OR = this.OR, OW = this.OW, DT = this.DT, BM = this.BM;
      this.T += dt; if (this.scatterT > 0) this.scatterT -= dt;
      const R = C.radius * (G.rMul || 1), sp = C.speed, steer = C.steer, drag = 1 / (1 + C.drag * dt), sep = C.sep, sepR = C.sepR, sepR2 = sepR * sepR, cap = sp * 1.6, cap2 = cap * cap;
      const form = G.type === 'bones' && this.rig, swirl = !form && G.swirl, pull = this.scatterT <= 0, spinMul = swirl ? 3.2 : 1, ringIn = swirl ? 0.55 : 0, floor = this.floorY;
      let covered = 0; const arrive2 = (C.formJitter + 14) ** 2;
      if (sep > 0 && n) this.buildGrid();
      for (let i = 0; i < n; i++) {
        let ax = 0, ay = 0, gx, gy, s = steer;
        if (form) {   // each fly owns a pixel of the skeleton and buzzes around it
          const k = this.FB[i] * 6, px = this.FPX[i], py = this.FPY[i]; OA[i] += OW[i] * C.spin * 2 * dt; const j = C.formJitter * OR[i];
          gx = BM[k] * px + BM[k + 2] * py + BM[k + 4] + Math.cos(OA[i]) * j; gy = BM[k + 1] * px + BM[k + 3] * py + BM[k + 5] + Math.sin(OA[i]) * j; s = steer * C.formSpeed;
          const ddx = gx - X[i], ddy = gy - Y[i]; if (ddx * ddx + ddy * ddy < arrive2) covered++;   // close enough to count as arrived (he moves, so a little slack)
        } else {
          OA[i] += OW[i] * C.spin * spinMul * dt; const r = (ringIn + (1 - ringIn) * OR[i]) * R;
          gx = G.x + Math.cos(OA[i]) * r * (swirl ? 1.25 : 1); gy = G.y + Math.sin(OA[i]) * r * (swirl ? 0.45 : 0.75);
        }
        if (pull) {   // target velocity = distance x pull, capped at top speed
          let tx = (gx - X[i]) * s, ty = (gy - Y[i]) * s; const tl = tx * tx + ty * ty; if (tl > sp * sp) { const k = sp / Math.sqrt(tl); tx *= k; ty *= k; }
          ax += (tx - VX[i]) * 6; ay += (ty - VY[i]) * 6;
        }
        DT[i] -= dt; if (DT[i] <= 0) { const a = Math.random() * 6.283, k = C.dart * (form ? 0.5 : 1) * rnd(0.4, 1.3); VX[i] += Math.cos(a) * k; VY[i] += Math.sin(a) * k; DT[i] = C.dartEvery * rnd(0.3, 1.7); }   // zig-zag dart
        if (sep > 0) {
          const g = this.g, cx = Math.min(g.cols - 1, Math.max(0, ((X[i] - g.x0) / g.cell) | 0)), cy = Math.min(g.rows - 1, Math.max(0, ((Y[i] - g.y0) / g.cell) | 0));
          for (let oy = -1; oy <= 1; oy++) { const ry = cy + oy; if (ry < 0 || ry >= g.rows) continue; for (let ox = -1; ox <= 1; ox++) { const rx = cx + ox; if (rx < 0 || rx >= g.cols) continue;
            for (let j = this.gHead[ry * g.cols + rx]; j !== -1; j = this.gNext[j]) { if (j === i) continue; const dx = X[i] - X[j], dy = Y[i] - Y[j], d2 = dx * dx + dy * dy;
              if (d2 < sepR2 && d2 > 1e-4) { const d = Math.sqrt(d2), f = sep * (1 - d / sepR) / d; ax += dx * f; ay += dy * f; } } } }
        }
        VX[i] = (VX[i] + ax * dt) * drag; VY[i] = (VY[i] + ay * dt) * drag;
        const v2 = VX[i] * VX[i] + VY[i] * VY[i]; if (v2 > cap2) { const k = cap / Math.sqrt(v2); VX[i] *= k; VY[i] *= k; }
        X[i] += VX[i] * dt; Y[i] += VY[i] * dt;
        if (Y[i] > floor - 2) { Y[i] = floor - 2; if (VY[i] > 0) VY[i] *= -0.4; }
        const ux = Math.abs(VX[i]), uy = Math.abs(VY[i]), spd = ux + uy, V = this.VIEW;   // side view when clearly flying sideways (with hysteresis)
        if (V[i] === 0) { if (spd > 110 && ux > uy * 1.3) V[i] = VX[i] > 0 ? 1 : 2; } else { if (spd < 60 || ux < uy * 0.8) V[i] = 0; else V[i] = VX[i] > 0 ? 1 : 2; }
      }
      this.cov += ((form ? covered / Math.max(1, n) : 0) - this.cov) * Math.min(1, dt * 3);
      // specks: no physics, drift round the cloud a bit wider (or ride the bones), with a shake
      const sR = R * (form ? 0.9 : 1.7), SX = this.SX, SY = this.SY, SA = this.SA, SR = this.SR, SW = this.SW;
      for (let i = 0; i < this.ns; i++) { SA[i] += SW[i] * C.spin * spinMul * dt;
        let gx, gy; if (form) { const k = this.SB[i] * 6, px = this.SPX[i], py = this.SPY[i]; gx = BM[k] * px + BM[k + 2] * py + BM[k + 4] + Math.cos(SA[i]) * (C.formJitter + 6); gy = BM[k + 1] * px + BM[k + 3] * py + BM[k + 5] + Math.sin(SA[i]) * (C.formJitter + 6); }
        else { gx = G.x + Math.cos(SA[i]) * SR[i] * sR; gy = G.y + Math.sin(SA[i]) * SR[i] * sR * 0.7; }
        const k = pull ? Math.min(1, dt * 2.5 * (form ? C.formSpeed : 1)) : 0; SX[i] += (gx - SX[i]) * k + rnd(-1.5, 1.5); SY[i] += (gy - SY[i]) * k + rnd(-1.5, 1.5);
        if (!pull) { SX[i] += Math.cos(SA[i] * 3) * 6; SY[i] += Math.sin(SA[i] * 3) * 6; } }
    }
    /* ---- draw: specks (one path, one fill), then flies back to front (one drawImage each from the atlas) ---- */
    draw(ctx, o = {}) {
      if (o.specks !== false && this.ns) { ctx.fillStyle = this.speckColor; ctx.globalAlpha = 0.75 * (o.alpha ?? 1); ctx.beginPath(); for (let i = 0; i < this.ns; i++) { const s = i % 3 === 0 ? 2 : 1.5; ctx.rect(this.SX[i] | 0, this.SY[i] | 0, s, s); } ctx.fill(); ctx.globalAlpha = 1; }
      if (!this.atlas) return;
      const sl = this.AT.slot, half = sl / 2, f0 = this.T * this.C.buzzFps, at = this.atlas, X = this.X, Y = this.Y, DEP = this.DEP, V = this.VIEW, PH = this.PH;
      if (o.alpha != null) ctx.globalAlpha = o.alpha;
      for (let d = 0; d < 3; d++) for (let i = 0; i < this.n; i++) { if (DEP[i] !== d) continue;
        const f = ((f0 + PH[i]) | 0) & 1; ctx.drawImage(at, (V[i] * 2 + f) * sl, d * sl, sl, sl, (X[i] - half) | 0, (Y[i] - half) | 0, sl, sl); }
      ctx.globalAlpha = 1;
    }
  }

  /* ---------- GHOST: the posed skeleton through a noise dissolve ---------- */
  const LEVELS = 32, MASK_RES = 250; let MASKS = null, EDGES = null;
  function buildMasks() {   // value noise -> per-level keep masks + glowing burn-edge bands (#dc4ce8), made once for every ghost
    MASKS = []; EDGES = [];
    const nc = document.createElement('canvas'), N = 26; nc.width = nc.height = N; const nx = nc.getContext('2d'), nd = nx.createImageData(N, N);
    for (let i = 0; i < N * N; i++) { const v = Math.random() * 255; nd.data[i * 4] = nd.data[i * 4 + 1] = nd.data[i * 4 + 2] = v; nd.data[i * 4 + 3] = 255; } nx.putImageData(nd, 0, 0);
    const big = document.createElement('canvas'); big.width = big.height = MASK_RES; const bx = big.getContext('2d', { willReadFrequently: true }); bx.imageSmoothingQuality = 'high'; bx.drawImage(nc, 0, 0, MASK_RES, MASK_RES);
    const noise = bx.getImageData(0, 0, MASK_RES, MASK_RES).data, edge = 0.12;
    for (let L = 0; L <= LEVELS; L++) {
      const thr = (L / LEVELS) * (1 + edge) - edge, m = document.createElement('canvas'), e = document.createElement('canvas'); m.width = m.height = e.width = e.height = MASK_RES;
      const mx = m.getContext('2d'), ex = e.getContext('2d'), md = mx.createImageData(MASK_RES, MASK_RES), ed = ex.createImageData(MASK_RES, MASK_RES);
      for (let i = 0; i < MASK_RES * MASK_RES; i++) { const v = noise[i * 4] / 255;
        md.data[i * 4 + 3] = v >= thr + edge ? 255 : 0;
        if (v >= thr && v < thr + edge) { ed.data[i * 4] = 220; ed.data[i * 4 + 1] = 76; ed.data[i * 4 + 2] = 232; ed.data[i * 4 + 3] = 255; }
      }
      mx.putImageData(md, 0, 0); ex.putImageData(ed, 0, 0); MASKS.push(m); EDGES.push(e);
    }
  }
  class Ghost {
    constructor() { this.glitchT = 0; this.glitchOn = 0; this.slices = []; this.px = 0; }
    size(rig, s, sharpness, dpr) {   // hidden layer at screen resolution (x sharpness), with room for flailing limbs
      this.res = Math.min(1, s * (dpr || 1) * (sharpness ?? 0.6)); this.pad = rig.F * 0.35; const px = Math.ceil((rig.F + this.pad * 2) * this.res);
      if (this.tmp && this.px === px) return; this.px = px;
      const mk = () => { const c = document.createElement('canvas'); c.width = c.height = px; return c; };
      this.tmp = mk(); this.tmpX = this.tmp.getContext('2d'); this.edge = mk(); this.edgeX = this.edge.getContext('2d'); this.tintC = mk(); this.tintM = mk();
    }
    step(dt, glitch) {
      if (this.glitchOn > 0) { this.glitchOn -= dt; if (this.glitchOn <= 0) { this.glitchOn = 0; this.slices = []; } return; }
      this.glitchT -= dt; if (this.glitchT > 0 || glitch <= 0) return;
      this.glitchT = rnd(0.3, 1.6) / glitch; this.glitchOn = rnd(0.05, 0.16); this.slices = [];
      for (let y = 0; y < 900;) { const sh = rnd(6, 40); this.slices.push({ h: sh, dx: Math.random() < 0.45 ? rnd(-14, 14) * glitch : 0 }); y += sh; }
    }
    draw(ctx, rig, pose, place, formed, o = {}) {
      if (!rig || !pose) return; if (!MASKS) buildMasks();
      const ghost = o.ghost ?? 0.9, g = o.glitch ?? 0.6, level = Math.round((1 - Math.min(1, formed)) * LEVELS), alpha = ghost * Math.min(1, formed * 1.4);
      if (level >= LEVELS || alpha <= 0.01) return;
      const oldPx = this.px; this.size(rig, place.s, o.sharpness, o.dpr);
      const t = this.tmpX, w = this.tmp.width, h = this.tmp.height, r = this.res, pad = this.pad;
      const key = o.key == null ? null : o.key + '|' + level + '|' + w, rebuild = key === null || key !== this.key || oldPx !== this.px;
      if (rebuild) {   // 1 the posed skeleton  2 burn edge = edge band inside it  3 keep only the formed part  4 edge on top  5 the tinted copies
        this.key = key;
        t.setTransform(1, 0, 0, 1, 0, 0); t.globalCompositeOperation = 'source-over'; t.clearRect(0, 0, w, h);
        t.setTransform(r, 0, 0, r, pad * r, pad * r); window.PuppetRig.draw(t, rig, pose); t.setTransform(1, 0, 0, 1, 0, 0);
        this.edgeX.globalCompositeOperation = 'copy'; this.edgeX.drawImage(EDGES[level], 0, 0, w, h); this.edgeX.globalCompositeOperation = 'destination-in'; this.edgeX.drawImage(this.tmp, 0, 0);
        t.globalCompositeOperation = 'destination-in'; t.drawImage(MASKS[level], 0, 0, w, h);
        t.globalCompositeOperation = 'source-over'; t.drawImage(this.edge, 0, 0);
        if (g > 0) for (const [cvs, col] of [[this.tintC, '#00ffff'], [this.tintM, '#ff10f0']]) { const x = cvs.getContext('2d'); x.globalCompositeOperation = 'copy'; x.drawImage(this.tmp, 0, 0); x.globalCompositeOperation = 'source-atop'; x.fillStyle = col; x.fillRect(0, 0, w, h); }
      }
      const s = place.s;
      ctx.save(); ctx.translate(place.x, place.y); ctx.scale(place.dir * s, s); ctx.translate(-rig.anchorX - pad, -rig.groundY - pad); ctx.scale(1 / r, 1 / r);
      if (g > 0) {   // colour split: cyan + magenta copies a few px apart, added on top
        for (const [cvs, dx] of [[this.tintC, -1], [this.tintM, 1]]) {
          ctx.globalAlpha = alpha * 0.35 * Math.min(1, g); ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(cvs, dx * (1.5 + 2.5 * g) * (this.glitchOn ? 3 : 1) * r / s, 0); }
        ctx.globalCompositeOperation = 'source-over';
      }
      ctx.globalAlpha = alpha;
      if (this.glitchOn && this.slices.length) { let y = 0; for (const sl of this.slices) { const hh = Math.min(sl.h * r, h - y); if (hh <= 0) break; ctx.drawImage(this.tmp, 0, y, w, hh, sl.dx * r / s, y, w, hh); y += hh; } }
      else ctx.drawImage(this.tmp, 0, 0);
      ctx.restore(); ctx.globalAlpha = 1;
    }
  }

  window.FlySwarm = { Swarm, Ghost, shrink };
})();
