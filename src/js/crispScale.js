'use strict';
// CRISP SCALE: ENLARGES A DRAWING AND TIGHTENS ITS EDGES. NO DOM, NO CANVAS (TAKES AND RETURNS PLAIN PIXEL ARRAYS).
// HOW: EACH NEW PIXEL IS A BICUBIC SAMPLE PLUS A PUSH AWAY FROM A BLURRED SAMPLE OF THE SAME SPOT (= SHARPEN), THEN HELD INSIDE THE
// RANGE OF THE 3x3 SOURCE PIXELS AROUND IT, SO SHARPENING CAN NEVER ADD HALOS OR COLORS THAT WEREN'T THERE.
// IT CAN'T INVENT DETAIL. ONE PASS ON PURPOSE: REPEATED PASSES MADE CURVES JAGGED.
(function (root) {
  const SHARPEN = 1.5;    // 0 = PLAIN BICUBIC, HIGHER = HARDER EDGES
  const BLUR = 0.72;      // BLUR SIZE THE SHARPEN COMPARES AGAINST, IN SOURCE PX
  const TAPS = 6;

  const cubic = x => { x = Math.abs(x); return x < 1 ? (1.5 * x - 2.5) * x * x + 1 : x < 2 ? ((-0.5 * x + 2.5) * x - 4) * x + 2 : 0; };   // CATMULL-ROM
  const bell = x => Math.exp(-x * x / (2 * BLUR * BLUR));

  // FOR EACH NEW PIXEL ALONG ONE AXIS: WHICH 6 SOURCE PIXELS TO READ, AND THEIR WEIGHTS FOR THE SHARP (A) AND BLURRED (B) SAMPLE
  function axis(src, out) {
    const at = new Int32Array(out * TAPS), A = new Float32Array(out * TAPS), B = new Float32Array(out * TAPS), near = new Int32Array(out);
    for (let i = 0; i < out; i++) {
      const c = (i + 0.5) * src / out - 0.5, f = Math.floor(c); let sa = 0, sb = 0;
      near[i] = Math.min(src - 1, Math.max(0, Math.round(c)));
      for (let k = 0; k < TAPS; k++) {
        const p = f - 2 + k, n = i * TAPS + k;
        at[n] = Math.min(src - 1, Math.max(0, p)); sa += A[n] = cubic(p - c); sb += B[n] = bell(p - c);
      }
      for (let n = i * TAPS; n < (i + 1) * TAPS; n++) { A[n] /= sa; B[n] /= sb; }
    }
    return { at, A, B, near };
  }

  // box (OPTIONAL) = { x0, y0, x1, y1 } OF THE PAINTED SOURCE PIXELS, INCLUSIVE: EVERYTHING OUTSIDE IT IS SKIPPED, MUCH FASTER FOR SMALL DRAWINGS.
  // rgba: w*h*4 BYTES, STRAIGHT ALPHA (LIKE ImageData). RETURNS A NEW tw*th*4 Uint8ClampedArray, ALSO STRAIGHT ALPHA.
  function scale(rgba, w, h, tw, th, sharpen = SHARPEN, box = null) {
    const X = axis(w, tw), Y = axis(h, th), N = w * h * 4, P = new Float32Array(N), out = new Uint8ClampedArray(tw * th * 4);
    const bx = box || { x0: 0, y0: 0, x1: w - 1, y1: h - 1 }, lo = (v, s, t) => Math.max(0, Math.floor((v - 3) * t / s)), hi = (v, s, t) => Math.min(t, Math.ceil((v + 4) * t / s));
    const ox0 = lo(bx.x0, w, tw), ox1 = hi(bx.x1, w, tw), oy0 = lo(bx.y0, h, th), oy1 = hi(bx.y1, h, th);   // NEW PIXELS THAT CAN HOLD PAINT
    for (let i = 0; i < N; i += 4) {   // PREMULTIPLY, SO CLEAR PIXELS DON'T BLEED THEIR HIDDEN COLOR INTO THE EDGES
      const a = rgba[i + 3], m = a / 255; P[i] = rgba[i] * m; P[i + 1] = rgba[i + 1] * m; P[i + 2] = rgba[i + 2] * m; P[i + 3] = a;
    }
    // ONE SOURCE ROW WIDENED (BOTH SAMPLES) AND THE 3x3 LOW / HIGH AROUND EACH PIXEL OF IT, KEPT ONLY WHILE NEARBY ROWS NEED THEM
    const wide = new Map(), range = new Map(), W4 = tw * 4;
    const widen = y => {
      let r = wide.get(y); if (r) return r;
      r = { a: new Float32Array(W4), b: new Float32Array(W4) };
      for (let x = ox0, o = ox0 * 4; x < ox1; x++) for (let c = 0; c < 4; c++, o++) {
        let a = 0, b = 0;
        for (let n = x * TAPS, e = n + TAPS; n < e; n++) { const v = P[(y * w + X.at[n]) * 4 + c]; a += v * X.A[n]; b += v * X.B[n]; }
        r.a[o] = a; r.b[o] = b;
      }
      wide.set(y, r); return r;
    };
    const limits = y => {
      let r = range.get(y); if (r) return r;
      r = { lo: new Float32Array(w * 4), hi: new Float32Array(w * 4) };
      const y0 = Math.max(0, y - 1), y1 = Math.min(h - 1, y + 1);
      for (let x = Math.max(0, bx.x0 - 4); x <= bx.x1 + 4 && x < w; x++) for (let c = 0; c < 4; c++) {
        let lo = 255, hi = 0;
        for (let j = y0; j <= y1; j++) for (let i = Math.max(0, x - 1); i <= x + 1 && i < w; i++) { const v = P[(j * w + i) * 4 + c]; if (v < lo) lo = v; if (v > hi) hi = v; }
        r.lo[x * 4 + c] = lo; r.hi[x * 4 + c] = hi;
      }
      range.set(y, r); return r;
    };
    const px = new Float32Array(4), rows = new Array(TAPS);
    for (let y = oy0; y < oy1; y++) {
      const t = y * TAPS, L = limits(Y.near[y]);
      for (let k = 0; k < TAPS; k++) rows[k] = widen(Y.at[t + k]);
      for (let x = ox0, o = (y * tw + ox0) * 4; x < ox1; x++, o += 4) {
        for (let c = 0; c < 4; c++) {
          let a = 0, b = 0; const q = x * 4 + c, n = X.near[x] * 4 + c;
          for (let k = 0; k < TAPS; k++) { a += rows[k].a[q] * Y.A[t + k]; b += rows[k].b[q] * Y.B[t + k]; }
          const v = a + sharpen * (a - b); px[c] = v < L.lo[n] ? L.lo[n] : v > L.hi[n] ? L.hi[n] : v;
        }
        if (px[3] < 0.5) continue;
        const m = 255 / px[3]; out[o] = px[0] * m; out[o + 1] = px[1] * m; out[o + 2] = px[2] * m; out[o + 3] = px[3];
      }
      for (const k of wide.keys()) if (k < Y.at[t]) wide.delete(k);
      for (const k of range.keys()) if (k < Y.near[y]) range.delete(k);
    }
    return out;
  }

  root.CrispScale = { scale, SHARPEN };
})(typeof window !== 'undefined' ? window : globalThis);
