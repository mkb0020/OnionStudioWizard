/* ONION STUDIO WIZARD - SHATTER
   BREAKS ANY SPRITE INTO PIECES CUT FROM ITS OWN ART (VORONOI CELLS, SMALLER NEAR THE BLOW), THEN LETS THEM FLY, BOUNCE, TIP OVER AND LIE FLAT.
   THE CUTTING AND THE MOTION NEED NOTHING, bake() + draw() NEED A CANVAS, SO IT CAN BE COPIED INTO THE GAME REPO.

     const cut = Shatter.bake(canvas, { x, y, count, edge });          x, y = WHERE THE BLOW LANDED (CANVAS PX). edge = COLOUR OF THE FRESH BROKEN EDGE
     const B = new Shatter.Burst(cut, { x, y, scale, dir, power, life });  x, y = WORLD POSITION OF THE CANVAS'S TOP LEFT, dir = WAY THE BLOW WAS GOING (-1 / 1)
     B.step(dt, (x, y) => floorY);  B.draw(ctx, front);  B.done */
(function (root) {
  'use strict';
  const GRAVITY = 1700, BOUNCE = 0.28, clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function clipCell(poly, a, b) {   // KEEP THE HALF OF poly THAT IS CLOSER TO a THAN TO b
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, nx = b.x - a.x, ny = b.y - a.y, side = p => (p[0] - mx) * nx + (p[1] - my) * ny, out = [];
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i], q = poly[(i + 1) % poly.length], sp = side(p), sq = side(q);
      if (sp <= 0) out.push(p);
      if ((sp < 0 && sq > 0) || (sp > 0 && sq < 0)) { const t = sp / (sp - sq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
    }
    return out;
  }
  function cells(w, h, { x = w / 2, y = h / 2, count = 16, random = Math.random } = {}) {   // -> POLYGONS THAT EXACTLY TILE THE w x h RECT
    const seeds = [], R = Math.hypot(w, h);
    for (let tries = 0; seeds.length < count && tries < count * 40; tries++) {
      const near = seeds.length < count * 0.45, a = random() * Math.PI * 2, r = R * 0.35 * Math.sqrt(random());   // ALMOST HALF CROWD ROUND THE BLOW, THE REST ARE SPREAD OUT
      const s = near ? { x: clamp(x + Math.cos(a) * r, 0, w), y: clamp(y + Math.sin(a) * r, 0, h) } : { x: random() * w, y: random() * h };
      const gap = near ? R * 0.045 : R * 0.12, loose = 1 - tries / (count * 40);
      if (seeds.every(o => Math.hypot(o.x - s.x, o.y - s.y) > gap * loose)) seeds.push(s);
    }
    return seeds.map(s => seeds.reduce((p, o) => o === s || p.length < 3 ? p : clipCell(p, s, o), [[0, 0], [w, 0], [w, h], [0, h]])).filter(p => p.length > 2);
  }
  function bake(src, { x, y, count = 16, edge = 'rgba(255,255,255,.45)', edgeWidth = 2, minPx = 12, random = Math.random } = {}) {
    const out = [];
    for (const poly of cells(src.width, src.height, { x, y, count, random })) {
      const xs = poly.map(p => p[0]), ys = poly.map(p => p[1]), x0 = Math.floor(Math.min(...xs)), y0 = Math.floor(Math.min(...ys)), w = Math.ceil(Math.max(...xs)) - x0, h = Math.ceil(Math.max(...ys)) - y0;
      if (w < 1 || h < 1) continue;
      const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true });
      g.translate(-x0, -y0); g.beginPath(); poly.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath();
      g.save(); g.clip(); g.drawImage(src, 0, 0); g.restore();
      g.globalCompositeOperation = 'source-atop'; g.strokeStyle = edge; g.lineWidth = edgeWidth * 2; g.stroke();   // HALF THE LINE FALLS OUTSIDE THE PIECE
      const d = g.getImageData(0, 0, w, h).data; let n = 0, sx = 0, sy = 0; const solid = [];
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (d[(j * w + i) * 4 + 3] > 60) { n++; sx += i; sy += j; solid.push(i, j); }
      if (n < minPx) continue;
      const cx = sx / n + 0.5, cy = sy / n + 0.5, hull = [];   // CENTRE OF MASS + THE OUTERMOST PIXEL IN 16 DIRECTIONS: WHAT IT STANDS ON
      for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8, ca = Math.cos(a), sa = Math.sin(a); let best = -Infinity, p = null; for (let i = 0; i < solid.length; i += 2) { const v = (solid[i] + 0.5 - cx) * ca + (solid[i + 1] + 0.5 - cy) * sa; if (v > best) { best = v; p = [solid[i] + 0.5 - cx, solid[i + 1] + 0.5 - cy]; } } hull.push(p); }
      out.push({ img: c, x: x0 + cx, y: y0 + cy, cx, cy, hull, r: Math.sqrt(n / Math.PI) });
    }
    return { pieces: out, hit: { x, y }, w: src.width, h: src.height };
  }
  class Burst {
    constructor(cut, { x, y, scale = 1, dir = 1, power = 1, life = [4, 6], frontChance = 0.3, random = Math.random } = {}) {
      this.scale = scale; this.p = cut.pieces.map(q => {
        const dx = q.x - cut.hit.x, dy = q.y - cut.hit.y, d = Math.hypot(dx, dy) || 1, near = 1 - clamp(d / Math.hypot(cut.w, cut.h), 0, 1);   // CLOSE TO THE BLOW = THROWN HARDER
        const v = (90 + 330 * near * near) * power * (0.7 + random() * 0.6);
        return { q, x: x + q.x * scale, y: y + q.y * scale, vx: dx / d * v * 0.6 + dir * (60 + 200 * near * random()) * power, vy: dy / d * v * 0.5 - (90 + 230 * random()) * power,
          rot: 0, spin: (random() - 0.5) * 14 * power, t: 0, life: life[0] + random() * (life[1] - life[0]), still: 0, rest: false, front: random() < frontChance };
      });
    }
    get done() { return !this.p.length; }
    foot(p) {   // LOWEST POINT OF A PIECE AS IT IS TURNED NOW: [SIDEWAYS, DOWN] FROM ITS CENTRE, WORLD PX
      const c = Math.cos(p.rot), s = Math.sin(p.rot); let bx = 0, by = -Infinity;
      for (const [hx, hy] of p.q.hull) { const y = hx * s + hy * c; if (y > by) { by = y; bx = hx * c - hy * s; } }
      return [bx * this.scale, by * this.scale];
    }
    step(dt, floorAt) {
      for (let i = this.p.length - 1; i >= 0; i--) {
        const p = this.p[i]; p.t += dt; if (p.t >= p.life) { this.p.splice(i, 1); continue; }
        if (p.rest) continue;
        const before = p.y + this.foot(p)[1], floor = floorAt(p.x, Math.min(before, p.y + 2));
        p.vy += GRAVITY * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.spin * dt;
        const [fx, fy] = this.foot(p); if (p.y + fy < floor) { p.still = 0; continue; }
        p.y = floor - fy;
        if (p.vy > 90) { p.vy *= -BOUNCE; p.vx *= 0.65; p.spin = p.spin * 0.5 + (p.vx * 0.02); }
        else p.vy = 0;
        p.vx *= Math.exp(-7 * dt); p.spin *= Math.exp(-6 * dt);
        p.spin -= clamp(fx / Math.max(2, p.q.r * this.scale), -1, 1) * 60 * dt;   // BALANCED ON A POINT: IT TIPS OVER ONTO A FLAT SIDE
        p.still = Math.abs(p.vx) < 14 && Math.abs(p.spin) < 1.6 ? p.still + dt : 0;
        if (p.still > 0.25 || p.t > 3) p.rest = true;
      }
    }
    draw(g, front) {
      for (const p of this.p) {
        if (front !== undefined && p.front !== front) continue;
        g.save(); g.globalAlpha *= clamp((p.life - p.t) / 0.8, 0, 1); g.translate(p.x, p.y); g.rotate(p.rot); g.scale(this.scale, this.scale); g.drawImage(p.q.img, -p.q.cx, -p.q.cy); g.restore();
      }
    }
  }
  root.Shatter = { cells, bake, Burst };
})(typeof window !== 'undefined' ? window : globalThis);
