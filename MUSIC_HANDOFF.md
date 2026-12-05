# Handoff: Astral Relicism music system (MusicEngine + DJ Booth)

Paste or attach this file at the start of a new chat. It contains everything needed to continue. You don't need the old conversation.

**Who:** MK (DJ name: **Lil Neutrino**). Claude's DJ name is **DJ Fast Fourier**, a running joke worth keeping.
**What:** the base exploration music for *Astral Relicism*, MK's plain-JS Metroidvania (Tauri desktop app first, in-browser on itch.io second). The music is **finished and exported as stems**. The next job is code.

---

## 1. Next task

Build, in this order:

1. **`MusicEngine.js`**: a shared, UI-free, plain-JS module on the Web Audio API. It's used by both the OSW DJ Booth and the game.
2. **DJ Booth**: a new tool/tab in **OnionStudioWizard (OSW)** that controls the engine and saves `mixPresets.json`.
3. **FX rack**, adding one effect at a time.
4. **Game integration** in the `AstralRelicism` repo, plus a few game-state triggers.
5. Later: the **FX one-shots** file (Section 8).

**Before writing code, look at the OSW repo** (`mkb0020/OnionStudioWizard` on GitHub) so the booth matches how the other tools are built: framework, tab/tool system, file layout, and styling. The repo has a `BRIEFME.md` with goals and a to-do checklist. Read it, add the music tasks to it, and check them off as you go.

---

## 2. MK's preferences (follow these)

- **Plain JS** for the game and engine. OSW is a **Tauri** app on a **Windows** Dell laptop and is for personal use only.
- **Pen-only controls:** MK uses an XP-PEN tablet from the couch. The booth needs big drag sliders and knobs and must not require the keyboard. The tablet's scroll wheel and shortcuts are already assigned to other things.
- **Push new OSW features straight to `main`** (no branches).
- Visual style: sci-fi/cyberpunk. Palette includes 170032, 37025a, 830cde, A55AFF, 764ba2, 667eea, c4b5fd, dc4ce8, ff69b4, c71585, FFC7FF, ff6200, 67FEBD, 00ffff, 58e84c, fecd39, 9090C0, C4C3D0.
- Music direction: dark, dreamy, ethereal, underground. Trap beat, explicitly **not techno**. It has to stay background music and must not sound like generic game or anime music.

---

## 3. Music facts

- **140 BPM, 4/4, D minor.** 1 bar = 1.7142857 s. **1 section = 8 bars = 13.7142857 s.**
- **30 sections**, all 8 bars long, all starting and ending on chords that lead back to D minor, so **any section can follow any other**.
- Two **moods** (from the arps):
  - **Lunar**: D natural minor, lighter and crystalline. For exploring and calm areas.
  - **Sanctum**: D Phrygian / harmonic-minor colors (Eb, Db, Ab), darker. For deeper areas and tension.
- **Chord groups** (each chord lasts 2 bars):

| Group | Chords |
|---|---|
| Lunar bars01-16 | Dm → Bb → F → C/D |
| Lunar bars17-24 | Bb → C → Dm → A |
| Lunar bars25-32 | Dm → Bb → F → C (slow, half-speed feel) |
| Sanctum bars01-16 | Dm(b2) → Ebmaj7 → Bbm → A |
| Sanctum bars17-24 | Gm → Ebmaj7 → Bbm → A |
| Sanctum bars25-32 | Dm → Dbmaj7 → Cm → A (slow) |

- **5 drum patterns** (2-bar patterns, looped to 8 bars):
  - `A_original`: main groove
  - `B_explore`: sparse, sits under gameplay
  - `C_bounce`: busier, more energy
  - `D_tension`: rolling hats with a snare build
  - `E_breakdown`: near-empty, for quiet moments and transitions
- **Section numbering:** section `id` 1–30 runs through the 6 chord groups in the table order above (Lunar ×3, then Sanctum ×3). Within each group, the drum patterns go A→B→C→D→E. So `id = group*5 + pattern + 1` (0-based group and pattern).
- **Lead melodies** (`leadMelody` in the manifest):
  - `L1_flute`: the original trap flute, MK's favorite
  - `L1_answer`: the flute's answer phrase
  - `L2`
  - `L3_slow`
  - `S1`
  - `S2`
  - `S3_slow`

  All are written in the same "trap flute" rhythmic style. In group 1 the lead alternates between flute and answer by drum pattern.

