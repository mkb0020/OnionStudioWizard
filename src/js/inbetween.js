/* IN-BETWEENS (window.Inbetween): SMOOTHS A LOW-FPS SHEET BY MAKING THE FRAMES BETWEEN THE DRAWINGS IN CODE, AT LOAD. NO NEW ART, WORKS ON ANY SHEET, REDRAW IT AND THEY ARE REMADE.

   NOT A CROSSFADE (THAT SHOWS TWO SEE-THROUGH ARMS). FOR EACH PAIR OF DRAWINGS IT FINDS WHICH WAY EVERY PART MOVED (OPTICAL FLOW: HORN-SCHUNCK, BIG SHAPES FIRST, THEN DETAIL),
   THEN BENDS BOTH DRAWINGS PART OF THE WAY AND JOINS THEM. THE DRAWINGS THEMSELVES ARE SHOWN UNTOUCHED ON THEIR OWN BEATS.
   GOOD FOR SMALL MOVES (UP TO ~15 PX PER FRAME ON A 500 PX CELL). BIG JUMPS, OR PARTS THAT APPEAR / VANISH, FALL BACK TO A SOFT BLEND.

   API:
     B = await Inbetween.bake(img, { frames, cols, tweens, flow })      tweens = NEW FRAMES BETWEEN EACH PAIR. RUNS ON A BACKGROUND THREAD (THIS SAME FILE AS A WORKER), SO THE GAME KEEPS PLAYING.
                                                                        NO WORKERS (file://)? IT RUNS HERE WITH A BREATHER BETWEEN PAIRS. flow = { smooth }: HIGHER = STIFFER, CALMER BENDING
     Inbetween.draw(ctx, B, pos, cell)                                  pos = FRAME POSITION, E.G. 2.5 = HALFWAY FROM FRAME 2 TO 3 (LOOPS). DRAWS INTO 0..cell */
