/* CRITTER LIMBS (window.CritterLimbs): WINGS + TAILS BUILT IN CODE FROM DRAWN PIECES, ON TOP OF A SPRITE-SHEET CRITTER (THE MANTICORE).
   THE BODY SHEETS (idle / walk / sit) ONLY HAVE THE WING BASE AND THE TAIL BASE. EVERYTHING ELSE COMES FROM ONE PARTS SHEET:

   PARTS SHEET (manticore_wing_and_tail.png, 600 PX CELLS, FACING RIGHT). EVERY PIECE IS DRAWN IN PLACE, IN ONE SHARED CELL SPACE:
     ROW 0: [0] FULL WING (REFERENCE ONLY), [1] ARM (BULB = SHOULDER, TOP = WRIST), [2..4] FINGERS, EACH FROM THE WRIST TO ITS TIP
     ROW 1: [0] FULL TAIL (REFERENCE ONLY), [1] ONE TAIL SEGMENT, [2] THE STINGER TIP
   SO THE REST POSE OF THE WING IS EXACTLY THE REFERENCE DRAWING, AND THE STINGER SITS WHERE IT WAS DRAWN WHEN THE CHAIN ENDS WHERE THE
   REFERENCE TAIL ENDS (tail.tip.joint / axis). THE SEGMENT IS LAID END TO END count TIMES, EACH TURNED curl DEGREES MORE, THE LAST
   taper.count SEGMENTS SHRINKING BY taper.ratio EACH. THE DEFAULT NUMBERS WERE FITTED TO THE FULL TAIL REFERENCE (ROW 1, CELL 0).

   WING: ARM TURNS ROUND THE SHOULDER, FINGERS ROUND THE WRIST, WEBBING IS DRAWN BETWEEN NEIGHBOURING FINGERS AND FROM THE LAST FINGER
   BACK TO THE SHOULDER (SCALLOPED TRAILING EDGE, SAME LOOK AS THE PUPPET RIG'S WEBBING). FAR WING = DARKER COPY BEHIND THE BODY.

   WHERE THEY ATTACH: EACH BODY SHEET GIVES A SEED POINT (IN ITS 600 CELL) FOR THE WING BASE AND THE TAIL BASE ON FRAME 0. AT LOAD THE
   POINT IS TRACKED THROUGH EVERY FRAME (ALPHA PATCH MATCHING), SO THE WING / TAIL RIDE THE BODY'S BOB. IF THE PIXELS CAN'T BE READ, THE
   SEED IS USED FOR EVERY FRAME. A POINT WITH A colors ENTRY (THE WING BASE: ITS OWN DARK COLOUR) FOLLOWS THAT COLOUR BLOB INSTEAD. F1 IN PLAY SHOWS THE TRACKED POINTS (CYAN = WING, PINK = TAIL).

   API (ALL COORDINATES = CELL PX OF THE BODY SHEET, FACING RIGHT; CALLER SETS UP THE TRANSFORM):
     L = CritterLimbs.build(partsImg, cfg)              CUTS THE PIECES, MEASURES THE WING BONES
     CritterLimbs.track(sheetImg, sheet, seeds, colors)       -> { wing: [[x, y] x frames], tail: [...] }
     CritterLimbs.newState()                            PER-CRITTER ANIMATION STATE (WING STRETCH TIMER)
     CritterLimbs.step(L, s, dt, st)                    ADVANCES THE STRETCH / TIMERS
     CritterLimbs.drawBack(ctx, L, s, info)             FAR WING + TAIL (BEFORE THE BODY)
     CritterLimbs.drawFront(ctx, L, s, info)            NEAR WING (AFTER THE BODY)
       info = { st: 'idle' | 'walk' | 'sit', phase: 0..1 THROUGH THE SHEET, t: SECONDS, wing: [x, y], tail: [x, y] } */
