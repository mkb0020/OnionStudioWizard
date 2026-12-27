/* ONION STUDIO WIZARD - HANGING CLOUDS
   PAPER CLOUDS ON STRINGS, LIKE A KID'S MOBILE. EACH ONE IS A PENDULUM THAT CAN BE PUSHED, GRABBED, STOOD ON AND BUMPED INTO ITS NEIGHBOURS. A HARD BUMP IS THUNDER.
   THE MOTION NEEDS NOTHING, THE DRAWING NEEDS A CANVAS, SO IT CAN BE COPIED INTO THE GAME REPO. ART: glitchRooms/clouds.png, 2 x 2 FRAMES.

     const M = new HangingClouds(LAYOUT, { onThunder(x, y, power) });   LAYOUT = [{ art, x, y, size, row }]   x = WHERE THE STRING IS TIED, y = MIDDLE OF THE CLOUD AT REST,
     M.setArt(image);                                                    size = WIDTH, row = CLOUDS ONLY BUMP CLOUDS IN THE SAME ROW (0 = NEVER)
     M.step(dt, { wind, rain, floor });  M.drawRain(ctx);  M.draw(ctx, row => true);
     M.push(i, vx)  M.gust(i, j) THROWS TWO CLOUDS AT EACH OTHER   M.tops() = WHERE YOU CAN STAND */
