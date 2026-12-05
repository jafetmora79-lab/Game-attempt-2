# Phase 2 - The Feeding Grounds: report

Live game: https://jafetmora79-lab.github.io/Game-attempt-2/  -  Developer room: https://jafetmora79-lab.github.io/Game-attempt-2/dev.html  -  Offline zip: https://jafetmora79-lab.github.io/Game-attempt-2/download/BredToKill_dev_room.zip

**The campaign now plays: NEW GAME -> Feeding Grounds hunt -> extract -> laboratory exchange (sell / keep) -> evolve Stage I -> II -> first fight against the Leech -> back to the lab and the hunt.** The old Training Chamber is still in the code (and the dev room) but the campaign uses the hunt.

## Loop, as built
1. **Hunt** (Stage I: bite, jump, drop-through, harvest). Entry chamber is safe. Crossing x=440 opens **Wave 1** (4 crawlers from doors A1/A2); crossing the hall at x=1010 opens **Wave 2** (4 crawlers + 2 shellbacks from B1/B2). Clearing wave 2 unlocks the gate to the **deep containment** where **Wave 3** (crawlers, shellbacks, 3 skitters, improved drop rates x1.5) starts at x=2010.
2. **Collect**: kills drop physical materials that fall, bounce and rest on the floor/platforms; walk over them (small magnet) to carry them. Four optional sample tanks (hold F ~1.2 s): muscle x2, neural, rare organic sample. Held items are separate from banked lab inventory.
3. **Extract** with E beside X1 (x~1800) or X2 (deep end): held items are banked (`save.inv`). **Knockout** instead: the specimen is rescued, loses 40% of what it carried (`BTK.HUNT_CFG.koLoss`), wakes at the entry with 60% HP and 2 s of invulnerability. Never a game over, nothing blocks progression.
4. **Laboratory exchange**: five materials with stored count, price, sell quantity, and the evolution requirement per row; sell one row, sell all surplus (keeps what evolution needs), see money. Selling bone or biomass below the requirement is a visible trade-off (a warning is shown).
5. **Evolve** Stage I -> II costs 7 biomass + 2 bone (the first sector drops at least 8 biomass and 2 bone), uses the existing evolution clip, new anatomy/collision/stats/attacks, then unlocks the **first official fight vs the Leech** (button in the lab and on the evolution card). After the fight: BACK TO THE LAB -> hunt as Stage II.
6. **Contracts** (`data/contracts.js`, data-driven): Population Control (8 crawlers, $50), Armor Research (3 shellbacks, $90), Defensive Research (block 5, $80, Stage II+ only), Predator Trial (4 skitters, $140), Containment Breach (survive 90 s, $70). The next contract the form can actually perform is assigned each hunt; bonus is paid once per contract, and loot chances fall 30% per extraction (min 35%) to discourage farming.
Headless bot clears waves 1-2 in ~80 s with no knockouts and carries 13 biomass + 3 bone. A human taking waves, loot, the lab and the evolution clip should land inside the 2-3 minute target (not measured with a human).

## Enemies (approved designs; concept sheet `assets/source/feeding_refs/creatures_concept.png`)
| | HP | Behaviour | Telegraph / attack | Drops |
|---|---|---|---|---|
| Crawler | 6 | patrols slowly; flees when hurt or by chance; snaps weakly when cornered | 20-tick lunge wind-up, hit box ticks 20-28, 2 dmg | biomass (+40% 2nd, 12% muscle) |
| Shellback | 12 | patrols; **seals** (invulnerable, bites glance off with CLANK) when you get close; opens only to bite, and is vulnerable while biting and recovering | 24-tick open, hit ticks 24-34, 4 dmg, 60-tick recovery | bone (+35% 2nd, 50% biomass) |
| Skitter | 8 | fast; keeps its distance; hops onto platforms; crouches (telegraph) then **leaps**; retreats afterwards | 26-tick crouch, arc leap, hit box while rising/airborne, 3 dmg, 34-tick recovery | neural (+30% 2nd, 10% rare) |
Anti stun-lock: max two organisms attack at once, 50 ticks of invulnerability after every hit, per-enemy cooldowns (90-120 ticks), enemies' hits cannot chain.
Pushboxes: enemies are soft-separated from the player (the player can jump over them); hurtboxes and hit boxes are per type and drawn by the dev overlays (green/blue sealed shell/red hit).

