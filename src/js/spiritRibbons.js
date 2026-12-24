/* SPIRIT RIBBONS (window.SpiritRibbons): FLOATING CLOTH FOR A HOVERING CRITTER (OSSRYAH), DRAWN 100% IN CODE BUT SHAPED LIKE THE DRAWING.

   HOW IT WORKS: EVERY PIECE OF CLOTH IS A TRACED OUTLINE HUNG ON ONE OR MORE SPINES (CENTRE LINES, ROOT -> TIP). ONLY THE SPINES ARE SIMULATED; THE OUTLINE
   AND THE LIGHTER FOLDS BEND ALONG WITH THEM, SO THE TORN ENDS + FORKS STAY AS DRAWN. A FORKED PIECE = SEVERAL SPINES SHARING A ROOT (EACH OUTLINE POINT FOLLOWS THE NEAREST ONES).
   UNLIKE NOVA'S CAPE (js/capeSim.js: GRAVITY, HANGS DOWN AND BACK) THERE IS NO GRAVITY: EACH POINT IS PULLED SOFTLY BACK TO WHERE IT WAS DRAWN (FIRM AT THE ROOT, LOOSE AT THE TIP),
   A SLOW WAVE TRAVELS ROOT -> TIP, AND AIR DRAG MAKES THE CLOTH TRAIL BEHIND WHEN THE BODY MOVES.

   EVERYTHING RUNS IN ART PX, FACING RIGHT. THE HOST DRAWS IT INSIDE ITS OWN TRANSFORM (POSITION, FLIP, SCALE) AND PASSES HOW FAR THE BODY MOVED EACH TICK. NO DOM, NO GLOBALS: PORTS TO THE GAME AS-IS.

   API:
     R = SpiritRibbons.build(data, cfg)             data = json_files/critters/<name>_ribbons.json, cfg = OVERRIDES FOR DEFAULTS BELOW
     s = SpiritRibbons.newState(R)                  PER-CRITTER STATE
     SpiritRibbons.step(R, s, dt, env)              env = { dx, dy: BODY MOVEMENT THIS TICK (ART PX, dx + = FORWARD), anchors: { name: [ox, oy] } SHIFT OF EACH ATTACH POINT FROM FRAME 0 }
     SpiritRibbons.kick(s, vx, vy)                  A PUSH (ART PX / S, STRONGER TOWARD THE TIPS): TURNS, HITS, ATTACKS
     SpiritRibbons.draw(ctx, R, s, alpha)           CALL BEFORE THE BODY. alpha = BLEND BETWEEN THE LAST TWO TICKS */