(function (root) {
  'use strict';
  const SRC = typeof document !== 'undefined' && document.currentScript ? document.currentScript.src : '';
  const CH = 3;   // WHAT THE FLOW LOOKS AT: ALPHA (SILHOUETTE), CYAN-NESS, PURPLE-NESS

  function half(src, w, h, n) {   // 2 x 2 AVERAGE
    const W = Math.ceil(w / 2), H = Math.ceil(h / 2), o = new Float32Array(W * H * n);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const x0 = x * 2, x1 = Math.min(w - 1, x0 + 1), y0 = y * 2, y1 = Math.min(h - 1, y0 + 1); for (let c = 0; c < n; c++) o[(y * W + x) * n + c] = (src[(y0 * w + x0) * n + c] + src[(y0 * w + x1) * n + c] + src[(y1 * w + x0) * n + c] + src[(y1 * w + x1) * n + c]) / 4; }
    return { d: o, w: W, h: H };
  }
  function sample(d, w, h, n, x, y, out) {   // BILINEAR, CLAMPED
    x = x < 0 ? 0 : x > w - 1.001 ? w - 1.001 : x; y = y < 0 ? 0 : y > h - 1.001 ? h - 1.001 : y;
    const x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0, i = (y0 * w + x0) * n, j = i + w * n, a = (1 - fx) * (1 - fy), b = fx * (1 - fy), c = (1 - fx) * fy, e = fx * fy;
    for (let k = 0; k < n; k++) out[k] = d[i + k] * a + d[i + n + k] * b + d[j + k] * c + d[j + n + k] * e;
  }
  function grow(F, w, h, W, H) {   // FLOW UP ONE LEVEL (TWICE THE SIZE, TWICE THE DISTANCE)
    const o = new Float32Array(W * H * 2), t = [0, 0]; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { sample(F, w, h, 2, (x - 0.5) / 2, (y - 0.5) / 2, t); o[(y * W + x) * 2] = t[0] * 2; o[(y * W + x) * 2 + 1] = t[1] * 2; } return o;
  }
  /* FLOW BETWEEN a AND b, MEASURED AT THE HALFWAY POINT: a(p - F/2) LOOKS LIKE b(p + F/2) */
  function flow(a, b, w, h, o = {}) {
    const pa = [{ d: a, w, h }], pb = [{ d: b, w, h }]; while (Math.min(pa[pa.length - 1].w, pa[pa.length - 1].h) > 24) { const p = pa[pa.length - 1], q = pb[pb.length - 1]; pa.push(half(p.d, p.w, p.h, CH)); pb.push(half(q.d, q.w, q.h, CH)); }
    const smooth = o.smooth || 0.12, warps = o.warps || 5, iters = o.iters || 30; let F = null, last = null;
    for (let l = pa.length - 1; l >= 0; l--) {
      const A = pa[l], B = pb[l], W = A.w, H = A.h, N = W * H; F = F ? grow(F, last.w, last.h, W, H) : new Float32Array(N * 2); last = A;
      const ga = new Float32Array(N * CH), gb = new Float32Array(N * CH), M = new Float32Array(N * 5), t = new Float32Array(CH);
      for (let k = 0; k < warps; k++) {
        for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) { const u = F[i * 2] / 2, v = F[i * 2 + 1] / 2; sample(A.d, W, H, CH, x - u, y - v, t); ga.set(t, i * CH); sample(B.d, W, H, CH, x + u, y + v, t); gb.set(t, i * CH); }
        for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {   // LINEARISE: ix*du + iy*dv + it = 0, SUMMED OVER THE CHANNELS, OUTLIERS WEIGHTED DOWN
          let xx = 0, xy = 0, yy = 0, xt = 0, yt = 0; const l1 = x > 0 ? i - 1 : i, r1 = x < W - 1 ? i + 1 : i, u1 = y > 0 ? i - W : i, d1 = y < H - 1 ? i + W : i;
          for (let c = 0; c < CH; c++) { const ix = (ga[r1 * CH + c] - ga[l1 * CH + c] + gb[r1 * CH + c] - gb[l1 * CH + c]) / 4, iy = (ga[d1 * CH + c] - ga[u1 * CH + c] + gb[d1 * CH + c] - gb[u1 * CH + c]) / 4, it = gb[i * CH + c] - ga[i * CH + c], r = 1 / Math.sqrt(it * it + 0.01); xx += r * ix * ix; xy += r * ix * iy; yy += r * iy * iy; xt += r * ix * it; yt += r * iy * it; }
          M[i * 5] = xx; M[i * 5 + 1] = xy; M[i * 5 + 2] = yy; M[i * 5 + 3] = xt - xx * F[i * 2] - xy * F[i * 2 + 1]; M[i * 5 + 4] = yt - xy * F[i * 2] - yy * F[i * 2 + 1];
        }
        for (let s = 0; s < iters; s++) for (let odd = 0; odd < 2; odd++) for (let y = 0; y < H; y++) for (let x = (y + odd) & 1; x < W; x++, x++) {   // SMOOTH FIELD THAT STILL FITS THE PIXELS (RED-BLACK, OVER-RELAXED)
          const i = y * W + x, a1 = (x > 0 ? i - 1 : i) * 2, a2 = (x < W - 1 ? i + 1 : i) * 2, a3 = (y > 0 ? i - W : i) * 2, a4 = (y < H - 1 ? i + W : i) * 2, mu = (F[a1] + F[a2] + F[a3] + F[a4]) / 4, mv = (F[a1 + 1] + F[a2 + 1] + F[a3 + 1] + F[a4 + 1]) / 4;
          const m = i * 5, p = M[m] + smooth, q = M[m + 1], r = M[m + 2] + smooth, e = smooth * mu - M[m + 3], f = smooth * mv - M[m + 4], D = p * r - q * q; F[i * 2] += 1.7 * ((e * r - q * f) / D - F[i * 2]); F[i * 2 + 1] += 1.7 * ((p * f - q * e) / D - F[i * 2 + 1]);
        }
      }
    }
    return F;
  }

  /* ALL THE MATHS FOR ONE SHEET, NO DOM. frames = [RGBA BYTES (w x h)], emit(f, k, RGBA) GETS IN-BETWEEN k (1..n) AFTER DRAWING f. pause = OPTIONAL BREATHER */
  async function compute(frames, w, h, n, opt, emit, pause) {
    const pre = frames.map(d => { const p = new Float32Array(w * h * 4); for (let i = 0; i < p.length; i += 4) { const a = d[i + 3] / 255; p[i] = d[i] * a; p[i + 1] = d[i + 1] * a; p[i + 2] = d[i + 2] * a; p[i + 3] = d[i + 3]; } return p; });   // PREMULTIPLIED: NO DARK FRINGES
    const look = pre.map(p => { const q = new Float32Array(w * h * CH); for (let i = 0; i < w * h; i++) { q[i * 3] = p[i * 4 + 3] / 255; q[i * 3 + 1] = p[i * 4 + 1] / 255; q[i * 3 + 2] = (p[i * 4] + p[i * 4 + 2]) / 400; } return half(q, w, h, CH); });   // HALF SIZE IS PLENTY FOR FINDING THE MOTION
    const v = [0, 0], p = new Float32Array(4), q = new Float32Array(4);
    for (let f = 0; f < frames.length; f++) {
      const b = (f + 1) % frames.length, L = look[f], F = flow(L.d, look[b].d, L.w, L.h, opt), A = pre[f], B = pre[b]; if (pause) await pause();
      for (let k = 1; k <= n; k++) {
        const t = k / (n + 1), wt = t * t * (3 - 2 * t), d = new Uint8ClampedArray(w * h * 4);
        for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
          sample(F, L.w, L.h, 2, (x - 0.5) / 2, (y - 0.5) / 2, v); const u = v[0] * 2, z = v[1] * 2; sample(A, w, h, 4, x - u * t, y - z * t, p); sample(B, w, h, 4, x + u * (1 - t), y + z * (1 - t), q);
          const al = p[3] + (q[3] - p[3]) * wt; if (al < 1) continue; const s = 255 / al; d[i] = (p[0] + (q[0] - p[0]) * wt) * s; d[i + 1] = (p[1] + (q[1] - p[1]) * wt) * s; d[i + 2] = (p[2] + (q[2] - p[2]) * wt) * s; d[i + 3] = al;
        }
        emit(f, k, d); if (pause) await pause();
      }
    }
  }

  async function bake(img, o) {
    const cols = o.cols || o.frames, rows = Math.ceil(o.frames / cols), cw = Math.floor(img.naturalWidth / cols), ch = Math.floor(img.naturalHeight / rows), n = o.tweens;
    const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }, at = f => [(f % cols) * cw, Math.floor(f / cols) * ch];
    const g = canvas(cw, ch).getContext('2d', { willReadFrequently: true }), full = f => { g.clearRect(0, 0, cw, ch); g.drawImage(img, ...at(f), cw, ch, 0, 0, cw, ch); };
    let x0 = cw, y0 = ch, x1 = 0, y1 = 0;
    for (let f = 0; f < o.frames; f++) { full(f); const d = g.getImageData(0, 0, cw, ch).data; for (let y = 0, i = 3; y < ch; y++) for (let x = 0; x < cw; x++, i += 4) if (d[i] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }   // ONLY THE PART WITH ART IN IT
    x0 = Math.max(0, x0 - 6); y0 = Math.max(0, y0 - 6); const w = Math.min(cw, x1 + 7) - x0, h = Math.min(ch, y1 + 7) - y0, list = [], frames = [];
    for (let f = 0; f < o.frames; f++) { full(f); frames.push(g.getImageData(x0, y0, w, h).data); const c = canvas(w, h), [sx, sy] = at(f); c.getContext('2d').drawImage(img, sx + x0, sy + y0, w, h, 0, 0, w, h); list[f * (n + 1)] = c; }   // THE DRAWINGS, AS THEY ARE
    const emit = (f, k, d) => { const c = canvas(w, h); c.getContext('2d').putImageData(new ImageData(d, w, h), 0, 0); list[f * (n + 1) + k] = c; };
    const here = () => compute(frames, w, h, n, o.flow, emit, () => new Promise(r => setTimeout(r, 30)));
    await new Promise((ok, no) => {
      let W; const fall = () => { if (W) W.terminate(); here().then(ok, no); };
      try { W = new Worker(SRC); } catch (e) { fall(); return; }
      W.onerror = fall; W.onmessage = e => { if (e.data.done) { W.terminate(); ok(); } else emit(e.data.f, e.data.k, e.data.d); };
      W.postMessage({ frames, w, h, n, flow: o.flow });
    });
    return { list, per: n + 1, x: x0, y: y0, w, h, cell: ch };
  }
  function draw(ctx, B, pos, cell) {
    const N = B.list.length, i = ((Math.round(pos * B.per) % N) + N) % N, k = cell / B.cell; ctx.drawImage(B.list[i], B.x * k, B.y * k, B.w * k, B.h * k);
  }

  if (typeof window === 'undefined' && typeof WorkerGlobalScope !== 'undefined') onmessage = async e => { const m = e.data; await compute(m.frames, m.w, m.h, m.n, m.flow, (f, k, d) => postMessage({ f, k, d }, [d.buffer])); postMessage({ done: true }); };   // RUNNING AS THE WORKER

  const Inbetween = { flow, compute, bake, draw };
  if (typeof module !== 'undefined' && module.exports) module.exports = Inbetween; else root.Inbetween = Inbetween;
})(typeof window !== 'undefined' ? window : globalThis);