## Player forms rebuilt to match the reference sheet (correction)
The Stage I-V/007 sprites did not match the reference (floating pixels, holes between limbs, thin ragged limbs). They are now **extracted from the reference sheet at native density** (`tools/extract_forms_ref.py`: block-sampled, dark-biased so outlines survive, only isolated specks removed) and every frame is **derived from that base** with pixel-row work instead of re-drawn by a generator:
idle = breathing (feet planted), walk = leg bands lifting in alternation + body bob + 1 px sway (`tools/build_form_frames.py`), evolution clips = shake, whiten, ordered-dither dissolve into the next form, settle (13 frames), Stage VI / Specimen 007 sheets = lunge/lean/squash/stretch derived with the same frame counts so moves still line up (`tools/build_007.py`). Hit/hurt boxes were re-audited (`docs/HITBOX_AUDIT.md`): 007 bite/strike boxes match the new art; the Tendril Lash streak remains an engine-drawn effect. Stage II first-fight balance shifted slightly (normal 9%, hard 70%).
The 5 PixelLab walk jobs (15 credits) were generated but rejected - the model changed the design in motion - so they are unused.

## Asset inventory
* Environment: terrain 53, props 32, foreground 34 pieces (atlas 512x465), far/mid 903x270, rear 1100, foreground 1500.
* Creatures: `assets/sprites/{crawler,shellback,skitter}/base.png` (extracted from the approved sheet at native density: 48x25, 60x44, 76x56), 14 animation strips in `assets/enemies/`.
* Material icons (5, 8x7, drawn in code), HUD held-materials/contract/extraction readout, lab exchange screen.

## Animation inventory (frames, fps) - `tools/build_enemies.py`
Crawler: idle 8 (6), move 8 (9), attack 8 (12), death 9 (9). Shellback: idle 8 (5), move 8 (7), attack 9 (11), defend 6 (12, procedural: shell lowers, legs tuck), death 9 (8, procedural flip onto its back). Skitter: idle 8 (6), move 8 (12), tele 3 (14, crouch from its death frames), leap 2 (8, stretched pose; the engine draws the arc), death 9 (9). 13 generated by PixelLab, the rest derived. Only isolated pure-white AI specks were removed (idle of crawler/skitter); no dark/brown/grey pixels were keyed.

## PixelLab expenditure (Phase 2)
Balance before: 1,912 (account total 2,000). Balance after the creatures: 1,896 (16 spent); after the rejected form-walk jobs: **1,881** (31 spent in Phase 2). (13 first-pass animation jobs at ~1 credit each + 3 retries: Shellback defend/death/attack with stronger prompts). One request (Skitter leap, 9 frames) returned HTTP 422 and was free; retried at 8 frames for 1. Feeding Grounds cap 250, used 31. Shellback defend/death retries were mostly unusable (the model kept the creature almost static), so the final defend/death are procedural. Ledger: `docs/PIXELLAB_LEDGER.md`, `docs/pixellab_ledger.csv`. Project total spent: 60 of 2,000.

## Environment, camera, parallax, level
(as delivered in the earlier part of this phase - see the sections below.)

The sixth image (complete Feeding Grounds concept) was not attached; the environment is built from the five modular sheets.

## Art pipeline (no PixelLab credits)
The reference sheets are AI "pixel art" on a ~4 px grid with baked backgrounds. Nothing was globally keyed: `tools/build_feeding.py` finds the grid phase, resamples 1:1 to native pixels, splits sheets by connected components (dark interiors are kept because the mask is built from background connectivity, not colour), packs a 512x465 atlas (`assets/feeding/atlas.png`, rects in `data/feeding_atlas.js`) and builds seamless layer strips (ordered-dither crossfade across the seam, 96 px overlap).
* terrain 53 pieces, props 32, foreground 34, far 903x270, mid 903x270, rear 1100 (baked from props, green-graded), foreground 1500 (baked silhouettes).

