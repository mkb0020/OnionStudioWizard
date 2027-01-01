'use strict';
// CLEAN EDGES: THE PIXEL MATH BEHIND THE DRAWING TOOL'S CLEAN MENU. NO DOM, NO CANVAS (PLAIN PIXEL ARRAYS, STRAIGHT ALPHA LIKE ImageData).
//   findSpecks / removeSpecks : LITTLE ISLANDS OF PAINT THAT TOUCH NOTHING ELSE
//   smoothEdges               : TRACES THE OUTLINE OF THE PAINT, IRONS THE LINE, AND REPAINTS ONLY THE EDGE
(function (root) {

  /* ---------- stray pixels ---------- */
  // A SPECK = PAINTED PIXELS TOUCHING EACH OTHER (DIAGONALS COUNT) THAT ARE EITHER AT MOST `size` PIXELS IN TOTAL, OR NEVER MORE
  // OPAQUE THAN `faint` (0..1), HOWEVER BIG. SOFT EDGES ARE SAFE: THEY TOUCH THE REAL DRAWING, SO THEY'RE PART OF IT.
  function findSpecks(d, w, h, { size = 12, faint = 0.05 } = {}) {
    const label = new Int32Array(w * h), stack = new Int32Array(w * h), list = [], low = faint * 255;
    let id = 0;
    for (let s = 0; s < w * h; s++) {
      if (!d[s * 4 + 3] || label[s]) continue;
      id++; let sp = 0, n = 0, max = 0, x0 = w, y0 = h, x1 = 0, y1 = 0; stack[sp++] = s; label[s] = id;
      while (sp) {
        const i = stack[--sp], x = i % w, y = (i - x) / w, a = d[i * 4 + 3];
        n++; if (a > max) max = a; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        for (let yy = Math.max(0, y - 1); yy <= y + 1 && yy < h; yy++) for (let xx = Math.max(0, x - 1); xx <= x + 1 && xx < w; xx++) {
          const j = yy * w + xx; if (!label[j] && d[j * 4 + 3]) { label[j] = id; stack[sp++] = j; }
        }
      }
      if (n <= size || max <= low) list.push({ id, n, max, x0, y0, x1, y1 });
    }
    return { label, list, w, h };
  }
  // CLEARS THE SPECKS IN PLACE. keep(speck) -> true LEAVES ONE ALONE. RETURNS HOW MANY WENT.
  function removeSpecks(d, found, keep = () => false) {
    const go = new Set(found.list.filter(s => !keep(s)).map(s => s.id));
    if (go.size) for (let i = 0; i < found.label.length; i++) if (go.has(found.label[i])) d.fill(0, i * 4, i * 4 + 4);
    return go.size;
  }

  /* ---------- smooth edges ---------- */
  const SOFT = 0.85;         // AN EDGE THAT FADES OVER MORE THAN A FEW PIXELS IS A SOFT BRUSH ON PURPOSE: LEFT ALONE
  const CORNER_DEG = 50;     // SHARPER TURNS THAN THIS, WITH STRAIGHT SIDES, ARE REAL CORNERS
  const sigmaOf = amount => 0.6 + amount * 0.9;   // AMOUNT 1-10 -> HOW LONG A BUMP GETS IRONED OUT (PX)

  function spread(src, w, h, r, max) {   // MAX / MIN FILTER, (2r+1) SQUARE
    const pick = max ? Math.max : Math.min, t = new Uint8Array(w * h), o = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = src[y * w + x]; for (let k = Math.max(0, x - r), e = Math.min(w - 1, x + r); k <= e; k++) v = pick(v, src[y * w + k]); t[y * w + x] = v; }
    for (let y = 0; y < h; y++) for (let k = Math.max(0, y - r), e = Math.min(h - 1, y + r), f = true; k <= e; k++, f = false) for (let x = 0; x < w; x++) { const i = y * w + x, v = t[k * w + x]; o[i] = f ? v : pick(o[i], v); }
    return o;
  }

  // OUTLINES OF f >= 0.5 AS CLOSED LOOPS OF [x0, y0, x1, y1, ...] (MARCHING SQUARES; PIXEL CENTERS ARE AT +0.5)
  function trace(f, w, h) {
    const W = w + 2, at = (x, y) => x < 0 || y < 0 || x >= w || y >= h ? 0 : f[y * w + x], next = new Int32Array(W * (h + 2) * 2).fill(-1);
    const cut = (a, b) => (0.5 - a) / (b - a), starts = [];
    const link = (a, b) => { next[a] = b; starts.push(a); };
    for (let y = -1; y < h; y++) for (let x = -1; x < w; x++) {
      const a = at(x, y) >= 0.5, b = at(x + 1, y) >= 0.5, c = at(x + 1, y + 1) >= 0.5, d = at(x, y + 1) >= 0.5;
      const k = a | b << 1 | c << 2 | d << 3; if (k === 0 || k === 15) continue;
      const n = ((y + 1) * W + x + 1) * 2, T = n, L = n + 1, B = n + W * 2, R = n + 3;   // EVEN = EDGE TO THE RIGHT, ODD = EDGE DOWN
      if (k === 5 || k === 10) {
        const mid = at(x, y) + at(x + 1, y) + at(x + 1, y + 1) + at(x, y + 1) >= 2;
        if (k === 5) { if (mid) { link(T, R); link(B, L); } else { link(T, L); link(B, R); } }
        else if (mid) { link(L, T); link(R, B); } else { link(R, T); link(L, B); }
        continue;
      }
      link(a && !b ? T : b && !c ? R : c && !d ? B : L, !a && b ? T : !b && c ? R : !c && d ? B : L);
    }
    const loops = [];
    for (const s of starts) {
      if (next[s] < 0) continue;
      const p = [];
      for (let e = s; next[e] >= 0;) {
        const m = e >> 1, x = m % W - 1, y = (m - m % W) / W - 1;
        if (e & 1) p.push(x + 0.5, y + 0.5 + cut(at(x, y), at(x, y + 1))); else p.push(x + 0.5 + cut(at(x, y), at(x + 1, y)), y + 0.5);
        const t = next[e]; next[e] = -1; e = t;
      }
      loops.push(p);
    }
    return loops;
  }

  // EVENLY SPACED POINTS (ABOUT 1 PX APART) AROUND A CLOSED LOOP
  function resample(p) {
    const n = p.length / 2, s = [0];
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; s.push(s[i] + Math.hypot(p[j * 2] - p[i * 2], p[j * 2 + 1] - p[i * 2 + 1])); }
    const len = s[n], m = Math.max(4, Math.round(len)), X = new Float64Array(m), Y = new Float64Array(m);
    for (let k = 0, i = 0; k < m; k++) {
      const t = k * len / m; while (s[i + 1] <= t && i < n - 1) i++;
      const j = (i + 1) % n, u = (t - s[i]) / (s[i + 1] - s[i] || 1);
      X[k] = p[i * 2] + (p[j * 2] - p[i * 2]) * u; Y[k] = p[i * 2 + 1] + (p[j * 2 + 1] - p[i * 2 + 1]) * u;
    }
    return { X, Y, n: m };
  }

  // GAUSSIAN ALONG THE LINE, THEN THE LOST PART SMOOTHED AND ADDED BACK, SO SHAPES DON'T SHRINK.
  // read(V, i) SAYS WHAT LIES PAST THE ENDS (WRAPS FOR LOOPS, MIRRORS THROUGH THE END POINT FOR PIECES BETWEEN CORNERS).
  function iron(V, sigma, read) {
    const R = Math.ceil(sigma * 3), g = []; let sum = 0;
    for (let k = -R; k <= R; k++) { const v = Math.exp(-k * k / (2 * sigma * sigma)); g.push(v); sum += v; }
    const pass = A => { const o = new Float64Array(A.length); for (let i = 0; i < A.length; i++) { let t = 0; for (let k = -R; k <= R; k++) t += g[k + R] * read(A, i + k); o[i] = t / sum; } return o; };
    const a = pass(V), b = pass(V.map((v, i) => v - a[i]));
    return a.map((v, i) => v + b[i]);
  }
  const wrap = (A, i) => A[((i % A.length) + A.length) % A.length];
  const mirror = (A, i) => {
    const e = A.length - 1; let add = 0, sign = 1;
    while (i < 0 || i > e) { if (i < 0) { add += sign * 2 * A[0]; i = -i; } else { add += sign * 2 * A[e]; i = 2 * e - i; } sign = -sign; }
    return add + sign * A[i];
  };

  function corners(L, sigma) {
    const n = L.n, a = Math.round(sigma * 3 + 4); if (n < a * 3) return [];   // TOO SMALL TO TELL
    const X = iron(L.X, 1, wrap), Y = iron(L.Y, 1, wrap), turn = new Float64Array(n), slack = 0.05 * a + 0.7;
    const straight = (i, j) => {          // IS THE LINE FROM i TO j CLOSE TO ITS CHORD? (A BUMP'S SIDES AREN'T)
      const ax = wrap(X, i), ay = wrap(Y, i), dx = wrap(X, j) - ax, dy = wrap(Y, j) - ay, l = Math.hypot(dx, dy) || 1;
      for (let k = i + 1; k < j; k++) if (Math.abs((wrap(X, k) - ax) * dy - (wrap(Y, k) - ay) * dx) / l > slack) return false;
      return true;
    };
    for (let i = 0; i < n; i++) {
      const ux = X[i] - wrap(X, i - a), uy = Y[i] - wrap(Y, i - a), vx = wrap(X, i + a) - X[i], vy = wrap(Y, i + a) - Y[i];
      const t = Math.abs(Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy)) * 180 / Math.PI;
      if (t > CORNER_DEG && straight(i - a, i) && straight(i, i + a)) turn[i] = t;
    }
    const out = [];
    for (let i = 0; i < n; i++) { if (!turn[i]) continue; let top = true; for (let k = 1; k <= a && top; k++) if (wrap(turn, i - k) >= turn[i] || wrap(turn, i + k) > turn[i]) top = false; if (top) out.push(i); }
    return out;
  }

  function smoothLoop(L, sigma, keepCorners) {
    const n = L.n, cs = keepCorners ? corners(L, sigma) : [];
    if (!cs.length) { const s = Math.min(sigma, n / 14); return s < 0.5 ? L : { X: iron(L.X, s, wrap), Y: iron(L.Y, s, wrap), n }; }
    const X = new Float64Array(n), Y = new Float64Array(n);
    cs.forEach((c, k) => {
      const e = k + 1 < cs.length ? cs[k + 1] : cs[0] + n, m = e - c + 1, s = Math.min(sigma, m / 4);
      const px = Float64Array.from({ length: m }, (_, i) => wrap(L.X, c + i)), py = Float64Array.from({ length: m }, (_, i) => wrap(L.Y, c + i));
      const sx = s < 0.5 ? px : iron(px, s, mirror), sy = s < 0.5 ? py : iron(py, s, mirror);
      for (let i = 0; i < m; i++) { X[(c + i) % n] = sx[i]; Y[(c + i) % n] = sy[i]; }
    });
    return { X, Y, n };
  }

  // HOW MUCH OF EACH PIXEL THE LOOPS COVER (0..1, EVEN-ODD). 8 SCANLINES PER PIXEL, EXACT LEFT / RIGHT EDGES.
  function cover(loops, w, h) {
    const SUB = 8, rows = Array.from({ length: h * SUB }, () => []), o = new Float32Array(w * h);
    for (const { X, Y, n } of loops) for (let i = 0; i < n; i++) {
      const j = (i + 1) % n; let ax = X[i], ay = Y[i] * SUB - 0.5, bx = X[j], by = Y[j] * SUB - 0.5;
      if (ay === by) continue; if (ay > by) { [ax, bx] = [bx, ax]; [ay, by] = [by, ay]; }
      for (let r = Math.max(0, Math.ceil(ay)); r < by && r < rows.length; r++) rows[r].push(ax + (bx - ax) * (r - ay) / (by - ay));
    }
    rows.forEach((xs, r) => {
      xs.sort((a, b) => a - b); const base = Math.floor(r / SUB) * w;
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const a = Math.max(0, xs[k]), b = Math.min(w, xs[k + 1]); if (b <= a) continue;
        for (let x = Math.floor(a); x < b; x++) o[base + x] += (Math.min(b, x + 1) - Math.max(a, x)) / SUB;
      }
    });
    return o;
  }

  // RETURNS A NEW PIXEL ARRAY. amount 1-10. corners: KEEP SHARP POINTS SHARP. ONLY THE OUTER EDGE OF THE PAINT CHANGES; COLORS INSIDE DON'T.
  function smoothEdges(d, w, h, { amount = 3, corners: keep = true } = {}) {
    const out = new Uint8ClampedArray(d), N = w * h, A = new Uint8Array(N); if (!(amount > 0)) return out;
    for (let i = 0; i < N; i++) A[i] = d[i * 4 + 3];
    const sigma = sigmaOf(amount), top = spread(A, w, h, 3, true), f = new Float32Array(N);
    for (let i = 0; i < N; i++) f[i] = top[i] < 16 ? 0 : A[i] / top[i];     // OPACITY RELATIVE TO THE PAINT RIGHT NEXT TO IT, SO SEE-THROUGH PAINT WORKS TOO
    const hi = spread(A, w, h, 2, true), lo = spread(A, w, h, 2, false);
    const olds = [], news = [], band = new Uint8Array(N);
    for (const p of trace(f, w, h)) {
      const L = resample(p), S = smoothLoop(L, sigma, keep), n = L.n, free = new Float64Array(n).fill(1);
      for (let i = 0; i < n; i++) {
        const x = L.X[i], y = L.Y[i], q = Math.min(h - 1, Math.max(0, Math.floor(y))) * w + Math.min(w - 1, Math.max(0, Math.floor(x)));
        const rim = x < 0.6 || y < 0.6 || x > w - 0.6 || y > h - 0.6;        // ART CUT OFF BY THE CANVAS EDGE STAYS PUT
        if (rim || hi[q] - lo[q] < SOFT * top[q]) for (let k = -4; k <= 4; k++) { const j = (i + k + n * 5) % n; free[j] = Math.min(free[j], Math.abs(k) / 5); }
      }
      const X = new Float64Array(n), Y = new Float64Array(n);
      for (let i = 0; i < n; i++) {
        X[i] = L.X[i] + (S.X[i] - L.X[i]) * free[i]; Y[i] = L.Y[i] + (S.Y[i] - L.Y[i]) * free[i];
        if (free[i]) for (const [px, py] of [[L.X[i], L.Y[i]], [X[i], Y[i]]])
          for (let yy = Math.max(0, Math.floor(py - 1.5)); yy <= py + 1.5 && yy < h; yy++) for (let xx = Math.max(0, Math.floor(px - 1.5)); xx <= px + 1.5 && xx < w; xx++)
            if ((xx + 0.5 - px) ** 2 + (yy + 0.5 - py) ** 2 < 2.3) band[yy * w + xx] = 1;
      }
      olds.push(L); news.push({ X, Y, n });
    }
    const was = cover(olds, w, h), now = cover(news, w, h);
    for (let i = 0; i < N; i++) if (Math.abs(was[i] - now[i]) > 0.02) band[i] = 1;
    // EVERY EDGE PIXEL TAKES ITS COLOR FROM THE NEAREST SOLID PAINT: GROW OUTWARD FROM THE SOLID PIXELS, RING BY RING
    const from = new Int32Array(N).fill(-1); let ring = [];
    for (let i = 0; i < N; i++) if (top[i] >= 16 && A[i] >= 0.9 * top[i]) from[i] = i;
    for (let i = 0; i < N; i++) if (from[i] === i && ((i % w && from[i - 1] < 0) || (i % w < w - 1 && from[i + 1] < 0) || (i >= w && from[i - w] < 0) || (i < N - w && from[i + w] < 0))) ring.push(i);
    for (let r = 0; r < sigma * 3 + 6 && ring.length; r++) {
      const nx = [];
      for (const i of ring) { const x = i % w; for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < N && from[j] < 0) { from[j] = from[i]; nx.push(j); } }
      ring = nx;
    }
    for (let i = 0; i < N; i++) {
      if (!band[i]) continue;
      const s = from[i], c = now[i], o = i * 4;
      if (s < 0 || c < 0.004) { out[o] = out[o + 1] = out[o + 2] = out[o + 3] = 0; continue; }
      out[o] = d[s * 4]; out[o + 1] = d[s * 4 + 1]; out[o + 2] = d[s * 4 + 2]; out[o + 3] = Math.round(Math.min(1, c) * d[s * 4 + 3]);
    }
    return out;
  }

  root.CleanEdges = { findSpecks, removeSpecks, smoothEdges };
})(typeof window !== 'undefined' ? window : globalThis);
