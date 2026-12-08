# Championship combat overhaul: delivery notes

Branch `feature/championship-combat-overhaul` (from the v89 Drainage Works head). Baseline: [COMBAT_AUDIT.md](COMBAT_AUDIT.md).

## 1. Audit
See COMBAT_AUDIT.md: systems, real numbers, 19 confirmed weaknesses, what must not change.

## 2. State machine and aerial attacks (`src/combat.js`)
* Jump + attack within 3 ticks gives a takeoff and a queued aerial. The aerial starts once height >= 10, once per jump. No hover, no double jump. Gravity, air momentum and landing keep working during the move.
* Each form has a data-driven `moves.aerial` (high level, stamina cost, startup/active/recovery, `landLag` 10 on whiff, `landLagHit` 5 on hit). It is vulnerable to anti-air.
* Cancels are explicit: only light attacks cancel (startup <= hitstun-1), only on contact. Heavies, specials and the Butcher never cancel. `COMBO_LIMIT` plus invulnerability prevent stun-locks (regression tested).
* Aerials are off in hunt and training (`cfg.aerial:false`).
* Airborne cross-over flips facing correctly.

## 3. AI framework (`src/ai.js`, `data/ai_profiles.js`)
Utility-based: candidate actions are scored (spacing, whiff punish, anti-air via hitbox prediction, stamina-aware blocking, respect for incoming attacks, engage cycles). The interface `B.AI(match, side, level, profile)` with `.set .setProfile .rng .input .reset .dbg` is unchanged. Perception is a delayed snapshot (`reaction` ticks); inputs are never read.

## 4. Profiles
* Leech: hit-and-run bursts (`engage`), low aggression, `learn .2`.
* Butcher: patient, heavy punisher, strong anti-air, `learn .45`, more aggressive when wounded.
* Vesper, Experiment, Champion: design text only (`enabled:false`). No placeholder monsters.

Habit tracking (jumps, lows, blocking) adapts gradually per opponent and resets between matches.

## 5. Controls (`src/input.js`, `src/main.js`, `src/ui_screens.js`)
Every action stays bound; conflicts ask swap (Enter) or cancel (Esc); reserved keys are refused; RESET restores defaults; saved in `btk.keys`, separate from the campaign save; focus loss, tab hide and screen changes clear held keys, edges and captures; labels come from `Input.label` everywhere. Reachable from the title and pause menus.

## 6. Evolution balance (`B.FORM_TRADEOFF`)
| Form | Identity |
|---|---|
| II | baseline |
| III | jump cost 9, landing 5 |
| IV | speed x1.22, back .95, jumpV 6.2, jump cost 11, stamina regen .12, block drain .1, armor .08, landing 6 |
| V | regen .12, jump cost 9, landing 5, +2 stamina on attack/high/low |

Telemetry drives adaptations with caps (aerial hits count as regular; a beaten opponent halves rewards). Defeat feedback (`src/coach.js`) only states things the telemetry shows, at most three lines.

## 7. Developer combat lab
`dev.html` and `combat.html`: P1 human/AI easy/normal/hard, opponent profile select, AI decision panel, hit/hurt overlays, freeze/step.

## 8. Playable preview
`combat.html` (dummy defaults to cpu). Not published to gh-pages.

## 9. Tests
`node tools/combat_overhaul_test.js`: 86 checks pass. The existing suites pass (accept, butcher, campaign, lab, sim, rounds, hunt, reach, narrative, vitals, ui_smoke, layout_check, drain_check 409).

Seeded balance (AI as player proxy vs opponent AI, normal, N=40): Stage II vs Leech easy 25% / normal 38% / hard 100%; Stage III vs Butcher normal 43% / hard 63%. Before: Leech 13/66/100, Butcher 32/62.

## 10. Remaining art and limitations
* No dedicated aerial attack, air-block, landing or counter animations; the aerial reuses the attack sheet.
* No special-anticipation art beyond sparks.
* Vesper, Experiment and Champion need art, moves and rosters; Stage VI is not a playable fight.
* The proxy AI is only a rough skill stand-in for humans; manual QA of feel is still needed.
* Zero PixelLab credits were spent in this work.

