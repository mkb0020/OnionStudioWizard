/* ======================================================================
   MUSIC ENGINE - ASTRAL RELICISM LAYERED SECTION MUSIC (WEB AUDIO, NO LIBRARIES, NO DOM)
   ONE FILE, SHARED BY THE OSW DJ BOOTH AND THE GAME. LOAD IT WITH A PLAIN <script src="js/musicEngine.js"></script>
   (IT SETS window.MusicEngine) OR import IT FOR ITS SIDE EFFECT; THE PURE HELPERS ARE ON MusicEngine.util FOR TESTS.

   THE MUSIC: 30 SECTIONS OF 8 BARS (140 BPM, 13.714 s), 6 LAYERS EACH (drums, 808, midbass, pad, arp, lead),
   EVERY SECTION CAN FOLLOW EVERY OTHER. manifest.json (IN THE MUSIC FOLDER) LISTS THE FILES.

   QUICK START
     const music = MusicEngine.create({ base: 'assets/audio/music_ogg/' });   // OPTIONAL: ctx (AN AudioContext), output (A NODE)
     await music.init();                         // LOADS manifest.json (NO AUDIO DECODED YET)
     music.loadPresets(json);                    // OPTIONAL: mixPresets.json SAVED BY THE DJ BOOTH
     music.unlockOn(window);                     // BROWSERS KEEP AUDIO SILENT UNTIL THE FIRST CLICK / KEY
     await music.play();                         // AUTO DJ PICKS SECTIONS BY MOOD + INTENSITY
     music.setMood('Sanctum');                   // NEXT PICK COMES FROM SANCTUM ({ at: 'bar' } = SWITCH AT THE NEXT BAR)
     music.setIntensity(0.8);                    // 0 = SPARSE / BREAKDOWNS, 1 = BOUNCE / TENSION DRUMS
     music.setSnapshot('Tension', 2.0);          // CROSSFADE THE WHOLE MIX TO A SAVED SNAPSHOT OVER 2 s
     music.setLayer('lead', true, 4);            // FADE ONE LAYER IN / OUT
     music.setTimeScale(0.6, 0.5);               // SLOWER + LOWER (TIME SNAIL). SCHEDULING STAYS EXACT
     music.trigger('timeSlow') / release('timeSlow'), trigger('lowHealth'), trigger('deep')
     music.queue(12, { at: 'section' | 'bar' })  // MANUAL PICK (THE BOOTH'S DECK)
     music.sweepToNext('lp', 350)                // DJ TRANSITION: FILTER CLOSES OVER THE LAST 2 BARS, SNAPS OPEN ON THE NEXT SECTION
     music.sweep('hp', 1500, 2, 0, 1.5)          // FILTER SWEEP NOW: TO 1.5 kHz OVER 2 s, HOLD 0 s, BACK OVER 1.5 s
     music.setVolume(0.6) / suspend() / resume() // PLAYER VOLUME (ON TOP OF THE MIX) / FREEZE IN PLACE (HIDDEN TAB) / CARRY ON

   TIMING: SECTIONS ARE SCHEDULED BY TIME ON THE AudioContext CLOCK, NEVER BY BUFFER LENGTH (FILES ARE 658,285 OR 658,286
   SAMPLES). A RateClock MAPS "MUSIC SECONDS" (AT RATE 1) TO CONTEXT TIME, SO playbackRate GLIDES KEEP THE GRID EXACT.
   SIGNAL FLOW PER LAYER: source -> sectionEnv (Sanctum pad trim + KICK DUCKING) -> on (layer fade) -> vol
            -> WOBBLE (lowpass + gain, tempo-synced LFO) -> MOD (chorus / flanger: dry + modulated delay) -> mute -> pan -> MIX BUS
                                                                                                         pan -> reverb send / echo send
   MIX BUS -> highpass -> lowpass (SWEEPS) -> master -> out (PLAYER VOLUME) -> output.   REVERB = ConvolverNode, IMPULSE MADE IN CODE (TAILS RING ON PAST CUTS)
   ====================================================================== */
