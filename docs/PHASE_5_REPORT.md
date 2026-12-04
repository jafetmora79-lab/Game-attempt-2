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

## Balance (AI vs AI, Stage III vs Butcher, 60 fights each)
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