## Phase D: launcher (`K.LAUNCH` in `src/combat.js`, `node tools/launcher_test.js`)
Stage IV and V only (`minStage` 4). A clean opening HIGH (combo hit 1, grounded target, not already launched) pops the opponent (`vy` 7, about 66 px, about 43 ticks). Follow-up is the existing jump + attack aerial; it works about 20-33 ticks after the launch (the launching heavy has to finish recovering first) and counts against the combo budget. One launch per combo, none on projectiles, no relaunch; landing grants 18 ticks of protection; `maxAir` forces descent as a safety net; `K.LAUNCH.enabled=false` turns it off. No new art. Stage III's HIGH is head-high and whiffs on the Leech and Butcher (pre-existing), so it was not given the launch. Enemies do not use it (their defs have no stage). Browser-checked in the dev room with real key presses; feel is not human-tested.

## Phase C: remaining adaptations (`C.combat` in `data/lab.js`, `node tools/genetic_combat2_test.js`)
Derived from existing adaptation levels (no save fields), all level 2, switched off by `K.POLISH.enabled` or `LAB.combat.enabled`:
* VITALITY `rise`: +8 protected ticks after landing from a launch or a full combo (finite, not immunity).
* STRENGTH `stagger`: +3 hitstun on an opening HIGH (combo hit 1-2). Visible mainly against non-launching forms; a launched body is airborne anyway.
* ENDURANCE `chain`: a cancelled-into move costs 25% less stamina (minimum 1).
Together with the earlier AGILITY precision, ARMOR brace and METABOLISM toxin, all six adaptations now have a combat property. Menu tips/tooltips come from `combatTip/combatDetail`.

### C3 player text
`LAB.stageCombat` (data/lab.js) names combat capabilities of a form the player already has (Stage IV: LAUNCHER). Shown only after reaching it: a line on the evolution reveal, a tooltip on the Stage line in the chamber status tab, and two terminal mails (`evo4combat`, `adapt2combat`). The next-form line still reads "unknown form"; nothing about unreached forms is displayed.

## Butcher balance pass (`data/butcher.js`, data only)
Measured with the proxy AI (Stage III, seed 9, N=100; the proxy is not a human). Before: normal 60-65% / hard 92-99%; the Butcher made about 11 moves and dealt about 25 damage per fight, and his slow startups were interrupted 7 times (counter hits). Changes, no HP change and no AI change (profile knobs had almost no effect):
* Strike damage up about 20%: attack 9->11, high 14->16, low 10->12, charge 17->19 (ranking attack < high < charge kept).
* HIGH overhead gets existing `carapace` armor on its windup frames 4-7 at x0.75 damage (no flinch, damage still taken), so a single poke no longer cancels his heaviest swing.
After: normal 35-37% / hard 94%. The expert proxy still wins about 94% on hard; the old `combat_overhaul_test` check "Butcher is harder than the Leech" (normal <= Leech+8, hard <= Leech-20) still fails because the Leech itself is now 24% / 97% under the same proxy, so it compares against numbers that no longer hold. Human play-testing should decide whether more is needed.

## METABOLISM rework (drone era)
The drone collects now, so METABOLISM no longer advertises loot. Menu stat is GROWTH AND BIO: feeding growth (`growthMul`, unchanged) and bio from landed hits x(1+level bonus) (`stats.bioGain`, set in `Lab.bred`, used in `Match.strike`; no gain during a bio-cancelled chain, capped by the bio pool). Level 2 toxin unchanged. `Lab.lootBonus` and its use in the old platformer hunt were removed; the old hunt keeps its own loot scaling. Loot-style bonuses will move to drone modules (EXPLORE tab, not built yet).

## Drone modules (step 2 of the DNA/drone plan)
`X.modules` in `data/expedition.js`: HARVESTER ARM (harvest x1.25 / x1.5), CARGO RACK (+3 / +6), CAPACITOR (+20 / +40 battery), PULSE COIL (recharge -20% / -35%). Two levels each, paid in money + scrap; level 2 needs the MK II drone. They stack on the MK I-III tiers. Save: `drone.mods = {id: level}` (absent = 0, old saves unchanged). `Lab.droneStats/modLevel/nextMod/buyMod`; `startExpedition` builds the run from `droneStats()`. UI: EXPLORE tab, MODULES button opens the drone bay list (BACK returns), because the mission cards fill the tab. `node tools/drone_modules_test.js`.

