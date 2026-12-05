# Phase 6 - narrative, cinematic intro, tutorial and atmosphere (build v63)

PixelLab credits spent this phase: **0** (balance unchanged, 1549). No new art was made. Everything here is code, data and synthesized sound.

## What exists now
| Piece | Files | Notes |
|---|---|---|
| Cinematic sequencer | `src/cine.js`, `data/cinematics.js` | Timeline player: scene duration, layered backgrounds, sprite layers, camera centre + slow zoom, fades, typed text, sound events, immediate skip. State name `cine`. The `intro` definition is 5 scenes, 34 s. Plays only after NEW GAME (never on CONTINUE). Any other cutscene can be added as another entry in `B.Cine.defs` and started with `game.beginCine(id, onDone)`. |
| Terminal messages | `data/messages.js`, `src/msgs.js`, MAIL tab in the terminal | Plain data entries with a `when(save, Lab)` predicate; unlocked by real milestones, toasted once, unread dot on the terminal. Save: `msgs`. Old saves unlock what is already true silently. |
| Tutorial | `src/tutorial.js` | Flag machine inside the real campaign, see below. Save: `tut`, `anticipated`, `cineSeen`. |
| Lab power | `L.power`, `L.drawPower` (labui.js) | 0..1; stations light in order (generator, terminal, analyzer, medical, chamber) with brief flicker. Used by cinematic scene 3 and the first lab visit. |
| Audio | `src/audio.js` | See `docs/AUDIO.md`. |
| Atmosphere | labui.js, main.js | Lab dust motes + periodic steam with sound; title dust; arena crowd murmur / cheer / roar / gasp / groan tied to hits, low health, KO, victory and defeat. Existing lab effects (bubbles, CRT, LEDs, steam, lamp flicker, DNA monitor) were kept. |

## Tutorial state machine
Flags (in order): `opened, read, hunting, moved, jumped, attacked, collected, extracted, fed, evolved, invited`. Each is set by a real event: the chamber panel opened/closed, a hunt started, the player moved 36 px, pressed jump, pressed an attack, holds a drop, the extraction ran, material was fed, the stage reached II, the invitation was read. Setting a flag sets every earlier one, so out-of-order play never traps anyone. The current step is the first unset flag. Prompts use the real key bindings (`Input.label`). Nothing is granted and no control is disabled. Skip: the SKIP button on the lab banner or SKIP TUTORIAL in the hunt pause menu. Old saves get `tut = {on:false, legacy:1}`.
First evolution: the first time the real Stage II requirements are met the chamber shows an anticipation sequence (heartbeat, rising bubbles, flickering power, red pulse, WARNING banner, short alarm). It never evolves by itself. After the normal evolution animation the three-line GENETIC ANALYSIS COMPLETE report types in over the lab. The championship invitation arrives as a message when `canEnter(leech)` becomes true; the Leech then appears through the existing opponent presentation.

## Not done / limits
* **Audio quality was not heard.** All sound is synthesized with Web Audio; automated tests and browser smoke runs cannot judge it. Levels, loop seams and the mix need a human listen. Cinematic timing was checked only by stepping scenes in the browser pane and viewing frames.
* Lab fans and a dedicated terminal-activation animation were not added (no art; the existing glow/scanline reaction is used).
* Feeding Grounds got only the audio ambience scene (drips, creaks, distant calls); the level art already has its own steam/flicker layer.
* The tutorial was exercised by unit tests (flag machine) and by driving the real game through the browser pane in short hops (new game, skip, chamber, hunt start, message tab, anticipation banner). A full hand-played run through extraction, feeding and evolution was not done.
* Repo rename to `bred-to-kill` was still pending at the time of this build (the old URL is live).
* Initial load impact: about 45 KB of extra script (uncompressed). `assets/ui/intro_bg.png` (136 KB, already in the repo) is now fetched lazily when the cinematic starts. No new binary assets.

## Tests
`node tools/narrative_test.js` (new: save validity, legacy saves, flag machine, skip, message unlocks and wording, cinematic length 30-40 s, skip, only approved art) plus all earlier suites.

## Follow-up (v61): music, rounds, Leech animation, portraits
* **Music**: seven synthesized tracks (menu, lab, hunt, Leech fight, Butcher fight, Leech intro, Butcher intro), see `data/music.js` / `src/music.js`. Fight music starts with the countdown, stops at each knockout and restarts each round. Pause ducks it. Rendered offline to check levels (peaks 0.25-0.94, no clipping); **nobody has listened to it**, so tune by ear.
* **Three rounds**: best-of-three with round pips beside the timer, ROUND n banner, per-round reset, a hurt specimen starts every round hurt, result screen shows "Rounds won 2 - 1". `node tools/rounds_test.js`.
* **Leech**: all 14 animations regenerated procedurally from the approved clean pose (0 credits). Reach of the four attacks was widened to match the longer lunge. Strip cell is now 168x104.
* **Portraits**: the Leech, Butcher and Specimen 007 portraits are rebuilt centred on the head (`tools/build_portraits.py`).
* **Butcher colour grade (v62)**: measured value (brightness) of the Butcher was .54 mean / .97 highlights against .25-.28 for the Stage sprites and .19 for the pit, and his hue was more orange. `grade()` in `tools/build_butcher.py` now applies a value curve, 16% less saturation and a 5 degree shift toward crimson to every strip. Pixel grid was already identical (1:1, same run lengths), so only colour changed. Re-run the build to regrade after any pose change; never grade twice.
* **Outline (v63)**: the Stage sprites and 007 have a dark edge ring (brightness .10); the Butcher had .45 and the Leech .60, so they looked cut out. `tools/outline.py` darkens every edge pixel to a deep shade of its own hue (no growth) and is applied in `build_butcher.py` (inside `grade()`) and `leech_rig.py`.