(function (root) {
  'use strict';
  const GRAV = 1500, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const DROPS = 260;   // MOST RAINDROPS AT ONCE
  class HangingClouds {
    constructor(layout = [], { onThunder, random = Math.random } = {}) { this.onThunder = onThunder; this.random = random; this.art = []; this.t = 0; this.quiet = 0; this.drops = []; this.wet = 0; this.setLayout(layout); }
    setLayout(layout) { this.c = layout.map((o, i) => ({ row: 1, ...o, i, a: 0, v: 0, dy: 0, dv: 0, load: 0, tip: 0, tv: 0, flash: 0, held: null })); }
    setArt(img) {   // CROPS THE FOUR CLOUDS AND NOTES WHERE EACH ONE'S TOP IS, SO THE STRING IS TIED THERE
      const w = img.width / 2, h = img.height / 2; this.art = [0, 1, 2, 3].map(i => {
        const c = document.createElement('canvas'); c.width = w; c.height = h; const q = c.getContext('2d', { willReadFrequently: true }); q.drawImage(img, i % 2 * w, (i >> 1) * h, w, h, 0, 0, w, h);
        const d = q.getImageData(0, 0, w, h).data; let x0 = w, y0 = h, x1 = 0, y1 = 0;
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 60) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        const W = x1 - x0 + 1, H = y1 - y0 + 1; if (W < 2) return null; let tx = 0, tn = 0; for (let x = x0; x <= x1; x++) if (d[((y0 + 2) * w + x) * 4 + 3] > 60) { tx += x; tn++; }
        const o = document.createElement('canvas'); o.width = W; o.height = H; o.getContext('2d').drawImage(c, -x0, -y0); return { im: o, w: W, h: H, tie: (tx / tn - x0) / W - .5 }; });
    }
    half(c) { const A = this.art[c.art % 4]; return [c.size * .5, c.size * .5 * (A ? A.h / A.w : .62)]; }
    pos(c) { return { x: c.x + Math.sin(c.a) * c.y, y: Math.cos(c.a) * c.y + c.dy }; }   // MIDDLE OF THE CLOUD. THE STRING IS TIED AT y = 0, SO ITS LENGTH IS c.y
    push(i, vx) { const c = this.c[i]; if (c) { c.v += vx / c.y; c.tv += vx * .004; } }
    gust(i, j) { const a = this.c[i], b = this.c[j]; if (!a || !b) return; const d = Math.sign(b.x - a.x) || 1, gap = Math.max(60, Math.abs(b.x - a.x) - this.half(a)[0] - this.half(b)[0]), v = 260 + gap * 1.6; this.push(i, d * v); this.push(j, -d * v); }
    pairs() { const out = []; for (let i = 0; i < this.c.length; i++) for (let j = i + 1; j < this.c.length; j++) { const a = this.c[i], b = this.c[j]; if (a.row && a.row === b.row && Math.abs(a.x - b.x) < (a.size + b.size) * .8 && Math.abs(a.y - b.y) < 130) out.push([i, j]); } return out; }
    step(dt, { wind = 1, rain = 0, floor = 1000 } = {}) {
      this.t += dt; this.quiet -= dt;
      for (const c of this.c) {
        const L = Math.max(60, c.y); c.flash *= Math.exp(-dt * 5);
        if (c.held) { const a = Math.atan2(c.held.x - c.x, Math.max(80, c.held.y)), was = c.a; c.a += (clamp(a, -1.1, 1.1) - c.a) * Math.min(1, dt * 16); c.v = (c.a - was) / dt; }
        else { const blow = wind * 26 * (Math.sin(this.t * .7 + c.x * .004) + .5 * Math.sin(this.t * 1.9 + c.i * 2)); c.v += (-GRAV / L * Math.sin(c.a) + blow / L - c.v * .42) * dt; c.a += c.v * dt; }
        if (Math.abs(c.a) > 1.15) { c.a = Math.sign(c.a) * 1.15; c.v *= -.3; }
        c.dv += (-c.dy * 90 + c.load * 1500 - c.dv * 7) * dt; c.dy += c.dv * dt; c.load = 0;                         // THE STRING GIVES A LITTLE UNDER WEIGHT
        c.tv += (-(c.tip - c.a * .35) * 60 - c.tv * 3.2) * dt; c.tip += c.tv * dt;                                   // THE CLOUD ROCKS ON ITS STRING A MOMENT LATER
      }
      this.bump(); this.rain(dt, rain, floor);
    }
    bump() {   // TWO SOFT ELLIPSES. SPEED ALONG THE LINE BETWEEN THEM IS SWAPPED, HARD HITS THUNDER
      for (const [i, j] of this.pairs()) { const a = this.c[i], b = this.c[j], p = this.pos(a), q = this.pos(b), [aw, ah] = this.half(a), [bw, bh] = this.half(b);
        const nx = (q.x - p.x) / ((aw + bw) * .94), ny = (q.y - p.y) / ((ah + bh) * .9), d = Math.hypot(nx, ny); if (d >= 1) continue;
        const s = Math.sign(q.x - p.x) || 1, La = a.y * Math.cos(a.a), Lb = b.y * Math.cos(b.a), va = a.v * La, vb = b.v * Lb, hit = (va - vb) * s, deep = (1 - d) * (aw + bw) * .5;
        if (!a.held) a.a -= s * deep * .5 / a.y; if (!b.held) b.a += s * deep * .5 / b.y; if (hit <= 0) continue;
        const ma = a.size * a.size, mb = b.size * b.size, k = 1.62 * hit * s / (ma + mb); if (!a.held) a.v = (va - k * mb) / La; if (!b.held) b.v = (vb + k * ma) / Lb; a.tv -= s * hit * .004; b.tv += s * hit * .004;
        if (hit > 170 && this.quiet <= 0) { const power = clamp(hit / 620, .25, 1); this.quiet = .45; a.flash = b.flash = power; this.wet = Math.max(this.wet, power); if (this.onThunder) this.onThunder((p.x + q.x) / 2, (p.y + q.y) / 2, power, i, j); } }
    }
    rain(dt, amount, floor) {   // FALLS FROM UNDER THE CLOUDS, HARDER FOR A WHILE AFTER THUNDER
      this.wet *= Math.exp(-dt * .45); const rate = amount * (22 + 120 * this.wet) * this.c.length / 6; this.due = (this.due || 0) + rate * dt;
      while (this.due >= 1) { this.due--; if (!this.c.length || this.drops.length >= DROPS) continue; const c = this.c[Math.floor(this.random() * this.c.length)], p = this.pos(c), [w, h] = this.half(c), u = this.random() * 1.6 - .8; this.drops.push({ x: p.x + u * w, y: p.y + h * .7, v: 260 + this.random() * 120, vx: c.v * c.y * .25, n: Math.floor(this.random() * 3), s: 0 }); }
      let k = 0; for (const d of this.drops) { if (d.s > 0) d.s += dt; else { d.v += 900 * dt; d.y += d.v * dt; d.x += d.vx * dt; if (d.y >= floor) { d.y = floor; d.s = dt; } } if (d.s < .22) this.drops[k++] = d; } this.drops.length = k;
    }
    tops() { return this.c.map(c => { const p = this.pos(c), [w, h] = this.half(c); return [p.x, p.y - h * .62, w * .72]; }); }   // [X MIDDLE, TOP, HALF WIDTH]
    at(x, y) { for (let i = this.c.length - 1; i >= 0; i--) { const p = this.pos(this.c[i]), [w, h] = this.half(this.c[i]); if (Math.hypot((x - p.x) / w, (y - p.y) / h) < 1) return i; } return -1; }
    draw(g, which = () => true, alpha = 1) {
      for (const c of this.c) { const A = this.art[c.art % 4]; if (!A || !which(c)) continue; const p = this.pos(c), s = c.size / A.w, r = c.tip, hx = A.tie * c.size, hy = -A.h * s / 2 + 5, kx = p.x + hx * Math.cos(r) - hy * Math.sin(r), ky = p.y + hx * Math.sin(r) + hy * Math.cos(r), top = c.x + hx, sag = clamp(-c.v * c.y * .05, -46, 46);
        // THE STRING: TWISTED YARN, BOWED BY ITS OWN SPEED
        g.lineCap = 'round'; for (const [col, w, dash] of [['rgba(11,10,43,.75)', 6, []], ['#d9cfc4', 3.4, []], ['#9a86b8', 3.4, [5, 8]]]) { g.strokeStyle = col; g.lineWidth = w; g.setLineDash(dash); g.beginPath(); g.moveTo(top, -20); g.quadraticCurveTo((top + kx) / 2 + sag, ky * .55, kx, ky); g.stroke(); } g.setLineDash([]);
        g.save(); g.translate(p.x, p.y); g.rotate(r); g.globalAlpha = alpha; g.drawImage(A.im, -c.size / 2, -A.h * s / 2, c.size, A.h * s); if (c.flash > .03) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = Math.min(.8, c.flash); g.drawImage(A.im, -c.size / 2, -A.h * s / 2, c.size, A.h * s); } g.restore();
        g.strokeStyle = '#d9cfc4'; g.lineWidth = 3; g.beginPath(); g.ellipse(kx - 8, ky - 3, 9, 5, .5, 0, 7); g.ellipse(kx + 8, ky - 3, 9, 5, -.5, 0, 7); g.stroke(); g.fillStyle = '#f3ebe2'; g.beginPath(); g.arc(kx, ky, 5, 0, 7); g.fill(); }   // TIED WITH A LITTLE BOW
    }
    drawRain(g) {   // CRAYON DASHES IN THREE BLUES, ONE PATH EACH
      ['#5b9fe8', '#3fb3cf', '#a9c8ff'].forEach((col, n) => { g.strokeStyle = col; g.lineWidth = n === 2 ? 2.5 : 4; g.lineCap = 'round'; g.beginPath();
        for (const d of this.drops) if (d.n === n) { if (d.s) { const r = 4 + d.s * 70; g.moveTo(d.x - r, d.y - r * .5); g.lineTo(d.x - r * .5, d.y - 2); g.moveTo(d.x + r, d.y - r * .5); g.lineTo(d.x + r * .5, d.y - 2); } else { g.moveTo(d.x, d.y); g.lineTo(d.x - d.vx * .04, d.y - 16 - d.v * .014); } } g.stroke(); });
    }
  }
  root.HangingClouds = HangingClouds;
})(typeof window !== 'undefined' ? window : globalThis);
