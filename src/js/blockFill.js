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

  root.BlockFill = { fillRun, layBlocks, sheetRect, rng };
})(typeof window !== 'undefined' ? window : globalThis);
