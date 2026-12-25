/* ONION STUDIO WIZARD - DATAMOSH
   THE GLITCH EFFECT ON ITS OWN, SO IT CAN BE COPIED INTO THE GAME REPO. NEEDS A CANVAS, NOTHING ELSE. USED BY GLITCH LAB.

   HOW IT WORKS: A VIDEO FILE STORES A FULL PICTURE NOW AND THEN, AND IN BETWEEN ONLY "MOVE THIS BLOCK OVER THERE". DATAMOSHING LOSES THE FULL
   PICTURE BUT KEEPS THE MOVES. HERE THE ROOM IS CUT INTO BLOCKS. A CLEAN BLOCK SHOWS THE ROOM. A MOSHED BLOCK COPIES THE PREVIOUS OUTPUT FROM A
   FEW PIXELS AWAY INSTEAD, SO OLD PIXELS GET DRAGGED AROUND UNTIL IT HEALS.

     const D = new Datamosh(960, 540, { block: 12 });
     D.stamp(x, y, radius, vx, vy);        // SMEAR A ROUND AREA (vx, vy = PX PER STEP). NOVA'S TRAIL AND THE PEN USE THIS
     D.breakRoom(x, y, { swirl, push });   // MOSH EVERYTHING AT ONCE. SWITCH THE SCENE RIGHT AFTER AND THE NEW ROOM BLEEDS THROUGH THE OLD ONE
     D.drip(amount, dt);                   // CONSTANT SLOW MELTING IN RANDOM SPOTS
     D.step(dt, sceneCanvas, { heal, patches, ghost, ghostImg });   // ONE STEP; THE RESULT IS D.out
   ALL POSITIONS ARE IN BUFFER PIXELS (THE SIZE GIVEN TO THE CONSTRUCTOR). COST = ONE OR TWO SMALL drawImage CALLS PER MOSHED BLOCK, NO PER-PIXEL JS. */
(function (root) {
  'use strict';
  const defaultCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  class Datamosh {
    constructor(w, h, { block = 12, makeCanvas = defaultCanvas, random = Math.random } = {}) {
      this.w = w; this.h = h; this.block = block; this.random = random;
      this.cols = Math.ceil(w / block); this.rows = Math.ceil(h / block); const n = this.cols * this.rows;
      this.m = new Float32Array(n); this.vx = new Float32Array(n); this.vy = new Float32Array(n); this.noise = new Float32Array(n);   // m = HOW MOSHED (0 = CLEAN)
      this.out = makeCanvas(w, h); this.next = makeCanvas(w, h); this.active = 0; this.reroll();
    }
    /* SMOOTH NOISE, 0-1: DECIDES WHICH BLOCKS HEAL FIRST, SO OLD PICTURE IS LEFT BEHIND IN CLUMPS INSTEAD OF TV STATIC */
    reroll() {
      const S = 5, gw = Math.ceil(this.cols / S) + 2, gh = Math.ceil(this.rows / S) + 2, g = Array.from({ length: gw * gh }, this.random);
      for (let j = 0; j < this.rows; j++) for (let i = 0; i < this.cols; i++) {
        const x = i / S, y = j / S, a = x | 0, b = y | 0, u = x - a, v = y - b, k = b * gw + a;
        const s = (g[k] * (1 - u) + g[k + 1] * u) * (1 - v) + (g[k + gw] * (1 - u) + g[k + gw + 1] * u) * v;
        this.noise[j * this.cols + i] = Math.max(0, Math.min(1, (s - 0.5) * 1.7 + 0.5 + (this.random() - 0.5) * 0.2));
      }
    }
    stamp(x, y, r, vx, vy, life = 1) {
      const B = this.block, i0 = Math.max(0, Math.floor((x - r) / B)), i1 = Math.min(this.cols - 1, Math.floor((x + r) / B)), j0 = Math.max(0, Math.floor((y - r) / B)), j1 = Math.min(this.rows - 1, Math.floor((y + r) / B));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        if (Math.hypot((i + 0.5) * B - x, (j + 0.5) * B - y) > r) continue;
        const k = j * this.cols + i; if (this.m[k] < life) this.m[k] = life; this.vx[k] = vx; this.vy[k] = vy;
      }
    }
    breakRoom(x, y, { swirl = 5, push = 3, stagger = 0.8 } = {}) {
      const B = this.block, far = Math.hypot(this.w, this.h); this.reroll();
      for (let j = 0, k = 0; j < this.rows; j++) for (let i = 0; i < this.cols; i++, k++) {
        const dx = (i + 0.5) * B - x, dy = (j + 0.5) * B - y, d = Math.hypot(dx, dy) || 1;
        this.m[k] = 1 + d / far * stagger;   // HEALS FROM THE BREAK POINT OUTWARDS
        this.vx[k] = -dy / d * swirl + dx / d * push; this.vy[k] = dx / d * swirl + dy / d * push;
      }
    }
    drip(amount, dt) {
      let n = amount * dt * 14; n = Math.floor(n) + (this.random() < n % 1 ? 1 : 0);
      while (n-- > 0) this.stamp(this.random() * this.w, this.random() * this.h, this.block * (1 + this.random() * 3), 0, 1 + this.random() * this.block * 0.4);
    }
    clear() { this.m.fill(0); }
    step(dt, scene, { heal = 1.8, patches = 0.6, ghost = 0.06, ghostImg = null } = {}) {
      const B = this.block, c = this.next.getContext('2d'), src = ghostImg || scene; let live = 0;
      c.globalAlpha = 1; c.imageSmoothingEnabled = false; c.drawImage(scene, 0, 0);
      for (let j = 0, k = 0; j < this.rows; j++) for (let i = 0; i < this.cols; i++, k++) {
        if (this.m[k] <= 0) continue;
        this.m[k] -= dt / heal; if (this.m[k] <= this.noise[k] * patches) { this.m[k] = 0; continue; }
        const x = i * B, y = j * B, bw = Math.min(B, this.w - x), bh = Math.min(B, this.h - y); live++;
        const sx = Math.max(0, Math.min(this.w - bw, x - Math.round(this.vx[k]))), sy = Math.max(0, Math.min(this.h - bh, y - Math.round(this.vy[k])));   // WHOLE PIXELS = CRUNCHY, NOT BLURRY
        c.drawImage(this.out, sx, sy, bw, bh, x, y, bw, bh);
        if (ghost > 0) { c.globalAlpha = ghost; c.drawImage(src, x, y, bw, bh, x, y, bw, bh); c.globalAlpha = 1; }
      }
      const o = this.out; this.out = this.next; this.next = o; this.active = live; return this.out;
    }
  }
  root.Datamosh = Datamosh;
  if (typeof module !== 'undefined' && module.exports) module.exports = Datamosh;
})(typeof globalThis !== 'undefined' ? globalThis : this);
