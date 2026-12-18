'use strict';
// BLOCK FILL: COVERS A PLAIN SOLID / AIR TILE GRID WITH BIG STONE BLOCKS. NO DOM, NO CANVAS, SO IT CAN MOVE TO THE GAME REPO AS IS.
// COLLISION USES THE GRID. THE BLOCKS ARE ART ONLY, SO THEY NEVER HAVE TO MATCH THE GRID LINES.
// ALL LENGTHS HERE ARE IN HALF TILES: 2 = 1 TILE, 3 = 1.5 TILES, 4 = 2 TILES.
(function (root) {
  const LENGTHS = [4, 3, 2];   // LONG, MEDIUM, SMALL (SAME ORDER AS THE SHEET ROWS)

  function rng(seed) {   // mulberry32: SAME SEED = SAME ROOM EVERY TIME
    let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const mix = (seed, x, y) => (Math.imul(seed + 1, 0x9E3779B1) ^ Math.imul(x + 7, 374761393) ^ Math.imul(y + 13, 668265263)) >>> 0;

  // RANDOM BLOCK LENGTHS THAT ADD UP TO EXACTLY `tiles`. NEVER LEAVES A HALF-TILE GAP, BECAUSE NO BLOCK IS THAT SHORT.
  function fillRun(tiles, rand) {
    const out = []; let left = tiles * 2;
    while (left > 0) {
      const fits = LENGTHS.filter(s => left === s || left - s >= 2), s = fits[Math.floor(rand() * fits.length)];
      out.push(s); left -= s;
    }
    return out;
  }

  // solid(x, y) -> BOOL FOR CELLS INSIDE THE ROOM. RETURNS [{x, y, w, h, kind:'floor'|'wall', variant}], ALL IN HALF TILES.
  // ANY TOP SURFACE AT LEAST 3 TILES DEEP GETS TWO ROWS OF 1.5-TALL FLOOR BLOCKS (2 x 1.5 = 3). EVERYTHING ELSE GETS 1-TALL WALL BLOCKS.
  function layBlocks(cols, rows, solid, seed, variants = 4) {
    const at = (x, y) => x >= 0 && y >= 0 && x < cols && y < rows && solid(x, y);
    const below = (x, y) => y >= rows ? x >= 0 && x < cols : at(x, y);   // THE GROUND CARRIES ON UNDER THE ROOM
    const used = new Uint8Array(cols * rows), blocks = [], joints = new Map();   // joints: y -> SET OF x WHERE TWO BLOCKS MEET ALONG THAT ROW'S BOTTOM EDGE
    const lay = (x0, tiles, y, h, kind) => {
      const rand = rng(mix(seed, x0, y)), above = joints.get(y) || new Set(); let best = null, bestHits = Infinity;
      for (let k = 0; k < 12 && bestHits > 0; k++) {   // A FEW TRIES, KEEP THE ONE WHOSE JOINTS LINE UP LEAST WITH THE ROW ABOVE
        const run = fillRun(tiles, rand); let x = x0 * 2, hits = 0;
        for (let i = 0; i < run.length - 1; i++) { x += run[i]; if (above.has(x)) hits++; }
        if (hits < bestHits) { best = run; bestHits = hits; }
      }
      const mine = joints.get(y + h) || new Set(); joints.set(y + h, mine);
      let x = x0 * 2, last = -1;
      best.forEach((w, i) => {
        let v = Math.floor(rand() * variants); if (v === last && variants > 1) v = (v + 1) % variants; last = v;
        blocks.push({ x, y, w, h, kind, variant: v }); x += w; if (i < best.length - 1) mine.add(x);
      });
    };
    const top = (x, y) => at(x, y) && y > 0 && !at(x, y - 1) && below(x, y + 1) && below(x, y + 2);
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        if (used[y * cols + x] || !at(x, y)) continue;
        const floor = top(x, y); let n = 0;
        while (x + n < cols && at(x + n, y) && !used[y * cols + x + n] && top(x + n, y) === floor) {
          for (let d = 0; d < (floor ? 3 : 1) && y + d < rows; d++) used[(y + d) * cols + x + n] = 1;
          n++;
        }
        if (floor) { lay(x, n, y * 2, 3, 'floor'); lay(x, n, y * 2 + 3, 3, 'floor'); } else lay(x, n, y * 2, 2, 'wall');
        x += n - 1;
      }
    }
    return blocks;
  }

  // WHERE A BLOCK SITS ON THE SHEET, IN HALF TILES (THE SHEET IS 16 x 24): 4 VARIANTS ACROSS, ONE EVERY 2 TILES.
  // ROWS: FLOOR LONG / MEDIUM / SMALL, THEN WALL LONG / MEDIUM / SMALL. EACH BLOCK SITS ON THE BOTTOM OF ITS 2-TILE ROW.
  function sheetRect(b) {
    const row = LENGTHS.indexOf(b.w) + (b.kind === 'wall' ? 3 : 0);
    return { x: b.variant * 4, y: row * 4 + 4 - b.h, w: b.w, h: b.h };
  }

  /* ---------- FANCY ROOMS: LIGHT STONE -> TRIM -> DARK FILL ---------- */
  // WORKS ON A HALF-TILE GRID, OUTWARD FROM THE AIR: LIGHT STONE (1.5 TILES ON FLOORS + CEILINGS, 1 ON WALLS), A 1.5-TILE TRIM BAND, THEN DARK FILL.
  // FLOOR + TRIM = CEILING + TRIM = 3 WHOLE TILES, SO THE FILL ROWS ALWAYS LINE UP. WALL + TRIM = 2.5, AND THE 1.5-LONG FILL BLOCKS SOAK UP THE HALF.
  // STONE TOO THIN TO HOLD A TRIM BAND (SLABS, STEPS) IS ALL LIGHT STONE.
  const SKIN = { floor: 3, ceil: 3, wall: 2 }, BAND = 3, PAD = 14;   // PAD: HALF TILES WORKED OUT PAST THE ROOM, SO BLOCKS AND TRIM RUN OFF THE SCREEN INSTEAD OF STOPPING AT IT

  // ANY LENGTH IN HALF TILES. A LONE HALF (ONLY IN ODD LITTLE CORNERS) COMES BACK AS 1
  const runHalves = (n, rand) => n === 1 ? [1] : fillRun(n / 2, rand);

  // RETURNS [{sheet:'light'|'dark'|'trim', x, y, w, h, src:[x, y, w, h], turn}], ALL IN HALF TILES. src IS THE SPOT ON THAT SHEET: light = blocks.png (16 x 24), dark = fills.png (16 x 12), trim = trim.png (16 x 8).
  // turn: DRAW IT WITH x AND y SWAPPED (trim.png ONLY HAS ACROSS PIECES, SO THE UP-DOWN TRIM IS THE SAME ART ON ITS SIDE. SWAPPING KEEPS THE LIGHT COMING FROM THE TOP LEFT)
  function layRoom(cols, rows, solid, seed, variants = 4) {
    const W = cols * 2 + PAD * 2, H = rows * 2 + PAD * 2, clamp = (v, n) => v < 0 ? 0 : v >= n ? n - 1 : v;
    const grid = f => { const a = new Uint8Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) a[y * W + x] = f(x, y) ? 1 : 0; const g = (x, y) => a[clamp(y, H) * W + clamp(x, W)]; g.a = a; return g; };
    const near = (g, l, r, u, d) => {   // IS ANY CELL SET WITHIN l LEFT / r RIGHT / u UP / d DOWN
      const across = grid((x, y) => { for (let i = -l; i <= r; i++) if (g(x + i, y)) return true; return false; });
      return grid((x, y) => { for (let j = -u; j <= d; j++) if (across(x, y + j)) return true; return false; });
    };
    const air = grid((x, y) => !solid(clamp((x - PAD) >> 1, cols), clamp((y - PAD) >> 1, rows)));
    const skin = near(air, SKIN.wall, SKIN.wall, SKIN.floor, SKIN.ceil), outer = near(skin, BAND, BAND, BAND, BAND);
    const core = grid((x, y) => !outer(x, y)), banded = near(core, BAND, BAND, BAND, BAND), light = grid((x, y) => !air(x, y) && !banded(x, y));
    const out = [], add = (sheet, x, y, w, h, src, turn = false) => { x -= PAD; y -= PAD; if (x + w > 0 && y + h > 0 && x < cols * 2 && y < rows * 2) out.push({ sheet, x, y, w, h, src, turn }); };

    // STONE: TAKE EACH ROW'S RUN, SEE HOW FAR DOWN IT KEEPS THE SAME SHAPE, SPLIT THAT INTO COURSES, FILL EACH COURSE
    const stone = (g, sheet) => {
      const used = new Uint8Array(W * H), joints = new Map(), open = (x, y) => x >= 0 && y >= 0 && x < W && y < H && g(x, y) && !used[y * W + x];
      const isRun = (x0, x1, y) => { if (y >= H || open(x0 - 1, y) || open(x1, y)) return false; for (let x = x0; x < x1; x++) if (!open(x, y) || (y > 0 && air(x, y - 1))) return false; return true; };
      for (let y = 0; y < H; y++) for (let x0 = 0; x0 < W; x0++) {
        if (!open(x0, y)) continue;
        let x1 = x0, n = 1, top = false; while (open(x1, y)) { if (y > 0 && air(x1, y - 1)) top = true; x1++; }
        while (isRun(x0, x1, y + n)) n++;
        for (let yy = y; n > 0;) {
          const h = sheet === 'dark' || n < 3 ? Math.min(n, 2) : n === 4 ? 2 : (x1 - x0 > SKIN.wall || top || n % 2) ? 3 : 2;   // DARK COURSES ARE ALWAYS 1 TILE. LIGHT: 1.5 ON FLOORS + CEILINGS, SQUARES UP THE WALLS
          const rand = rng(mix(seed + (sheet === 'dark' ? 101 : 0), x0, yy)), above = joints.get(yy) || new Set(); let best = null, bestHits = Infinity;
          for (let k = 0; k < 16 && bestHits > 0; k++) { const run = runHalves(x1 - x0, rand); let x = x0, hits = 0; for (let i = 0; i < run.length - 1; i++) { x += run[i]; if (above.has(x)) hits++; } if (hits < bestHits) { best = run; bestHits = hits; } }
          const mine = joints.get(yy + h) || new Set(); joints.set(yy + h, mine);
          let x = x0, last = -1;
          for (const w of best) {
            let v = Math.floor(rand() * variants); if (v === last && variants > 1) v = (v + 1) % variants; last = v;
            const q = sheetRect({ kind: h === 3 ? 'floor' : 'wall', w: Math.max(2, w), h: h === 3 ? 3 : 2, variant: v }); if (sheet === 'dark') q.y -= 12;   // fills.png ONLY HAS THE THREE 1-TALL ROWS
            add(sheet, x, yy, w, h, [q.x, q.y, w, h]); x += w; if (x < x1) mine.add(x);
          }
          for (let j = yy; j < yy + h; j++) used.fill(1, j * W + x0, j * W + x1);
          yy += h; n -= h;
        }
      }
    };
    stone(light, 'light'); stone(core, 'dark');

    // TRIM: A CORNER PIECE AT EVERY TURN OF THE FILL'S OUTLINE, STRAIGHT PIECES BETWEEN
    const E = 0.05, inset = (x, y, w, h) => [x + E, y + E, w - E * 2, h - E * 2];   // SKIPS THE ROUNDED PIXEL AT EACH PIECE'S CORNERS, SO JOINS CLOSE UP
    const straight = (x, y, len, across) => {
      if (len <= 0) return; const rand = rng(mix(seed + 55, x, y)), n = Math.floor(len / BAND), gaps = len % BAND; let p = 0;
      const put = (w, src) => { across ? add('trim', x + p, y, w, BAND, src) : add('trim', x, y + p, BAND, w, src, true); p += w; };
      const gap = () => put(1, [5.25, 1 + E, 1, 3 - E * 2]);   // HALF TILE, CUT FROM THE MIDDLE OF PIECE 2
      if (gaps === 2) gap();
      for (let i = 0, last = -1; i < n; i++) { if (gaps === 1 && i === n >> 1) gap(); let v = Math.floor(rand() * variants); if (v === last) v = (v + 1) % variants; last = v; put(BAND, inset(v * 4, 1, 3, 3)); }
      if (gaps === 2 || (gaps === 1 && n === 0)) gap();
    };
    // CORNERS BY WHICH TWO SIDES THE BAND LEAVES THROUGH
    const turn = { 'up,right': 0, 'down,right': 1, 'down,left': 2, 'up,left': 3 };
    const corner = (x, y, dir) => add('trim', x, y, BAND, BAND, inset(turn[dir] * 4, 5, 3, 3));
    for (let y = 1; y < H; y++) for (let x = 1; x < W; x++) {
      const nw = core(x - 1, y - 1), ne = core(x, y - 1), sw = core(x - 1, y), se = core(x, y), n = nw + ne + sw + se; if (n !== 1 && n !== 3) continue;
      const is = n === 1 ? 1 : 0, at = nw === is ? 'nw' : ne === is ? 'ne' : sw === is ? 'sw' : 'se';   // THE ODD ONE OUT OF THE FOUR
      if (n === 1) corner(at[1] === 'w' ? x : x - BAND, at[0] === 'n' ? y : y - BAND, (at[0] === 'n' ? 'up' : 'down') + ',' + (at[1] === 'w' ? 'left' : 'right'));
      else corner(at[1] === 'w' ? x - BAND : x, at[0] === 'n' ? y - BAND : y, (at[0] === 'n' ? 'up' : 'down') + ',' + (at[1] === 'w' ? 'left' : 'right'));
    }
    const edges = (across) => {   // EVERY STRAIGHT STRETCH OF THE OUTLINE. AT AN INSIDE CORNER THE CORNER PIECE TAKES ITS FIRST 3
      const A = across ? W : H, B = across ? H : W, c = across ? core : (a, b) => core(b, a);
      for (let b = 1; b < B; b++) for (const side of [0, 1]) for (let a = 0; a < A; a++) {
        const on = i => i >= 0 && i < A && !!c(i, b) === !!side && !!c(i, b - 1) === !side; if (!on(a)) continue;
        let e = a; while (on(e)) e++;
        const a0 = a > 0 && c(a - 1, b) && c(a - 1, b - 1) ? a + BAND : a, e0 = e < A && c(e, b) && c(e, b - 1) ? e - BAND : e, o = side ? b - BAND : b;
        across ? straight(a0, o, e0 - a0, true) : straight(o, a0, e0 - a0, false); a = e;
      }
    };
    edges(true); edges(false);
    return out;
  }

  /* ---------- LONG PLATFORMS ---------- */
  // platforms.png IS 4 x 4 TILES. ROW 0 = THE FIXED 4-WIDE PLATFORM. ROW 2 = LEFT HALF: END, MIDDLE, MIDDLE, CENTER. ROW 3 = RIGHT HALF: CENTER, MIDDLE, MIDDLE, END.
  // LEFT TILES ONLY EVER GO LEFT OF THE CENTER AND RIGHT TILES RIGHT OF IT (THE SHADING DEPENDS ON IT).
  // RETURNS ONE [COLUMN, ROW] ON THE SHEET PER TILE, LEFT TO RIGHT. 2 AND 3 WIDE HAVE NO ROOM FOR THE CENTER, SO THEY ARE JUST THE ENDS (+ ONE MIDDLE).
  function layPlatform(w) {
    if (w < 4) return [[0, 2], ...Array(Math.max(0, w - 2)).fill([1, 2]), [3, 3]];
    const l = Math.ceil(w / 2) - 2, r = Math.floor(w / 2) - 2, mid = (n, first, row) => Array.from({ length: n }, (_, i) => [first(i), row]);
    return [[0, 2], ...mid(l, i => i === l - 1 && l > 1 ? 2 : 1, 2), [3, 2], [0, 3], ...mid(r, i => i === 0 ? 1 : 2, 3), [3, 3]];   // THE MIDDLE NEXT TO THE CENTER IS ITS DRAWN NEIGHBOUR, THE OTHER ONE REPEATS
  }

  // CAVE PLATFORMS (platforms_v2.png, 4 x 2 TILES, COUNTED 1-8 LIKE READING): 3 = LEFT END, 8 = RIGHT END, THE REST ARE MIDDLES THAT GO IN ANY ORDER.
  // RANDOM MIDDLES, NEVER THE SAME ONE TWICE IN A ROW. SAME RETURN AS layPlatform
  const CAVE = { left: 3, right: 8, middles: [1, 2, 4, 5, 6, 7] };
  function layCave(w, seed) {
    const rand = rng(mix(seed, w, 77)), n = [CAVE.left]; let last = 0;
    for (let i = 0; i < w - 2; i++) { const pool = CAVE.middles.filter(m => m !== last); last = pool[Math.floor(rand() * pool.length)]; n.push(last); }
    return [...n, CAVE.right].map(t => [(t - 1) % 4, (t - 1) >> 2]);
  }

  root.BlockFill = { fillRun, layBlocks, layRoom, layPlatform, layCave, sheetRect, rng };
})(typeof window !== 'undefined' ? window : globalThis);
