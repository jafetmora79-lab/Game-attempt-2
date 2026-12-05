# Phase 5 - The Butcher (build v47)

Live: https://jafetmora79-lab.github.io/Game-attempt-2/  |  Dev room: /dev.html  |  Animation review: /butcher_review.html

**PixelLab credits spent in Phase 5: 5** (one test of the overhead cleaver with `animate-with-text-v3`, rejected: the arms barely lifted and the cleavers turned into claws; the 256 px canvas limit leaves a 255 px-wide sprite no room). Balance 1549 / 2000; 95 of the 100-credit budget remain. The animations stay procedural. Every frame comes from the approved Butcher art cut into limbs and re-posed by `tools/butcher_rig.py` + `tools/build_butcher.py`, so the design (biological cleaver forelimbs, bone armour, burgundy flesh, ivory bone, amber eyes; no extra limbs, horns or eyes) is the approved pixels themselves.

## What was built
- Second championship opponent, Stage III fight in The Pit. Beating him for the first time unlocks the Stage IV evolution requirement (`evolve[3].beat = 'butcher'`). Rematches pay 90 and add no milestone; wins are saved (`beaten`).
- Sprite: native facing right, 255x122 cell, anchor (125,109), hard edges, transparent. Ink height 107 px vs 81 px for the Stage III form (+32%; width 196 vs 97 because of the spread cleavers). Checked side by side in the dev room.
- Animations: idle 8, walk 8, crouch 4, jump 6, attack 6, high (overhead) 8, low (ground sweep) 8, special CRUSHING CHARGE 8, block 4, low block 4, hit 4, guard break 4, KO 8, victory 8.
- Personality (`def.ai`): slow (speed 1.1 vs 1.35), 96 HP vs 80, telegraphed strikes (>= 10 ticks startup), 12+ ticks recovery, mostly attack/high/low. The AI only sees the opponent through its reaction-delayed snapshot.
- Reusable intro (`src/intro.js`): data from the opponent's `intro` block (round, name, text, style, art, background). About 6 s, skippable by any key or click, canvas-only effects (parallax drift, art slide, dust, lamp flicker, typed text, fade). Played once per session per opponent; rematches skip it. Opponent assets load on demand only.
- Dev room lists the Butcher; `butcher_review.html` shows every animation looping with the feet line, anchor and optional hurt/hit boxes, plus each strip PNG.

## v48 rig improvements
Pose-driven additions to the rig, no new art: a visible overhead wind-up (arm lifted and moved back so the blade stands above the head), anticipation dips, leg weight shifts on strikes, dithered motion smears along the cleaver swing (attack, high, low, charge), and hard-pixel dust on impacts and the charge. Cell is now 258x143, anchor (125,130).

## v49 final animation pass (0 additional credits; total Phase 5 PixelLab spend stays 5)
- **Rig rebuilt** (`tools/butcher_rig.py`): 13 parts instead of 6 - torso; head + jaw; each cleaver arm as shoulder/upper limb + biological cleaver; each leg as thigh + shin + foot claws. Parent/child joints (forward kinematics) so a shoulder moves its cleaver. Each part is composed into one rigid transform and resampled once with nearest neighbour (no blur). Parents keep a 3 px collar under their child so joints stay closed; a repair pass closes 1 px seams and drops stray pixels. Rest pose reproduces the approved sprite (20 px differ, all seam fill).
- **Planted feet:** two-bone IK on both legs; walk strides equal the engine speed (walk is now 5 ticks per frame), so feet do not slide. Cleaver tips use a continuous planted-tip constraint instead of the old snap clamp.
- **Per-pose layering:** `behind` / `front` lists per pose (e.g. the raised overhead cleaver and the block guard are drawn in front).
- **Timing:** attack 8-6-2-4-6-10 ticks, overhead 6-7-9-8 wind-up, 3-tick strike, 14-tick recovery, sweep 6-8-8 then 3-3, charge unchanged. Moves are poses, not tweens: slow anticipation, fast execution, brief impact, controlled recovery.
- **Combat sync:** `tools/butcher_reach.py` prints the visible blade bounds for each frame; hitboxes were set to match (attack box 44..124 x -58..-12, overhead active only on the descending strike f4 with a box that still misses a crouching Stage III, sweep 40..134, charge 18..132). Checked in the dev room: damage lands on the first active frame, never during the wind-up (attack f2, overhead f4, sweep f3).
- **Review:** `butcher_review.html` now has a "motion smears + dust" toggle; effects off shows the raw movement (`NOFX=1 python -m tools.build_butcher`). Balance after retiming: Stage III vs Butcher 32% normal / 62% hard (hp 106, strikes 8/13/9).
- **Improved:** idle (independent jaw, shoulders, cleavers, planted feet), walk (alternating IK steps), crouch (folding legs), attack (cocked back then thrust), overhead (clear raise, hold, crash), sweep, charge (stride coordination), block (crossed guard), hit (larger local recoil), KO (progressive buckle), victory.
- **Remaining limitations:** raised blade in the overhead reads as a crest behind the head at 1x; shin/thigh pixels get ragged at deep knee bends because the legs are cut from one painted image; no hand-painted in-betweens (repair is algorithmic, not LibreSprite); the charge's actual displacement is engine-driven and its feet cannot be planted.

## Balance (v47 numbers; see v49 above for the current ones) (AI vs AI, Stage III vs Butcher, 60 fights each)
Normal 33% win (avg 41 s), hard 62% (53 s). Winnable with good play, not a gift.

## Manually corrected frames
No hand-edited pixels. Algorithmic fix: the cleaver tips used to sink up to 15 px below the floor in block 1/3, low block 1-3 and special 2-5; the rig now swings the arm in whichever direction clears the floor with the smallest rotation. All 14 strips now rest on the same ground line (feet baseline 9 px under the anchor); only walk frame 7 and attack/high strike frames lift above it, as intended. Sheet height was trimmed from 137 to 122 px.

## Tests
`tools/butcher_test.js` (sheet sizes, frame counts, move sanity, AI, balance), updated `campaign_test.js` and `lab_test.js` (ladder, Stage III to IV, rematches, migration). sim, accept, hunt, reach, ui_smoke all pass. Screenshots: `docs/screenshots/phase5/`.

## Known limitations
- Block / low block frames read as a hunched pose with the cleavers pulled in; they are clear in motion but less detailed than the strikes.
- Limbs are rotated whole (no inbetween redraws), so fast strikes look stiff on single frames.
- Intro art is a still image drifting over a still background (by design, no PixelLab).
- Sister Vesper, new sectors and lab expansion are untouched.

## v51: blood off the cleavers
Canvas particles (`Match.bladeFx` in `src/combat.js`, data in `data/butcher.js` `drips`/`splat` and generated `data/butcher_fx.js` from `tools/butcher_tips.py`): red droplets fly off the blade tips along the swing on the attack, overhead, sweep and charge frames, a splash where the overhead and sweep blades land, and a slow drip from the blades at rest. Pure code, 0 credits.
