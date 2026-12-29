/* ONION STUDIO WIZARD - GIANT CHESS
   A GIANT CLAWED HAND THAT PLAYS CHESS WITH CRYSTAL PIECES. ONLY HER ARM IS EVER ON SCREEN. THE MOTION NEEDS NOTHING, THE DRAWING NEEDS A CANVAS, SO IT CAN BE COPIED INTO THE GAME REPO.

     const G = GiantChess.create({ onLand(name, x, y, power), onTouch(name, x, y) });     onTouch = THE NEAR EDGE MEETS THE BOARD, onLand = THE PIECE DROPS FLAT (power 0-1: PAWN SMALL, KING 1)
     G.setArt({ room, pieces, rig, info });     room = chessboard_sheet (3 x 1), pieces = chess_sheet (3 x 2), rig = chessHandRig.png, info = chess_hand_rig.json (BOTH FROM scripts/bake_chess_hand.py)
     Object.assign(G.S, { ... });  G.step(dt);
     G.drawBack(ctx);                           ROOM + MIST ON THE BACK WALL (GOES THROUGH THE DATAMOSH IN GLITCH LAB)
     G.draw(ctx);  DRAW NOVA HERE  G.drawFront(ctx);     PIECES + HAND, THEN THE COLUMNS AND THE NEAREST MIST
     G.shake() = [dx, dy]     G.pieceAt(x, y)  G.tileAt(x, y)  G.move(piece, tile)  G.random()  G.setup()
   EVERYTHING IS IN GAME PX, 1920 x 1080. THE ROOM ART IS THE BAND FROM y 219 TO 782 OF ITS 1000 PX FRAME, SCALED 1.92.

   HOW THE HAND WORKS: H SAYS WHERE HER FINGERTIPS ARE (TILE COLUMN u, DEPTH y, HEIGHT h), HOW STEEPLY THE HAND HANGS (b) AND HOW WIDE THE FINGERS OPEN (gap). THE JOINT ANGLES ARE MK'S DOTS:
   FOUR DRAWN POSES (PINCH, HALF OPEN, WIDE OPEN, WRIST FOLDED) AND EVERYTHING BETWEEN THEM IS BLENDED. THE WRIST IS A "SLEEVE": THIN SLICES THAT EACH TURN A LITTLE MORE THAN THE LAST. */