---

## 4. Files on MK's laptop

Root: `C:\Users\mkb00\PROJECTS\GitRepos\OnionStudioWizard\src\assets\audio\music\` holds the WAV masters. The **OGG versions** are in `...\audio\music_ogg\` (Vorbis q6, about 9× smaller, sample-exact length).

| Folder | Layer | Files |
|---|---|---|
| `beats/` | drums | 5 (`drums_A_original` … `drums_E_breakdown`) |
| `808/` | 808 sub bass | 30 |
| `bass/` | mid-bass (growly, 150–300 Hz) | 30 |
| `pads/` | pad (sustained chords, F3–F4) | 30 |
| `arps/` | arp (Lunar/Sanctum) | 30 |
| `leads/` | lead (flute-style) | 30 |

Section file names: `<layer>_<NN>_<Mood>-<chordGroup>_<drumPattern>.ogg`, e.g. `arps/arp_07_Lunar-bars17-24_B_explore.ogg`. (Layer prefixes in file names: `808`, `midbass`, `pad`, `arp`, `lead`, `drums`.)

**`manifest.json`** sits in `music_ogg/`, with paths relative to it. Its shape:

```json
{
  "bpm": 140, "key": "D minor", "beatsPerBar": 4, "barsPerSection": 8,
  "sectionSeconds": 13.714285714285714,
  "drums": { "A_original": "beats/drums_A_original.ogg", "...": "..." },
  "layers": ["drums","808","midbass","pad","arp","lead"],
  "sections": [
    { "id": 1, "mood": "Lunar", "chords": "bars01-16", "drums": "A_original", "bars": [1,8],
      "808": "808/808_01_...ogg", "midbass": "bass/midbass_01_...ogg", "pad": "pads/pad_01_...ogg",
      "arp": "arps/arp_01_...ogg", "lead": "leads/lead_01_...ogg", "leadMelody": "L1_flute" }
  ],
  "leadMelodies": { "L1_flute": "original trap flute", "...": "..." }
}
```

Drum audio for a section comes from `manifest.drums[section.drums]`.

---

## 5. Audio facts the engine depends on

- **Schedule by time, never by buffer length.** 13.714 s isn't a whole number of samples, so files are alternately 658,285 and 658,286 samples (48 kHz). Start section *n* at `t0 + n * sectionSeconds` on the AudioContext clock and nothing drifts.
- Every file starts exactly on beat 1, with a 1 ms fade-in and 4 ms fade-out at the cuts (no clicks).
- **Cuts are hard edges:** reverb and release tails were cut off at section boundaries. Use about a **50 ms crossfade** when switching sections. Better still, apply reverb live in the engine so tails continue naturally.
- **Every layer is peak-normalized to −1 dBFS** (GarageBand normalized every export), so **the files don't carry the mix balance.** Set volumes in code. A starting balance that sounded good in the preview, as linear gains: drums 0.5, 808 0.5, mid-bass 0.28, pad 0.22, arp 0.32, lead 0.33.
- **Turn the pad down (about ×0.6) in Sanctum sections.** The Sanctum arp sits in the same range (D3–Eb4).
- The arp instrument doesn't respond much to velocity, so its "soft" and "medium" versions sound alike. Get dynamics from gain.
- The mid-bass was high-passed at 70 Hz (its low end was doubling the 808). The 808 covers the sub, and the mid-bass carries the bass line on phone and laptop speakers.
- No MP3, because encoder padding causes gaps. OGG works in Chrome, Edge (Tauri WebView2 on Windows), Firefox, and Safari 18.4+.

---

## 6. MusicEngine.js: agreed design

- Loads the manifest and decodes buffers (lazily or by mood, so all 155 files don't have to decode up front).
- **One AudioBufferSourceNode per layer per section,** all started at the same scheduled time.
- **Per-layer channel:** gain → pan → insert FX → sends (reverb/echo) → master bus. Mute and solo.
- **Section sequencing ("Auto DJ"):** pick the next section by the current **mood** (Lunar/Sanctum) and **intensity**, with rules like never repeating the previous section and fitting in a breakdown regularly. A manual mode can queue a specific section. Switches happen at the section boundary, or at the next bar for urgent changes.
- **Layer fades:** e.g. exploring = drums (sparse) + 808 + mid-bass + pad + arp with no lead. Bring the lead in for big moments, since holding back the melody makes it feel earned.
- **Mix snapshots:** named presets (Explore, Tension, Sanctum, Cutscene, TimeSlow) holding per-layer gains, pans, sends, and FX settings. The engine crossfades between them over a given time. The booth saves them to **`mixPresets.json`**, and the game loads the same file.
- Simple game API, e.g. `engine.setMood('Sanctum')`, `engine.setSnapshot('Tension', 2.0)`, `engine.setLayer('lead', true, fadeSec)`, `engine.trigger('timeSlow')`.

### Game-state ideas MK liked

- **Time snail** (a creature that slows time when Nova gets near): music slows down with lower pitch (playbackRate), a darker filter, and longer reverb.
- Deeper in the labyrinth: bigger cave reverb.
- Low health: everything muffled except the 808 and kick.
- Entering Sanctum: a breath-transition FX, then a crossfade to the Sanctum snapshot.

---

## 7. DJ Booth (OSW tool): agreed design

- **6 channel strips:** volume fader, mute, solo, pan, reverb send, echo send. Pen-friendly.
- **FX rack** (all Web Audio native, except bit-crush):
  - **Reverb:** a ConvolverNode with an impulse response generated in code. Presets: small tunnel, cavern, endless shaft.
  - **Echo:** tempo-synced DelayNode with feedback (dotted 8th, quarter).
  - **Flanger/chorus:** a short modulated delay with an LFO. Good on the arps.
  - **Wobble:** a tempo-synced LFO (1/4, 1/8, triplets) on filter cutoff or gain. Good on the mid-bass.
  - **Filter sweep:** low-pass/high-pass, for DJ-style transitions.
  - **Sidechain-style ducking:** pad and arp dip a little on each kick. Kicks land on the drum pattern's kick steps, listed below.
  - **Bit-crush/glitch:** needs an AudioWorklet. Do it later, for creature zones.
- **Section deck:** pick sections manually, or turn on Auto DJ to hear the game's shuffle.
- **Snapshot buttons:** save, recall, and compare. Export `mixPresets.json` for the game.

Kick steps (16ths, 32 steps = 2 bars, repeating 4× per section), handy for ducking:
- A_original: 0, 6, 10, 16, 22, 25, 27
- B_explore: 0, 10, 16, 26
- C_bounce: 0, 3, 7, 10, 16, 19, 22, 27
- D_tension: 0, 6, 10, 14, 16, 20, 22
- E_breakdown: 0

---

## 8. Still to do after the engine: the FX file

MK has a separate recording, `Labyrinth_Type_Beat_-_FX.wav` (140 BPM bars), with silence between sounds. It needs cutting into one-shots, and the musical ones need their pitch checked against D minor and the two moods:
- Bars 1–4: **breath transition.** Bars 1–2 are the inhale (build into a change) and bars 3–4 the exhale (the "drop"). MK uses this for transitions a lot.
- Bars 9–24: **cave drips** (one-shots).
- Bars 29–36: **descending chime glissando** (like dragging a hand down bell chimes).
- Bars 41–56: **creepy music box**, pairs with Sanctum.
- Bars 61–76: **vocal chops**.
- Bars 81–88 and 93–113: **creepy-crawly / glitchy creature sounds**.

MK will need to re-upload that file in the new chat.

---

## 9. Already decided (don't redo)

- MK's separate simple "bass" track (built on Dm-Bb-Gm-A) was **dropped**. It clashed with the 808 and with Sanctum, and the mid-bass replaced it.
- MK's GarageBand instruments for the 808 and mid-bass sound an octave below standard MIDI pitch. Everything has already been checked and corrected, so the stems are final.
- MK's GarageBand workflow is iPhone-only. MIDI gets moved over via OneDrive and imported one file at a time, so MK prefers **one combined file** over many small ones.