## Expedition hauls feed adaptations (step 3)
`LAB.haul` (data/lab.js): biomass -> VITALITY, muscle -> STRENGTH, bone -> ARMOR, neural -> AGILITY, rare -> ENDURANCE. Every 3 banked units of a material = 1 progress point on the matching adaptation, at most 3 points per run per adaptation, stopping at the goal, respecting each adaptation's `minStage`. Scrap gives nothing. Applied once at extraction (`Lab.commitHaul`, called from `finishExpedition`; failed runs give nothing). The result screen shows a "DNA: STRENGTH +2" line. Fights still give far more progress per session; this only makes expeditions a slow second path. `node tools/haul_progress_test.js`.

### Drone content update
Modules now have three levels (level N needs the MK N drone; costs up to $480 + 28 scrap) and two new ones: SCANNER (+1/+2/+3 fog view radius, `S.vision`, read by the fog of war) and HULL PLATING (+15/+30/+50 hull). The bay shows three modules per page with a MORE MODULES button (the tab has no room for six rows). Saves from the two-level version stay valid. `node tools/drone_modules_test.js`.

## First bout (new campaigns only; src/main.js `startPrologue`, `B.PROLOGUE` in src/ai.js)
Judges and new players get a fight within about a minute: after the intro cinematic a one-round exhibition (the Pit's house fighter, a Stage II body, vs the Leech on easy AI, damage x1.6 given / x0.4 taken, control hints shown for 25 s). Nothing is rewarded, recorded or lost (no `storyEnd`); the specimen is untouched. End menu CONTINUE / REMATCH, pause menu BACK TO THE LAB skips it; both call `finishPrologue()` which sets `save.prologue = 1` and continues to the lab, naming and tutorial. Continuing an old save never plays it. Stage I cannot fight (30 hp, one 2-damage attack), which is why the house fighter is Stage II. Proxy AI wins: easy 83%, normal about 99%. Not hand-played.

## Jam pacing and load (tutorial + startup)
- Tutorial: medical, contract and training lessons auto-complete (7 guided steps). The first practice drone run pays a one-time care package (+$60, 14 biomass, 2 muscle, 6 bone) so one run covers the first upgrade and the first evolution.
- Load: `industrial_mail_monitor.png` (1.67 MB) is now WebP (134 KB). Stage III-V and lineage forms (except the saved stage) stream in after the title via `R.loadLate`. Title ready in ~0.8 s locally (was ~1.7 s).
- Opening fight removed (playtest feedback: a fight before the specimen evolves breaks the story). New campaigns go intro -> lab again; the first Pit fight is after the first evolution. `startPrologue` stays in `src/main.js`, unused.

## Gene splicer (analyzer screen)
- BUY at the genetic analyzer sends the specimen to the GENE SPLICING BAY: a fade ("moving the specimen...") while the lab tank shows empty (`ui.away`), then the bay, then a fade back. It is a separate room on purpose. Full-screen (`src/splice.js`, art in `assets/mutation/`: `bg.png`, `sheet.png` + `sheet.json`, sliced from the generated images). BEGIN SPLICE arms the injector; a needle sweeps the bar; click/Enter fires it. QUICK skips the timing (plain GOOD).
- PERFECT (gold centre): half the money comes back. GOOD (green): installed. MISS: installed but UNSTABLE (effect x0.7, `C.splice.unstableMul`) and further upgrades of that gene are blocked until FIX $20 x level at the analyzer. Cost is only paid when the needle fires; cancelling is free.
- Difficulty: zone narrows 3% per level, needle speeds up per level. During the tutorial the zone is wide and a miss is forgiven.
- New save field: `lab.unstable` (optional). Rules: `Lab.spliceCommit/stabilize/stabilizeCost/unstable`; test: `tools/splice_test.js`. `tools/pub.sh` now also copies `assets/mutation`.
- Not done yet (second pass): stabilizer choices from the drone haul, risky overclock splice, per-gene tint on the specimen.
- Unstable rework (playtest feedback): a miss now returns the materials (only the money is lost). FIX became RE-SPLICE: the same bay with a 1.5x wider zone, a fee per attempt ($20 x level), a hit stabilizes it (perfect returns half the fee), a miss leaves it unstable so it can be tried again. Unstable = stat bonus x0.7 and no further upgrades of that gene until stable; combat traits (L2+) stay active. Hovering UNSTABLE explains it.