(function () {
  const D2R = Math.PI / 180;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const hexRgb = h => { h = h.replace('#', ''); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); };
  const mixHex = (a, b, k) => { const A = hexRgb(a), B = hexRgb(b); k = Math.max(0, Math.min(1, k)); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
  const rot = (p, o, a) => { const c = Math.cos(a), s = Math.sin(a), x = p[0] - o[0], y = p[1] - o[1]; return [o[0] + x * c - y * s, o[1] + x * s + y * c]; };

  /* ---------- CUTTING ---------- */
  function cut(img, cell, size) {   // ONE CELL -> CANVAS CROPPED TO ITS PIXELS. x / y = WHERE THAT CROP SITS IN THE CELL
    const cv = document.createElement('canvas'); cv.width = cv.height = size;
    const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(img, cell[0] * size, cell[1] * size, size, size, 0, 0, size, size);
    let px = null; try { px = cx.getImageData(0, 0, size, size).data; } catch (e) { return { c: cv, x: 0, y: 0, px: null, size }; }   // TAINTED: KEEP THE WHOLE CELL
    let x0 = size, y0 = size, x1 = -1, y1 = -1;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (px[(y * size + x) * 4 + 3] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) return { c: cv, x: 0, y: 0, px, size };
    x0 = Math.max(0, x0 - 2); y0 = Math.max(0, y0 - 2); x1 = Math.min(size - 1, x1 + 2); y1 = Math.min(size - 1, y1 + 2);
    const out = document.createElement('canvas'); out.width = x1 - x0 + 1; out.height = y1 - y0 + 1; out.getContext('2d').drawImage(cv, -x0, -y0);
    return { c: out, x: x0, y: y0, px, size };
  }
  function tint(part, col, k) {   // DARKER COPY (FAR WING)
    const c = document.createElement('canvas'); c.width = part.c.width; c.height = part.c.height; const x = c.getContext('2d');
    x.drawImage(part.c, 0, 0); x.globalCompositeOperation = 'source-atop'; x.globalAlpha = k; x.fillStyle = col; x.fillRect(0, 0, c.width, c.height);
    return Object.assign({}, part, { c });
  }
  /* CENTRE LINE OF A BONE PIECE FROM a (ROOT) TO b (TIP): SLICES ACROSS THE a -> b LINE, EACH SLICE'S MIDDLE = ONE POINT. WEBBING HANGS OFF THESE */
  function centreLine(part, a, b, n = 14) {
    const out = [a.slice()]; if (!part.px) { out.push(b.slice()); return out; }
    const S = part.size, dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1, sx = new Float64Array(n), sy = new Float64Array(n), cnt = new Float64Array(n);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      if (part.px[(y * S + x) * 4 + 3] < 128) continue;
      const t = ((x - a[0]) * dx + (y - a[1]) * dy) / L2; if (t <= 0 || t >= 1) continue;
      const k = Math.min(n - 1, Math.floor(t * n)); sx[k] += x; sy[k] += y; cnt[k]++;
    }
    for (let k = 1; k < n - 1; k++) if (cnt[k] > 3) out.push([sx[k] / cnt[k], sy[k] / cnt[k]]);
    out.push(b.slice()); return out;
  }

  /* ---------- BUILD ---------- */
  function build(img, cfg) {
    const S = cfg.cell, W = cfg.wing, T = cfg.tail, L = { cfg, S };
    if (W) {
      const arm = cut(img, W.arm.cell, S), dark = W.far.tint || '#170032';
      L.arm = { part: arm, sh: W.arm.shoulder, wr: W.arm.wrist, far: tint(arm, dark, W.far.dark) };
      L.arm.line = centreLine(arm, W.arm.wrist, W.arm.shoulder);   // WRIST -> SHOULDER (THE LAST PANEL'S INNER EDGE)
      L.fingers = W.fingers.map(f => { const p = cut(img, f.cell, S); return { part: p, tip: f.tip, far: tint(p, dark, W.far.dark), line: centreLine(p, W.arm.wrist, f.tip), ang: Math.atan2(f.tip[1] - W.arm.wrist[1], f.tip[0] - W.arm.wrist[0]) }; });
      L.fingers.forEach(f => { f.part.px = null; f.far.px = null; }); arm.px = null;   // DROP THE PIXEL BUFFERS
    }
    if (T) { L.seg = cut(img, T.seg.cell, S); L.tip = cut(img, T.tip.cell, S); L.seg.px = L.tip.px = null; }
    return L;
  }

  /* ---------- ATTACH POINTS (PATCH TRACKING THROUGH THE BODY SHEET) ---------- */
  function track(img, sheet, seeds, colors = {}, patch = 40, search = 16) {
    const cols = sheet.cols || sheet.frames, rows = Math.ceil(sheet.frames / cols), cw = Math.floor(img.naturalWidth / cols), ch = Math.floor(img.naturalHeight / rows), out = {};
    let px = null, W = img.naturalWidth;
    try { const cv = document.createElement('canvas'); cv.width = W; cv.height = img.naturalHeight; const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(img, 0, 0); px = cx.getImageData(0, 0, W, img.naturalHeight).data; }
    catch (e) { console.warn('[limbs] could not read the sheet, attach points stay at their seeds (' + e.message + ')'); }
    const k = ch / (sheet.cell || ch);   // SEEDS ARE IN sheet.cell PX
    for (const [key, seed] of Object.entries(seeds)) {
      if (!seed) continue; const sx = seed[0] * k, sy = seed[1] * k, list = [];
      if (!px) { for (let f = 0; f < sheet.frames; f++) list.push(seed.slice()); out[key] = list; continue; }
      if (colors[key]) {   // COLOUR BLOB: MIDDLE OF THE PIXELS OF THAT COLOUR NEAR THE SEED, PER FRAME. THE SEED RIDES ITS SHIFT FROM FRAME 0
        const C = hexRgb(colors[key]), R = Math.round(50 * k), mid = (fx, fy, x0, y0) => { let n = 0, X = 0, Y = 0;
          for (let y = Math.max(0, Math.round(y0 - R)); y < Math.min(ch, y0 + R); y++) for (let x = Math.max(0, Math.round(x0 - R)); x < Math.min(cw, x0 + R); x++) {
            const i = ((fy + y) * W + fx + x) * 4; if (px[i + 3] > 200 && Math.abs(px[i] - C[0]) + Math.abs(px[i + 1] - C[1]) + Math.abs(px[i + 2] - C[2]) < 14) { n++; X += x; Y += y; } }
          return n > 20 ? [X / n, Y / n] : null; };
        const m0 = mid(0, 0, sx, sy);
        if (m0) { let q = m0; for (let f = 0; f < sheet.frames; f++) { const m = mid((f % cols) * cw, Math.floor(f / cols) * ch, q[0], q[1]) || q; q = m; list.push([(sx + m[0] - m0[0]) / k, (sy + m[1] - m0[1]) / k]); } out[key] = list; continue; }
      }
      const h = Math.round(patch * k / 2), a = (fx, fy, x, y, c) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= cw || y >= ch) return 0; const i = ((fy + y) * W + fx + x) * 4; return c === 3 ? px[i + 3] : px[i + c] * px[i + 3] / 255; };   // COLOUR (PREMULTIPLIED) + ALPHA: THE WING BASE IS INSIDE THE BODY, ONLY ITS COLOUR STANDS OUT
      const ref = []; for (let y = -h; y <= h; y += 2) for (let x = -h; x <= h; x += 2) for (let c = 0; c < 4; c++) ref.push(a(0, 0, sx + x, sy + y, c));   // FRAME 0 PATCH (EVERY 2ND PX)
      let px0 = sx, py0 = sy;
      for (let f = 0; f < sheet.frames; f++) {
        const fx = (f % cols) * cw, fy = Math.floor(f / cols) * ch; let best = Infinity, bx = px0, by = py0;
        if (f > 0) for (let oy = -search; oy <= search; oy++) for (let ox = -search; ox <= search; ox++) {
          let e = 0, i = 0; const cx0 = px0 + ox, cy0 = py0 + oy;
          for (let y = -h; y <= h && e < best; y += 2) for (let x = -h; x <= h; x += 2) for (let c = 0; c < 4; c++) { const d = a(fx, fy, cx0 + x, cy0 + y, c) - ref[i++]; e += d * d; }
          if (e < best || (e === best && Math.abs(ox) + Math.abs(oy) < Math.abs(bx - px0) + Math.abs(by - py0))) { best = e; bx = cx0; by = cy0; }
        }
        list.push([bx / k, by / k]); px0 = bx; py0 = by;   // NEXT FRAME SEARCHES ROUND THIS ONE (FOLLOWS A DRIFT)
      }
      out[key] = list;
    }
    return out;
  }

  /* ---------- PER-CRITTER STATE ---------- */
  function newState() { return { stretch: 0, sT: rnd(3, 8), sPh: 0 }; }
  function step(L, s, dt, st) {   // IDLE / SIT: EVERY FEW SECONDS THE WING STRETCHES OPEN, HOLDS, FOLDS BACK (s.stretch 0..1)
    const X = L.cfg.wing && L.cfg.wing.stretch; if (!X) return;
    if (s.sPh > 0) { s.sPh += dt; const [up, hold, down] = X.time, p = s.sPh; s.stretch = p < up ? ease(p / up) : p < up + hold ? 1 : p < up + hold + down ? 1 - ease((p - up - hold) / down) : 0; if (p >= up + hold + down) { s.sPh = 0; s.sT = rnd(X.every[0], X.every[1]); } return; }
    if (st === 'walk') { s.sT = Math.max(s.sT, 1); return; }   // NOT MID-STRIDE
    s.sT -= dt; if (s.sT <= 0) s.sPh = 1e-6;
  }
  const ease = x => x * x * (3 - 2 * x);
  const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));   // -> -PI..PI (THE TOP FINGER POINTS ALMOST STRAIGHT BACK, RIGHT ON THE WRAP)

  /* ---------- POSE ---------- */
  function wingPose(L, s, info) {   // -> { a: ARM TURN, hand: FINGERS TURN, spread, fl: [PER-FINGER EXTRA] } IN RADIANS
    const W = L.cfg.wing, P = W.pose[info.st] || W.pose.idle, t = info.t;
    let osc;
    if (info.st === 'walk') { const ph = info.phase * (W.walkCycles || 1) * (W.bobs || 2) * 2 * Math.PI; osc = k => Math.sin(ph - k * W.lag); }
    else osc = k => Math.sin(t * 2 * Math.PI / P.period - k * W.lag);
    const st = s ? s.stretch : 0, X = W.stretch || { arm: 0, hand: 0, spread: 1 };
    const a = (P.arm + P.armSway * osc(0) + st * X.arm) * D2R, hand = (P.hand + P.handSway * osc(1) + st * X.hand) * D2R;
    const spread = P.spread + (P.spreadSway || 0) * osc(1.5) + st * (X.spread - 1);
    const fl = L.fingers.map((f, i) => (P.fingerSway || 0) * osc(2 + i * 0.6) * D2R);
    return { a, hand, spread, fl };
  }
  function wingBones(L, o, mount) {   // REST PIECES -> TRANSFORMS. mount = WHERE THE SHOULDER GOES (BODY CELL PX). spread: FINGERS CLOSE ONTO / FAN AWAY FROM THE LOWEST ONE
    const W = L.cfg.wing, sh = W.arm.shoulder, wr = W.arm.wrist, sc = W.scale || 1;
    const low = L.fingers[L.fingers.length - 1].ang, base = [mount[0] + W.mount[0], mount[1] + W.mount[1]];
    const M0 = { o: sh, to: base, a: o.a, s: sc };   // ARM: REST SHOULDER -> base, TURNED a
    const wrist = place(M0, wr);
    const fingers = L.fingers.map((f, i) => { const da = wrapA(f.ang - low) * (o.spread - 1) + o.hand + o.fl[i]; return { o: wr, to: wrist, a: o.a + da, s: sc }; });
    return { arm: M0, wrist, fingers };
  }
  const place = (M, p) => { const q = rot(p, M.o, M.a); return [M.to[0] + (q[0] - M.o[0]) * M.s, M.to[1] + (q[1] - M.o[1]) * M.s]; };
  function drawPiece(ctx, part, M) { ctx.save(); ctx.translate(M.to[0], M.to[1]); ctx.rotate(M.a); ctx.scale(M.s, M.s); ctx.translate(-M.o[0], -M.o[1]); ctx.drawImage(part.c, part.x, part.y); ctx.restore(); }

  function scallop(P0, P1, wrist, sag, lobes, depth) {   // SAME TRAILING EDGE AS THE PUPPET RIG'S WEBBING
    const mid = [(P0[0] + P1[0]) / 2, (P0[1] + P1[1]) / 2], C = [mid[0] + (wrist[0] - mid[0]) * sag, mid[1] + (wrist[1] - mid[1]) * sag];
    const Q = s => { const u = 1 - s; return [u * u * P0[0] + 2 * u * s * C[0] + s * s * P1[0], u * u * P0[1] + 2 * u * s * C[1] + s * s * P1[1]]; }, out = [];
    for (let i = 0; i < lobes; i++) {
      const qa = Q(i / lobes), qb = Q((i + 1) / lobes), qm = Q((i + 0.5) / lobes), cm = [(qa[0] + qb[0]) / 2, (qa[1] + qb[1]) / 2], nv = [qm[0] - wrist[0], qm[1] - wrist[1]], nl = Math.hypot(nv[0], nv[1]) || 1;
      out.push([cm[0] + (qm[0] - cm[0]) * 2 + nv[0] * 2 * depth / nl, cm[1] + (qm[1] - cm[1]) * 2 + nv[1] * 2 * depth / nl, qb[0], qb[1]]);
    }
    return out;
  }
  function drawWing(ctx, L, s, info, far) {
    const W = L.cfg.wing, mount = far ? [info.wing[0] + W.far.dx, info.wing[1] + W.far.dy] : info.wing;
    const o = wingPose(L, s, far ? Object.assign({}, info, { t: info.t - W.far.lag, phase: info.phase - W.far.lag * 0.1 }) : info);
    if (far) { o.a += W.far.arm * D2R; o.spread *= W.far.spread; }
    const B = wingBones(L, o, mount), dk = far ? W.far.dark : 0;
    /* WEBBING (UNDER THE BONES) */
    const lines = L.fingers.map((f, i) => f.line.map(p => place(B.fingers[i], p))), armLine = L.arm.line.map(p => place(B.arm, p));
    const panels = []; for (let i = 0; i + 1 < lines.length; i++) panels.push([lines[i], lines[i + 1]]); panels.push([lines[lines.length - 1], armLine]);
    const col = mixHex(W.web.color, '#170032', dk), edge = mixHex(W.web.edge, '#170032', dk), light = mixHex(col, W.web.light, W.web.shade);
    ctx.save(); ctx.globalAlpha *= W.web.alpha;
    panels.forEach(([a, b], pi) => {
      const P0 = a[a.length - 1], P1 = b[b.length - 1], wr = B.wrist, last = pi === panels.length - 1;
      const E = scallop(P0, P1, wr, W.web.sag, last ? W.web.lastLobes : W.web.lobes, W.web.lobeDepth);
      ctx.beginPath(); ctx.moveTo(a[0][0], a[0][1]); for (const p of a) ctx.lineTo(p[0], p[1]);
      for (const q of E) ctx.quadraticCurveTo(q[0], q[1], q[2], q[3]);
      for (let i = b.length - 1; i >= 0; i--) ctx.lineTo(b[i][0], b[i][1]); ctx.closePath();
      const r1 = Math.max(Math.hypot(P0[0] - wr[0], P0[1] - wr[1]), Math.hypot(P1[0] - wr[0], P1[1] - wr[1]), 1), g = ctx.createRadialGradient(wr[0], wr[1], 0, wr[0], wr[1], r1);
      g.addColorStop(0, light); g.addColorStop(0.6, col); g.addColorStop(1, mixHex(col, '#000000', 0.35));
      ctx.fillStyle = g; ctx.fill();
      if (W.web.edgeW > 0) { ctx.beginPath(); ctx.moveTo(P0[0], P0[1]); for (const q of E) ctx.quadraticCurveTo(q[0], q[1], q[2], q[3]); ctx.strokeStyle = edge; ctx.lineWidth = W.web.edgeW; ctx.lineJoin = ctx.lineCap = 'round'; ctx.stroke(); }
    });
    ctx.restore();
    /* BONES OVER THE WEBBING: ARM, THEN THE FINGERS (THEIR ROOTS SIT ON TOP OF THE WRIST) */
    drawPiece(ctx, far ? L.arm.far : L.arm.part, B.arm);
    L.fingers.forEach((f, i) => drawPiece(ctx, far ? f.far : f.part, B.fingers[i]));
  }

  function tailChain(L, info, s) {   // -> [{ p, th, sc }] SEGMENTS + THE END POINT / HEADING FOR THE STINGER
    const T = L.cfg.tail, P = T.pose[info.st] || T.pose.idle, n = T.count, out = [], sc0 = T.scale || 1;
    let p = info.tail.slice(), th = (P.angle) * D2R;
    const w = info.st === 'walk' ? info.phase * (T.walkCycles || 1) * 2 * Math.PI * (T.wave.walkSpeed || 1) : info.t * 2 * Math.PI / T.wave.period;
    for (let i = 0; i < n; i++) {
      const k = i - (n - T.taper.count), sc = sc0 * (k >= 0 ? Math.pow(T.taper.ratio, k + 1) : 1);
      out.push({ p: p.slice(), th, sc });
      p = [p[0] + Math.cos(th) * T.spacing * sc, p[1] + Math.sin(th) * T.spacing * sc];
      const amp = (P.waveAmp ?? T.wave.amp) * (0.35 + 0.65 * i / Math.max(1, n - 1));
      th += ((T.curl + T.curlStep * i) * (P.curl ?? 1) + amp * Math.sin(w - i * T.wave.lag)) * D2R;
    }
    return { segs: out, end: p, th };
  }
  function drawTail(ctx, L, s, info) {
    const T = L.cfg.tail, C = tailChain(L, info, s), ax = T.seg.axis * D2R;
    for (const g of C.segs) drawPiece(ctx, L.seg, { o: T.seg.root, to: g.p, a: g.th - ax, s: g.sc });   // BASE FIRST: EACH SEGMENT'S ROUND END COVERS THE ONE BEFORE
    drawPiece(ctx, L.tip, { o: T.tip.joint, to: C.end, a: C.th - T.tip.axis * D2R, s: (T.scale || 1) * (T.tip.scale || 1) });
  }

  function drawBack(ctx, L, s, info) {
    if (L.cfg.wing && L.cfg.wing.far.on && info.wing) drawWing(ctx, L, s, info, true);
    if (L.cfg.tail && info.tail) drawTail(ctx, L, s, info);
  }
  function drawFront(ctx, L, s, info) { if (L.cfg.wing && info.wing) drawWing(ctx, L, s, info, false); }

  window.CritterLimbs = { build, track, newState, step, drawBack, drawFront, tailChain, wingPose };
})();