(function (root) {
  'use strict';
  const W = 1920, K = 1.92, TOP = 219, RAD = Math.PI / 180, TAU = Math.PI * 2;
  const DEFAULTS = {
    piece: .31, hand: .8,                               // SIZES AT THE FRONT ROW
    arm: 30,                                            // HOW STEEPLY HER FOREARM COMES DOWN, DEGREES
    rest: 74, reach: 46, grab: 79, place: 77,           // HOW STEEPLY HER HAND HANGS, DEGREES BELOW LEVEL. THE WRIST BENDS BY THE DIFFERENCE WITH arm
    spread: 285,                                        // HOW WIDE HER FINGERS OPEN WHILE REACHING
    lean: 3.5,                                          // HOW FAR A PIECE LEANS WHEN ITS NEAR EDGE MEETS THE BOARD, DEGREES
    shake: 1, mist: 1, auto: true, wait: .8, speed: 1, still: false };
  const SHAKE = { pawn: 3, knight: 6, bishop: 6.5, rook: 8.5, queen: 13, king: 16 };   // PX WHEN IT LANDS
  /* THE PIECES ON chess_sheet_1000px_3x2.png: box = THE ART IN ITS FRAME, cx = MIDDLE OF THE BASE, l + r = MK'S GRIP DOTS (pieces_with_dots.png), POINTER FINGER AND THUMB */
  const PIECES = {
    king: { frame: 0, box: [302, 63, 379, 937], cx: 491.5, l: [399, 455], r: [596, 450] }, queen: { frame: 1, box: [332, 177, 339, 823], cx: 501.5, l: [404, 460], r: [595, 461] },
    rook: { frame: 2, box: [341, 332, 336, 668], cx: 509, l: [378, 439], r: [618, 433] }, knight: { frame: 3, box: [319, 324, 362, 676], cx: 500, l: [355, 541], r: [671, 538], flip: true },
    bishop: { frame: 4, box: [344, 272, 312, 728], cx: 500, l: [424, 504], r: [579, 481] }, pawn: { frame: 5, box: [351, 485, 290, 515], cx: 496, l: [420, 576], r: [583, 573] } };
  const BACK = ['king', 'queen', 'bishop', 'knight', 'rook'];
  const cl = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, ease = x => { x = cl(x, 0, 1); return x * x * (3 - 2 * x); };
  const ang = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), len = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]), go = (p, a, l) => [p[0] + Math.cos(a) * l, p[1] + Math.sin(a) * l];
  const carry = (pt, joint, at, d) => { const x = pt[0] - joint[0], y = pt[1] - joint[1]; return [at[0] + x * Math.cos(d) - y * Math.sin(d), at[1] + x * Math.sin(d) + y * Math.cos(d)]; };   // A POINT ON A PART, AFTER THE PART TURNED

  /* ---------- THE FLOOR: ART PX (1000 PX FRAME) TO GAME PX ---------- */
  const ROWS = [631, 647.5, 673.5, 698], LINES = [623.5, 637.5, 657.5, 691.5, 704.5];   // MIDDLES AND EDGES OF THE TILE ROWS, BACK TO FRONT
  const EDGES = [[41, 64], [117.5, 192.5], [211, 324], [297.5, 464.5]];                 // TILE EDGES RIGHT OF THE MIDDLE, AT y 628 AND y 698
  const edge = (n, y) => EDGES[n][0] + (EDGES[n][1] - EDGES[n][0]) * (y - 628) / 70, sy = y => (y - TOP) * K, depth = y => (y - 503) / 195;   // depth = 1 AT THE FRONT ROW
  function fx(u, y) {   // u = TILE COLUMN, 0 IN THE MIDDLE. FOLLOWS THE DRAWN PERSPECTIVE
    const s = Math.sign(u) || 1, a = Math.abs(u); if (a <= .5) return (500 + s * edge(0, y) * a * 2) * K;
    const i = Math.min(2, Math.floor(a - .5)); return (500 + s * mix(edge(i, y), edge(i + 1, y), a - .5 - i)) * K;
  }

  /* ---------- THE HAND'S JOINTS: MK'S DOTS, READ OFF THE SHEETS ----------
     w WRIST, k m t POINTER JOINTS, n POINTER TIP, a b THUMB JOINTS, u THUMB TIP. REST IS IN parts.png PX, SO THE PARTS TURN AROUND THESE EXACT SPOTS */
  const REST = { w: [634, 540], k: [321, 488], m: [159, 598], t: [94, 730], n: [85, 817], a: [438, 698], b: [306, 769], u: [187, 807] };
  const HALF = { w: [814, 397], k: [510, 277], m: [314, 341], t: [213, 420], n: [181, 518], a: [625, 544], b: [518, 627], u: [430, 673] };
  const OPEN = { w: [813, 398], k: [555, 218], m: [367, 195], t: [231, 224], n: [146, 280], a: [602, 520], b: [458, 583], u: [323, 624] };
  const BENT = { w: [859, 350], k: [660, 648], m: [721, 842], t: [836, 930], n: [916, 966], a: [879, 603], b: [926, 731], u: [935, 865] };
  const rel = P => { const p = ang(P.w, P.k), x = P.a[0] - P.w[0], y = P.a[1] - P.w[1], c = Math.cos(p), s = Math.sin(p);   // EVERY ANGLE COMPARED TO THE PALM
    return { i: [wrap(ang(P.k, P.m) - p), wrap(ang(P.m, P.t) - p), wrap(ang(P.t, P.n) - p)], h: [wrap(ang(P.a, P.b) - p), wrap(ang(P.b, P.u) - p)], a: [x * c + y * s, y * c - x * s] }; };
  const R0 = rel(REST), RB = rel(BENT), RM = rel(HALF), R1 = rel(OPEN), P0 = ang(REST.w, REST.k), MO = .6;
  const PIVOT = [577.6, 526.2];   // WHERE THE ARM AND THE SLEEVE TURN

  function create({ onLand, onTouch, random = Math.random } = {}) {
    const S = { ...DEFAULTS }, G = { S, pieces: [] }, HOME = () => ({ u: 1.8, y: 673, h: 400, ox: 0, b: S.rest, pv: 0, cg: 0, gap: 135 }), H = HOME();
    let job = null, held = null, wait = 1, T = 0, jolt = 0, joltT = 9, fold = 0, foldTo = 0, arm = -.5, lag = [.2, .2, .2], dust = [], rings = [], art = null, k = 1, vx = 0, vy = 0, info = null;

    /* ---------- BOARD ---------- */
    const type = {}; for (const n in PIECES) { const p = PIECES[n], m = q => [2 * p.cx - q[0], q[1]], l = p.flip ? m(p.r) : p.l, r = p.flip ? m(p.l) : p.r; type[n] = { ...p, name: n, l, r, mid: (l[0] + r[0]) / 2, y: (l[1] + r[1]) / 2, gap: len(l, r), hw: p.box[2] * .44 }; }
    const high = t => (1000 - t.y) * S.piece;   // HOW FAR ABOVE THE FLOOR SHE HOLDS IT
    const taken = (u, y) => G.pieces.some(p => p.u === u && Math.abs(p.y - y) < (u === 2 ? 11 : 3));
    G.setup = () => { job = held = null; Object.assign(H, HOME()); wait = 1; G.pieces = []; const add = (n, u, y) => G.pieces.push({ t: type[n], name: n, u, y, h: 0, r: 0, v: 0, ox: 0 });
      BACK.forEach((n, i) => add(n, 2, [628.5, 641, 657, 676.5, 699][i])); ROWS.forEach(y => add('pawn', 1, y)); };   // THE FLOOR SHOWS FOUR ROWS, SO THE FIVE BACK PIECES SQUEEZE UP
    G.tiles = () => { const o = []; for (let u = -2; u <= 2; u++) for (const y of ROWS) if (!taken(u, y)) o.push([u, y]); return o; };
    G.tileAt = (x, y) => { const v = y / K + TOP, i = LINES.findIndex((a, j) => j < 4 && v >= a && v < LINES[j + 1]); return i < 0 ? null : G.tiles().find(([u, r]) => r === ROWS[i] && x >= fx(u - .5, v) && x < fx(u + .5, v)) || null; };
    G.pieceAt = (x, y) => [...G.pieces].sort((a, b) => b.y - a.y).find(p => { const z = depth(p.y) * S.piece, b = p.t.box; return p !== (job && job.p) && Math.abs(x - fx(p.u, p.y)) < b[2] * z * .36 && y < sy(p.y) + 4 && y > sy(p.y) - (1000 - b[1]) * z; }) || null;
    G.random = () => {   // PAWNS STEP FORWARD, THE REST GO ANYWHERE. NO CHESS RULES YET
      if (job) return false; if (G.pieces.filter(p => p.u <= 0).length >= 7) { G.setup(); return true; }
      const free = G.tiles().filter(t => t[0] < 2), o = []; for (const p of G.pieces) if (p.name === 'pawn') { if (p.u > -2 && !taken(p.u - 1, p.y)) o.push([p, [p.u - 1, p.y]], [p, [p.u - 1, p.y]]); } else if (free.length) o.push([p, free[Math.floor(random() * free.length)]]);
      return o.length > 0 && G.move(...o[Math.floor(random() * o.length)]);
    };

    /* ---------- ONE MOVE ----------
       A STEP EITHER GOES STRAIGHT TO ITS NUMBERS, OR HAS keys: [START, END, VALUE] AS PARTS OF THE STEP, SO THE WRIST CAN LEAD AND THE FINGERS FOLLOW */
    const handSize = y => S.hand * Math.sqrt(depth(y));   // SHE SHRINKS LESS THAN THE PIECES DO, SO SHE STAYS HUGE AT THE BACK
    G.move = (p, tile) => {
      if (job || !p || !tile) return false; const [u, y] = tile, t = p.t, gh = high(t), fit = q => t.gap * S.piece * depth(q) / handSize(q), g = fit(p.y), g2 = fit(y), up = gh + 190, far = Math.hypot((u - p.u) * 2, (y - p.y) / 30), home = HOME();
      const lean = S.lean * RAD, s = Math.sin(lean), c = Math.cos(lean), a = (t.mid - t.cx - t.hw) * S.piece, touch = { ox: a * (c - 1) + gh * s, h: gh * c - a * s };   // WHERE HER FINGERS ARE WHEN THE LEANING PIECE'S NEAR EDGE JUST TOUCHES
      job = { p, i: 0, t: 0, from: { ...H }, s: [
        { d: 1.8, keys: { u: [[0, .62, p.u]], y: [[0, .62, p.y]], ox: [[0, .3, 0]], pv: [[0, .3, 1]], cg: [[0, .5, 1]], h: [[0, .42, gh + 125], [.46, .9, gh]], b: [[0, .42, S.reach], [.58, .95, S.grab]], gap: [[.04, .46, S.spread], [.64, 1, g + 26]] } },   // TIP UP + OPEN, DROP THE WRIST, SWING DOWN + CLOSE
        { d: .24, u: p.u, y: p.y, h: gh, ox: 0, b: S.grab, gap: g - 3, end() { held = p; } },
        { d: .6, u: p.u, y: p.y, h: up, ox: 0, b: S.rest, gap: g - 3 }, { d: .5 + far * .13, u, y, h: up, ox: 0, b: S.rest, gap: g2 - 3 },
        { d: .75, u, y, ...touch, b: S.place, gap: g2 - 3, lean, end() { held = null; Object.assign(p, { u, y, h: 0, ox: 0, r: lean, v: 0, tip: true }); if (onTouch) onTouch(p.name, fx(u, y), sy(y)); } },
        { d: .26, u, y, ...touch, b: S.place, gap: g2 + 62 },
        { d: 1.35, keys: { h: [[0, .45, gh + 190], [.4, 1, home.h]], ox: [[0, .4, 0]], b: [[0, .45, 60], [.5, 1, S.rest]], gap: [[0, .4, g2 + 120], [.5, 1, 135]], u: [[.25, 1, home.u]], y: [[.25, 1, home.y]], pv: [[.2, .9, 0]], cg: [[.3, 1, 0]] } }] };
      return true;
    };
    function land(p, first) {   // FLAT ON THE BOARD
      const x = fx(p.u, p.y), y = sy(p.y), z = depth(p.y); if (!first) return; jolt = SHAKE[p.name]; joltT = 0; rings.push({ x, y, z, t: 0 });
      for (let i = 0; i < 14; i++) dust.push({ x: x + (random() - .5) * 80 * z, y: y - 3, vx: (random() - .5) * 300 * z, vy: -(50 + random() * 170) * z, t: .5 + random() * .4, s: (2 + random() * 4) * z });
      if (onLand) onLand(p.name, x, y, SHAKE[p.name] / SHAKE.king);
    }
    G.shake = () => { const a = S.still ? 0 : jolt * S.shake * Math.exp(-joltT * 8.5); return a > .25 ? [Math.sin(joltT * 71) * a * .55, Math.cos(joltT * 58) * a] : [0, 0]; };
    G.step = real => {
      T += real; joltT += real; const dt = real * S.speed;
      if (job) {
        job.t += dt; const s = job.s[job.i], v = job.t / s.d, f = job.from;
        for (const n in f) if (s.keys) { let x = f[n]; for (const [a, b, to] of s.keys[n] || []) x = mix(x, to, ease((v - a) / (b - a))); H[n] = x; } else if (s[n] !== undefined) H[n] = mix(f[n], s[n], ease(v));
        if (held) carryPiece(held, dt, s.lean, ease(v));
        if (v >= 1) { if (s.end) s.end(); job.from = { ...H }; job.i++; job.t = 0; if (job.i >= job.s.length) { job = null; wait = S.wait; } }
      } else { const h = HOME(); Object.assign(H, h, { u: h.u + Math.sin(T * .9) * .03, h: h.h + Math.sin(T * 1.5) * 9, gap: h.gap + Math.sin(T * 1.2) * 14 }); if (S.auto && (wait -= real) <= 0) G.random(); }
      const o = opening(H.gap); lag = lag.map((q, j) => q + (o + [.02, .08, .12][j] - q) * (1 - Math.exp(-dt * [7.5, 5.2, 3.9][j])));   // THE OTHER FINGERS FOLLOW THE POINTER, EACH A BEAT LATER
      fold += (foldTo - fold) * (1 - Math.exp(-dt * 12));
      for (const p of G.pieces) if (p.tip) { p.v -= 3.4 * dt; p.r += p.v * dt; if (p.r <= 0) { p.r = 0; const hard = !p.hit; p.hit = true; land(p, hard); if (p.v < -.2) p.v *= -.22; else { p.tip = p.hit = false; p.v = 0; } } }   // SHE LET GO: GRAVITY DROPS THE FAR SIDE, ONE TINY BOUNCE
      dust = dust.filter(d => (d.t -= dt) > 0); for (const d of dust) { d.x += d.vx * dt; d.y += d.vy * dt; d.vy += 520 * dt; } rings = rings.filter(r => (r.t += dt) < .7);
    };
    function carryPiece(p, dt, lean, u) {   // HANGS FROM HER FINGERS AND SWINGS A LITTLE
      const x0 = fx(p.u, p.y); p.u = H.u; p.y = H.y; p.h = Math.max(0, H.h - high(p.t)); p.ox = H.ox; const to = mix(cl((fx(p.u, p.y) - x0) / Math.max(dt, .001) * .00016, -.13, .13), lean || 0, lean ? u : 0);
      p.v += ((to - p.r) * 90 - p.v * 9) * dt; p.r += p.v * dt; if (lean) p.r = mix(p.r, lean, u * u * u);
    }

    /* ---------- THE HAND ---------- */
    function key(q, j, o) {   // ONE ANGLE AT THIS OPENING: 0 PINCH, .6 HALF OPEN, 1 WIDE OPEN. THE PINCH LEANS TOWARD THE BENT-WRIST DRAWING AS THE WRIST FOLDS
      const d = q === 'a' ? v => v : wrap, z = R0[q][j] + d(RB[q][j] - R0[q][j]) * fold, m = d(RM[q][j] - z); return o < MO ? z + m * o / MO : z + m + d(R1[q][j] - RM[q][j]) * (o - MO) / (1 - MO);
    }
    function pose(o, rot) {   // WHERE EVERY JOINT IS, WITH THE WRIST AT 0, 0, IN parts.png PX
      const p = P0 + rot, c = Math.cos(p), s = Math.sin(p), w = [0, 0], I = [0, 1, 2].map(j => p + key('i', j, o)), U = [0, 1].map(j => p + key('h', j, o)), [a0, a1] = [0, 1].map(j => mix(R0.a[j], key('a', j, cl(o, 0, 1)), .22));   // THE THUMB'S ROOT BARELY SLIDES, SO IT STAYS TUCKED IN THE PALM
      const kn = go(w, p, len(REST.w, REST.k)), m = go(kn, I[0], len(REST.k, REST.m)), t = go(m, I[1], len(REST.m, REST.t)), a = [a0 * c - a1 * s, a0 * s + a1 * c], b = go(a, U[0], len(REST.a, REST.b));
      const dI = [I[0] - ang(REST.k, REST.m), I[1] - ang(REST.m, REST.t), I[2] - ang(REST.t, REST.n)], dT = [U[0] - ang(REST.a, REST.b), U[1] - ang(REST.b, REST.u)];
      return { rot, w, k: kn, m, t, a, b, dI, dT, f: carry([REST.n[0] + 24, REST.n[1] - 3], REST.t, t, dI[2]), h: carry([REST.u[0] - 16, REST.u[1] - 1], REST.b, b, dT[1]) };   // f + h = THE SKIN THAT TOUCHES THE PIECE
    }
    function opening(gap) { gap = Math.max(gap, 50); let lo = -.35, hi = 1.1; for (let i = 0; i < 18; i++) { const o = (lo + hi) / 2, h = pose(o, 0); if (len(h.f, h.h) < gap) lo = o; else hi = o; } return lo; }
    function armFor(x, y) { const L = 1751 * k, flat = -S.arm * RAD, steep = -Math.asin(cl((y + 95) / L, .12, .96)); return mix(flat, Math.min(flat, steep), ease((470 - (x + L - W)) / 300)); }   // TIPS UP ONLY WHEN THE CUT END OF THE ARM WOULD SHOW
    function placeHand() {
      k = handSize(H.y); const z = depth(H.y), t = job && job.p.t, D = 430 * k, B = S.grab * RAD, b = H.b * RAD;   // pv = SWING FROM THE WRIST INSTEAD OF THE FINGERTIPS
      const x = fx(H.u, H.y) + (t ? (t.mid - t.cx) * S.piece * z * H.cg : 0) + H.ox * z - (Math.cos(b) - Math.cos(B)) * D * H.pv, y = sy(H.y) - H.h * z + (Math.sin(b) - Math.sin(B)) * D * H.pv;
      const o = opening(H.gap), q = pose(o, 0), m = [(q.f[0] + q.h[0]) / 2, (q.f[1] + q.h[1]) / 2], rot = wrap(Math.PI - b - Math.atan2(m[1], m[0])) + (held ? held.r * .15 : 0), h = pose(o, rot), mx = (h.f[0] + h.h[0]) / 2, my = (h.f[1] + h.h[1]) / 2;
      vx = x - mx * k; vy = y - my * k; arm = armFor(vx, vy); foldTo = cl(arm + .309 - rot, 0, 1); return h;
    }
    const px = p => [vx + p[0] * k, vy + p[1] * k];
    function part(c, n, joint, at, d, s = 1) { const [sx, sy0, w, h] = info.parts[n].from, [ax, ay] = info.parts[n].at, [x, y] = px(at); c.save(); c.translate(x, y); c.rotate(d); c.scale(k * s, k * s); c.drawImage(art.rig, sx, sy0, w, h, ax - joint[0], ay - joint[1], w, h); c.restore(); }
    function sleeve(c, h, ar, x0, y0) {   // THE HAND END TURNS WITH THE HAND, THE ARM END WITH THE ARM. THE BACK SWELLS A TOUCH AND THE INSIDE TUCKS IN, LIKE MK'S BENT-WRIST FRAMES
      const [sx, top, w, hh] = info.parts.wrist.from, [ax, ay] = info.parts.wrist.at, st = 3.5, bend = cl(ar - h.rot, 0, 1.1), swell = (x, a, m, q) => 1 + bend * a * Math.exp(-(((x - m) / q) ** 2)) * ease((x - 419) / 170);
      for (let x = 0; x < w; x += st) { const X = ax + x, i = cl((X - info.midX) / info.midStep, 0, info.mid.length - 1.001), md = mix(info.mid[Math.floor(i)], info.mid[Math.floor(i) + 1], i % 1), up = md - ay, n = Math.min(st + 3, w - x), a = swell(X, .05, 610, 230), b = swell(X, -.1, 650, 220);
        c.save(); c.translate(x0, y0); c.rotate(mix(h.rot, ar, ease((X + st / 2 - 440) / 400))); c.scale(k, k); c.drawImage(art.rig, sx + x, top, n, up + 2, X - PIVOT[0], md - PIVOT[1] - up * a, n, (up + 2) * a); c.drawImage(art.rig, sx + x, top + up, n, hh - up, X - PIVOT[0], md - PIVOT[1], n, (hh - up) * b); c.restore(); }
    }
    function handBack(c, h) {   // EVERYTHING BEHIND THE PIECE SHE HOLDS
      const ar = arm + .309, [x, y] = px(carry(PIVOT, REST.w, h.w, h.rot)), A = info.parts.arm; c.save(); c.translate(x, y); c.rotate(ar); c.scale(k, k); c.drawImage(art.rig, ...A.from, A.at[0] - PIVOT[0], A.at[1] - PIVOT[1], A.from[2], A.from[3]); c.restore();
      for (const [s, j, off, curl] of [[.75, 2, [34, 48], .55], [.85, 1, [22, 34], .36], [1.05, 0, [8, 16], .16]]) {   // PINKY, RING, MIDDLE = THE POINTER AT MK'S SIZES, DARKENED
        const q = pose(lag[j], h.rot), ex = ease((lag[j] - .35) / .5), D = [q.dI[0] - curl * (.55 + .3 * ex) - .07 * ex, q.dI[1] - curl * 1.25 * (1 - .75 * ex), q.dI[2] - curl * 1.1 * (1 - .75 * ex)];
        const kn = carry(off, [0, 0], h.k, h.rot), m = carry(REST.m, REST.k, [0, 0], D[0]).map((v, i) => kn[i] + v * s), t = carry(REST.t, REST.m, [0, 0], D[1]).map((v, i) => m[i] + v * s);
        part(c, 'ix3d', REST.t, t, D[2], s); part(c, 'ix2d', REST.m, m, D[1], s); part(c, 'ix1d', REST.k, kn, D[0], s); }
      sleeve(c, h, ar, x, y); part(c, 'palm', REST.w, h.w, h.rot);
    }
    function handFront(c, h) { part(c, 'th2', REST.b, h.b, h.dT[1]); part(c, 'th1', REST.a, h.a, h.dT[0]); part(c, 'ix3', REST.t, h.t, h.dI[2]); part(c, 'ix2', REST.m, h.m, h.dI[1]); part(c, 'ix1', REST.k, h.k, h.dI[0]); }

    /* ---------- DRAWING ---------- */
    const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); return c; };
    G.setArt = ({ room, pieces, rig, info: data }) => {
      const bake = (w, h, fn) => { const o = canvas(w, h), q = o.getContext('2d'); q.imageSmoothingQuality = 'high'; fn(q); return o; }, F = 1000, PS = .6;
      const fog = (scale, high) => { const w = W * scale / 2, h = 1920 * scale / 2, o = bake(w + W / 2, high / 2, q => { for (const x of [0, w]) q.drawImage(room, 2 * F, 0, F, F, x, -300 * .96 * scale, w, h); }); o.loop = w * 2; return o; };   // HALF SIZE (IT IS SOFT ANYWAY), WITH ONE EXTRA SCREEN SO IT LOOPS WITHOUT A SEAM
      art = { rig, room: bake(W, 1081, q => q.drawImage(room, 0, TOP, F, 563, 0, 0, W, 1081)), far: fog(1, 830), near: fog(1.35, 520), columns: [0, 790].map(x => bake(210 * K, 605 * K, q => q.drawImage(room, F + x, 205, 210, 605, 0, 0, 210 * K, 605 * K))), haze: canvas(W / 2, 280), piece: {}, glow: {} };
      for (const n in PIECES) { const { frame, box: [x, y, w, h], flip } = PIECES[n], draw = q => { if (flip) { q.translate(w * PS, 0); q.scale(-1, 1); } q.drawImage(pieces, frame % 3 * F + x, Math.floor(frame / 3) * F + y, w, h, 0, 0, w * PS, h * PS); }; art.piece[n] = bake(w * PS, h * PS, draw);
        art.glow[n] = bake(w * PS + 80, h * PS + 80, q => { q.shadowColor = '#00ffff'; q.shadowBlur = 34; for (let i = 0; i < 2; i++) q.drawImage(art.piece[n], 40, 40); }); }
      info = data;
    };
    Object.defineProperty(G, 'ready', { get: () => !!(art && info) });
    function mist(c, im, y, speed, alpha) { if (S.mist <= 0) return; const w = im.loop, x = ((T * speed) % w + w) % w; c.globalAlpha = Math.min(1, alpha * S.mist); c.drawImage(im, x / 2, 0, W / 2, im.height, 0, y, W, im.height * 2); c.globalAlpha = 1; }
    function putArt(c, t, glow) { const [, y, w, h] = t.box, x = t.flip ? 2 * t.cx - t.box[0] - w : t.box[0]; if (glow) c.drawImage(art.glow[t.name], x - 40 / .6, y - 40 / .6, w + 80 / .6, h + 80 / .6); c.drawImage(art.piece[t.name], x, y, w, h); }
    function drawPiece(c, p, glow) {
      const t = p.t, d = depth(p.y), z = d * S.piece, x = fx(p.u, p.y), y = sy(p.y); c.save();
      if (p === held) { c.translate(x + (t.mid - t.cx) * z + p.ox * d, y - (1000 - t.y) * z - p.h * d); c.rotate(p.r); c.scale(z, z); c.translate(-t.mid, -t.y); }   // HANGS FROM HER FINGERS
      else { c.translate(x + t.hw * z, y); c.rotate(p.r); c.scale(z, z); c.translate(-t.cx - t.hw, -1000); }   // RESTS ON (OR TIPS FROM) ITS NEAR EDGE
      putArt(c, t, glow); c.restore();
    }
    G.drawBack = c => { if (!art) return; c.drawImage(art.room, 0, 0); c.save(); c.beginPath(); c.rect(0, 0, W, sy(623)); c.clip(); mist(c, art.far, 250, 9, .55); c.restore(); };
    G.draw = (c, { picked = null, over = null, tile = null } = {}) => {   // picked = THE PIECE TO MOVE NEXT (FREE TILES LIGHT UP), over + tile = UNDER THE PEN
      if (!G.ready) return; const order = [...G.pieces].sort((a, b) => a.y - b.y), act = job && job.p, z = depth(H.y), ell = (x, y, a, b) => { c.beginPath(); c.ellipse(x, y, a, b, 0, 0, TAU); };
      c.save(); c.beginPath(); c.rect(-40, sy(624), W + 80, sy(704) - sy(624)); c.clip();   // ONLY ON THE FLOOR: REFLECTIONS, LIT TILES, HER SHADOW
      for (const p of order) { const q = depth(p.y) * S.piece; c.save(); c.translate(fx(p.u, p.y), sy(p.y) + p.h * depth(p.y)); c.scale(q, -q * .55); c.translate(-p.t.cx, -1000); c.globalAlpha = .2 * (1 - cl(p.h / 160, 0, 1)); putArt(c, p.t); c.restore(); }
      if (picked) for (const [u, y] of G.tiles()) { const i = ROWS.indexOf(y), a = LINES[i], b = LINES[i + 1]; c.fillStyle = '#00ffff'; c.globalAlpha = tile && tile[0] === u && tile[1] === y ? .6 : .16; c.beginPath(); c.moveTo(fx(u - .5, a), sy(a)); c.lineTo(fx(u + .5, a), sy(a)); c.lineTo(fx(u + .5, b), sy(b)); c.lineTo(fx(u - .5, b), sy(b)); c.fill(); }
      c.fillStyle = '#0d001f'; c.globalAlpha = .075; for (let i = 0; i < 4; i++) { ell(fx(H.u, H.y) + 60 * z, sy(H.y), (120 + i * 45) * z, (9 + i * 5) * z); c.fill(); } c.restore();
      c.fillStyle = '#0d001f'; for (const p of order) { const q = depth(p.y) * S.piece / .27, f = 1 - cl(p.h / 300, 0, 1) * .3; c.globalAlpha = f - .5; ell(fx(p.u, p.y), sy(p.y) - 1, 50 * q * f, 9 * q * f); c.fill(); }
      c.strokeStyle = '#67FEBD'; for (const r of rings) { c.globalAlpha = 1 - r.t / .7; c.lineWidth = 4 * r.z; ell(r.x, r.y, (45 + r.t * 150) * r.z, (8 + r.t * 26) * r.z); c.stroke(); } c.globalAlpha = 1;
      const h = placeHand(); let done = false; const hand = () => { done = true; handBack(c, h); if (act) drawPiece(c, act); handFront(c, h); };   // PIECES IN FRONT OF HER HAND COVER IT
      for (const p of order) { if (p === act) continue; if (!done && p.y > H.y + .5) hand(); drawPiece(c, p, p === picked || p === over); } if (!done) hand();
      c.fillStyle = '#67FEBD'; for (const d of dust) { c.globalAlpha = cl(d.t * 2, 0, 1); c.fillRect(d.x, d.y, d.s, d.s); } c.globalAlpha = 1;
    };
    G.drawFront = c => {   // BOTH FRONT MISTS ARE MIXED AT HALF SIZE FIRST (THE MIDDLE ONE WITH THE COLUMNS CUT OUT, IT IS BEHIND THEM), SO ONLY ONE BIG SOFT LAYER IS DRAWN PER FRAME
      if (!art) return; const y = sy(205); c.drawImage(art.columns[0], 0, y); c.drawImage(art.columns[1], 790 * K, y); if (S.mist <= 0) return;
      const m = art.haze.getContext('2d'); m.setTransform(1, 0, 0, 1, 0, 0); m.clearRect(0, 0, W / 2, 280); m.setTransform(.5, 0, 0, .5, 0, -260); mist(m, art.far, 520, -16, .34);
      m.globalCompositeOperation = 'destination-out'; m.drawImage(art.columns[0], 0, y); m.drawImage(art.columns[1], 790 * K, y); m.globalCompositeOperation = 'source-over'; mist(m, art.near, 560, 30, .4); c.drawImage(art.haze, 0, 520, W, 560);
    };

    Object.defineProperties(G, { busy: { get: () => !!job }, held: { get: () => held }, moving: { get: () => job && job.p }, hand: { get: () => ({ ...H, arm: arm / RAD }) } });
    G.armEnd = () => { const h = placeHand(), [x, y] = px(carry(PIVOT, REST.w, [0, 0], h.rot)), a = arm + .309; return [[2304, 8], [2304, -224]].map(p => carry(p, PIVOT, [0, 0], a)).map(([ex, ey]) => [x + ex * k, y + ey * k]); };   // THE CUT END OF THE ARM. TESTS CHECK IT IS NEVER ON SCREEN
    G.setup(); return G;
  }
  root.GiantChess = { create, DEFAULTS, SHAKE, ROWS };
})(typeof window !== 'undefined' ? window : globalThis);