(function (root) {
  'use strict';

  const LAYERS = ['drums', '808', 'midbass', 'pad', 'arp', 'lead'];
  const PATTERNS = ['A_original', 'B_explore', 'C_bounce', 'D_tension', 'E_breakdown'];
  const MOODS = ['Lunar', 'Sanctum'];
  // HOW BUSY EACH DRUM PATTERN FEELS, 0..1 (AUTO DJ MATCHES THIS TO INTENSITY)
  const PATTERN_ENERGY = { A_original: 0.55, B_explore: 0.25, C_bounce: 0.8, D_tension: 0.95, E_breakdown: 0.05 };
  // KICK STEPS IN 16THS, 32 STEPS = 2 BARS, REPEATS 4x PER SECTION (FOR SIDECHAIN-STYLE DUCKING LATER)
  const KICKS = {
    A_original: [0, 6, 10, 16, 22, 25, 27], B_explore: [0, 10, 16, 26], C_bounce: [0, 3, 7, 10, 16, 19, 22, 27],
    D_tension: [0, 6, 10, 14, 16, 20, 22], E_breakdown: [0],
  };
  const DEFAULT_GAIN = { drums: 0.5, '808': 0.5, midbass: 0.28, pad: 0.22, arp: 0.32, lead: 0.33 };
  const SANCTUM_PAD_TRIM = 0.6;   // SANCTUM ARP SITS IN THE PAD'S RANGE, SO THE PAD STEPS BACK THERE
  // REVERB SPACES: seconds = TAIL LENGTH, decay = HOW FAST IT DIES (HIGHER = SHORTER), damp = LOWPASS ON THE TAIL (Hz), pre = PRE-DELAY
  const REVERBS = {
    tunnel: { label: 'SMALL TUNNEL', seconds: 1.6, decay: 3.4, damp: 6500, pre: 0.008 },
    cavern: { label: 'CAVERN', seconds: 3.8, decay: 2.4, damp: 4200, pre: 0.022 },
    shaft:  { label: 'ENDLESS SHAFT', seconds: 8.0, decay: 1.6, damp: 3000, pre: 0.045 },
  };
  const WOB_DIVS = { '2': { label: '1/2', beats: 2 }, '4': { label: '1/4', beats: 1 }, '8': { label: '1/8', beats: 0.5 }, '8T': { label: '1/8T', beats: 1 / 3 }, '16': { label: '1/16', beats: 0.25 } };
  const MOD_MODES = ['off', 'chorus', 'flanger'];
  const ECHO_TIMES = { e: { label: '1/8', beats: 0.5 }, d8: { label: 'DOTTED 1/8', beats: 0.75 }, q: { label: '1/4', beats: 1 }, d4: { label: 'DOTTED 1/4', beats: 1.5 } };

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, +v || 0));
  const copy = (o) => JSON.parse(JSON.stringify(o));

  /* ---------- MIX STATE ---------- */
  // WOBBLE: target 'filter' (LOWPASS AT cutoff, SWUNG BY depth) OR 'gain' (VOLUME PUMPS DOWN BY depth). div = KEY OF WOB_DIVS
  const wobOff = () => ({ on: false, target: 'filter', div: '8', depth: 0.6, cutoff: 900 });
  // MOD: mode 'off' | 'chorus' | 'flanger'. rate = LFO Hz, depth 0..1, feedback 0..1 (FLANGER ONLY), mix 0..1 (WET)
  const modOff = () => ({ mode: 'off', rate: 0.25, depth: 0.6, feedback: 0.45, mix: 0.4 });
  function defaultMix() {
    const layers = {};
    for (const l of LAYERS) layers[l] = { on: l !== 'lead', vol: DEFAULT_GAIN[l], pan: 0, rev: 0.12, echo: 0, mute: false, duck: 0, wob: wobOff(), mod: modOff() };
    layers.pad.duck = 0.25; layers.arp.duck = 0.2;   // SIDECHAIN-STYLE DIP ON EVERY KICK
    layers.arp.rev = 0.28; layers.arp.pan = -0.15; layers.lead.rev = 0.3; layers.lead.echo = 0.18; layers.lead.pan = 0.12;
    layers.pad.rev = 0.35; layers['808'].rev = 0; layers.midbass.rev = 0.05; layers.drums.rev = 0.08;
    return { layers, reverb: { space: 'cavern', ret: 0.55 }, echo: { time: 'd8', feedback: 0.35, ret: 0.5 }, filter: { lp: 20000, hp: 20 }, master: 0.9 };
  }
  function normalizeMix(m) {   // FILLS ANYTHING MISSING SO OLD PRESET FILES STILL LOAD
    const d = defaultMix(); m = m && typeof m === 'object' ? m : {};
    const out = { layers: {}, reverb: Object.assign(d.reverb, m.reverb), echo: Object.assign(d.echo, m.echo), filter: Object.assign(d.filter, m.filter), master: m.master == null ? d.master : clamp(m.master, 0, 1.5) };
    for (const l of LAYERS) {
      const base = d.layers[l], src = (m.layers || {})[l] || {};
      const L = out.layers[l] = Object.assign({}, base, src, { wob: Object.assign({}, base.wob, src.wob), mod: Object.assign({}, base.mod, src.mod) });
      if (!WOB_DIVS[L.wob.div]) L.wob.div = '8';
      if (L.wob.target !== 'gain') L.wob.target = 'filter';
      if (!MOD_MODES.includes(L.mod.mode)) L.mod.mode = 'off';
    }
    if (!REVERBS[out.reverb.space]) out.reverb.space = 'cavern';
    if (!ECHO_TIMES[out.echo.time]) out.echo.time = 'd8';
    return out;
  }
  function defaultSnapshots() {
    const explore = defaultMix();
    const tension = defaultMix();
    Object.assign(tension.layers.lead, { on: true }); tension.layers.drums.vol = 0.58; tension.layers.arp.vol = 0.36; tension.reverb.space = 'tunnel';
    Object.assign(tension.layers.midbass.wob, { on: true, div: '8', depth: 0.55, cutoff: 700 });
    const sanctum = defaultMix();
    sanctum.reverb = { space: 'shaft', ret: 0.62 }; sanctum.layers.arp.rev = 0.4; sanctum.layers.pad.rev = 0.5; sanctum.filter.lp = 9000; sanctum.layers.drums.vol = 0.42;
    Object.assign(sanctum.layers.arp.mod, { mode: 'flanger', rate: 0.12, depth: 0.7, feedback: 0.5, mix: 0.35 });
    const cutscene = defaultMix();
    Object.assign(cutscene.layers.drums, { on: false }); Object.assign(cutscene.layers['808'], { on: false }); Object.assign(cutscene.layers.lead, { on: true, rev: 0.45 });
    cutscene.layers.pad.vol = 0.3; cutscene.reverb = { space: 'shaft', ret: 0.7 };
    Object.assign(cutscene.layers.pad.mod, { mode: 'chorus', rate: 0.3, depth: 0.6, mix: 0.45 }); cutscene.layers.pad.duck = 0;
    const timeSlow = defaultMix();
    timeSlow.reverb = { space: 'shaft', ret: 0.8 }; timeSlow.filter.lp = 2400; timeSlow.layers.arp.rev = 0.55; timeSlow.layers.pad.rev = 0.6; timeSlow.layers.drums.vol = 0.35;
    Object.assign(timeSlow.layers.arp.mod, { mode: 'flanger', rate: 0.07, depth: 0.9, feedback: 0.6, mix: 0.45 });
    return { Explore: explore, Tension: tension, Sanctum: sanctum, Cutscene: cutscene, TimeSlow: timeSlow };
  }

  /* ---------- RATE CLOCK: MUSIC SECONDS <-> CONTEXT TIME WITH LINEAR RATE GLIDES ---------- */
  class RateClock {
    constructor(t0, pos0 = 0, rate = 1) { this.t = t0; this.p = pos0; this.r0 = rate; this.r1 = rate; this.ramp = 0; }
    rateAt(t) { const dt = t - this.t; if (dt <= 0 || this.ramp <= 0) return dt >= this.ramp ? this.r1 : this.r0; return dt >= this.ramp ? this.r1 : this.r0 + (this.r1 - this.r0) * dt / this.ramp; }
    pos(t) {
      const dt = t - this.t;
      if (dt <= 0) return this.p + dt * this.r0;
      if (dt < this.ramp) return this.p + this.r0 * dt + (this.r1 - this.r0) * dt * dt / (2 * this.ramp);
      return this.p + (this.r0 + this.r1) / 2 * this.ramp + this.r1 * (dt - this.ramp);
    }
    timeAt(pos) {
      const dp = pos - this.p;
      if (dp <= 0) return this.t + dp / this.r0;
      const rampPos = (this.r0 + this.r1) / 2 * this.ramp;
      if (dp >= rampPos) return this.t + this.ramp + (dp - rampPos) / this.r1;
      const a = (this.r1 - this.r0) / this.ramp;   // SOLVE a/2 dt^2 + r0 dt - dp = 0
      if (Math.abs(a) < 1e-9) return this.t + dp / this.r0;
      return this.t + (-this.r0 + Math.sqrt(this.r0 * this.r0 + 2 * a * dp)) / a;
    }
    setRate(t, rate, glide = 0) { const p = this.pos(t), r = this.rateAt(t); this.t = t; this.p = p; this.r0 = r; this.r1 = rate; this.ramp = Math.max(0, glide); }
  }

  /* ---------- AUTO DJ ---------- */
  // PICKS THE NEXT SECTION. state = { mood, intensity, history: [ids, newest last], sinceBreak, breakEvery }
  function pickNext(sections, state, rng = Math.random) {
    const last = state.history.length ? state.history[state.history.length - 1] : null;
    const lastSec = sections.find((s) => s.id === last) || null;
    let pool = sections.filter((s) => s.mood === state.mood && s.id !== last);
    if (!pool.length) pool = sections.filter((s) => s.id !== last);
    const recent = state.history.slice(-4);
    const needBreak = state.sinceBreak >= (state.breakEvery || 6);
    const lvl = clamp(state.intensity, 0, 1);
    const weights = pool.map((s) => {
      let w;
      if (s.drums === 'E_breakdown') w = needBreak ? 30 : (lastSec && lastSec.drums === 'E_breakdown' ? 0 : 0.04 + 0.25 * (1 - lvl) * (1 - lvl));
      else { const d = PATTERN_ENERGY[s.drums] - lvl; w = Math.exp(-(d * d) / (2 * 0.22 * 0.22)); if (needBreak) w *= 0.05; }
      if (lastSec) {
        if (s.chords === lastSec.chords) w *= 0.8;                         // MOVE THROUGH THE CHORD GROUPS
        if (s.leadMelody === lastSec.leadMelody) w *= 0.6;                  // VARY THE MELODY
      }
      if (recent.includes(s.id)) w *= 0.25;                                 // NOT THE SAME FEW OVER AND OVER
      return Math.max(0, w);
    });
    const total = weights.reduce((a, b) => a + b, 0);
    if (total <= 0) return pool[Math.floor(rng() * pool.length)].id;
    let x = rng() * total;
    for (let i = 0; i < pool.length; i++) { x -= weights[i]; if (x <= 0) return pool[i].id; }
    return pool[pool.length - 1].id;
  }

  /* ---------- IMPULSE RESPONSE (NOISE WITH A SHAPED DECAY, DARKER AS IT FADES) ---------- */
  function makeImpulse(ctx, spec, seed = 1) {
    const sr = ctx.sampleRate, len = Math.max(1, Math.floor(sr * (spec.seconds + spec.pre))), pre = Math.floor(sr * spec.pre);
    const buf = ctx.createBuffer(2, len, sr);
    let s = seed * 9301 + 49297;
    const rnd = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x3fffffff - 1; };
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c); let lp = 0;
      for (let i = pre; i < len; i++) {
        const t = (i - pre) / sr, k = t / spec.seconds;
        const env = Math.pow(1 - k, spec.decay) * (t < 0.004 ? t / 0.004 : 1);
        const cut = spec.damp * (1 - 0.75 * k);                      // HIGHS DIE FIRST
        const a = 1 - Math.exp(-2 * Math.PI * cut / sr);
        lp += a * (rnd() - lp);
        d[i] = lp * env;
      }
    }
    let peak = 0; for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); for (let i = 0; i < len; i++) peak = Math.max(peak, Math.abs(d[i])); }
    const norm = peak ? 0.5 / peak : 1;
    for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); for (let i = 0; i < len; i++) d[i] *= norm; }
    return buf;
  }

  /* ---------- ENGINE ---------- */
  const LOOKAHEAD = 2.5;        // SECONDS AHEAD A SECTION IS SCHEDULED (A THROTTLED TIMER STILL MAKES IT)
  const TICK_MS = 150;
  const CACHE_MAX = 24;         // DECODED BUFFERS KEPT (~5.3 MB EACH: 24 = ~126 MB; ALL 155 WOULD BE ~820 MB). WHAT IS PLAYING, NEXT, QUEUED OR ON STANDBY IS NEVER DROPPED, EVEN OVER THE LIMIT
  const SWITCH_FADE = 0.05;     // FADE-OUT OF A STOPPED SECTION
  const LOAD_TIMEOUT_MS = 20000;
  // CUT AT A BAR: SECONDS EACH LAYER OF THE NEW SECTION TAKES TO FADE IN. HITS NEED TO BE NEARLY INSTANT OR THE DOWNBEAT LOSES ITS PUNCH; ONLY THE PAD GETS A REAL CROSSFADE
  const CUT_IN = { drums: 0.002, '808': 0.003, midbass: 0.008, arp: 0.008, lead: 0.008, pad: 0.05 };
  const CUT_OUT = 0.012;        // THE OLD SECTION'S HITS ARE GONE BY THE BAR LINE (THE PAD FADES ACROSS IT)
  const REV_SWAP = 0.05;        // NEW NOTES MOVE TO THE NEW REVERB SPACE OVER THIS LONG; THE OLD TAIL RINGS OUT

  class Engine {
    constructor(opts = {}) {
      this.base = (opts.base || 'assets/audio/music_ogg/').replace(/\/?$/, '/');
      this.ctx = opts.ctx || null; this._output = opts.output || null;
      this.manifest = null; this.sections = []; this.byId = new Map();
      this.mix = defaultMix(); this.snapshots = defaultSnapshots(); this.snapshotName = 'Explore';
      this.solo = new Set();
      this.mood = 'Lunar'; this.intensity = 0.4; this.auto = true; this.breakEvery = 6;
      this.history = []; this.sinceBreak = 0; this.nextId = null; this.queued = null; this._resume = null;
      this.standby = {}; this.dying = []; this._plan = null;   // standby: A DECODED OPENER FOR EACH OTHER MOOD. dying: SECTIONS BEING CUT AT A COMING BAR. _plan: THE RUNNING sweepToNext
      this.playing = false; this.clock = null; this.live = []; this.rate = 1; this.triggers = new Set();
      this.cache = new Map(); this.loading = new Map(); this.errors = []; this.listeners = {};
      this.rng = opts.rng || Math.random; this.volume = opts.volume == null ? 1 : opts.volume; this._sweepUntil = 0;
      this._timer = null; this.nodes = null;
    }

    /* ----- SETUP ----- */
    async init() {
      const r = await fetch(this.base + 'manifest.json');
      if (!r.ok) throw new Error('manifest.json: ' + r.status + ' at ' + this.base);
      this.manifest = await r.json();
      this.sections = this.manifest.sections; this.byId = new Map(this.sections.map((s) => [s.id, s]));
      this.sectionSeconds = this.manifest.sectionSeconds || (60 / this.manifest.bpm) * this.manifest.beatsPerBar * this.manifest.barsPerSection;
      this.barSeconds = this.sectionSeconds / this.manifest.barsPerSection;
      this.beatSeconds = this.barSeconds / this.manifest.beatsPerBar;
      return this;
    }
    ensureCtx() {
      if (this.nodes) return this.ctx;
      const AC = root.AudioContext || root.webkitAudioContext;
      if (!this.ctx) { if (!AC) throw new Error('No Web Audio in this browser'); this.ctx = new AC({ latencyHint: 'playback' }); }
      const c = this.ctx, n = this.nodes = { ch: {} };
      n.out = c.createGain(); n.out.gain.value = this.volume; n.out.connect(this._output || c.destination);
      n.master = c.createGain(); n.master.connect(n.out);
      // -COS WAVE: THE WOBBLE IS AT ITS LOWEST ON THE BEAT, THEN OPENS (THE CLASSIC "WUB")
      this._negCos = c.createPeriodicWave(new Float32Array([0, -1]), new Float32Array([0, 0]), { disableNormalization: true });
      n.lp = c.createBiquadFilter(); n.lp.type = 'lowpass'; n.lp.Q.value = 0.5;
      n.hp = c.createBiquadFilter(); n.hp.type = 'highpass'; n.hp.Q.value = 0.5;
      n.bus = c.createGain(); n.bus.connect(n.hp); n.hp.connect(n.lp); n.lp.connect(n.master);
      n.meter = c.createAnalyser(); n.meter.fftSize = 1024; n.master.connect(n.meter);
      // REVERB
      // ONE CONVOLVER PER SPACE, EACH BEHIND ITS OWN INPUT GATE. (SWAPPING THE BUFFER OF A SINGLE CONVOLVER CUT ITS TAIL DEAD: AN AUDIBLE HOLE)
      n.revIn = c.createGain(); n.revRet = c.createGain(); n.revs = {}; n.revSpace = '';
      n.revRet.connect(n.bus);
      Object.keys(REVERBS).forEach((k, i) => setTimeout(() => this.reverbFor(k), 600 + i * 400));   // BUILT EARLY: MAKING THE 8 s TAIL TAKES ~100 ms, A VISIBLE HITCH MID-GAME
      // ECHO (FEEDBACK LOOP WITH A DARKENING FILTER SO REPEATS FADE INTO THE DISTANCE)
      n.echoIn = c.createGain(); n.delay = c.createDelay(4); n.fb = c.createGain(); n.fbLp = c.createBiquadFilter(); n.fbLp.type = 'lowpass'; n.fbLp.frequency.value = 3500;
      n.echoRet = c.createGain();
      n.echoIn.connect(n.delay); n.delay.connect(n.fbLp); n.fbLp.connect(n.fb); n.fb.connect(n.delay); n.fbLp.connect(n.echoRet); n.echoRet.connect(n.bus);
      n.echoRet.connect(n.revIn);   // ECHOES GET A LITTLE OF THE ROOM TOO
      for (const l of LAYERS) {
        const ch = n.ch[l] = { in: c.createGain(), on: c.createGain(), vol: c.createGain(), mute: c.createGain(), pan: c.createStereoPanner(), rev: c.createGain(), echo: c.createGain(), an: c.createAnalyser(),
          wobF: c.createBiquadFilter(), wobG: c.createGain(), wobDepthF: c.createGain(), wobDepthG: c.createGain(), wobOsc: null, wobKey: '',
          modIn: c.createGain(), modDry: c.createGain(), modWet: c.createGain(), modDelay: c.createDelay(0.1), modFb: c.createGain(), modOsc: c.createOscillator(), modDepth: c.createGain() };
        ch.an.fftSize = 512;
        ch.wobF.type = 'lowpass'; ch.wobF.frequency.value = 20000; ch.wobF.Q.value = 0.7; ch.wobDepthF.gain.value = 0; ch.wobDepthG.gain.value = 0;
        ch.wobDepthF.connect(ch.wobF.frequency); ch.wobDepthG.connect(ch.wobG.gain);
        ch.modWet.gain.value = 0; ch.modFb.gain.value = 0; ch.modDelay.delayTime.value = 0.01; ch.modDepth.gain.value = 0;
        ch.modOsc.frequency.value = 0.25; ch.modOsc.connect(ch.modDepth); ch.modDepth.connect(ch.modDelay.delayTime); ch.modOsc.start();
        ch.in.connect(ch.on); ch.on.connect(ch.vol); ch.vol.connect(ch.wobF); ch.wobF.connect(ch.wobG); ch.wobG.connect(ch.modIn);
        ch.modIn.connect(ch.modDry); ch.modDry.connect(ch.mute);
        ch.modIn.connect(ch.modDelay); ch.modDelay.connect(ch.modWet); ch.modWet.connect(ch.mute); ch.modDelay.connect(ch.modFb); ch.modFb.connect(ch.modDelay);
        ch.mute.connect(ch.pan);
        ch.pan.connect(n.bus); ch.pan.connect(ch.an); ch.pan.connect(ch.rev); ch.pan.connect(ch.echo);
        ch.rev.connect(n.revIn); ch.echo.connect(n.echoIn);
      }
      this.applyMix(this.mix, 0);
      return c;
    }
    reverbFor(space) {
      const n = this.nodes; if (n.revs[space]) return n.revs[space];
      const c = this.ctx, r = n.revs[space] = { gate: c.createGain(), conv: c.createConvolver() };
      r.gate.gain.value = 0; r.conv.buffer = makeImpulse(c, REVERBS[space], 7);
      n.revIn.connect(r.gate); r.gate.connect(r.conv); r.conv.connect(n.revRet);
      return r;
    }
    unlockOn(target) {
      const go = () => { try { this.ensureCtx(); if (this.ctx.state !== 'running') this.ctx.resume(); } catch (e) { /* NO AUDIO */ } };
      ['pointerdown', 'keydown', 'touchstart'].forEach((ev) => target.addEventListener(ev, go, { passive: true }));
    }
    on(name, fn) { (this.listeners[name] = this.listeners[name] || []).push(fn); }
    off(name, fn) { this.listeners[name] = (this.listeners[name] || []).filter((f) => f !== fn); }
    emit(name, data) { (this.listeners[name] || []).forEach((fn) => { try { fn(data); } catch (e) { console.error(e); } }); }

    /* ----- LOADING (LAZY, CACHED, OLDEST UNUSED DROPPED FIRST) ----- */
    pathsFor(id) {
      const s = this.byId.get(id); if (!s) return [];
      return LAYERS.map((l) => l === 'drums' ? this.manifest.drums[s.drums] : s[l]);
    }
    isReady(id) { return this.pathsFor(id).every((p) => this.cache.has(p)); }
    async loadBuffer(path) {
      if (this.cache.has(path)) { const e = this.cache.get(path); e.used = performance.now(); return e.buf; }
      if (this.loading.has(path)) return this.loading.get(path);
      const p = (async () => {
        const ac = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timer = setTimeout(() => ac && ac.abort(), LOAD_TIMEOUT_MS);   // A STALLED FILE IS DROPPED, SO THE NEXT TRY STARTS FRESH
        let data;
        try {
          const r = await fetch(this.base + path, ac ? { signal: ac.signal } : undefined); if (!r.ok) throw new Error(r.status + ' ' + path);
          data = await r.arrayBuffer();
        } catch (e) { throw new Error((e.name === 'AbortError' ? 'TIMEOUT ' : '') + (e.message || e) + ' (' + path + ')'); } finally { clearTimeout(timer); }
        const buf = await new Promise((res, rej) => { const q = this.ensureCtx().decodeAudioData(data, res, rej); if (q && q.catch) q.catch(rej); });
        this.cache.set(path, { buf, used: performance.now() }); this.trimCache();
        return buf;
      })();
      this.loading.set(path, p);
      try { return await p; } catch (e) { this.errors.push(e.message || String(e)); console.warn('[music] ' + (e.message || e)); throw e; } finally { this.loading.delete(path); }
    }
    load(id) { return Promise.all(this.pathsFor(id).map((p) => this.loadBuffer(p))); }
    preloadMood(mood) { return Promise.allSettled(this.sections.filter((s) => s.mood === mood).slice(0, 6).map((s) => this.load(s.id))); }
    trimCache() {
      if (this.cache.size <= CACHE_MAX) return;
      const keep = new Set();
      for (const s of this.live) this.pathsFor(s.id).forEach((p) => keep.add(p));
      [this.nextId, this.queued && this.queued.id, ...Object.values(this.standby)].forEach((id) => id && this.pathsFor(id).forEach((p) => keep.add(p)));
      const old = [...this.cache.entries()].filter(([p]) => !keep.has(p)).sort((a, b) => a[1].used - b[1].used);
      while (this.cache.size > CACHE_MAX && old.length) this.cache.delete(old.shift()[0]);
    }

    /* ----- TRANSPORT ----- */
    async play(id) {
      this.ensureCtx(); if (this.ctx.state !== 'running') { try { await this.ctx.resume(); } catch (e) { /* WAITS FOR UNLOCK */ } }
      if (this.playing) this.stop(0.05);
      const first = id || (this.auto ? pickNext(this.sections, this.djState(), this.rng) : this.sections.find((s) => s.mood === this.mood).id);
      await this.load(first);
      const t0 = this.ctx.currentTime + 0.08;
      this.clock = new RateClock(t0, 0, this.rate);
      this.playing = true; this.queued = null; this.nextId = null; this.dying = []; this._plan = null;
      this.nodes.master.gain.cancelScheduledValues(t0); this.nodes.master.gain.setValueAtTime(this.mix.master, t0);
      this.startSection(first, 0, 0);
      this.prepareNext();
      clearInterval(this._timer); this._timer = setInterval(() => this.tick(), TICK_MS);
      this.emit('play', { id: first });
    }
    stop(fade = 0.35) {
      if (!this.playing) return;
      this.playing = false; clearInterval(this._timer); this._timer = null;
      const c = this.ctx, t = c.currentTime, g = this.nodes.master.gain;
      g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + fade);
      for (const s of [...this.live, ...this.dying]) this.killSection(s, t + fade);
      this.live = []; this.dying = []; this._plan = null;
      setTimeout(() => { if (!this.playing) { g.cancelScheduledValues(c.currentTime); g.setValueAtTime(this.mix.master, c.currentTime); } }, fade * 1000 + 80);
      this.emit('stop', {});
    }
    // SCHEDULE SECTION id SO ITS BEAT 1 SITS AT MUSIC POSITION startPos; offset = MUSIC SECONDS INTO THE SECTION TO START FROM
    startSection(id, startPos, offset) {
      const c = this.ctx, s = this.byId.get(id); let when = this.clock.timeAt(startPos + offset);
      if (when < c.currentTime) {   // TOO LATE (A LONG FREEZE): JOIN PARTWAY IN, ON THE GRID, INSTEAD OF STARTING FROM THE TOP OFF THE BEAT
        const pos = this.clock.pos(c.currentTime + 0.02);
        offset = Math.min(pos - startPos, this.sectionSeconds - 0.01); when = this.clock.timeAt(startPos + offset);
      }
      const sec = { id, startPos, offset, when, srcs: [], prevSinceBreak: this.sinceBreak };
      LAYERS.forEach((l, i) => {
        const e = this.cache.get(this.pathsFor(id)[i]); if (!e) return;
        e.used = performance.now();
        const src = c.createBufferSource(); src.buffer = e.buf;
        const env = c.createGain(), cut = c.createGain(), trim = (l === 'pad' && s.mood === 'Sanctum') ? SANCTUM_PAD_TRIM : 1;
        env.gain.value = trim;
        if (offset > 0) { cut.gain.value = 0; cut.gain.setValueAtTime(0, when); cut.gain.linearRampToValueAtTime(1, when + CUT_IN[l]); }   // OWN NODE, SO THE KICK DUCKING ON env NEVER DISTURBS A CUT
        src.connect(env); env.connect(cut); cut.connect(this.nodes.ch[l].in);
        this.applyRateTo(src.playbackRate, when);
        src.start(Math.max(when, c.currentTime), offset);
        src.onended = () => { try { env.disconnect(); cut.disconnect(); } catch (er) { /* GONE */ } };
        sec.srcs.push({ src, env, cut, layer: l, trim });
      });
      this.live.push(sec);
      this.scheduleDucks(sec, when);
      for (const l of LAYERS) if (this.mix.layers[l].wob.on) this.startWobble(l, offset > 0 ? this.nextBeatTime(when) : when);   // LFO PHASE LOCKED TO BEAT 1
      this.history.push(id); if (this.history.length > 32) this.history.shift();
      this.sinceBreak = s.drums === 'E_breakdown' ? 0 : this.sinceBreak + 1;
      this.emit('scheduled', { id, when });
      return sec;
    }
    killSection(sec, at, onBar = false) {   // FADE OUT + STOP. onBar: at IS A BAR LINE WHERE ANOTHER SECTION COMES IN (SAFE TO CALL AGAIN WITH A NEW TIME)
      const now = this.ctx.currentTime;
      for (const { src, cut, layer } of sec.srcs) {
        const pad = layer === 'pad', from = Math.max(now, !onBar ? at - SWITCH_FADE : pad ? at : at - CUT_OUT), to = Math.max(from + 0.002, onBar && pad ? at + CUT_IN.pad : at);
        try { const g = cut.gain; g.cancelScheduledValues(now); g.setValueAtTime(1, from); g.linearRampToValueAtTime(0, to); src.stop(to + 0.01); } catch (e) { /* ALREADY STOPPED */ }
      }
    }
    applyRateTo(param, from) {   // COPY THE CLOCK'S RATE CURVE ONTO A SOURCE'S playbackRate
      const k = this.clock; param.cancelScheduledValues(0);
      param.setValueAtTime(k.rateAt(from), from);
      if (k.ramp > 0 && from < k.t + k.ramp) param.linearRampToValueAtTime(k.r1, k.t + k.ramp);
    }
    djState() { return { mood: this.mood, intensity: this.intensity, history: this.history, sinceBreak: this.sinceBreak, breakEvery: this.breakEvery }; }
    prepareNext() {   // CHOOSE WHAT COMES NEXT EARLY SO ITS FILES DECODE WHILE THE CURRENT SECTION PLAYS
      if (this.queued) { this.load(this.queued.id).catch(() => {}); return; }
      this.nextId = this.auto ? pickNext(this.sections, this.djState(), this.rng) : (this.history[this.history.length - 1]);
      this.prepareStandby();
      this.load(this.nextId).catch(() => {});
      this.emit('next', { id: this.nextId });
    }
    // KEEP ONE SECTION OF EVERY OTHER MOOD DECODED, SO A MOOD CHANGE IN THE LAST SECONDS OF A SECTION STILL MAKES THE NEXT BOUNDARY
    prepareStandby() {
      if (!this.auto) return;
      const recent = this.history.slice(-4);
      for (const m of MOODS) {
        if (m === this.mood) { delete this.standby[m]; continue; }
        const s = this.byId.get(this.standby[m]);
        if (!s || recent.includes(s.id) || Math.abs(PATTERN_ENERGY[s.drums] - this.intensity) > 0.4) this.standby[m] = pickNext(this.sections, Object.assign(this.djState(), { mood: m }), this.rng);
        this.load(this.standby[m]).catch(() => {});
      }
    }
    intoSection(pos, startPos) {   // MUSIC SECONDS INTO A SECTION; A ROUNDING HAIR BEFORE ITS END COUNTS AS 0 (ELSE A CUT RIGHT ON THE BOUNDARY STARTED AT THE VERY END OF THE FILE)
      const S = this.sectionSeconds, x = (((pos - startPos) % S) + S) % S;
      return x < 1e-6 || S - x < 1e-6 ? 0 : x;
    }
    tick() {
      if (!this.playing) return;
      const now = this.ctx.currentTime;
      // A QUEUED SWITCH AT THE NEXT BAR
      if (this.queued && this.queued.at === 'bar' && this.isReady(this.queued.id)) return this.switchAtBar(this.queued.id);
      // DROP SECTIONS THAT HAVE FINISHED
      this.live = this.live.filter((s) => this.clock.timeAt(s.startPos + this.sectionSeconds) > now - 0.5);
      const last = this.live[this.live.length - 1];
      if (!last) {   // NOTHING LEFT (SHOULD NOT HAPPEN): PICK UP AGAIN ON THE NEXT BAR SO THE MUSIC NEVER JUST STOPS
        const id = [this.nextId, this.history[this.history.length - 1]].find((x) => x && this.isReady(x)); if (!id) return;
        const b = this.barSeconds, barPos = Math.ceil(this.clock.pos(now + 0.1) / b) * b, into = this.intoSection(barPos, 0);
        this.startSection(id, barPos - into, into); this.prepareNext(); return;
      }
      const endPos = last.startPos + this.sectionSeconds;
      if (this.clock.timeAt(endPos) - now > LOOKAHEAD) return;
      let id = this.queued ? this.queued.id : this.nextId;
      if (!id || !this.isReady(id)) { if (id) this.load(id).catch(() => {}); id = last.id; }   // NOT DECODED IN TIME: PLAY THE CURRENT ONE AGAIN, KEEP LOADING
      else if (this.queued && this.queued.id === id) this.queued = null;
      this.startSection(id, endPos, 0);
      this.prepareNext();
    }
    switchAtBar(id) {
      const now = this.ctx.currentTime, pos = this.clock.pos(now + 0.12);
      const bar = this.barSeconds, cur = this.live.filter((s) => s.startPos <= pos).pop() || this.live[0];
      if (!cur) { this.queued = null; return; }
      const barPos = Math.ceil(pos / bar - 1e-6) * bar;           // NEXT BAR LINE (MUSIC SECONDS)
      const inSection = this.intoSection(barPos, cur.startPos);
      const at = this.clock.timeAt(barPos);
      this.cancelPending(false);                                  // A NEXT SECTION ALREADY LINED UP IS DROPPED
      this.dying = this.live;                                     // KEPT SO A TEMPO CHANGE BEFORE THE BAR MOVES THE CUT TOO
      for (const s of this.dying) { s.cutPos = barPos; this.killSection(s, at, true); }
      this.live = [];
      if (this._plan && this._plan.endPos > barPos) { this._plan.endPos = barPos; this.runSweepPlan(); }   // A RUNNING SWEEP OPENS ON THE CUT
      this.queued = null;
      const startPos = barPos - inSection;
      if (inSection > 0) this.startSection(id, startPos, inSection); else this.startSection(id, barPos, 0);
      this.prepareNext();
    }
    queue(id, opts = {}) {
      if (!this.byId.has(id)) return;
      this.queued = { id, at: opts.at === 'bar' ? 'bar' : 'section' };
      this.load(id).catch(() => {});
      if (this.playing && this.queued.at === 'section') { this.cancelPending(false); this.tick(); }
      this.emit('queued', this.queued);
    }
    // A SECTION ALREADY SCHEDULED BUT NOT STARTED IS TAKEN BACK. keep = true: THE SAME SECTION IS SCHEDULED AGAIN NEXT
    // (A RATE CHANGE MOVED ITS START TIME); keep = false: A NEW CHOICE TAKES ITS PLACE
    cancelPending(keep) {
      const now = this.ctx.currentTime;
      // A BAR CUT WAITING FOR ITS BAR (offset > 0) IS A DELIBERATE PICK: ONLY A RE-TIME (keep) MAY TAKE IT BACK, AND THEN IT IS PUT BACK AT ONCE
      const sounding = this.live.some((s) => s.when <= now + 0.03);   // RIGHT AFTER play() THE FIRST SECTION IS STILL WAITING: IT STAYS
      const pending = this.live.filter((s) => s.when > now + 0.03 && (keep || (sounding && !(s.offset > 0))));
      for (const s of pending) {
        for (const { src, env } of s.srcs) { try { src.stop(); env.disconnect(); } catch (e) { /* */ } }
        this.history.pop(); this.sinceBreak = s.prevSinceBreak;
      }
      this.live = this.live.filter((s) => !pending.includes(s));
      if (keep && pending.length) this._resume = pending.map((s) => ({ id: s.id, startPos: s.startPos, offset: s.offset }));
      return pending;
    }
    setMood(mood, opts = {}) {
      if (!MOODS.includes(mood)) return;
      const changed = mood !== this.mood; this.mood = mood;
      if (changed && this.playing && this.auto) {
        const sb = this.standby[mood], id = sb && this.isReady(sb) ? sb : pickNext(this.sections, this.djState(), this.rng);
        const was = this.isReady(id) ? this.cancelPending(false) : [];   // NOT DECODED YET: WHAT IS LINED UP PLAYS FIRST (BETTER THAN REPEATING THE CURRENT SECTION)
        delete this.standby[mood];
        if (opts.at === 'bar') this.queue(id, { at: 'bar' }); else { this.nextId = id; this.load(id).catch(() => {}); if (was.length) this.tick(); }
      }
      this.emit('mood', { mood });
    }
    setIntensity(v) { this.intensity = clamp(v, 0, 1); }
    setAuto(on) { this.auto = !!on; if (this.playing && !this.queued) this.prepareNext(); }

    /* ----- TIME SCALE (playbackRate: SLOWER = LOWER, LIKE A TAPE) ----- */
    setTimeScale(rate, glide = 0.4) {
      rate = clamp(rate, 0.25, 2);
      if (Math.abs(rate - this.rate) < 0.004) return;              // PER-FRAME CALLS WITH NO REAL CHANGE
      this.rate = rate;
      if (!this.playing) return;
      const now = this.ctx.currentTime;
      this.dying = this.dying.filter((s) => this.clock.timeAt(s.cutPos) > now + CUT_OUT);
      this.cancelPending(true);                                       // ITS START TIME WAS WORKED OUT AT THE OLD RATE
      this.clock.setRate(now, rate, glide);
      if (this._resume) { const r = this._resume; this._resume = null; for (const x of r) this.startSection(x.id, x.startPos, x.offset); }   // SAME SECTIONS, NEW TIMES
      for (const s of [...this.live, ...this.dying]) for (const { src } of s.srcs) {
        const p = src.playbackRate; p.cancelScheduledValues(now); p.setValueAtTime(this.clock.r0, now); p.linearRampToValueAtTime(rate, now + Math.max(0.01, glide));
      }
      for (const l of LAYERS) { const o = this.nodes.ch[l].wobOsc; if (o) { const f = o.frequency; f.cancelScheduledValues(now); f.setValueAtTime(f.value, now); f.linearRampToValueAtTime(o._base * rate, now + Math.max(0.01, glide)); } }
      for (const s of this.dying) this.killSection(s, this.clock.timeAt(s.cutPos), true);
      this.reschedDucks(); this.runSweepPlan();
      this.tick();
    }

    /* ----- FX: KICK DUCKING, WOBBLE LFO, SWEEPS ----- */
    // DIP EVERY DUCKING LAYER OF A SECTION ON EACH KICK OF ITS DRUM PATTERN (KICK STEPS IN 16THS, 2-BAR PATTERN x4)
    scheduleDucks(sec, from) {
      const s = this.byId.get(sec.id), kicks = KICKS[s.drums] || [], step = this.beatSeconds / 4, k = this.clock;
      for (const x of sec.srcs) {
        const d = clamp(this.mix.layers[x.layer].duck, 0, 0.9); if (!d) continue;
        const g = x.env.gain, low = x.trim * (1 - d), times = [];
        for (let rep = 0; rep < 4; rep++) for (const st of kicks) times.push(k.timeAt(sec.startPos + (rep * 32 + st) * step));
        for (let i = 0; i < times.length; i++) {
          const t = times[i]; if (t < from + 0.002) continue;
          const nextT = i + 1 < times.length ? times[i + 1] : t + this.beatSeconds;
          const rel = Math.min(0.6 * this.beatSeconds, (nextT - t) * 0.85);   // BACK UP BEFORE THE NEXT KICK
          g.setValueAtTime(x.trim, t - 0.001); g.linearRampToValueAtTime(low, t + 0.008); g.linearRampToValueAtTime(x.trim, t + 0.008 + rel);
        }
      }
    }
    reschedDucks() {   // DUCK AMOUNT OR TEMPO CHANGED: REDO THE DIPS FROM NOW ON
      if (!this.playing) return;
      const now = this.ctx.currentTime;
      for (const sec of this.live) {
        if (sec.when > now + 0.05) continue;   // PENDING SECTIONS ARE RESCHEDULED WHOLE ELSEWHERE
        for (const x of sec.srcs) { const g = x.env.gain; g.cancelScheduledValues(now); g.setValueAtTime(x.trim, now); }
        this.scheduleDucks(sec, now + 0.02);
      }
    }
    nextBeatTime(after) {
      const t = after == null ? this.ctx.currentTime : after;
      if (!this.playing || !this.clock) return t;
      const b = this.beatSeconds, pos = this.clock.pos(t + 0.01);
      return this.clock.timeAt(Math.ceil(pos / b - 1e-6) * b);
    }
    startWobble(l, at) {   // (RE)START ONE LAYER'S WOBBLE LFO AT TIME at, SO ITS LOWEST POINT LANDS ON THE BEAT
      const ch = this.nodes.ch[l], W = this.mix.layers[l].wob, c = this.ctx;
      at = Math.max(at, c.currentTime);
      if (ch.wobOsc) { try { ch.wobOsc.stop(at); } catch (e) { /* */ } ch.wobOsc = null; }
      ch.wobKey = W.on ? W.div : '';
      if (!W.on) return;
      const o = c.createOscillator(); o.setPeriodicWave(this._negCos);
      o._base = 1 / (WOB_DIVS[W.div].beats * this.beatSecondsOr());
      const r = this.clock && this.playing ? this.clock.rateAt(at) : this.rate;
      o.frequency.setValueAtTime(o._base * r, at);
      if (this.clock && this.playing && this.clock.ramp > 0 && at < this.clock.t + this.clock.ramp) o.frequency.linearRampToValueAtTime(o._base * this.clock.r1, this.clock.t + this.clock.ramp);
      o.connect(ch.wobDepthF); o.connect(ch.wobDepthG); o.start(at);
      ch.wobOsc = o;
    }
    filterHome(kind) { return kind === 'hp' ? clamp(this.mix.filter.hp, 20, 2000) : Math.max(60, clamp(this.mix.filter.lp, 60, 20000) * (this.triggers.has('lowHealth') ? 0.03 : 1)); }
    // SWEEP THE MASTER LOW-PASS ('lp') OR HIGH-PASS ('hp') TO hz OVER sec, HOLD, THEN BACK HOME OVER back
    sweep(kind = 'lp', hz = 400, sec = 2, hold = 0, back = 1.5) {
      this.ensureCtx(); this._plan = null; const p = (kind === 'hp' ? this.nodes.hp : this.nodes.lp).frequency, t = this.ctx.currentTime;
      p.cancelScheduledValues(t); p.setValueAtTime(Math.max(1, p.value), t);
      p.exponentialRampToValueAtTime(Math.max(20, hz), t + Math.max(0.02, sec));
      p.setValueAtTime(Math.max(20, hz), t + sec + hold);
      p.exponentialRampToValueAtTime(this.filterHome(kind), t + sec + hold + Math.max(0.02, back));
      this.markSweep(t + sec + hold + back);
    }
    // DJ TRANSITION: THE FILTER MOVES OVER THE LAST bars OF THE PLAYING SECTION AND SNAPS HOME ON BEAT 1 OF THE NEXT
    sweepToNext(kind = 'lp', hz = 350, bars = 2) {
      if (!this.playing || !this.live.length) return this.sweep(kind, hz, bars * this.barSeconds, 0, 0.5);
      const pos = this.clock.pos(this.ctx.currentTime); let cur = this.live.filter((s) => s.startPos <= pos + 1e-6).pop() || this.live[0];
      const nxt = this.live[this.live.indexOf(cur) + 1];
      if (nxt && this.auto && this.byId.get(nxt.id).mood !== this.mood) cur = nxt;   // THE NEW MOOD COULD NOT MAKE THIS BOUNDARY: OPEN UP ON THE ONE WHERE IT STARTS
      const endPos = cur.startPos + this.sectionSeconds;
      this._plan = { kind, hz, startPos: endPos - bars * this.barSeconds, endPos };
      return this.runSweepPlan();
    }
    runSweepPlan() {   // (RE)DRAW THE PLANNED SWEEP FROM NOW ON; CALLED AGAIN WHEN THE TEMPO OR THE BOUNDARY MOVES
      const q = this._plan; if (!q || !this.playing) return;
      const now = this.ctx.currentTime, end = this.clock.timeAt(q.endPos);
      if (now >= end) { this._plan = null; return; }
      const start = Math.max(now, this.clock.timeAt(q.startPos)), p = (q.kind === 'hp' ? this.nodes.hp : this.nodes.lp).frequency, shut = Math.max(start + 0.05, end);
      p.cancelScheduledValues(now); p.setValueAtTime(Math.max(1, p.value), now); p.setValueAtTime(Math.max(1, p.value), start);
      p.exponentialRampToValueAtTime(Math.max(20, q.hz), shut - 0.03);   // OPENS JUST BEFORE THE DOWNBEAT, SO THE FIRST HIT IS NOT MUFFLED
      p.exponentialRampToValueAtTime(this.filterHome(q.kind), shut);
      this.markSweep(shut);
      return end;
    }
    markSweep(until) {   // WHILE A SWEEP RUNS, MIX CHANGES LEAVE THE FILTERS ALONE; AFTERWARDS THEY CATCH UP
      this._sweepUntil = until; clearTimeout(this._sweepTimer);
      this._sweepTimer = setTimeout(() => { if (this.ctx.currentTime >= this._sweepUntil - 0.01) this.applyFilters(0.3); }, Math.max(0, (until - this.ctx.currentTime) * 1000) + 40);
    }
    applyFilters(sec) {
      if (!this.nodes || this.ctx.currentTime < this._sweepUntil) return;
      this.rampExp(this.nodes.lp.frequency, this.filterHome('lp'), sec); this.rampExp(this.nodes.hp.frequency, this.filterHome('hp'), sec);
    }
    setVolume(v, sec = 0.1) { this.volume = clamp(v, 0, 1.5); if (this.nodes) this.ramp(this.nodes.out.gain, this.volume, sec); }
    suspend() { if (this.ctx && this.ctx.state === 'running') return this.ctx.suspend(); }
    resume() { if (this.ctx && this.ctx.state !== 'running') return this.ctx.resume(); }

    /* ----- MIX ----- */
    ramp(param, v, sec) {
      const t = this.ctx.currentTime;
      param.cancelScheduledValues(t); param.setValueAtTime(param.value, t);
      if (sec > 0) param.linearRampToValueAtTime(v, t + sec); else param.setValueAtTime(v, t);
    }
    rampExp(param, v, sec) {   // FOR FILTER CUTOFFS (SOUND EVEN WHEN SWEPT)
      const t = this.ctx.currentTime;
      param.cancelScheduledValues(t); param.setValueAtTime(Math.max(1, param.value), t);
      if (sec > 0) param.exponentialRampToValueAtTime(Math.max(1, v), t + sec); else param.setValueAtTime(v, t);
    }
    muteGain(l) { const L = this.mix.layers[l]; return (L.mute || (this.solo.size && !this.solo.has(l))) ? 0 : 1; }
    applyLayer(l, sec = 0.05) {
      if (!this.nodes) return;
      const ch = this.nodes.ch[l], L = this.mix.layers[l];
      this.ramp(ch.on.gain, L.on ? 1 : 0, sec); this.ramp(ch.vol.gain, clamp(L.vol, 0, 1.5), sec);
      this.ramp(ch.mute.gain, this.muteGain(l), Math.min(sec, 0.03) || 0.01); this.ramp(ch.pan.pan, clamp(L.pan, -1, 1), sec);
      this.ramp(ch.rev.gain, clamp(L.rev, 0, 1), sec); this.ramp(ch.echo.gain, clamp(L.echo, 0, 1), sec);
      // WOBBLE
      const W = L.wob, wf = W.on && W.target === 'filter', wg = W.on && W.target === 'gain', dep = clamp(W.depth, 0, 1), cut = clamp(W.cutoff, 80, 8000);
      this.rampExp(ch.wobF.frequency, wf ? cut : 20000, sec); this.ramp(ch.wobF.Q, wf ? 3 : 0.7, sec);
      this.ramp(ch.wobDepthF.gain, wf ? cut * 0.85 * dep : 0, sec);
      this.ramp(ch.wobG.gain, wg ? 1 - dep / 2 : 1, sec); this.ramp(ch.wobDepthG.gain, wg ? dep / 2 : 0, sec);
      if (ch.wobKey !== (W.on ? W.div : '')) this.startWobble(l, this.nextBeatTime());
      // CHORUS / FLANGER
      const M = L.mod, mode = M.mode, md = clamp(M.depth, 0, 1), mix = clamp(M.mix, 0, 1);
      const baseD = mode === 'flanger' ? 0.0028 : 0.018, amp = mode === 'flanger' ? 0.0024 * md : 0.007 * md;
      this.ramp(ch.modDelay.delayTime, baseD, Math.max(sec, 0.05)); this.ramp(ch.modDepth.gain, mode === 'off' ? 0 : amp, sec);
      this.ramp(ch.modOsc.frequency, clamp(M.rate, 0.02, 8), sec);
      this.ramp(ch.modFb.gain, mode === 'flanger' ? clamp(M.feedback, 0, 1) * 0.85 : 0, sec);
      this.ramp(ch.modWet.gain, mode === 'off' ? 0 : mix * 0.8, sec); this.ramp(ch.modDry.gain, mode === 'off' ? 1 : 1 - 0.5 * mix, sec);
      // KICK DUCKING: REDO THE DIPS IF THE AMOUNT CHANGED
      if (ch.duckWas !== L.duck) { const first = ch.duckWas === undefined; ch.duckWas = L.duck; if (!first) this.reschedDucks(); }
    }
    applyFx(sec = 0.05) {
      if (!this.nodes) return;
      const n = this.nodes, m = this.mix;
      if (n.revSpace !== m.reverb.space) {
        const first = !n.revSpace; this.reverbFor(m.reverb.space); n.revSpace = m.reverb.space;
        for (const k in n.revs) this.ramp(n.revs[k].gate.gain, k === n.revSpace ? 1 : 0, first ? 0 : REV_SWAP);
      }
      this.ramp(n.revRet.gain, clamp(m.reverb.ret, 0, 1.5), sec);
      this.ramp(n.delay.delayTime, ECHO_TIMES[m.echo.time].beats * this.beatSecondsOr(), Math.max(sec, 0.05));
      this.ramp(n.fb.gain, clamp(m.echo.feedback, 0, 0.9), sec); this.ramp(n.echoRet.gain, clamp(m.echo.ret, 0, 1.5), sec);
      this.applyFilters(sec);
      if (this.playing) this.ramp(n.master.gain, clamp(m.master, 0, 1.5), sec);
    }
    beatSecondsOr() { return this.beatSeconds || 60 / 140; }
    applyMix(mix, sec = 0.05) { this.mix = normalizeMix(mix); if (!this.nodes) return; for (const l of LAYERS) this.applyLayer(l, sec); this.applyFx(sec); }
    set(path, value, sec = 0.05) {   // ALSO layers.midbass.wob.on, layers.arp.mod.mode, layers.pad.duck ...   // e.g. set('layers.arp.rev', 0.4), set('reverb.space', 'shaft'), set('filter.lp', 800)
      const keys = path.split('.'); let o = this.mix; for (let i = 0; i < keys.length - 1; i++) o = o[keys[i]];
      o[keys[keys.length - 1]] = value;
      if (keys[0] === 'layers') this.applyLayer(keys[1], sec); else this.applyFx(sec);
    }
    setLayer(l, on, fadeSec = 2) { if (this.mix.layers[l]) { this.mix.layers[l].on = !!on; this.applyLayer(l, fadeSec); } }
    setSolo(l, on) { if (on) this.solo.add(l); else this.solo.delete(l); for (const k of LAYERS) this.applyLayer(k, 0.02); }

    /* ----- SNAPSHOTS ----- */
    setSnapshot(name, sec = 1.5) { const s = this.snapshots[name]; if (!s) return false; this.snapshotName = name; this.applyMix(copy(s), sec); this.emit('snapshot', { name }); return true; }
    saveSnapshot(name) { this.snapshots[name] = normalizeMix(copy(this.mix)); this.snapshotName = name; return this.snapshots[name]; }
    deleteSnapshot(name) { delete this.snapshots[name]; }
    exportPresets() { return { format: 'astral-mix-presets', version: 1, bpm: this.manifest ? this.manifest.bpm : 140, snapshots: copy(this.snapshots) }; }
    loadPresets(data) {
      if (!data || !data.snapshots) return false;
      this.snapshots = {}; for (const [k, v] of Object.entries(data.snapshots)) this.snapshots[k] = normalizeMix(v);
      return true;
    }

    /* ----- GAME TRIGGERS ----- */
    trigger(name, opts = {}) {
      this.triggers.add(name);
      if (name === 'timeSlow') { this._preSlow = this._preSlow || this.snapshotName; this.setTimeScale(opts.rate || 0.6, opts.glide == null ? 0.6 : opts.glide); this.setSnapshot('TimeSlow', opts.fade || 0.8); }
      else if (name === 'lowHealth') { this.ensureCtx(); for (const l of LAYERS) if (l !== '808' && l !== 'drums') this.ramp(this.nodes.ch[l].on.gain, this.mix.layers[l].on ? 0.35 : 0, 0.6); this.applyFx(0.6); }
      else if (name === 'deep') this.set('reverb.space', 'shaft', 1);
      this.emit('trigger', { name, on: true });
    }
    release(name, opts = {}) {
      this.triggers.delete(name);
      if (name === 'timeSlow') { this.setTimeScale(1, opts.glide == null ? 0.8 : opts.glide); this.setSnapshot(this._preSlow || 'Explore', opts.fade || 1.2); this._preSlow = null; }
      else if (name === 'lowHealth') { for (const l of LAYERS) this.applyLayer(l, 0.6); this.applyFx(0.6); }
      else if (name === 'deep') this.set('reverb.space', (this.snapshots[this.snapshotName] || this.mix).reverb.space, 1);
      this.emit('trigger', { name, on: false });
    }

    /* ----- READ-OUTS ----- */
    // WHAT IS PLAYING RIGHT NOW: { id, section, bar (1-8), beat (1-4), progress 0..1, nextId, queued }
    now() {
      if (!this.playing || !this.clock) return { id: null, nextId: this.nextId, queued: this.queued };
      const pos = this.clock.pos(this.ctx.currentTime);
      const cur = this.live.filter((s) => s.startPos <= pos + 1e-6).pop();
      if (!cur) return { id: null, nextId: this.nextId, queued: this.queued, starting: true };
      const into = Math.max(0, pos - cur.startPos);
      return {
        id: cur.id, section: this.byId.get(cur.id), progress: into / this.sectionSeconds,
        bar: Math.min(8, Math.floor(into / this.barSeconds) + 1), beat: Math.floor((into % this.barSeconds) / this.beatSeconds) + 1,
        nextId: this.queued ? this.queued.id : this.nextId, queued: this.queued, rate: this.clock.rateAt(this.ctx.currentTime),
      };
    }
    level(layer) {   // RMS 0..1 OF ONE CHANNEL (OR THE MASTER WITH NO ARGUMENT), FOR METERS
      if (!this.nodes) return 0;
      const an = layer ? this.nodes.ch[layer].an : this.nodes.meter;
      const d = an._buf || (an._buf = new Float32Array(an.fftSize));
      an.getFloatTimeDomainData(d); let s = 0; for (let i = 0; i < d.length; i++) s += d[i] * d[i];
      return Math.sqrt(s / d.length);
    }
    status() { return { playing: this.playing, cached: this.cache.size, loading: this.loading.size, errors: this.errors.slice(-5), mood: this.mood, intensity: this.intensity, auto: this.auto, rate: this.rate, triggers: [...this.triggers] }; }
  }

  const MusicEngine = {
    create: (opts) => new Engine(opts),
    Engine, LAYERS, PATTERNS, MOODS, KICKS, REVERBS, ECHO_TIMES, WOB_DIVS, MOD_MODES, DEFAULT_GAIN,
    util: { RateClock, pickNext, defaultMix, normalizeMix, defaultSnapshots, PATTERN_ENERGY },
  };
  root.MusicEngine = MusicEngine;
})(typeof window !== 'undefined' ? window : globalThis);