(function (root) {
  'use strict';
  const DEFAULTS = {
    pull: [160, 9],        // HOW HARD THE CLOTH IS PULLED BACK TO ITS DRAWN SHAPE: [ROOT, TIP]. LOWER TIP = LOOSER, TRAILS FURTHER
    drag: [14, 3.4],       // AIR DRAG: [ROOT, TIP]. HIGHER TIP = SLOWER, MORE UNDERWATER, TRAILS FURTHER
    reach: 230,            // ART PX ALONG THE CLOTH WHERE "TIP" VALUES ARE REACHED
    wave: { amp: 15, length: 210, period: 3.4 },     // MAIN WAVE: SIZE AT THE TIP (ART PX), DISTANCE BETWEEN CRESTS, SECONDS PER WAVE
    ripple: { amp: 4, length: 85, period: 1.9 },     // SMALLER, QUICKER WAVE ON TOP
    iterations: 4,         // LENGTH CONSTRAINT PASSES (KEEPS THE CLOTH FROM STRETCHING)
    squeeze: 0.12,         // HOW HARD IT RESISTS GETTING SHORTER (0..1). HIGH = IT CRUMPLES INTO ZIGZAGS INSTEAD OF FLOWING
    smooth: 0.35,          // SPREADS BENDS OUT ALONG THE CLOTH (0..0.5). HIGHER = SILKIER, LOWER = CRISPER
    maxMove: 60,           // A JUMP BIGGER THAN THIS IN ONE TICK (TELEPORT) CARRIES THE CLOTH ALONG
  };
  const lerp = (a, b, t) => a + (b - a) * t, TAU = Math.PI * 2;
  const ease = x => x * x * (3 - 2 * x);

  function tangents(p, get) {   // SMOOTH DIRECTION (UNIT) AT EVERY SPINE POINT
    const n = p.length, out = new Float64Array(n * 2);
    for (let i = 0; i < n; i++) { const a = get(p[Math.max(0, i - 1)]), ax = a[0], ay = a[1], b = get(p[Math.min(n - 1, i + 1)]), dx = b[0] - ax, dy = b[1] - ay, l = Math.hypot(dx, dy) || 1; out[i * 2] = dx / l; out[i * 2 + 1] = dy / l; }
    return out;
  }
  function nearest(sp, x, y) {   // CLOSEST SPOT ON A SPINE -> { i, t, d }
    let best = { i: 0, t: 0, d: Infinity };
    for (let i = 0; i < sp.length - 1; i++) {
      const a = sp[i], b = sp[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1)));
      const d = Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t); if (d < best.d) best = { i, t, d };
    }
    return best;
  }
  function bind(pts, spines) {   // EACH OUTLINE POINT -> WHERE IT SITS ON ITS SPINES + HOW MUCH IT LISTENS TO EACH
    return pts.map(([x, y]) => {
      const c = spines.map((sp, k) => { const b = nearest(sp, x, y), a = sp[b.i], e = sp[b.i + 1]; return { k, i: b.i, t: b.t, ox: x - lerp(a[0], e[0], b.t), oy: y - lerp(a[1], e[1], b.t), w: 1 / Math.pow(b.d * b.d + 4, 2) }; });
      const sum = c.reduce((q, b) => q + b.w, 0); for (const b of c) b.w /= sum;
      const keep = c.filter(b => b.w > 0.02), s2 = keep.reduce((q, b) => q + b.w, 0); for (const b of keep) b.w /= s2;
      return keep;
    });
  }

  function dense(pts, gap = 6) {   // EXTRA POINTS ON LONG STRAIGHT EDGES, SO THEY CAN BEND
    const out = []; pts.forEach((a, i) => { const b = pts[(i + 1) % pts.length], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / gap)); for (let j = 0; j < n; j++) out.push([lerp(a[0], b[0], j / n), lerp(a[1], b[1], j / n)]); }); return out;
  }
  function sideWidths(outline, spines) {   // HOW FAR THE CLOTH REACHES EITHER SIDE OF EACH SPINE POINT, SO THE BLUE STAYS ON ITS OWN STRAND OF A FORK
    return spines.map((sp, k) => { const n = sp.rest.length, w = new Float64Array(n * 2);
      for (const list of outline) for (const b of list) { if (b.k !== k || b.w < 0.5) continue; const i = b.i, side = sp.tan[i * 2] * b.oy - sp.tan[i * 2 + 1] * b.ox, s = side >= 0 ? 0 : 1; for (const j of [i - 1, i, i + 1, i + 2]) if (j >= 0 && j < n) w[j * 2 + s] = Math.max(w[j * 2 + s], Math.abs(side) + 2); }
      return w; });
  }

  function build(data, cfg = {}) {
    const C = Object.assign({}, DEFAULTS, cfg, { wave: Object.assign({}, DEFAULTS.wave, cfg.wave), ripple: Object.assign({}, DEFAULTS.ripple, cfg.ripple), colors: Object.assign({}, data.colors, cfg.colors) });
    const pieces = data.pieces.map(p => { const o = {
      name: p.name, anchor: p.anchor, phase: p.phase || 0,
      spines: p.spines.map((sp, k) => {
        const tan = tangents(sp, q => q), s = [0]; for (let i = 1; i < sp.length; i++) s.push(s[i - 1] + Math.hypot(sp[i][0] - sp[i - 1][0], sp[i][1] - sp[i - 1][1]));
        const glow = p.glow && p.glow[k], L = s[s.length - 1];
        const g = glow && s.map(v => { const u = v / L; if (u <= glow[0][0]) return glow[0][1]; for (let j = 1; j < glow.length; j++) if (u <= glow[j][0]) return lerp(glow[j - 1][1], glow[j][1], (u - glow[j - 1][0]) / (glow[j][0] - glow[j - 1][0])); return glow[glow.length - 1][1]; });
        return { rest: sp, tan, s, len: s.slice(1).map((v, i) => v - s[i]), glow: g };
      }),
      outline: bind(dense(p.outline), p.spines), folds: (p.folds || []).map(f => bind(dense(f), p.spines)),
    }; const w = sideWidths(o.outline, o.spines); o.spines.forEach((sp, k) => { sp.side = w[k]; }); return o; });
    return { C, pieces, cell: data.cell };
  }

  function newState(R) {   // q = { x, y: NOW, px, py: VERLET MEMORY, lx, ly: LAST TICK (FOR SMOOTH DRAWING) }
    return { t: Math.random() * 60, chains: R.pieces.map(p => p.spines.map(sp => sp.rest.map(([x, y]) => ({ x, y, px: x, py: y, lx: x, ly: y })))) };
  }

  function step(R, S, dt, env = {}) {
    if (dt <= 0) return;
    const C = R.C, W = C.wave, w2 = C.ripple; let dx = env.dx || 0, dy = env.dy || 0; if (Math.hypot(dx, dy) > C.maxMove) dx = dy = 0;
    S.t += dt;
    R.pieces.forEach((p, pi) => p.spines.forEach((sp, k) => {
      const q = S.chains[pi][k], n = q.length, a = env.anchors && env.anchors[p.anchor], ax = a ? a[0] : 0, ay = a ? a[1] : 0;
      for (let i = 0; i < n; i++) {
        const o = q[i], u = ease(Math.min(1, sp.s[i] / C.reach)); o.lx = o.x; o.ly = o.y;
        // WHERE THE DRAWING PUTS IT + THE WAVES, PUSHED SIDEWAYS ACROSS THE CLOTH (u: NOTHING AT THE ROOT, FULL AT THE TIP). MOVES BY DISTANCE, SO FORKS SHARING A TRUNK AGREE
        const wv = u * (W.amp * Math.sin(TAU * (S.t / W.period - sp.s[i] / W.length) + p.phase) + w2.amp * Math.sin(TAU * (S.t / w2.period - sp.s[i] / w2.length) + p.phase * 2.3));
        const tx = sp.rest[i][0] + ax - sp.tan[i * 2 + 1] * wv, ty = sp.rest[i][1] + ay + sp.tan[i * 2] * wv;
        if (i < 2) { o.x = o.px = tx; o.y = o.py = ty; continue; }   // PINNED TO THE BODY
        // THE BODY MOVED, THE CLOTH DIDN'T: IN BODY SPACE THE POINTS SLIDE BACK. x - px STAYS THE SPEED THROUGH THE AIR, SO DRAG = TRAILING
        o.x -= dx; o.px -= dx; o.y -= dy; o.py -= dy;
        const pull = C.pull[1] * Math.pow(C.pull[0] / C.pull[1], 1 - u), drag = lerp(C.drag[0], C.drag[1], u), keep = Math.exp(-drag * dt);
        const vx = (o.x - o.px) * keep, vy = (o.y - o.py) * keep; o.px = o.x; o.py = o.y;
        o.x += vx + (tx - o.x) * pull * dt * dt; o.y += vy + (ty - o.y) * pull * dt * dt;
      }
      for (let it = 0; it < C.iterations; it++) for (let i = 1; i < n - 1; i++) {   // KEEP EVERY SEGMENT AS LONG AS DRAWN
        const A = q[i], B = q[i + 1], ex = B.x - A.x, ey = B.y - A.y, d = Math.hypot(ex, ey) || 1e-4, f = (d - sp.len[i]) / d * (d < sp.len[i] ? C.squeeze : 1), wa = i < 2 ? 0 : 0.5, wb = 1 - wa;
        A.x += ex * f * wa; A.y += ey * f * wa; B.x -= ex * f * wb; B.y -= ey * f * wb;
      }
      // NO KINKS: EACH POINT'S SHIFT FROM THE DRAWING IS BLENDED WITH ITS NEIGHBOURS' (THE DRAWN CURVES THEMSELVES ARE NEVER FLATTENED)
      let bx = q[1].x - sp.rest[1][0], by = q[1].y - sp.rest[1][1];
      for (let i = 2; i < n; i++) {
        const o = q[i], a0 = o.x - sp.rest[i][0], b0 = o.y - sp.rest[i][1], e = i < n - 1 ? i + 1 : i, cx = q[e].x - sp.rest[e][0], cy = q[e].y - sp.rest[e][1];
        if (i < n - 1) { const mx = ((bx + cx) / 2 - a0) * C.smooth, my = ((by + cy) / 2 - b0) * C.smooth; o.x += mx; o.y += my; o.px += mx * 0.5; o.py += my * 0.5; }
        bx = a0; by = b0;
      }
    }));
  }
  function kick(S, vx, vy, dt = 1 / 50) { for (const p of S.chains) for (const q of p) q.forEach((o, i) => { const u = i / (q.length - 1); o.px -= vx * u * dt; o.py -= vy * u * dt; }); }

  /* ---------- DRAWING ---------- */
  function pose(R, S, alpha) {   // SPINE POINTS (BLENDED BETWEEN TICKS) + HOW FAR EACH ONE HAS TURNED FROM THE DRAWING (cos, sin)
    return R.pieces.map((p, pi) => p.spines.map((sp, k) => {
      const pts = S.chains[pi][k].map(o => [lerp(o.lx, o.x, alpha), lerp(o.ly, o.y, alpha)]), tan = tangents(pts, q => q), n = pts.length, rot = new Float64Array(n * 2);
      for (let i = 0; i < n; i++) { const ax = sp.tan[i * 2], ay = sp.tan[i * 2 + 1], bx = tan[i * 2], by = tan[i * 2 + 1]; rot[i * 2] = ax * bx + ay * by; rot[i * 2 + 1] = ax * by - ay * bx; }
      return { pts, tan, rot };
    }));
  }
  function skin(bound, chains) {   // BOUND POINTS -> WHERE THEY ARE NOW
    return bound.map(list => { let x = 0, y = 0;
      for (const b of list) {
        const c = chains[b.k], A = c.pts[b.i], B = c.pts[b.i + 1]; let co = lerp(c.rot[b.i * 2], c.rot[b.i * 2 + 2], b.t), si = lerp(c.rot[b.i * 2 + 1], c.rot[b.i * 2 + 3], b.t); const l = Math.hypot(co, si) || 1; co /= l; si /= l;
        x += b.w * (lerp(A[0], B[0], b.t) + b.ox * co - b.oy * si); y += b.w * (lerp(A[1], B[1], b.t) + b.ox * si + b.oy * co);
      }
      return [x, y]; });
  }
  function trace(ctx, pts) { ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); }
  function draw(ctx, R, S, alpha = 1) {
    const C = R.C, col = C.colors, rgb = [1, 3, 5].map(i => parseInt(col.glow.slice(i, i + 2), 16)).join(','), P = pose(R, S, alpha);
    R.pieces.forEach((p, pi) => {
      const ch = P[pi]; ctx.save(); trace(ctx, skin(p.outline, ch)); ctx.fillStyle = col.base; ctx.fill(); ctx.clip();
      ctx.fillStyle = col.fold; for (const f of p.folds) { trace(ctx, skin(f, ch)); ctx.fill(); }
      p.spines.forEach((sp, k) => { if (!sp.glow) return; const c = ch[k], n = c.pts.length, w = sp.side;   // THE BLUE: ONE SOFT BAND PER SEGMENT ACROSS THE CLOTH
        for (let i = 0; i < n - 1; i++) {
          const g0 = sp.glow[i], g1 = sp.glow[i + 1]; if (g0 <= 0 && g1 <= 0) continue;
          const A = c.pts[i], B = c.pts[i + 1], last = i === n - 2 ? 14 : 0, gr = ctx.createLinearGradient(A[0], A[1], B[0], B[1]); gr.addColorStop(0, 'rgba(' + rgb + ',' + g0 + ')'); gr.addColorStop(1, 'rgba(' + rgb + ',' + g1 + ')');
          const ax = c.tan[i * 2], ay = c.tan[i * 2 + 1], bx = c.tan[i * 2 + 2], by = c.tan[i * 2 + 3], o = 0.25;   // o = A HAIR OF OVERLAP SO NO SEAMS SHOW
          ctx.fillStyle = gr; ctx.beginPath(); const l0 = w[i * 2], r0 = w[i * 2 + 1], l1 = w[i * 2 + 2], r1 = w[i * 2 + 3]; ctx.moveTo(A[0] - ay * l0 - ax * o, A[1] + ax * l0 - ay * o); ctx.lineTo(A[0] + ay * r0 - ax * o, A[1] - ax * r0 - ay * o);
          ctx.lineTo(B[0] + by * r1 + bx * (last + o), B[1] - bx * r1 + by * (last + o)); ctx.lineTo(B[0] - by * l1 + bx * (last + o), B[1] + bx * l1 + by * (last + o)); ctx.closePath(); ctx.fill();
        } });
      ctx.restore();
    });
  }

  const SpiritRibbons = { DEFAULTS, build, newState, step, kick, pose, skin, draw };
  if (typeof module !== 'undefined' && module.exports) module.exports = SpiritRibbons; else root.SpiritRibbons = SpiritRibbons;
})(typeof window !== 'undefined' ? window : globalThis);
