// ONION STUDIO WIZARD - PAUSE HIDDEN TOOLS
// THE BROWSER DOES NOT STOP requestAnimationFrame IN A HIDDEN SAME-ORIGIN IFRAME, SO A TOOL'S DRAW LOOP (PLAY, RIG LAB...) KEPT RUNNING BEHIND
// THE ONE ON SCREEN. THIS WRAPS THE TOOL'S requestAnimationFrame: WHILE IT IS HIDDEN THE CALLBACKS ARE PARKED, AND resume() RUNS THEM AGAIN.
// ONLY DRAWING STOPS: TIMERS, AUTOSAVE, MESSAGES AND THE DJ BOOTH'S MUSIC CARRY ON.

export function installFramePause(win, isHidden) {
  const raf = win.requestAnimationFrame.bind(win), caf = win.cancelAnimationFrame.bind(win);
  const live = new Map();     // id -> THE BROWSER'S OWN HANDLE
  const parked = new Map();   // id -> CALLBACK WAITING FOR THE TOOL TO COME BACK
  let next = 1e9;             // FAR ABOVE THE BROWSER'S OWN IDS, SO THE TWO NEVER MIX
  const schedule = (id, cb) => live.set(id, raf((t) => { live.delete(id); if (isHidden()) parked.set(id, cb); else cb(t); }));
  win.requestAnimationFrame = (cb) => { const id = next++; if (isHidden()) parked.set(id, cb); else schedule(id, cb); return id; };
  win.cancelAnimationFrame = (id) => { if (parked.delete(id)) return; if (live.has(id)) { caf(live.get(id)); live.delete(id); } else caf(id); };
  return { resume() { const p = [...parked]; parked.clear(); for (const [id, cb] of p) schedule(id, cb); } };
}
