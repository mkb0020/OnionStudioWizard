# ONION STUDIO WIZARD

## Project Overview
  - **Type:**  Desktop App / Personal Game Dev Tool
  - **Status:** Planning 
  - **Description:** Tool for MK's personal use while developing a Metroidvania style game.  OSW is primarily focused on solving MK's challenges with character animations

 ## Goals
 **Primary Goal:** To use this tool to create a visually beautiful and interesting game

 **Secondary Goals:**
    - To improve drawing skills
    - To learn more about world building and character development for games

## Completed Work
  - Created individual, standalone tools
  - Discussed and planned migration / combination with Claude
  - Step 1: Tauri 2 shell with PrettyKit chrome, icon tool buttons in the title bar, draw tool + Rig Lab loaded, draw tool footer shown in the status bar
  - Step 2: library plumbing (Rust file commands, manifest.json, bridge between shell and tools, Library panel)
  - Step 4: Character Builder tool (tabletop-style landscape sheet, turnaround, physics, items, spells, to-do), saved as `characters/<name>/character.json`
  - Step 3: drawing tool EXPORT menu has SAVE TO LIBRARY, new PARTS menu adds library items as layers, and one button slices `sideView.png` (11 frames) into the library
  - Step 5: Rig Lab ART menu imports a character's parts from the library; pivots are saved as sidecars in each part's `meta.pivots`
  - Drawing tool: WRINKLE brush (W): drag along a fold; light ridge down the middle, shadow on both flanks, tapered ends, clipped to existing paint. Settings: POWER, LIGHT angle, LEAN (0 = symmetric), TAPER, STYLE (smooth / cel 3-tone / cel 5-tone), SHADOW and SHINE tints. One undo step per stroke. Tested in a headless browser (undo/redo exact, nothing outside the cloth changes); needs a first look in the real app with a pen
  - Drawing tool: TEXTURE tool (X) with four types: Stone (blotch + speckle), Blotch, Speckle, Crack. Soft canvas-anchored noise only touches existing paint; cracks are auto-generated from a rough drag (JAGGED, BRANCH, lit-lip LIGHT angle) with tapered ends. Tinted by DARK / LIGHT presets, NEW PATTERN re-rolls the noise. One undo step per stroke. Tested in a headless browser (undo/redo exact, nothing outside the paint changes); needs a first look in the real app with a pen
  - Step 9: Cape Lab tool (CAPE//BLOB verlet cloth + ghost-tail dissolve), settings save to `library/capes/<name>.json`
  - Step 10: Nova's own cape pins (Cape Lab BODY dropdown, pins and body colliders saved in `character.json`)
  - Step 11: PLAY reads a character's cape block (root shift from the pins, cape size, idle body circles); F3 compares with the old constants
  - Step 14: PLAY's cape tuning constants moved to `json_files/cape_config.json` (edit by hand, or swap versions with the CAPE import / export buttons in PLAY's header)
  - Step 15: per-pose cape pin layouts in PLAY (span + angle per pose: run, idle, cast, jump poses), from `cape_config.json` `pinPoses` or a sheet's `cape.play.pinPoses`
  - Step 19: PLAY head pats (C): the aetherling walks over and leans into Nova's hand; her arm (`pet.png`) is cut at the elbow and follows his head with two-bone IK
  - PLAY goblin (Nov 22): `critters/goblin.png` (6-frame idle, 300px cells) added as an idle-only critter in `CRITTER_KINDS` (no walk sheet = stays put; `footY: 265` puts his feet on the floor). Test level x 1000, map levels 7 cells right of spawn. Not pettable. Move him to a real enemy system once walk / attack sheets exist
  - Step 16: Shaft Lab tool (WORLD group): first test of the spiral-shaft inside wall, two looping layers (back `background00.png`, front `background01.png`) with a shared climb speed and separate sideways speeds, to see whether layered depth reads; then a cylinder column (`shaft.png`) down the middle, then a bulge slider on the front wall
  - Drawing tool: WAVE GUIDE tool (J) for hair / capes in the wind (the two-rails + alternating-ticks trick). Drag root to tip to place two rails; four round handles move the rail ends (rails can be angled or pinched), the square moves the whole guide. Ticks alternate top/bottom and the wave turns exactly at each tick. Goes on every frame automatically, sliding the ticks along so the last frame loops into the first (LOOPS = waves that pass in one loop, TO TIP / TO ROOT, OFFSET, TIMING by TIME (holds count) or FRAMES). EVEN or UNEVEN spacing (SPREAD = ticks bunch at root or tip, LEAN = lopsided swing, WOBBLE + NEW WOBBLE = hand-drawn irregularity). Dragging a handle on another frame makes a key there and frames in between slide between keys (e.g. hair base rising in a jump); DEL KEY, 1 KEY (same on all frames), FLIP, REDRAW, several guides at once (+ NEW). Own canvas, never exported; BAKE paints it into a new top layer on every frame (one undo). Saved in the .dtproj (`waveGuides`), all edits undoable. Tested in headless Chrome (math, looping, keys, undo/redo, save/reopen, bake); needs a first look in the real app with the pen
  - Drawing tool: BEND STRIP tool (Y): draw a flat horizontal strip (hair, fabric, scales, fur; root on the left) on its own layer, press USE THIS LAYER, and it gets laid along a curve without changing its width (texture bends with it). CURVE: HAND (drag root to tip, then drag 3-9 round handles, POINTS slider) or GUIDE (rides a wave guide's wave, so it moves with the guide on every frame). WIDTH, TAPER (thinner toward the tip), LENGTH FIT (stretch to the curve) / KEEP (drawn length), FLIP, ROOT RIGHT. Tight spots where the strip would fold are circled red, or KINKS: SMOOTH relaxes the curve there (root stays put, tip may swing). APPLY = new layer on this frame; ALL FRAMES = new top layer on every frame (one undo). Live preview on its own canvas; settings, hand curve and the strip (PNG data URL) saved in the .dtproj (`bend`), all undoable. Tested in headless Chrome (width held within 1 px round a half circle, no seams, taper, keep, fold detect + smooth, apply / all frames / undo, save + reopen); needs a first look in the real app with the pen
  - Drawing tool: POSE GUIDE tool (F) for one-shot moves (kicks, punches): a side-view stick figure on its own canvas whose bones turn but never stretch. Lengths come from the rig pivots (BODY: rig files by default, or a library character's side-view part sidecars, e.g. nova 9/9 pivots; standing pose lands exactly on the art pivots). SIZE scales the whole figure. Handles: square = hips (moves the figure), diamonds = wrist / ankle IK (drag the fist or foot to its spot, elbow / knee solve themselves; red X = out of reach), circles turn the bone that ends there (spine, chest, head, nose = head tilt, elbow, hand tip, knee, toe). Near limbs cyan, far limbs pink; GRAB BOTH / NEAR / FAR when they overlap. Spine and thighs are measured against the world, everything else against its parent. Dragging on a frame without a key makes one; in-betweens blend bone angles (shortest way round, so keep keys under ~180 degrees apart per bone), EASE (EVEN / IN / OUT / BOTH) per key shapes the frames after it. PIN FOOT NEAR / FAR per key: moving the hips bends that leg instead of sliding the foot, and a foot pinned on both keys stays planted on every frame between. Near-straight limbs bend the natural way under IK (knee toward the face, elbow away). TURN = deliberate foreshortening of the selected bone (0-70%, dashed full-length ghost). FLIP BEND (selected arm / leg), FACE (mirror every key), DEL KEY, 1 KEY, STAND, COPY / PASTE pose, BAKE (new top layer per frame). Saved in the .dtproj (`pose`), all edits undoable; plays along with frame playback. Test hook `window.__pose`. Tested in headless Chrome (lengths exact to 1e-13 px over 300 random blends, IK, pinned foot 0 px drift across in-betweens, mirror, undo/redo, autosave restore, bake, library body); needs a first look in the real app with the pen
  - Drawing tool: SQUASH & STRETCH tool (S) for the selected layer. On canvas: an arrow from a square ANCHOR to a round handle; drag the round handle past the yellow 100% tick to stretch, inside it to squash (-60%..+150%), and its direction turns the arrow (snaps to 45 degrees). VOLUME 100% = area kept exactly (width makes up for length; 0% = only length changes). ANCHOR: BASE (end of the art opposite the arrow, found per frame, so feet stay planted when the arrow points up), CENTER (per frame), CUSTOM (drag the square; same spot on all frames). UP / SIDE / FLIP set the arrow. MODE ONCE (THIS FRAME or ALL FRAMES = the layer's namesakes in every frame) or ANIMATE (amount keys per frame, linear blend between keys, hold before first / after last; key 0% to return to normal). Preview goes through a new `Engine.setLayerView` hook (canvas view + onion skin only), so pixels change only on APPLY (one undo step, restores settings too); export, thumbs, fill and save never see the preview. After APPLY the amount / keys reset; REUSE brings them back to do another layer (e.g. the cape) the same way. Settings undoable and saved in the .dtproj (`squash`). Test hook `window.__sq`. Tested in headless Chrome (area ratio 1.000, bottom edge kept, preview never touches pixels, apply / undo, ANIMATE keys per frame, reuse, autosave restore); needs a first look in the real app with the pen
  - Drawing tool: built-in color picker (square + hue + hex) replaces the native color dialog for ink and paper; new eyedropper tool in the toolbar (Q) that samples the visible canvas. Tested in a headless browser; needs a first look in the real app
  - Drawing tool: ALIGN row (L / R / T / B) under CENTER in the layer transform panel: pushes the selected layer until its outermost non-transparent pixel on that side touches that edge of the frame (other axis untouched). Respects THIS FRAME / ALL FRAMES (each frame measured on its own), whole pixels only, one undo step. Tested in headless Chrome (each edge exact, repeat = no-op, undo); needs a first look in the real app
  - Drawing tool: CLONE TO ALL FRAMES button at the bottom of the LAYER menu: copies the active layer (pixels + visible / opacity / onion / clip) into every other frame. Matched by name like ALL FRAMES: frames with a same-named layer get it replaced (locked ones skipped), frames without one get a copy at the same stack position. One undo step. Tested in headless Chrome (add + replace, settings copied, undo / redo exact); needs a first look in the real app

  - Character Builder: 360 SHEET turnaround. If assets/images/<character>/mannequins/360.png exists (eight square frames in a row, in view order left, left-front, front, right-front, right, right-back, back, left-back), it replaces the library views as the turnaround and auto-spins on open. It turns on a continuous phase drawn on a canvas, cross-fading neighbouring frames ('lighter' compositing = exact mix); BLEND slider (saved in character.json view.blend, default 0.6): 0 = hard cut, max = always mid-fade. Arrows / pips / Space / drag all glide between views. Mirror + Skip empty are hidden in sheet mode; characters without a sheet use the saved library views as before. Nova's sheet is 8000x1000.
  - Drawing tool: TILE MODE (grid button in the tools panel, under the ruler). Splits the canvas into an even 2x2 / 4x4 (default, 250 px cells) / 5x5 / 8x8 grid, and pressing with a drawing tool or Move selects the cell under the pen; that edit stays inside the cell as if it were its own layer, with no extra layers or canvases (memory unchanged). How: PixelEdit clips the layer to the cell while the edit is open (live cut at the edge), and on commit anything outside the cell is copied back from the "before" snapshot it already keeps (catches putImageData tools: auto-tidy, wrinkle, texture). Fill treats the cell edge as a wall, blur only blurs the cell's own pixels, auto-tidy never fuses with ink in the next cell. Move, FLIP / ROTATE / SCALE (round the cell's own center), CENTER / ALIGN and BRIGHT in the layer menu act on the selected cell (ALL FRAMES still works). TILES panel: grid size, CLEAR / COPY / PASTE cell (paste works across frames, one undo), DIM OTHERS. Grid + highlight are a DOM overlay, never exported; settings saved in the .dtproj (`tile`) and remembered between sessions. Undo patches are cell-sized. Test hook `window.__tile`. Tested in headless Chrome (stroke / tidy / fill / move / flip / clear / paste / blur / shapes / wrinkle / texture never change pixels outside the cell, undo exact, 8x8 grid, tile off = free again); needs a first look in the real app with the pen

  - PLAY backdrop: three layers of repeating `background_column.png` arcades between `background.png` and `parallax_column.png` (far = small, hazy, slow; near = big, dark, faster; B toggles), plus the `background_bottom.png` floor strip pinned to the bottom of the screen. Tuning lives in `ARCADE` / `BG_BOTTOM` at the top of play.html. Tested in headless Chrome; needs a first look in the real app
  - PLAY perf fix (Nov 15): the arcades were shrinking 640x900 tiles to screen size with 'high' smoothing every frame (plus ~60 brick strips), about 2/3 of the frame. Each layer is now baked once per window size at its final device-px size (brick stack included) and copied 1:1 each frame: headless frame 82 ms -> 30 ms, same pixels. Images also `decode()` at load so the first run / jump doesn't hitch. Dark-blue tint after a few seconds was NOT reproduced headless: check in the real app; if it's still there, press L (lighting overlay) and B (arcades) to see which one it follows

  - Exports through the app: the drawing tool's EXPORT (sheet, timing JSON, zip, frame) is written straight to disk by Rust (`export_write`, `src-tauri/src/exports.rs`) instead of as browser downloads, so WebView2's "download multiple files?" prompt can't block it. Default folder `OneDrive\\OnionStudioWizardExports` when it exists (falls back to `Downloads\\Onion Studio Wizard`, also if a OneDrive write fails); FOLDER… (native picker via tauri-plugin-dialog), OPEN, DEFAULT in the export menu. Same name = overwrite (the timing JSON names its sheet). Tools reach it with `OSWClient.exports.*`; a plain browser falls back to downloads. Rust unit-tested + `cargo check`, JS tested in headless Chrome with a mocked invoke; needs a first look in the real app (`npm run dev` will fetch the new dialog plugin crate)

  - Memory / crash fix (Nov 23): the drawing tool's "app blinks, layers go blank, save + reopen brings them back" bug was the shared Intel graphics resetting and wiping GPU-backed layer canvases (save brought them back because it reuses each untouched layer's last encoded PNG). Layer canvases now use `willReadFrequently` (pixels in RAM, not graphics memory); if a canvas is ever reset anyway, `Layer.onRestored` repaints it from its last saved / autosaved / opened PNG (opening a project now seeds that cache) and flashes a message; undo cap 400 MB -> 150 MB. Shell: pink dot under any tool group still open in the background, and a FREE MEMORY (broom) button in the title bar that closes every hidden tool (click twice). Test hook `window.__recover`. Tested in headless Chrome (layer reads back as RAM-backed, wiped layer restored exactly); needs a first long session in the real app. If strokes ever feel laggier, say so (fallback: make the view canvas RAM-backed too)

  - Full-canvas pop-out window (Nov 23): in the desktop app the drawing tool's POP button now opens the full-canvas view as its own OS window (src/tools/canvasPop.html, opened by src/js/canvasPopWindow.js through the bridge request window.canvasPop.open/close) so it can be dragged onto another screen. Frames go tool -> window over BroadcastChannel 'osw-canvas-pop', scaled to the window's size, max ~25/s. Neon title bar (drag), pin = always on top, remembers position/size (localStorage osw.canvasPop.geom, ignored if that screen is gone). Closing the main window quits the app (lib.rs on_window_event). Plain browser: falls back to the old in-app panel. Capabilities: canvas-pop window + create-webview-window, show, unminimize, center, set-position, set-size, set-always-on-top, close. Browser-tested; not yet built/run in Tauri

  - PLAY audio (Nov 24): new `src/js/audio.js` (`OSWAudio`, Web Audio, no DOM, reusable in the game repo): one context, music + sfx buses, gapless music loop from a decoded buffer, fade in / out, pause keeps its place, SFX registry with random takes (never the same twice in a row), pitch wobble, per-sound cooldown and voice cap, placeholder synth blips. PLAY loops `assets/audio/SpectralFrequency.ogg` from the first key / click; header has MUSIC button + volume, SFX volume, BLIPS (saved in localStorage `playAudio_v1`); M = music, P = blips; HUD 'audio:' line shows music time, how many sounds have files and any MISSING paths. Audio freezes when the Wizard hides PLAY's iframe and carries on when you come back. Hooks wired (all `src: null` until sounds exist, table `SFX` at the top of the AUDIO block): jump, wallJump, doubleJump, land (volume by impact), footstep (run contact poses), wallGrab, dash, spell, kick, airKick, respawn. Drop files in `src/assets/audio/sfx/` (README there). Tested in headless Chrome (music decodes + loops, hooks fire, a test file plays, blips, toggle keeps position, hidden iframe suspends / resumes); needs a first listen in the real app

  - PLAY cat spell (Nov 24): E fires `vfx/cat_spell.png` (10 frames of 300 px: spiral in small, full size, chomp, fade) as a flying head that spirals onto its flight line, slows for the chomp (flash ring + spark fan + small shake) and fades. Behind it a vector spectral trail in cool blue-violet: 5 jagged ribbon strands along its path (dark ink layer + 3 additive glow layers, white-hot core on the main strand) that fan out and wave as they age, plus shed ink / glow needles, thin white 'slash' beams and sparks. Lights the scene (`#667eea`). No cast sheet yet: on the ground Nova holds idle for 0.3 s, in the air she just fires. All tuning in `CAT_SPELL` (timing holds, speed, spiral, strands, colours); SFX rows `catSpell` / `catChomp`. Spawns above Nova's head and arcs down (`CAT_SPELL.arc`: start / end height, dist, a small rise at the start), the head noses down along the curve and the trail + shards follow the slope. Test hooks `window.__play.castCat / catSpells / catFx`. Tested in headless Chrome (facing both ways, ground + air, trail clears); needs a first look in the real app

  - PLAY double slash combo (Nov 26): F plays `nova/sprites/doubleSlash.png` (first grid sheet: 4 x 5 of 400 px frames, `cols: 4` in `PLAYER_SHEETS`; `cellRect()` / `sheetGrid()` now find any frame in a row or a grid, used by the player, ghost and silhouette draws). One press = slash 1 (frames 1-8) + frame 9 back to idle; a second press while the combo window is open (`comboWindow`, frames 5-9; earlier presses are ignored, so mashing doesn't count) flows frame 9 into slash 2 (10-20). Ground only. All tuning in `DOUBLE_SLASH`: a `frames` table with one row per sheet frame (`fps` per frame, `lift` = visual-only raise in art px for the airborne wind-up 10-14, `step` forward slide, `spin` alpha + `hand` pivot for `misc/swordSpin.png` spinning behind her on 10-14, `tip` + `flash` + `sparks` for the vector impact flash covering the clipped sword tip on 5-7, `hit` shake / hit-stop / mote burst on 5 and the 15 slam). Cape is baked into the art (verlet + cloak skipped). SFX rows `slash` / `slashCombo` / `slashHit`. HUD line shows the frame and WINDOW OPEN / COMBO. Test hooks `window.__play.DOUBLE_SLASH / slash / pressSlash`. Tested in headless Chrome (single, timed combo, early double-tap ignored, both facings, respawn mid-slash, dash / air kick still fine); needs a first look in the real app

  - Drawing tool: JOINT tool (Z, Nov 26): links 2-3 layers OF ONE FRAME at joints right on the canvas (thigh + calf at the knee, + foot at the ankle), then you go back to drawing. Links live on the frame (`frame.links`: layer objects, joint points, two end points, pinned end), so same-named layers in other frames are never linked; DUPLICATE FRAME copies them onto the copies; saved in project.json as `joints` (frame index + layer indices). Tap where the selected layer meets another to link; + LINK then a tap adds a third at an end piece (that tap always links, even on a handle). Round end handle = turn that end piece around its joint; diamond (3 layers) = turn the middle piece, carrying the rest; pink joint dot = move the joint only (no pixels); drag the art = move the whole chain; EDIT POINTS = end handles move the point only. PIN FIRST / LAST locks an end (yellow pin): dragging the other end bends the chain with 2-bone IK (bone lengths kept, keeps its bend side; with 3 layers the last piece rides along at the ankle). Preview through `Engine.setLayerView` (combined with squash's), baked on release in one undo step from a cached untouched copy (`jtSrc`, keyed by `Layer.ver`), so repeated turns don't soften the art. Test hook `window.__jt`. Tested in headless Chrome (link 2 / 3, turn, move, pinned bend, joint-dot move, undo, save/load round trip, duplicate frame, other frames untouched, unlink); needs a first look with the tablet. Known: the Move / transform tools don't drag the joint points along (fix the dots by hand), and the diamond sits on the middle of the middle piece, so grab that piece off-centre to move the chain

  - PLAY platforms on columns (Nov 27): the test level's one-way platforms are now stone slabs held up by columns, both from the Tile Lab brick sheet (`map/tileTest.png`): slab = one row of light bricks (0 left end, 1/2 random middles, 3 right end) = the one-way collision; columns are art only, built down to the first surface below (ground or a lower slab) from capital + stacked middles + base (`OSWTiles.propRows`), drawn behind all slabs. Styles in `PLATFORM.columns`: fluted (sheet col 6, default), ringed (5), slim (7), broken (4). `PLATS` entries are `{ x, w, h, style?, cols? }` all in tiles (x from the level's left edge, h = slab top above the ground); auto columns = 1 under the middle (w 1-3), 2 in from the ends (w 4-6), 3 (w 7+). See the game-scale note below for tile size and reach. Replaced the rough `platforms.png` draft (file left in assets)

  - PLAY game scale (Nov 27): `TILE = 40` world px (= screen px at 1920x1080, 48 x 27 tiles); one stone brick = 1 tile (slabs, columns, `MAP.cell` for Tile Lab maps). Ground = one row of big bricks 2 tiles (80 px) tall: the Tile Lab bricks at 2x (`GROUND_ART.style 'bricks'`, tiles 1/2); `'image'` tiles a PNG instead (old `ground.png` is 381 wide, so a redraw would want a width that's a multiple of 80). Test level laid out in tiles: x from the left edge, heights up from the ground line (`GROUND_Y` stays 460 so the backdrop doesn't move). Walls (`WALLS`, column.png) are 1 tile wide, x/h in tiles. Hitbox `HIT_H` 148 (was the Kaplay 65), `HIT_W` 35: fits 4-tile-tall gaps. Physics unchanged (already world px): single jump ~268 px = ~6.7 tiles, so h 6 is the highest slab reachable from the ground in one jump. Nova renders at `SCALE` 0.5 per the pipeline; the current sheets put her at ~148 px (idle art ~296 px of the 400 frame) instead of 160, so new art drawn ~800 px tall on the 1000 canvas (320 of 400) lands on exactly 4 tiles. Old Tile Lab maps made for 64 px cells may now have gaps under 4 tiles that she can't fit through. Also fixed: the Nov 27 platform commit had commented out the `column.png` load, so the climbable walls weren't drawing

  - Drawing tool: SWAY tool (toolbar only, every letter key is taken; Nov 27): organic fur / shag / loose-cloth motion on every frame with no strips, made for Mloom's shag. The fur must be on its own layer: USE THIS LAYER picks it, matched by NAME on every frame. ROOTS: BODY = wherever the fur meets the body layer (picked by name, found again on every frame so roots follow the body; DEPTH lets fur over the body's edge give too) or LINE = a root line dragged on the canvas, moved on other frames by the fur layer's centre. Each pixel gets a flex from its signed distance to the roots (0 at the root, 1 at REACH, STIFF = curve). It moves ACROSS its own strand (direction = away from the roots, so hanging shag swings sideways and trailing tendrils wave up/down) by 3 travelling sine waves per axis with whole-number cycles per LOOP (seamless loops; SPEED, RIPPLE size, NEW RANDOM seed), plus STRETCH along the strand; the projection is sign-free and the field is smoothed so strands don't tear. FOLLOW / BOUNCE = a damped spring pushed by the reference layer's frame-to-frame motion (body layer in BODY mode, fur in LINE mode), run round the loop a few times so it settles. Field worked out on a 4 px grid, premultiplied bilinear warp, ~50 ms a frame, cached per frame. Preview via `Engine.setLayerView` (chained: joint drag, then sway, then squash) on the fur layer, or on its "<name> sway" layer once applied; SHOW FLEX = pink overlay. APPLY ALL FRAMES writes "<name> sway" above the fur on every frame (made or replaced, one undo) and hides the fur. Saved in project.json as `sway`. Test hook `window.__sw`. Tested in headless Chrome on Mloom (12-frame bob, body/fur split, LINE mode, apply / undo / redo, save-load round trip)

  - PLAY hide UI (Nov 30): H or the eye button in the top-right corner hides the header bar (map / character / cape / audio) and the HUD debug text for a clean view of the game. The button stays, faded, so the pen can always bring the UI back; errors still show; works while paused; remembered in localStorage `playUiHidden_v1`. Tested in headless Chrome (key, button, survives reload); needs a first look in the real app

  - PLAY platform columns, new sheet (Dec 1): `map/platformColumn.png` re-laid out (still 4 x 4 of 100 px): top-left 2 x 2 = slab tiles ([0,1] = left corner, mirrored for the right; the other three = random middles), top-right = two 2-wide glyph shaft pieces, bottom-left = full base, bottom-right = full cap (neither is mirrored any more). Columns are now 2 tiles wide, so `minW` is 2. Shaft pieces stack per column from `PLATFORM_COLS.shaft`: `pieces` (a, b, plus `plain` = a glyph-free slice stretched to a tile), `pattern` 'random' (by `weights`, never the same glyph twice in a row) or a repeating list like ['a', 'plain', 'b', 'plain']; a platform can set its own with `shaft: [...]` in `PLATS`. New glyphs = add a piece + a weight. Tested in headless Chrome; needs a first look in the real app

  - PLAY Mloom (Dec 1): `critters/mloom_idle.png` (6-frame idle, 500 px cells, feet on the cell bottom) added as an idle-only critter `mloom` in `CRITTER_KINDS` (scale 1, anchorX 260). Test level x 1500, map levels 11 cells right of spawn. Not pettable. When the walk sheet exists: add `walk: { src, frames, fps }` and measure `stepPx` so his feet don't skate. Tested in headless Chrome; needs a first look in the real app

  - PLAY Mloom walk (Dec 1): `critters/mloom_walk_cycle.png` (8 frames of 500 px from Critter Rig, tail + tendrils added with Sway / Wave Guide) is Mloom's `walk` in `CRITTER_KINDS` (fps 6 ~ the rig's 1.4 s cycle; stepPx 12 = rig stride / duty / frames at 500 px). His art sits ~37 px further left in the walk cells than the idle cells, so the walk has its own `anchorX: 223` (idle stays 260) and he doesn't hop when he starts walking. Tested headless: he wanders, flips, feet on the floor, no console errors

  - Critter Rig (Dec 1): new RIG tool `src/tools/critterRig.html` (RIG menu -> Critter) for four-legged walk cycles, first critter Mloom. Loads `critters/mloom_mannequin.png` (12 frames of 1000: 0 full mannequin = ghost, 1 head, 2 body, 3-7 front leg = blade, upper arm, forearm, pastern, paw, 8-11 back leg = thigh, shin, metatarsus, paw, each drawn in place). Config + defaults in `json_files/critters/mloom_rig.json` (frames map, `groundY`, pivots, gait, export); a built-in copy (`CFG_FALLBACK`) is used over file://. How it moves: each paw has a target planted on the floor that slides back at walking speed for `duty` of the cycle, then lifts and arcs forward; legs are solved back up from the paw so planted paws never skate and the art never stretches. Back leg: thigh and metatarsus are tied (dog "reciprocal apparatus", they stay about parallel), so thigh + metatarsus act as one virtual bone and it is a plain 2-bone IK with the shin; HOCK FOLD opens the tie in the swing. Front leg: the shoulder blade swings round its top toward the wrist (BLADE SWING), pastern at a chosen angle (PASTERN LEAN while planted, WRIST FOLD in the swing), then 2-bone IK shoulder joint -> elbow -> wrist. Fold / curl peak early in the swing and are flat again at 80% so the paw lands flat. Lateral walk like the dog reference: near back, near front (+FRONT AFTER BACK, .25), far back (+.5), far front. Far legs = copies of the near legs drawn behind the body, tinted (DARKEN + colour) and shifted (x / y). Draw order: far legs, body, near legs (paw up to thigh / blade), head (found by comparing stack orders against frame 0). Body bob twice a cycle, rock, head bob / nod / lag. PIVOTS button = rest pose over the ghost with draggable joints (+ x / y boxes); FLOOR marks move at walking speed. Sliders + pivots saved in localStorage `critterRig_mloom_v1` (dropped if the JSON defaults change), CONFIG buttons write / read `mloom_rig.json`. EXPORT SHEET: one row of cells (default 12 frames of 500 px = the Mloom idle's cell), floor on the cell bottom, + `mloom_walk.json` with fps, `stepPx` (art px a planted paw slides per frame at that cell size), `anchorX` and a ready `walk:` line for PLAY's `CRITTER_KINDS.mloom`; goes through `OSWClient.exports` in the app, downloads in a browser. Test hook `window.__critter`. Tested in headless Chrome: rest pose reproduced exactly (0.000 px), planted paws 0 px off the floor and exactly walking speed, every leg reachable at the defaults, export 6000x500, opens inside the shell. Not done: tail and tendrils (left off the sheet for now; the draw tool's SWAY tool can animate the shag on the exported frames), run / trot gaits. Note: the paws on the sheet touch the bottom edge of the frame, so their undersides look sliced flat when lifted; leave a little room under the paws if they are redrawn.

  - Critter Rig frame export (Dec 1): EXPORT SHEET section has a second button, **⬇ Export frames (.zip)**: writes `<name>_frames.zip` with each frame as its own transparent cell-sized PNG (`<name>_000.png`, `_001`…; frame i = phase i/n, same size and floor line as the matching sheet cell, so they stack as layers for painting over) + `<name>.json` (same meta as the sheet's, plus a `files` list). Uses the same Frames / Cell / Name / Far legs settings, goes through `OSWClient.exports` in the app (one zip because the export folder takes flat file names), downloads in a browser. Zip writer is a copy of Rig Lab's `zipStore`. Tested headless: 12 frames of 500, each matches its sheet cell (only alpha 1-4 rounding noise), zip opens clean, no console errors

 ## Todo Items

  - [x] Scaffold the Tauri 2 shell in OnionStudioWizard (static frontend, no bundler), with the rail, the PrettyKit chrome, and the draw tool and Rig Lab loaded as-is.
 - [x] Library plumbing: the project folder setting, manifest.json, and save/list/load messages between the shell and tools. (JS side + Rust unit-tested; Tauri commands still need a first `npm run dev` check on the Dell)
 - [x] Drawing tool: export to library plus the parts menu. (tested in a headless browser against the in-memory library; needs a first look in the real app)
 - [x] Character Builder with the turnaround. (tested in a headless browser; needs a first look in the real app)
 - [x] Part import into Rig Lab, with pivot sidecars. (tested in a headless browser against the real library files in memory; needs a first look in the real app)
 - [x] PLAY first pass: plain-JS Canvas 2D port of the Kaplay playground (core loop, movement, sprites, physics from character.json). (tested in a headless browser; needs a first look in the real app)
 - [x] Tile Lab (TILE//LAB) as a Wizard tool, first pass. (tested in a headless browser; needs a first look in the real app)
 - [x] Maps drive PLAY: save a Tile Lab map to the library, pick it in PLAY (Step 8).
 - [x] Cape Lab as a Wizard tool, first pass (Step 9). (tested in a headless browser; needs a first look in the real app)
- [x] Shaft Lab first pass: two looping wall layers with parallax (Step 16). (tested in headless Chrome; needs a first look in the real app)
- [x] Shaft Lab column: `shaft.png` wrapped round a cylinder through the middle (strip-slice curve, spin, edge shading). Tested in headless Chrome; needs a first look in the real app.
- [x] Shaft Lab front wall bulge slider (segment warp, `warpU`). Tested in headless Chrome; needs a first look in the real app.
- [x] Shaft Lab spiral band: `stairs.png` (walkway + rim strips) wrapped as a helix round the column, linked to the climb. Tested in headless Chrome; needs a first look in the real app.
- [ ] Shaft Lab next: tune the band art and sliders, check speed in the real app, then bring in Nova (player, collision path along the helix, `shaftSim.js`).
- [ ] Pose guide next (after a first try with the pen): joint trails (dotted arc + frame ticks for a chosen joint), library parts riding on the bones, length check on painted limbs, hitbox export for PLAY. Decide whether Static Rig is still needed.
- [x] PLAY head pats (C) with the aetherling: IK arm from `pet.png` (Step 19). Tested in headless Chrome; needs a first look in the real app.
- [ ] Remaining tools (Static Rig, Spells), then PLAY's polish (see Step 6).



  ## Folder Structure


```
/OnionStudioWizard
  - library/
    - accessories/
      - nova_side_bag.png
    - characters/
      - nova/
        - views/
          - right.png
        - character.json
    - parts/
      - nova_side_calf.png
      - nova_side_chest.png
      - nova_side_far_hand.png
      - nova_side_head.png
      - nova_side_lower_arm.png
      - nova_side_near_hand.png
      - nova_side_pelvis.png
      - nova_side_shoe.png
      - nova_side_thigh.png
      - nova_side_upper_arm.png
    - manifest.json
  - src/
    - assets/
      - colorPalette/
        - colors.css
        - colors.json
      - css/
        - rigStyles.css
      - fonts/
        - LICENSE-Orbitron.txt
        - LICENSE-ShareTechMono.txt
        - Orbitron-Bold.ttf
        - Orbitron-Regular.ttf
        - PTSansNarrow-Regular.ttf
        - ScienceGothic.ttf
        - orbitron-latin-400-normal.woff2
        - orbitron-latin-500-normal.woff2
        - orbitron-latin-600-normal.woff2
        - orbitron-latin-700-normal.woff2
        - share-tech-mono-latin-400-normal.woff2
      - images/
        - map/
          - basic_tileset.png
          - column.png
          - crystal1.png
          - crystal2.png
          - crystal3.png
          - flame.png
          - flameOrange.png
          - pillars.png
          - tiles.png
          - tiles2.png
          - tileset_test.png
          - torch.png
        - misc/
          - blob.png
          - catWizard.png
          - icon.png
          - orb.png
          - symbol.png
          - weapon1.png
          - weapon2.png
        - nova/
          - mannequins/
            - accessories.png
            - bag.png
            - sideView.png
          - sprites/
            - airKick.png
            - attack.png
            - cloakBottom.png
            - cloakTop.png
            - idle.png
            - jump.png
            - kick.png
            - run.png
            - spellCast.png
            - wall_slide.png
          - Nova.png
          - Nova2.png
        - vfx/
          - beam.png
          - puff.png
          - spawn.png
          - spell.png
          - swoosh.png
          - vfx00.png
    - css/
      - fonts.css
      - prettyKit.css
      - shell.css
    - js/
      - library/
        - library.js
        - storage.js
      - prettyKit/
        - window.js
      - bridge.js
      - libraryPanel.js
      - oswClient.js
      - package.json
      - shell.js
      - statusMirror.js
      - tools.js
    - json_files/
      - bone_lengths.json
      - cape_config.json
      - gait_angles.json
      - rig_config.json
    - tools/
      - animatedRig.html
      - characterBuilder.html
      - drawingTool.html
      - capeLab.html
    - index.html
  - src-tauri/
    - capabilities/
      - default.json
    - gen/
      - schemas/
        - acl-manifests.json
        - capabilities.json
        - desktop-schema.json
        - windows-schema.json
    - icons/
      - 128x128.png
      - 128x128@2x.png
      - 32x32.png
      - icon.ico
      - icon.png
    - src/
      - lib.rs
      - library.rs
      - main.rs
    - Cargo.lock
    - Cargo.toml
    - build.rs
    - tauri.conf.json
  - tests/
    - library.test.mjs
  - BRIEFME.md
  - README.md
  - package-lock.json
  - package.json
```


 ## Notes

### Where things live
- **New app repo:** `mkb0020/OnionStudioWizard` (empty when this brief was written).
- **Source tools / R&D sandbox:** `mkb0020/kinematics` (public; local path `C:\Users\mkb00\PROJECTS\GitRepos\kinematics`). It has its own `CLAUDE.md` with per-tool detail. Trust the code over that doc where they disagree.
- **Tools being combined** (each is a standalone single-file HTML with inline CSS + JS, no build step):
  - `drawingTool.html` ("OSP - DRAW", ~3.6k lines): onion-skin drawing tool. Layers, frames, `.dtproj` project format (a zip containing `project.json`), saves through the File System Access API, localStorage keys prefixed `dt*`. Most actively developed.
  - `animatedRig.html` ("Rig Lab" / RIG//LAB): side-view run/walk rig with body-part art over a skeleton, editable pivots, config in `json_files/*.json`. Active.
  - `staticRig.html` ("ANIMATION RIG"): older posable rig. Has stale asset paths (`images/rig/...`). **Lowest priority.**
  - `capeLab.html` ("CAPE LAB // NOVA2", was BLOB until Step 13): cape/cloak physics experiments.
  - `vectors.html` ("Vector Spell Lab"): procedural spell VFX. `shadowBlur`, radial gradients and additive draws are the perf hot spots.
  - `tilemapTest.html` ("TILE//LAB"): tileset auto-tiling tester.
  - `index.html` ("Sprite Test Playground", Kaplay): becomes **PLAY** (see decisions).
- **Shell chrome:** `kinematics/prettyKit/window.js` + `window.css`, a Tauri 2 window framework. Needs `withGlobalTauri: true` in `tauri.conf.json` and commands registered in `lib.rs`.

### Decisions made
- **Stack:** Tauri 2 + vanilla JS, static frontend, no bundler, no React.
- **Existing tools load in iframes inside the shell**, unchanged at first. This avoids global-scope collisions (the tools use lots of top-level `const`/`let` and full-viewport CSS) and hidden iframes pause their animation loops. Convert a tool to a real module only if integration needs it.
- **New tools** (Character Builder, Library UI) are native modules in the shell.
- Tools talk to the shell with `postMessage`; the shell does file operations through Tauri's fs plugin. Keep every tool runnable standalone in a browser (`IS_TAURI()` check, as PrettyKit does).
- **UI:** left rail grouped DRAW / RIG / FX / WORLD / PLAY. Tool state persists when switching; lazy-load tools on first open. Optional Ctrl+K palette, pop-out to a second window, and a "Send to ▸" menu.
- **Keyboard:** keep shortcuts minimal. The draw tool only needs Ctrl+Z/C/V. PLAY needs movement and attack keys, so the shell must not intercept keys. Static Rig's one shortcut becomes a toggle.
- **Platform:** Windows (Dell) only, WebView2, personal use, never shipped. No cross-platform concerns.
- **PLAY stays**, used to test sprite sheets for new animations and fine-tune character physics. Migrate it from Kaplay to plain JS when we reach it. Kaplay is CDN-pinned (`3001.0.19`) until then.
- Image folder will be rearranged into a `public/` folder for Tauri. Update relative paths (`assets/images/...`) during that move.

### Library design (shared assets)
- Plain folder **inside the OnionStudioWizard repo** (git-tracked), read and written through the fs plugin. `public/` can't be listed or written at runtime, so don't use it for the library. Project folder location is a remembered setting.
- Proposed layout:
  ```
  library/
    manifest.json      # id, type (part | accessory | view), name, tags, file
    parts/head_01.png
    accessories/hood.png
    characters/<name>/character.json
    characters/<name>/views/front.png ...
  ```
- This replaces the idea of a Python local server: Tauri covers loading the PNGs, and the manifest/fs plugin covers listing them.
- Parts and accessories are saved already correctly scaled so they never need redrawing. Rig art is on a 1000x1000 canvas (800x800 before Nov 11 2026), the same size as the draw canvas, so scale conventions need to be written down.
- Do not rely on localStorage for real work (webview data can be wiped). Use it for UI prefs and cache only.

### Import flows
1. **Draw → library / character:** "Export to…" in the drawing tool picks a type (view, part, accessory) and name, then saves a PNG plus a manifest entry.
2. **Library → fresh drawing:** parts/accessories menu in the drawing tool adds an item as a new layer. The tool's existing image-import path can be reused with the library as a new source.
3. **Library → rigs:** body parts feed Rig Lab. Rig Lab needs pivots per part (hip, knee, ankle, shoulder, elbow, wrist, etc.), so each part gets a small pivot sidecar written by the existing pivot editor.

### Character Builder (new tool)
- A character sheet in the style of a D&D sheet: notes on personality and skills, images, and a physics panel.
- Physics panel maps to PLAY's tunables (`MOVE_SPEED`, `JUMP_FORCE`, wall-slide values, etc.), which currently live as top-of-file consts in `index.html`. Store them in `character.json` and have PLAY read from it.
- **8-view turnaround mannequin**, in this order: left → left-front → front → right-front → right → right-back → back → left-back. Scrub by drag, plus an auto-spin button, to check a full rotation.
- Idea: optional per-view **mirror** toggle so only 5 unique views need drawing (side, 3/4 front, front, 3/4 back, back). Must be optional because the cape/accessories may make the character asymmetric.
- Views and body parts come in from the drawing tool via the library.

### Step 2 as built (library plumbing)
- **Where the library is:** `<repo>/library` by default (the Rust side bakes in `src-tauri/..` + `library` at compile time, so it sits inside the git repo with zero setup when running `tauri dev` on this machine). It can be pointed elsewhere from the Library panel (type or paste a full path; "Copy as path" quotes are stripped); that choice is saved in the app config folder as `settings.json`. DEFAULT resets it. The old folder is never touched when the root changes.
- **Rust (`src-tauri/src/`):** `library.rs` is pure std + serde (no Tauri types) and has 12 unit tests; `lib.rs` wraps it in six commands: `library_info`, `library_set_root`, `library_read`, `library_write`, `library_list`, `library_delete`. File data crosses the boundary as **base64 text** (fine for sprite PNGs; switch to raw IPC bodies only if size ever matters). No dialog/fs plugins, so no capability entries; there is no folder-browse button (type the path).
- **Path rules (enforced in Rust and JS):** library paths are relative, use `/`, and only `A-Z a-z 0-9 . _ -`. No `..`, no dot-leading or dot-trailing names, no Windows reserved names (CON, NUL, ...), no symlink escapes. `manifest.json` can never be deleted through the commands; writes go to `<name>.tmp` then rename. Files hand-dropped into the folder must follow the same naming (no spaces) or they are invisible to the panel.
- **Manifest v1** (`library/manifest.json`, pretty-printed and sorted so git diffs stay readable): `{ format: "osw-library", version: 1, items: [ { id, type, name, file, w, h, bytes, tags[], meta{}, created, updated, character?, view? } ] }`.
  - `type` is `part` (`parts/<id>.png`), `accessory` (`accessories/<id>.png`) or `view` (`characters/<character>/views/<view>.png`, id `<character>.<view>`, saving again overwrites that view).
  - `VIEW_NAMES` (exported from `src/js/library/library.js`) is the single source of truth for the 8-view turnaround order: left, left-front, front, right-front, right, right-back, back, left-back.
  - `meta` is free-form per item: the planned home for pivots and other sidecar data (decide the pivot format in step 5).
  - The manifest is re-read on every call (so `git pull` or hand edits are seen) and calls run one at a time. A manifest that fails to parse is **never overwritten**: calls fail with `MANIFEST_CORRUPT` and the panel shows a banner. Image is written before the manifest on save, manifest before the file on delete, so a crash leaves a harmless untracked file, never a dangling entry. The panel's ADD (adopt untracked PNGs) and FORGET (drop entries whose file is gone) buttons repair drift.
- **JS layout:** `src/js/library/storage.js` (Tauri adapter + in-memory adapter used in a plain browser and in tests), `library/library.js` (all manifest logic), `bridge.js` (shell side of the tool bridge), `oswClient.js` (classic script tools include; its header comment is the API reference), `libraryPanel.js` (drawer UI). In a plain browser the library lives in memory and the panel says so.
- **Tool bridge:** tools never touch files. They call `OSWClient.library.*` (`info`, `list`, `get`, `readImage` -> PNG Blob, `save({type, name, blob, ...})`, `update`, `remove`, `scan`) and can listen for `OSWClient.on('library.changed', fn)`. Messages are postMessage; the shell only answers its own tool iframes from the same origin. Changing the library folder is deliberately not available to tools. `oswClient.js` is already included in both tools; no tool UI uses it yet (that is step 3).
- **Tests:** `npm test` runs the 19 JS tests (`tests/library.test.mjs`); `cargo test` inside `src-tauri/` runs the 12 Rust tests. The Rust file logic and JS were tested here; the Tauri command glue in `lib.rs` could not be compiled in Claude's environment (no webkit/Windows target), so the first `npm run dev` is the real check. Paste any compile error back to Claude.
- **Config change worth knowing:** `tauri.conf.json` sets `"dragDropEnabled": false` on the window. On Windows the default (true) swallows HTML5 file drag-and-drop from Explorer, which would have broken the drawing tool's drop-to-import and the Library panel's drop zone.
- **Leftover from the user's own commit:** `@vitejs/plugin-react` is in `package.json` devDependencies. Nothing uses it (no bundler, no React here); safe to remove with `npm uninstall @vitejs/plugin-react`.

### Step 3 as built (drawing tool <-> library)
- **Save to library** (bottom of the EXPORT menu): TYPE (part / accessory / character view), FROM (active layer or all visible layers), NAME, SLOT (the Rig Lab part name, saved as `meta.slot`), CHAR (character, remembered), SIZE (default 1000), CROP. The draw canvas and the rig art frame are both 1000x1000 (the rig frame was 800x800 until Nov 11 2026), so library art is saved at SIZE=1000 and never needs rescaling later. Same name = same id = overwrite. Views save uncropped as `<character>.<view>` and always overwrite that view.
- **Meta convention for parts/accessories:** `meta.canvas = [W,H]` (canvas the art was drawn on), `meta.origin = [x,y]` (where the cropped PNG sits inside it), plus `slot`, `character`, and for sheet imports `view: 'side'`, `source`, `frame`. Pivots measured in the rig art frame (1000x1000) stay valid because origin is stored. Pivot sidecars (step 5) will go in `meta` too.
- **PARTS menu** (header, next to LAYER): thumbnail grid with a type filter and a name/tag filter; clicking an item adds it as a new layer. Items with `canvas`+`origin` land exactly where they were drawn (scaled by project width / canvas width, 1.25x for 800 -> 1000); anything else is fitted and the Move tool is selected.
- **SLICE INTO LIBRARY** (bottom of the PARTS menu): cuts `assets/images/nova/mannequins/sideView.png` (11 frames) into `<char>_side_head`, `_chest`, `_pelvis`, `_upper_arm`, `_lower_arm`, `_near_hand`, `_far_hand`, `_thigh`, `_calf`, `_shoe`, the accessory `<char>_side_bag`, and the view `<char>.right` (the mannequin faces right). Slots use the rig's names (head, chest, pelvis, upperArm, forearm, handR, handL, thigh, calf, shoe; the bag's slot is `bag`). Running it again overwrites those items.
- Both menus show a note instead when the tool is opened on its own (no library outside the Wizard). Code lives in `drawingTool.html` in the block headed "OSW LIBRARY".
- **Also fixed:** `shell.js` pointed the window icon at the old `assets/images/icon.png`; it is now `assets/images/misc/icon.png`.

### Step 4 as built (Character Builder)
- **File:** `src/tools/characterBuilder.html`, registered in `tools.js` (CHAR group, user icon). It loads in an iframe like the other tools and talks to the library through `OSWClient` (this deviates from the earlier "native module" idea; same plumbing, keeps it runnable on its own).
- **Layout:** landscape sheet. Left: name plaque (character picker, name, title), Origin (class, race, alignment, level, role, hometown, personality notes), Physics. Centre: the turnaround in an arched portal with a rune ring, turn buttons, auto-spin, speed, Mirror and Skip-empty toggles, and 8 view pips. Right: Spells table and Weapons & items. The "To draw" checklist (pose / move / cycle, filters, progress bar) is a drawer that slides in over everything from a tab on the right edge; its open/closed state is remembered. The page never scrolls: the panels are sized to fit (checked at 1900x950 and 1440x800).
- **Style:** Orbitron headers, Share Tech Mono body, dark violet with neon edges. Edge gradient and accents come from Nova's art: cloak blue `#0303ff`, scarf `#4b69f3`, cloak fade `#9933c3`, ear pink `#db4be7`, eyes `#03ffff`, thigh lavender `#a599f3`/`#c3c3f3`, bodysuit `#390363`, leggings `#2d1b57`, boots `#454b8d`/`#212751`.
- **Turnaround:** views come from the library (`type: view`, this character). Order is left, left-front, front, right-front, right, right-back, back, left-back. With Mirror on, an undrawn left/right side is filled by flipping its opposite (front and back are never mirrored). Drag the figure, use the arrow keys, or Space to spin. Auto-spin skips undrawn views when Skip empty is on. Views are saved from the draw tool: Export > Save to library > Character view.
- **Saving:** `library/characters/<character>/character.json`, autosaved 0.6 s after any edit (chip in the plaque shows SAVED / UNSAVED / NOT SAVED). Shape: `{ format: 'osw-character', version: 1, id, info{name,title,class,race,alignment,level,role,origin,notes}, physics[{label,value,unit}], items[{name,kind,note,equipped}], spells[{name,vfx:'sprite'|'vector',frames,key}], todo[{text,kind,done}], view{mirror,skipEmpty,speed}, updated }`. Outside the Wizard it falls back to localStorage.
- **Library API additions:** `library.listCharacters()`, `readCharacter(slug)`, `saveCharacter(slug, obj)` (JSON object, max 1 MB, not in the manifest); `OSWClient.library.character.list/get/save`; bridge messages `library.character.*`; 1 new JS test (20 pass).
- **Physics numbers** now match PLAY's Kaplay constants (Step 6): Builder defaults and Nova's `character.json` use 650 / 1000 / 1800 / 1500 / 150 / 850 / 480 / 1500 / 900 / air control 1 / coyote 0. Rows can be renamed, added and removed.

### Step 5 as built (library parts -> Rig Lab, pivot sidecars)
- **ART menu** (Rig Lab top bar, only inside the Wizard): `Art: sheet (sideView.png)` or `Art: library · <character> (n/10)`. Characters are found from library parts with `meta.view === 'side'`, `meta.character` and a `meta.slot` that is one of the ten rig part names (head, chest, pelvis, upperArm, forearm, handR, handL, thigh, calf, shoe). The choice is remembered (`rigArtSrc_v1` in localStorage, UI pref only). Outside the Wizard nothing changes: sheet art, menu hidden.
- **Drawing:** a library PNG is a tight crop on the 1000x1000 canvas (`FRAME`), drawn at `meta.origin`, so every pivot stays valid. A slot missing from the library keeps its sheet art (shown in the HUD label). A part saved with a canvas other than 1000x1000 is skipped with a note. Pixel check: Nova from the library renders identically to the sheet.
- **Pivot sidecar format:** `meta.pivots = { pivotName: [x, y] }` in 1000x1000 art px (same space as `ART_PIV`), in the part's manifest entry. Each pivot has ONE owner part so parts never disagree (`PIV_OWNER` in `animatedRig.html`): pelvis = hip, bagHip, stomachFrom; chest = rib, shoulder, neck, neckFrom, strapTop, stomachTo; head = headPivot, neckTo; upperArm = elbow; forearm = wrist; thigh = knee; calf = ankle. Hands and shoe own none. Rule: a part owns the joint at its far end plus attachment points drawn on it.
- **Load order:** file defaults (`rig_config.json`), then sidecars override. **Saving:** with library art selected, pivot edits save to the sidecars 0.8 s after the last change (status chip next to the ART menu; "Save pivots to library" button in Pivots forces it); localStorage pivots are used for sheet art only. `update` replaces `meta` wholesale, so the save merges with the existing meta (slot, origin, ...). "Reset to file values" in library mode writes the defaults into the sidecars.
- **Live refresh:** if another tool saves or re-slices this character's parts, Rig Lab reloads them (own saves are ignored).
- **Re-saving keeps pivots:** the draw tool's SLICE INTO LIBRARY and EXPORT > Save to library (type part) carry an existing item's `meta.pivots` over into the new meta (`keepPivots` in `drawingTool.html`). Pivots are in the 1000x1000 frame, so they stay valid even if the redrawn part's `origin` changes. Careful: if the whole sheet is redrawn with the body in a new place, the carried-over pivots are the OLD ones; fix them in Rig Lab's pivot editor (or re-slice the parts with fresh pivots) after slicing. Check them in Rig Lab after redrawing a part's shape.
- **Not done yet:** the bag (`nova_side_bag`) still loads from `accessories.png`, the pivot-editor ghost is still frame 0 of the sheet, the stale-prone Rig Lab fallbacks are untouched, and importing a `rig_config.json` while library art is on is not written to the sidecars.

### Step 6 as built (PLAY, first pass)
- **File:** `src/tools/play.html`, one plain-JS file, Canvas 2D, no Kaplay. Registered in `js/tools.js` as `tools/play.html`. The original `kinematics/index.html` is the reference.
- **Loop:** fixed step 1/50 s, velocity updated before position (matches Kaplay, measured on 3001.0.19); render interpolates between steps. Hitbox 35x65 world px centred on the feet, SCALE 0.5. Collision is X then Y AABB against ground, 11 one-way platforms (tolerance 4) and 3 walls.
- **Moves ported:** run, jump, coyote time, variable gravity/max fall, wall slide, wall jump (lock 0.18 s), dash (1500 for 0.16 s, cooldown 0.45), double jump with spin, spell, kick, air kick, camera lerp 6 with y offset 120. Sheets: run 8, idle 6, jump 5, wall_slide 1, attack 1, kick 6, airKick 8, plus spell and swoosh VFX. HUD text in cyan; F1 toggles hitboxes.
- **Physics from the character:** the CHAR dropdown reads `character.json` physics rows and maps them by **label** (`LABEL_KEYS` in `play.html`: Move speed, Jump force, Gravity, Max fall speed, Wall slide speed, Wall jump force, Wall jump push, Dash speed, Double jump force, Air control, Coyote time). Missing labels fall back to the Kaplay defaults. Saving the sheet in Character Builder updates PLAY live (`library.changed`). Coyote time is stored in ms in the sheet and used in seconds. Outside the Wizard it runs on the defaults.
- **Checks (headless):** run 650 px/s, jump apex 267.8 vs 267.9 in Kaplay, dash 240 px, double-jump spin, one-way pass-through and landing, wall touch/slide/jump, coyote, hosted physics load and live reload. Test hook: `window.__play` (P, PHYS, tick(dt), pause, spawnPlayer, state).
- **Wall slide not compared to the original:** the Kaplay probe passed through the wall when teleported, so slide speed (cap 150, ~186 after a gravity step) is from the source code, not measured.
- **Cheap FX pass (done, visual only, never touches position, velocity or the hitbox):** spring squash/stretch (jump pop, landing squash by impact, air stretch by speed, dash pose, air kick and double jump pops), hit-stop (ground kick 0.09 s, air kick 0.06 s on its impact frame 4), camera shake (kick 10 px/0.18 s, air kick 8/0.14, spell 4/0.08), run and air motes, landing puff sprite, dash afterimages and air kick afterimages (flat neon silhouettes, cached per sheet/frame/colour), air kick burst of motes. All numbers are the Kaplay constants (top of the FX block in `play.html`). **F2 toggles every FX** (HUD line shows state); with FX off the sim is identical. FX step inside the fixed tick, so hit-stop freezes them; only the shake runs on real time. Hit-stop is honoured by the frame loop only, so `tick()` driven by tests is never frozen.
- **Cape (done, visual only):** `V` cycles the three modes, `G` toggles the ghost tail; the cape stays on when FX (F2) is off. Mode 0 = the hand-drawn 4-frame cloak (`cloakBottom` behind the body, `cloakTop` in front), mode 1 = same art with a spring swing and a travelling-wave strip warp, mode 2 (default) = a 12-point verlet chain drawn as a tapered neon ribbon. Run uses the active mode; idle, the spell cast and the jump sheet's poses (start/rise/fall/land) always get the verlet cape (two-layer lined look in idle and cast, cast gust blows it back), the kicks, wall slide and the flip have the cape drawn into their art. The chain steps inside the fixed tick (1/120 s sub-steps), so hit-stop freezes it; jump, land, dash, double jump and spell kick or gust it. All numbers are the Kaplay constants (`CAPE_*`, `IDLE_CAPE`, `ATTACK_CAPE`, `JUMP_CAPE` in `play.html`).
- **Cape differences from Kaplay:** the ghost-tail dissolve is evaluated per small cell of the ribbon (4 x 10 cells per segment past `start`, same noise and burn-edge maths) instead of per pixel in a shader, so it is blockier up close. The body dissolve (spawn / R) does not fade the cape yet. The landing cape kick comes from the FX step, so it is skipped with F2 off. The nova cloak art is 400 px cells; the 300 px-era `CLOAK_SCALE` and `CLOAK_POSE.run` numbers carried over unchanged and still look right in mode 0 and 1, but check them in the real app.
- **Dissolve (done):** the spawn dissolve (0.9 s materialise, easeOutQuad, with the spawn.png beam in front of the player) and `R` (0.5 s dissolve out, easeInQuad, then respawn; falling off the level still respawns instantly). It uses the Kaplay shader's maths: same two-octave value noise in sprite px, glowing burn band `#c8fcff` to `#dc4ce8`. Canvas 2D has no shaders, so the noise is baked once per cell size and turned into two masks (untouched / burn colour) per amount level (40 levels, half resolution, built lazily), and a dissolved draw is two composites with no per-pixel JS. It dissolves the body, the sprite cloak (modes 0/1) and fades the verlet cape with the body; the air kick and double jump afterimages alternate flat silhouettes and dissolving copies as in Kaplay (cell 26). F2 (FX off) disables it all.
- **Double jump spiral (done):** a swirling ring of 22 motes at launch, then while the ball spins 3 spiral arms of motes plus afterimages of the ball shot out along the spin angle, easing out, spinning and blooming (alternating silhouettes and dissolving copies). All Kaplay numbers, in `DOUBLE_JUMP`.
- **Lighting + torches (done):** `L` toggles the lighting (on by default, independent of F2). 15 torches with animated flames stand along the ground (x = 350 + 650 n, same art and numbers as Kaplay: `torch.png`, `flame.png`, flame base on the torch head, per-torch flame phase and flicker). The overlay is the Kaplay shader's maths: darkness = 0.85 x (1 - lit) in `#170032`, lit = soft OR of each light's smoothstep falloff, plus a faint 0.1 colour wash. Slot 0 is the player (r 520, `#c4b5fd`, 70 px above the feet), then up to 2 live spells (r 320, `#ff69b4`, buzzing), then the nearest torches (r 400, flickering), 8 lights max. Canvas has no fragment shader, so it fills a quarter-resolution buffer with the ambient colour, punches each light's pre-rendered smoothstep sprite out with `destination-out` (which is exactly the soft OR), washes the colour back in, and stretches it over the screen under the HUD: about 3 ms a frame in a software-rendered test browser. Flicker and flames run on real time, so they keep moving through hit-stop.
- **PLAY is now feature-complete against the Kaplay playground.** Everything in `kinematics/index.html` has a plain-JS equivalent; Kaplay is no longer needed for PLAY. Small leftovers: the spawn beam art is the pixel-art-era `spawn.png`, the flame is the blue `flame.png` (an orange `flameOrange.png` sits unused in `assets/images/map/`), and PLAY still has the single hard-coded test level (Step 8 adds maps from Tile Lab as an alternative level).

### Step 7 as built (Tile Lab)
- **File:** `src/tools/tileLab.html`, registered as the WORLD > Tiles rail button (`tools/tileLab.html`, footer mirrored into the shell status bar). A port of `kinematics/tilemapTest.html` ("TILE//LAB"), same look and same auto-tiling.
- **What it does:** a 5x5 tileset PNG (`assets/images/map/basic_tileset.png`, 128 px cells, slot roles follow `tileset_template.png`; the older `tileset_test.png` is the second choice, with its old layout) is used to paint a small test map. Tools: paint solid / air / thin ledge (the autotiler picks floor, ceiling, wall, outer and inner corners, platform and ledge ends from the neighbours, with the left-hand versions being flipped right-hand ones), stamp a chosen tile by hand (optional flip). Palette shows each slot's index and role. View toggles: grid, tile indices, back wall, decor (columns, torches, crystals, flames), lighting, animation, zoom, edge inset (seam fix), darkness.
- **Added in the Wizard:** a "reset cell to auto" tool so a pen needs no right-click (right-click still works); edits autosave per tileset (`tileLabMaps_v1` in localStorage, a UI convenience) and come back after a restart; SAVE MAP FILE / LOAD MAP FILE (`.json`, format `osw-tilemap` v1: `{tileset, cols, rows, mask[] of '#' solid, '.' air, '=' ledge, overrides[[x,y,tile,flip]]}`); COPY MAP JSON still works; maps of any size (2 to 200 per side) load. Reset restores the default test map.
- **4×4 quad tileset (Nov 17 2026):** `assets/images/map/tileTest.png` (400×400, 100 px cells) is now Tile Lab's default ("TILE TEST (4×4)", layout `quad`, map tileset id `test`, also usable in PLAY). Slots: 0/3/12/15 outer corners (TL/TR/BL/BR), 1-2 floor, 13-14 ceiling, 4/8 left wall, 7/11 right wall, 5/6/9/10 inner corners with the air diagonal ↘ ↙ ↗ ↖. No flips. It has no fill, platform or ledge tiles yet: deep rock draws black (autotiler returns `i:-1`), platforms and ledges borrow the floor + outer corners, and there is no air/back-wall tile (air shows the background). `TILESETS` entries take `cols` (default 5) and `OSWTiles.drawTile` takes it as a last argument.
- **Not done yet (ideas, none started):** tilesets as library items (maps are library items now, tilesets are still the two built-in PNGs), editing a layout's slot roles instead of the hard-coded two, a bigger or resizable canvas, painting back-wall / decor layers, placing torches by hand in a map.

### Step 8 as built (maps drive PLAY)
- **Map format** (`osw-tilemap` v1) gained an optional `spawn: [col, row]` (an empty cell; the player's feet sit on its bottom edge). Tile Lab has a "SET PLAYER SPAWN" tool (green marker on the canvas). No spawn means PLAY uses the first floor it finds scanning left to right.
- **Library:** maps live at `library/maps/<slug>.json` (free-form JSON object, max 1 MB, not in the manifest, same idea as character sheets). API: `library.listMaps()`, `readMap(slug)`, `saveMap(slug, obj)`; bridge `library.map.list/get/save`; `OSWClient.library.map.list/get/save`; `library.changed` fires `{kind:'map', id}`. 1 new JS test (21 pass). The Rust path checks already allowed the `maps/` folder.
- **Shared code:** `src/js/tileset.js` (`window.OSWTiles`) holds the autotilers (template + legacy), `makeGrid(map, layout)`, `drawTile`, and the `TILESETS` table a map's `tileset` field names (`basic`, `first`). Tile Lab and PLAY both use it, so a map looks the same in both.
- **Tile Lab:** inside the Wizard a library box appears: type a name and SAVE TO LIBRARY, or pick one and LOAD FROM LIBRARY. (Outside the Wizard the box is hidden; map files still work.)
- **PLAY:** a MAP dropdown next to the CHARACTER one (default "test level", the choice is remembered). A map becomes the level at 64 px per cell: `#` cells merge into solid rects (all of them can be clung to), `=` runs become one-way platforms, air gets the tileset's air + back-wall tiles, the map's edges are walls, falling below the map respawns. Torches are placed automatically about every 8 columns on floors with headroom, and the cape no longer assumes one ground height. Re-saving the map you are playing from Tile Lab reloads it live.
- **Not done yet:** hand-placed torches and decor in maps, background layers, doors/transitions between maps, enemies, and a first look in the real app (all testing was headless).

### Step 9 as built (Cape Lab)
- **File:** `src/tools/capeLab.html`, registered as the FX > Cape rail button (`tools/capeLab.html`). A port of `kinematics/capeLab.html` ("CAPE LAB // BLOB"): the sim (`SIM:BEGIN`..`SIM:END`, plain functions, no DOM, ports to GDScript as-is), the 2-pin cloth strip, tendrils, WebGL ghost-tail dissolve, sparks, anti-curl meters, autopilot stress test and every slider are unchanged.
- **Wizard changes only:** `<base href="../">`; blob art path is `assets/images/misc/blob.png`; `window.prompt` (unreliable in a Tauri webview) replaced by a small text dialog for COPY / PASTE SETTINGS; TEXTAREA added to the keys the tool ignores.
- **Settings persistence:** edits autosave to localStorage (`oswCapeLab_v1`, a UI convenience) and come back after a restart. The real save is the library: a LIBRARY (WIZARD) box under Presets (only shown inside the Wizard) saves `library/capes/<name>.json`, format `osw-cape` v1: `{ format, version, B, C, L, PIN }` (blob body, cape sim, look, pin positions in 800x800 art px). It also loads the old COPY SETTINGS JSON (`{B,C,L,PIN}`).
- **Library API:** `library.listCapes()`, `readCape(slug)`, `saveCape(slug, obj)` (free-form JSON object, max 1 MB, not in the manifest, same idea as maps); bridge `library.cape.list/get/save`; `OSWClient.library.cape.*`; `library.changed` fires `{kind:'cape', id}`. 1 new JS test (22 pass).
- **Not done yet:** the cape still hangs off the blob, not Nova (PIN and COLLIDERS_ART are in blob.png art px, so Nova needs her own pins and collider circles in her 800x800 frame); PLAY does not read `library/capes/` yet (its verlet cape uses the `CAPE_*` constants); Rig Lab has no cape. Likely next: a CAPE dropdown in PLAY plus Nova pins in her character sheet.

### Step 10 as built (Nova's cape pins)
- **BODY dropdown** (Cape Lab, LIBRARY (WIZARD) box, Wizard only): `blob` (the old test body) or any character in the library. A character body is that character's side view PNG (`cape.view`, default `right`; the figure must face right) loaded through the library, plus the `cape` block in its `character.json`. Choosing a body sets the art, pins, colliders and cape size defaults and resets the sim. The title shows the body name. The choice is remembered with the autosaved settings.
- **`cape` block** in `library/characters/<name>/character.json` (all coordinates in the view PNG's own pixels, so for rig art that is the 800x800 frame): `{ version: 1, view: 'right', pins: {ax, ay, bx, by}, colliders: [{x, y, r}], defaults: {scale, segLen, segments, w1, hangDeg} }`. Pins A and B are the top and bottom of the cloak's back edge; colliders are circles the cape can't sink into; `defaults` are the starting Cape Lab values for that body (world scale, segment length and count, hem width, rest angle). The feet pivot and bounding box are measured from the PNG's alpha, not stored.
- **Editing:** press G for debug, drag the cyan (A) and pink (B) pin dots, drag a magenta circle by its centre dot, wheel inside a circle to resize it, then SAVE PINS TO CHARACTER (writes pins, colliders and the current scale / segment / hem / rest-angle values into the sheet). Pin sliders cover 0 to 1000 now. A character with no `cape` block gets guessed pins and circles from its bounding box, with a notice.
- **Nova's seed values** (a first guess, not tuned in the real app): pins A (367, 318) at the nape and B (370, 420) mid-back on `nova.right`; five collider circles (head, chest, belly, thigh, shin); defaults scale 0.45, segLen 10, 14 segments, hem 56, rest angle 22 deg (a hanging cloak, not the blob's 55 deg streamer). Pins sit just behind the back line so the first cape points aren't inside the padded body circles.
- **Cape library files** (`capes/<name>.json`) now carry `body`; loading one made on another body skips its pins and scale so they can't land on the wrong art.
- **Character Builder:** it now picks up a `cape` block written by Cape Lab (via `library.changed`), so its next autosave can't wipe it with a stale copy.
- **Not done yet:** PLAY still uses its own cape constants and doesn't read `cape` blocks or `library/capes/`; no hood in the mannequin view (the hood art is a separate sprite, so the head circle stands in for it); Rig Lab has no cape; front and back views have no pins.

### Step 11 as built (PLAY reads the cape pins)
- **Where:** `src/tools/play.html`, the block headed "CAPE FROM THE CHARACTER SHEET". When the CHAR dropdown picks a character whose `character.json` has a `cape` block, PLAY loads that character's side view PNG from the library, measures it, and applies the block to the verlet cape (mode 2, plus the idle, cast and jump poses that use the same chain). A character with no block, or the "defaults" choice, keeps the old `CAPE_CLOTH` constants exactly. Saving in Cape Lab or Builder updates PLAY live (same `library.changed` path as the physics numbers; the chain is only rebuilt if something actually changed).
- **Rig px -> PLAY px:** the block is in the side view's pixels (rig art frame), PLAY draws the 400 px sprite sheets, so `k = (idle sprite figure height) / (side view figure height)`, both measured from alpha. For Nova that is 298 / 572 = 0.521. `cape.play.scale` overrides it. Sanity check: at the seed pins the pin midpoint lands at y = -223 sprite px, and the hand-tuned idle root was -222. Caveat: the sprite's hood ears count in its height, so k can read a little high.
- **Root:** the hand-tuned per-pose roots (`CAPE_CLOTH.rootOffset`, `IDLE_CAPE.root`, `ATTACK_CAPE.root`, `JUMP_CAPE.roots`) stay, and all of them move together by `(pin midpoint - cape.play.ref) * k`. `play.ref` is the midpoint those roots were tuned against (Nova: 368.5, 369), so at the seed pins nothing moves; drag the pins in Cape Lab and PLAY's root follows. No `ref` = no shift. The sprite sheets differ by pose (idle is front-facing, run leans), so absolute pin positions can't be mapped to every pose; the shift is the honest part.
- **Size:** root width = distance between the pins x k x SCALE (Nova: 26.6 world px, was 10). `defaults.segments`, `segLen`, `w1`, `hangDeg` are Cape Lab world px at its body `scale`, converted by `(k * SCALE) / defaults.scale` (Nova: 0.58), so PLAY gets 13 segments of 8.1 px, hem 52 px, rest angle 22 deg (was 12 x 9, 55, ~21 deg). Nova's seed defaults in `character.json` were raised to segLen 14, 13 segments, hem 90 so PLAY's cape stays about the size it was.
- **Body circles:** `colliders` become world circles around the player (x follows the facing flip) and keep chain points out of the body. **Idle only**: tested in run, where the standing-pose circles don't match the leaning sprite and the cape bunched into a lump, so it's off there (`cape.idleBlend < 0.5`). `cape.play.collide: false` turns them off for that character. F1 draws them in magenta.
- **F3** toggles the whole sheet cape on/off (HUD line "sheet cape (F3)" shows the state and k, or why it isn't used) so you can A/B it against the old constants.
- **Cape Lab save keeps other keys:** SAVE PINS TO CHARACTER now merges into the existing `cape` block, so `play` (and anything else added) survives.
- **Not done yet:** the mode 0 / mode 1 sprite cloaks don't use it; kick, air kick and wall slide have the cape baked into the art, so no chain there; a first look in the real app (tested headless against the real sprites, idle and run); a Cape Lab button to set `play.ref` (edit `character.json` by hand for now).

### Step 12 - 12-frame sheet, hood crop, blue filler disc (branch `hood-fill`)
- `sideView.png` is now 9600x800 (12 frames). Frame 11 is a blue disc meant to sit under all body parts and fill gaps behind the cape in PLAY (experiment).
- Rig Lab and the draw tool's SLICE INTO LIBRARY accept 9600x800. The head crop `ART_BOX.head` was widened to `[319,196,140,167]` to include the hood. Check the head pivots in the pivot editor.
- Rig Lab draws the disc FIRST (under every part), centred on chest point `FILLER_C` (395,359) via `chestPt`, so it follows the chest. Body panel: "Blue filler disc (under body)" toggle and "Filler disc size". Export the sprite from Rig Lab with it on to test it baked in.
- SLICE INTO LIBRARY also saves frame 11 as "nova side filler disc" (slot `filler`). Re-sliced Oct 28 2026: Nova's `right` view is now 592 px tall (hood ears included), cape pins were retuned in Cape Lab (A 381,340 / B 388,347, defaults scale .55), and the head collider was enlarged to (392,265,r60) for the hood. `play.ref` was left alone on purpose (the hand-tuned PLAY roots still belong to the old pin midpoint).

### Step 13 as built (one cape sim for Cape Lab and PLAY)
- **Shared sim:** the verlet cloth now lives in `src/js/capeSim.js` (`window.CapeSim`, also `require()`-able in node), one copy loaded by both `capeLab.html` and `play.html`. It is the old `SIM:BEGIN..END` block plus optional host hooks that default to nothing, so the lab behaves exactly as before: `floorAt(x, y)` (PLAY's per-point floor), `gravMul`, `biasAdd`, `flutterAdd` (PLAY's idle and cast blends are added to the sim's forces instead of replacing them) and `keepBehind` (idle only). PLAY's old single-chain `stepCloth` / `clothLink` / `capePush` are gone.
- **Cape Lab body:** the built-in test body is now `assets/images/nova/Nova2.png` (id `nova2`, was the blob). It is at the same art scale as the 400 px sprite sheets (same feet baseline y399, feet centre x235), and `B.scale` defaults to 0.5 (PLAY's `SCALE`), so 1 lab world px = 1 play world px. Its pins and colliders are Nova's saved ones converted from the 800 px view (x0.5, feet-anchored): a starting point, tune with G. Old blob settings in localStorage are dropped on purpose (different body id).
- **One source of truth = the character sheet.** Cape Lab's SAVE CAPE TO CHARACTER (was SAVE PINS TO CHARACTER) writes, besides pins / colliders / defaults, `cape.sim = { scale, C, L }` (the whole sim and look settings, `scale` = body scale they were tuned at), `cape.space` (`"sprite"` = pins are in Nova2 / sprite-sheet px, `"view"` = in the character's 800 px side view) and, for sprite space, `cape.art = { px, py }`. When the lab body is Nova2 the second list under the body list picks which character gets it. First sprite-space save also sets `cape.play.ref` to the pin midpoint, so PLAY's hand-tuned pose roots stay put and later pin moves shift them. Saving updates PLAY live (same `library.changed` path).
- **PLAY side:** `loadCapeProfile` reads `cape.sim` and converts lab world px to play world px by `rr = (k * SCALE) / sim.scale` (`scaleSim`: `segLen gravity flutter backBias wind vRef thick groundPad` and `w1 disCell disFlow` scale; rates, ratios, angles and counts don't). `k` = 1 for sprite space, the old height ratio (or `play.scale`) for view space. A sheet without `cape.sim` (older) gets `CAPE_SIM_DEFAULT` with only its `segments segLen w1 hangDeg` on top. No sheet / F3 off = `CAPE_SIM_DEFAULT` (the lab's defaults for Nova2 plus the blue look this cape always had).
- **Two pins in PLAY:** the root (per-pose hand-tuned roots + `play.ref` shift, unchanged) is the pins' midpoint; the pins' offsets from it (`pinOff`) are kept in every pose, mirrored with facing. The strip is drawn between the two edge chains (`drawClothRibbon(A, Bp, ...)`). Look settings mapped from `cape.sim.L`: `top / bottom / rim / dark`, the `dis*` dissolve fields, `w1`, `taper`. Not mapped (PLAY has no equivalent): tendril mode, `split`, `rimW`, `folds`, `layer`, sparks, `ripple`, `turnMode` (PLAY always slides the pins through the body).
- **Still PLAY-only (hand-tuned in PLAY world px, written for the old sim):** `IDLE_CAPE` / `ATTACK_CAPE` flutter, back bias and gusts, `JUMP_CAPE`, the per-pose roots, idle-only body circles. The new sim has stronger drag than the old one, so these may want a retune.
- **Checks (headless Chrome with a stubbed OSWClient, not the real Tauri app):** lab and PLAY load with no console errors; lab-saved sheet -> PLAY round trip (gravity, segLen, pin tilt, colours, live update on `library.changed`, F3); Nova's current (older) sheet loads through the legacy path with the same `k` and root shift as before; idle / run cape looks close to the old one. Needs a first look in the real app.
- **Next (planned):** a shared animation-data module (sheets, frame holds, per-pose roots, foot snap), then Cape Lab drawing PLAY's real sprites with looped poses (run, jump, attack) and per-pose pin editing saved under `cape.play`.

### Step 14 as built (PLAY's cape numbers live in `json_files/cape_config.json`)
- **What moved:** PLAY's hand-tuned cape constants (`CAPE_SIM_DEFAULT` sim `C` + look `L`, `CAPE_PIN_DEFAULT`, `CAPE_ROOT_OFFSET`, `CAPE_SPRING`, `IDLE_CAPE`, `ATTACK_CAPE`, `JUMP_CAPE`) can now be edited in `src/json_files/cape_config.json`, the same idea as Rig Lab's `rig_config.json`. The constants in `play.html` stay as the built-in defaults, so a missing or broken file changes nothing. The file ships with the same numbers as the constants (checked: identical).
- **Format:** `{ meta{name,description}, sim{C,L}, pins{a,b}, rootOffset, spring, idle, attack, jump }`. Missing, unknown or wrongly typed keys are skipped (one console warning); hex colours must stay `#rrggbb`; `sim.C` / `sim.L` also accept new keys (so a block from Cape Lab can be pasted in); `sim.C.segments` is clamped 4..30.
- **Versions:** the header has `CAPE` export / import buttons next to the CHARACTER and MAP dropdowns. Import loads any saved `.json` without a restart; export writes the live numbers in the same format (a template, or a saved version; a `meta.name` other than `default` downloads as `cape_config_<name>.json`). Every load restarts from the built-ins, so a version never inherits keys from the one before. The HUD shows which config is active ("cape config: ...").
- **Layering (unchanged order):** built-ins, then `cape_config.json`, then a character sheet's `cape.sim` on top (F3 still switches the sheet off). The file is read before the character, so a sheet always wins.
- **Not covered:** the mode 0 / 1 sprite-cloak numbers (`CLOAK`, `CLOAK_POSE`) stay in code. Cape Lab keeps its own `PRESETS` / `DEFAULTS` in `capeLab.html`; its named versions already save to `library/capes/<name>.json`.
- **Per-pose pins (Step 15):** see below. The `pinPoses` key in this file is empty by default (no change).
- **Checks (headless Chrome, 17 pass):** file loads and equals the built-ins; edits apply to the live chain and look; wrong-typed keys skipped; versions don't leak into each other; non-cape JSON rejected; `__proto__` keys ignored; export / import round trip and both buttons; missing file falls back; run / jump / cast keep running after a swap. Needs a first look in the real app.

### Step 15 as built (per-pose cape pins)
- **Why:** PLAY used one pin layout for every pose, but idle is front-facing (the cape hangs from both shoulders, so side by side at the same height fits) while run is a side view (a flag-style, stacked pair keeps the strip open at speed; side by side collapses toward a rope). Now each pose can have its own layout.
- **A pose layout is `{ span, angle }`:** `span` = distance between the two pins in sprite art px; `angle` = direction from pin A to pin B in degrees. 0 = side by side at the same height, 90 = stacked (A over B, like a flag on a pole), 120 = stacked with B a little behind, -90 = B above A. Mirrored with facing. The pins always stay centred on the pose's root, so the hand-tuned roots are unaffected. Poses: `run` (the base), `idle`, `attack` (the spell cast), `jumpStart`, `jump`, `fall`, `land`. Either key may be left out.
- **Fallbacks:** a pose with no entry uses `run`; `run` with no entry uses the base pins (the sheet's pins, or `CAPE_PIN_DEFAULT`). With nothing configured the pins are exactly as before (checked).
- **Where to set it, lowest to highest priority:** base pins, then `json_files/cape_config.json` `"pinPoses": { "idle": { "span": 40, "angle": 0 }, "run": { "span": 30, "angle": 100 } }`, then a character sheet's `cape.play.pinPoses` (same shape, so a layout can be per character). Config versions (CAPE import / export) carry `pinPoses` too. F3 (sheet cape off) drops the sheet's pins and poses.
- **Blending:** idle, cast and jump layouts blend in and out with the same rates as their roots (`IDLE_CAPE.blendRate`, `ATTACK_CAPE.blendRate`, `JUMP_CAPE.blendRate`); the four jump poses ease into each other at `JUMP_CAPE.rootEase`. Span blends linearly and angle takes the shortest way round (170 to -170 goes through 180).
- **Not done yet:** no editor for it. Cape Lab does not show or save `pinPoses` yet (hand-edit `cape_config.json` or the sheet), and kicks, air kick, wall slide and the flip have no verlet cape, so they have no pose. The idea of drawing PLAY's real sprites in Cape Lab with per-pose pin dragging is still the planned way to set these by eye.
- **Checks (headless Chrome, 28 pass):** defaults unchanged in every pose; run / idle / cast / jump layouts at full blend; half-way blend maths and the 170 to -170 seam; mirroring when facing left; partial entries inherit `run`; bad entries and `__proto__` skipped with one warning; a version without `pinPoses` resets them; export / import round trip; sheet beats file, sheet pins are the base, F3 drops them; live idle to run to jump to cast with poses set, no errors. Needs a first look in the real app.

### Step 16 as built (Shaft Lab, first test)
- **File:** `src/tools/shaftLab.html`, one plain-JS Canvas 2D file, registered in `js/tools.js` (WORLD group, `shaft` icon). Loads in an iframe like the other tools; no library or bridge use yet.
- **Why:** to test whether layered, looping art gives the feel of passing through floors of a labyrinth, before drawing the real spiral column. Art: `assets/images/map/spiralShaftTest/background00.png` (back) and `background01.png` (front, about two thirds transparent so the back shows through its windows). Both are 650x450.
- **Motion:** both layers share one vertical position (the climb; climbing up moves the texture down). Sideways, the back layer moves at its own speed and the front at back x RATIO (default 0.7, so the front drifts slower; the slider goes to 2.0 so classic parallax, front faster, can be compared).
- **Looping:** both layers tile in both directions on integer device pixels (no hairline gaps). Checked: one tile of scroll across or up gives a pixel-identical frame for each layer and for both.
- **Controls (all mouse / pen, no keyboard):** CLIMB / DESCEND / PAUSE, climb speed, sideways speed, front ratio, zoom, FIT HEIGHT, back dim (a depth tint on the back only), tile seam guides (back cyan, front pink), RESET POSITION, per-layer visibility, per-layer LOAD (swap in any image), RELOAD ART FROM DISK. Dragging the stage scrubs both layers at their own ratios.
- **Seams in the current art:** `background00.png` top and bottom edges differ a lot (arch stones at the top, a dark floor strip at the bottom), which reads as the floor change you drew; its left and right edges differ slightly. `background01.png` matches closely on both axes.
- **Column (added Nov 6 2026):** `assets/images/map/spiralShaftTest/shaft.png` (512x512, fully opaque, vertical panels with circuit lines) is wrapped once round a cylinder drawn as a strip down the exact middle of the stage. Each 1px slice of the strip samples the image at angle `asin(x / R)`, so the middle is full size and the edges are squeezed (one edge pixel covers about 12.8 image px, the middle exactly 1). The strip is rebuilt only when spin, width, zoom or shading change, then tiled up and down with the shared climb, so it costs one canvas build per change rather than per frame.
- **Column controls:** WIDTH (default 163 art px, which is image width / pi, the width with no sideways stretch; NATURAL WIDTH button resets it), SPIN (image px per second round the circumference, default 60), EDGE SHADING (darkens by 1 - cos(angle), default 55%), OVER BOTH WALLS / BETWEEN WALLS order, per-layer show and LOAD. Dragging the stage also turns the cylinder, with its middle following the pointer. Seam guides add gold lines: tile top/bottom, and where the image's left/right edge sits on the cylinder.
- **Column seams in the current art:** left/right wrap is nearly invisible (mean difference 3.5 of 255), so the spin loops cleanly. Top/bottom has a faint brightness step (mean 2.2, worst 16 of 255 in a few columns near x=2, 3, 129, 130, 443), visible only when enlarged. One full turn of spin and one image height of climb give pixel-identical frames (checked).
- **Front wall bulge (added Nov 6 2026):** FRONT WALL BULGE slider (View box; default 25% of max, k = 0.15; 0 = the plain layer). A horizontal-only squeeze toward the screen edges, so the middle is magnified by (1 + k) and vertical lines stay straight (a true fisheye would bow the pillars). The map is `d(n) = (n + k n^3) / (1 + k)` across the stage (n = -1 to 1), which keeps both screen edges exactly where they were. `warpU(x, camX, k)` in `shaftLab.html` is the one function to port to a shader (UV.x = cam + (H + H * d(n)) / scale). Drawn as about 24 device-px vertical segments, each a straight stretch of the image (roughly 100 draw calls a frame instead of one per pixel column); each wall image is kept twice side by side in an offscreen canvas (`layerTex`) so a segment crossing the image edge needs no special case. Only the front wall uses it for now (the back is passed 0); `drawLayer` takes a bulge argument, so the back wall can get its own slider later.
- **Bulge checks (headless Chrome):** edges fixed and slope at the centre 1/(1+k) and at the edges (1+3k)/(1+k) (matches); one tile across or up gives pixel-identical frames at k = 0, 0.15 and 0.6; the segment version versus a one-slice-per-pixel reference differs by a mean of 0.02 (k 0.15) and 0.05 (k 0.6) out of 255, no pixels over 20; rendered pixels match the source at `warpU` (mean 0.05) and not at the unwarped position (3.15) away from the centre.
- **Band (added Nov 8 2026):** `assets/images/map/spiralShaftTest/stairs.png` is 2000x125, two 1000px frames: left = walkway seen from straight above (column side at the top), right = outer rim. Both are drawn flat; the helix is made in code. A point is (theta, r): x = cx + r sin(theta), y = cy + (yfoot - pitch*theta/2pi + tilt*r*cos(theta)). Each strip is cut into 120 theta slices x 6 radial rows, each small quad drawn with one affine transform (`BAND_Q` holds the two quality knobs). The back half is drawn behind the column (dimmed through an offscreen canvas), the front half and the rim in front of it; rim only on the front half. Screw motion: turning the helix equals lifting it, so with LINK on the geometry is built once and only slid by (camY mod pitch) while the bricks slide along it by `repeats * 1000 * phi / 2pi`; the column turns one full turn per pitch of climb. Repeats must be whole numbers so the loop is seamless. Sliders: outer radius, pitch, tilt, rim height, repeats, back dim, player-size marker (36x96, standing at the walkway middle facing the viewer). Too low a tilt for the pitch turns the walkway top away from the camera near the column; those quads draw dark. Defaults changed: climb speed 50, column spin 0 (now EXTRA SPIN, linked spin does the work).
- **Band checks (headless Chrome):** band-only frame after one pitch of climb is pixel-identical (0 differing px); column differs only by sub-pixel sampling (none over 60/765). About 45 ms a frame in headless software rendering at zoom 1 (about 3,600 front + 3,600 back quads built, culled to the stage); lower `BAND_Q.slices` / `rows` if it feels slow in the real app.
- **Not done yet:** collision path along the helix, the player, and a shared `shaftSim.js` (the scroll and cylinder maths are inline for now; move them out when PLAY needs them).

### Step 17 as built (rig back on 1000px frames, Nov 11 2026)
- **What happened:** the Nov 4 move to 1000x1000 frames (commit `4880337`) was made on branch `new-nova-art` and never merged, so `main` kept the 800px rig while the art moved to an 11000x1000 sheet. That branch is now superseded; its code changes were applied to `main` and the art numbers were re-measured from the Nov 11 sheet instead of the Nov 4 one.
- **Rig Lab:** `FRAME = 1000`, `SHEET_FRAMES = 11` replace the hard-coded 800s (sheet check, part crops, ghost, pivot editor, library canvas check, main view scale). Blue filler disc code and sliders removed. `ART_BOX`, `ART_PIV` and the boot `FOOT_PRESET` (sole 93 / length 123 / heel .34) were re-measured.
- **Pivots (1000px frame):** hip and shoulder = centres of the rounded tops of the thigh and upper arm; elbow, wrist, rib (waist), knee, ankle = centres of the overlap between neighbouring parts; neck = top centre of the chest. `headPivot` (skull base inside the hood), `neckFrom`/`neckTo`, `stomachFrom`/`stomachTo`, `bagHip` and `strapTop` are eyeballed estimates: check them in Pivots -> Edit pivots.
- **JSON:** `rig_config.json` pivots, `footPresets.boot` and `shared.feet` updated, `filler`/`fillerScale` removed; `bone_lengths.json` canvas is 1000 and its lengths/torso/referenceJoints match the pivots (thigh 139.8, shin 167.1, upper arm 83.4, forearm 88.6).
- **Draw tool:** slicer and SAVE TO LIBRARY use 1000 (SIZE default 1000). The pose guide's default body (`Pose.DEFAULT_PIV`, `EXTRA`) is the new 1000px rig, `artK` is `project.width / 1000`, and library bodies must be on a 1000 canvas.
- **Library:** Nova's ten side parts and `nova.right` re-sliced from the Nov 11 sheet (canvas 1000, new origins, fresh pivot sidecars; faint stray specks dropped). `nova_side_filler_disc` removed. The old `nova_side_bag` accessory was left alone.
- **Not re-tuned yet (still set for the 800px art):** run/walk `stride`/`strideBoot`, gait sliders (spine/chest/neck angles), `bagScale` and strap width, neck/head sliders (`neckW`, `headR`, `neckTrim`, `waistTrim`). The cape is unaffected (its pins are in sprite space).

### Step 18 as built (critters in PLAY: the aetherling)
- `src/assets/images/critters/` holds critter sheets: one row of 400x400 frames each, facing right, feet on the cell bottom. `aetherling_idle.png` and `aetherling_walk_cycle.png` are 8 frames each.
- PLAY has a small friendly-critter system (`CRITTER_KINDS`, `CRITTER_SPAWNS` near the top of the critter block in `play.html`): idle for a few seconds, walk for a few, sometimes turn; turns around at walls, ledge drops and level edges; heads back if more than `leash` px from home. No combat and no player collision. Same art scale as Nova (`SCALE`).
- Walk speed is derived from `stepPx` (art px a planted foot slides per frame, measured: 12) times `walk.fps`, so the feet don't skate; change `walk.fps` to speed him up or slow him down. `anchorX` (255) is the art x under his body, so turning mirrors around his feet.
- Spawns at x 650 on the test level, or 4 cells right of the player spawn on a map level. N toggles critters, F1 shows their boxes (yellow), the HUD has a critters line.
- To add a critter: drop its two sheets in `critters/`, add an entry to `CRITTER_KINDS` and a spawn to `CRITTER_SPAWNS`.

### Step 19 as built (head pats in PLAY, Nov 12 2026)
- **C = head pats** (dash is now **shift only**; C used to be a second dash key). Press C on the ground near the aetherling: Nova turns to him and holds her idle pose, he walks over to the pat spot (`PET.gap` = 205 art px in front of her feet, measured off `nova_and_aetherling.png`), turns to face her and plays `aetherling_head_pat.png` (8 frames, 8 fps). Hold C to keep patting; let go and the current loop finishes (at least `PET.minLoops` = 2 loops). Any move, jump, dash, attack or R stops it at once. Works facing either way. HUD line `pet (C)` shows the phase, or why it could not start (too far, other floor, no room, critters off).
- **Arm:** `nova/sprites/pet.png` is one 400x400 image in the same space as an idle frame (drawn on idle frame 3). It is drawn after the critter and the cape and before Nova's body, so the shoulder hides behind her and the hand lies on his head. In code it is cut at the elbow (`PET_ARM.cut`, upper arm keeps 3 px of overlap under the forearm) and bent with two-bone IK: shoulder pivot `[251,180]` rides the idle bob (`shoulderBob`, measured: frame 3 is highest, frame 0 is 3 px lower), the palm point `[316,192]` follows the top edge of his head (scanned per frame from the sheet at `headX` 344 when PLAY loads; the head only moves 1-2 px), elbow `[265,201]` bends to make up the difference. The arm reaches out / back in `PET.reachTime` (0.16 s) from a tucked spot behind her body. F1 draws the joints (cyan) and the head point (pink).
- **Separate upper / lower arm art (optional):** set `PET_ARM.upperSrc` and `lowerSrc` to two 400x400 images in the same space (rounded, overlapping elbow ends) and the code cut is skipped. Pivots stay the same.
- Tested in headless Chrome: palm lands exactly on the head point every frame (reach about 87%, elbow bends 2-5 degrees with his head), arrival, hold / release / re-press, cancel on move, mirrored side. Needs a first look in the real app.
- If the idle is redrawn, re-measure `shoulderBob`; if the head pat sheet is redrawn with his head somewhere else, move `headX` (`CRITTER_KINDS.aetherling.pat`).

### Rig Lab: hood, scarf and part visibility (Nov 24 2026)
- Hood and scarf are their own parts (`ART_NAMES`, frames 1 and 2). Draw order at the top: head, then scarf, then hood (the scarf goes under the hood). The hood rides the head exactly; the scarf rides a blend of chest and head set by **Body → Scarf follows head** (`scarfFollow`, 0 = chest, 1 = head, default .5, saved in `shared.body`). **Body → Scarf tilt °** (`scarfTilt`, default 0) adds a fixed rotation about the scarf pivot. The chest/head angle blend wraps the short way round (chRot can be about -295° = +65°).
- New pivots `hoodPivot` (owned by the hood) and `scarfPivot` (owned by the scarf): the point on that art that lands on the head pivot / neck base. Equal to `headPivot` / `neck` = drawn in place; move them in Pivots → Edit pivots to slide the hood or scarf on their own. Added to `rig_config.json`.
- **Parts** menu (top of the left dock): a checkbox per part plus Neck line, All / None / Head / Torso / Arms / Legs buttons, and Near side / Far side for the limbs. Hidden parts are skipped in the animation, the pivot editor and frame export. Stored in localStorage `rigPartShow_v1` only (not in the config).
- All `ART_BOX` crops were re-measured for the new sheet (calf and shoe were redrawn: the boot shaft is on the calf now). Check the ankle pivot. SLICE INTO LIBRARY in the draw tool now knows the 13-frame order (adds `nova side hood` / `nova side scarf`); re-slice to refresh library parts.

### Things to watch
- **Art sheet (updated Nov 24 2026):** Rig Lab loads `assets/images/nova/mannequins/sideView.png`, a 13000x1000 sheet of thirteen 1000x1000 frames (`FRAME`, `SHEET_FRAMES` in `animatedRig.html`; `SHEET_FR` in the draw tool's slicer): 0 full mannequin (used as the pivot-editor ghost), 1 hood, 2 scarf, 3 head, 4 chest, 5 pelvis, 6 upperArm, 7 lowerArm, 8 near hand, 9 far hand, 10 thigh, 11 calf, 12 shoe. The bag frame is gone; the bag comes from `accessories.png`. `ART_FRAME` in `animatedRig.html` maps part names to frames; `ART_BOX` holds the crops (bbox + 4px).
- **Proportions redrawn again Oct 28 2026:** the new art has no gray joint circles, so pivots were taken from the round caps at the ends of each limb part (hip = thigh top cap, knee = calf top cap, shoulder/elbow/wrist = arm caps, ankle = mid-cuff). Pivots, bone lengths and the boot foot preset (soleOff 61, footLen 84, heelFrac .26) were updated in `animatedRig.html`, `rig_config.json` and `bone_lengths.json`. Wrist, rib, neck, stomach, bag and strap pivots are estimates to fine-tune in the pivot editor. Stomach fill widths were narrowed (42/42) to stop wedges poking out. Gait sliders, stride and `shared.feet` were tuned on older proportions and still need a re-tune. Library parts (`library/parts/*`) are still sliced from the old sheet: press SLICE INTO LIBRARY in the draw tool to refresh them.
- Rig Lab's embedded fallbacks (`BONES_FALLBACK`, `gaitFallback()`) exist only because `fetch()` fails over `file://`. Once the app serves the files they can go (`CLAUDE.md` todo #6).
- Drawing tool and Static Rig load Google Fonts; bundle fonts locally. `assets/fonts/` has Orbitron, Science Gothic and PT Sans Narrow, but not Share Tech Mono.
- Drawing tool input is stylus/touch via pointer events (no pressure yet). Pressure support is planned later.
- Claude can write and review code but **cannot open a native Tauri window** in its environment. MK tests with `tauri dev` on the Dell.
- localStorage can mask changed defaults when testing (Static Rig uses `rigJointGaps2`; `CLAUDE.md` says Rig Lab saves pivots under `rigArtPivots_v1`, but that key wasn't found in the current code, so verify).

### Art direction and style
- Anime-influenced 2D, **not pixel art**. Final style, resolution and proportions are still undecided, so keep techniques resolution-tolerant.
- Palette source of truth: `assets/colorPalette/colors.json` and `colors.css`. UI default is sci-fi/cyberpunk: deep violet background (`#0c001f`), neon cyan/magenta/violet accents, glow.
- Engine for the real game is undecided (leaning Godot, never used it). Keep algorithms engine-agnostic: plain functions, data in JSON, math not tied to a library.

### Working conventions for Claude
- Read the target file before editing. Prefer minimal diffs scoped to the file in question; ask before large restructures.
- Match each file's local style: `index.html` comments are ALL CAPS by habit, and `animatedRig.html` is compact (many one-line functions), so don't reformat it.
- Data-driven where possible: tunables in top-of-file consts or JSON.
- Perf matters. Flag expensive operations (blur, `shadowBlur`, per-frame allocations, big offscreen canvases).

### Open questions
- Part naming/ID scheme and the pivot sidecar format.
- Whether library items need version history or just overwrite.
- Final character proportions, sprite resolution and game engine.