## Layers (all factors configurable: `BTK.feedingLevel.parallax`, sliders in the dev room)
far 0.15 - mid 0.40 - rear 0.70 - world 1.00 - foreground 1.25. Integer-pixel offsets, nearest neighbour only. `docs/screenshots/fg_06_five_layers_isolated.png` shows each layer alone and combined.

## Level (data/feeding_level.js, handcrafted, 2880 px = 6 screens; first sector 1920 px = 4 screens)
Entry chamber (safe) -> hunting floor (platform steps 28/56) -> containment hall (84 px catwalk run, doors B1/B2, samples S1/S2) -> extraction (X1) -> gate (closed until the first hunt is done) -> deep containment (doors D1-D3, samples S3/S4, extraction X2). Collision is only `solids` + one-way `platforms`; railings, supports, pipes and props never collide. Drop through with crouch + jump.
Stage I jump = 39 px high and ~28 px long, so the level keeps every step <= 28 px with <= 6 px gaps. `tools/reach_test.js` proves by simulation that Stage I reaches all 15 platforms, that drop-through works, the camera clamps and does not bounce on jumps, and the gate stops the player.

## Camera (src/hunt.js HuntCamera)
Dead zone 24 px, look-ahead 40 px (eased), smoothing 0.14, max 7 px/tick, vertical range 0..-40 with a 14 px vertical dead zone. Integer output. All tunable live in the dev room.

## Developer room additions (dev.html)
hunt preview + form selector, per-layer toggles, parallax factor sliders, camera speed / dead zone / look-ahead, terrain collision overlay, camera box overlay, deep-gate toggle, instant extraction, restart, FPS (existing), asset inspector (whole atlas on five backgrounds). Enemy spawn / behaviour / drop / wave-difficulty / animation-comparison tools arrive with E-G.

## Screenshots (docs/screenshots)
`fg_01_entry_chamber`, `fg_02_hunting_floor`, `fg_03_containment_catwalks`, `fg_04_extraction_gate`, `fg_05_collision_overlay`, `fg_06_five_layers_isolated`.

## Tests
`node tools/sim_test.js` ALL PASSED - `node tools/accept_test.js` ALL PASSED - `node tools/reach_test.js` ALL PASSED (championship combat unchanged; combat.js only gained a floor lookup and free-facing option used by the hunt).

## PixelLab expenditure
Phase 2 so far: **0 credits**. Project total unchanged at 29 of 2,000 (Feeding Grounds cap 250). See `docs/PIXELLAB_LEDGER.md`. Account balance was not queried (nothing spent).

## Known issues
* Skitter *leap* has only two stretched poses (the PixelLab leap frames grew spurious antennae and were rejected); the arc is code-driven. Shellback defend/death are procedural.
* The animation strips are AI-generated; the Crawler's mouth drifts a little in later crawl frames.
* Human playtime to first evolution and enemy tuning are bot-measured only; no keyboard play-test by a human yet.
* Samples are one-shot per hunt. Contracts are chosen automatically (no board). Only Stage I->II evolution has a requirement defined; Stage II+ hunting works but has no further evolution cost yet.
* Audio is synthesised placeholder: machinery hum, distant growls, steam, door, footsteps, loot chime.
* Atmosphere: bubbling tanks (particles from sample tanks), steam jets, flickering red lamps, door glow, dust motes; the baked far/mid layers do not animate.
* The developer room never writes the campaign save (extraction/evolution there are sandboxed).
* Browsers may cache old JS after an update; hard-reload (Ctrl+F5) if the build looks out of date.

## Tests
`node tools/sim_test.js`, `node tools/accept_test.js` (championship combat), `node tools/reach_test.js` (traversal, camera, gate), `node tools/hunt_test.js` (22 checks: waves, drops, shellback seal vs exposure, knockout rescue, anti stun-lock, extraction, contracts per form, door spawn height): **all pass**. In-browser: scripted run hunt -> extraction -> lab sell -> evolve -> card -> Leech fight verified end to end.
