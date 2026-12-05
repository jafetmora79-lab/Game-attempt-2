# Combat, AI and evolution audit (baseline, before the overhaul)

Branch `feature/championship-combat-overhaul`, taken from the v89 Drainage Works head. Everything below was read from the code and measured with the existing headless tools **before any change**. Section "Confirmed weaknesses" is the work list.

## 1. How the game is wired today

| System | Where | Facts |
|---|---|---|
| Simulation | `src/combat.js` | Fixed 60 Hz. `Fighter` states: intro idle walk crouch block blockstun move air land hit guardbreak ko win. `Match` owns phases (intro, count, fight, ko, over), hitstop, shake, particles, per-side telemetry `stats[side]`. |
| Input | `src/input.js` | 14 actions, keys saved in `localStorage['btk.keys']`. `poll()` gives held state + press edges once per tick. `menu()` has hardcoded menu keys. |
| Buffer | `Fighter.queue` / `runFree` | 6-tick buffer. Attacks resolve **before** jump (`sp1, sp2, high, low, atk, jump`). |
| Moves | `data/forms.js`, `data/creatures.js`, `data/butcher.js` | Data-driven: `seq, ticks, active, vx, lift, box, dmg, hitstun, blockstun, kb, hitstop, stamina, bio, bioCost, level (mid/high/low), guardDmg`. |
| AI | `src/ai.js` | Rule-based, one `plan` string, `easy/normal/hard` = reaction/think/aggression/block/mistake. Per-creature `def.ai` only nudges those numbers. |
| Progression | `data/lab.js`, `src/lab.js` | Ladder Leech (II), Butcher (III), Vesper (IV), Experiment (V), Champion (VI). Only Leech and Butcher are built (`available:true`). Beating the stage-N opponent once is an evolution requirement. Rematches pay less and never count again. |
| Telemetry to adaptations | `main.storyEnd` -> `Lab.commit` | Counters: block, regular, special, evade, taken. Six adaptations (carapace, muscle, reflex, tendril, regen, metab) with per-session caps. |
| Save | `src/save.js` | `btk.save.v1`; controls are in a separate key (`btk.keys`) already. |
| Dev room | `dev.html` + `src/dev.js` | Player/opponent pick, dummy modes, cpu difficulty, infinite hp/stamina, hit/hurt/push overlays, freeze/step, speed slider, timing table, live telemetry. |

## 2. Implemented opponents and forms (actual numbers)

Stats: hp / stamina / speed / back / jumpV. Moves: dmg, total ticks, active window, level.

| Form | hp | st | spd | jump | attack | high | low | specials |
|---|---|---|---|---|---|---|---|---|
| I (stage1) | 30 | 60 | 0.95 | 5.4 | 2, 22t | none | none | none (no block, no jump in `FORM_ABILITIES`) |
| II | 60 | 80 | 1.25 | 6.4 | 4, 22t | 6, 24t | 5, 22t | none |
| III | 80 | 90 | 1.35 | 6.8 | 5 | 7 | 6 | sp1 12 (40 bio) |
| IV | 105 | 95 | 1.30 | 6.6 | 6 | 8 | 7 | sp1 14 (40 bio) |
| V | 125 | 100 | 1.45 | 7.2 | 7 | 9 | 8 | sp1 16, sp2 12 |
| VI (stage6 = copy of 007 stats) | 100 | 100 | 1.55 | 7.6 | 6 | 9 | 8 | sp1 14, sp2 11 (not playable as a fight: unfinished) |
| Leech (`leechFirst`, Stage II fight) | 54 | 80 | 1.55 | 7.2 | 2, 15t | 4, 23t (hop, `lift`) | 4, 22t | lunge sp1 5 dmg, vx 3.7, 35 bio |
| Butcher | 106 | 110 | 1.10 | 6.0 | 8, 36t | 13, 59t | 9, 52t | charge sp1 16, 66t, 40 bio; `ai` bias aggression +0.12 |

Animation inventory (every combat form): idle walk crouch jump attack high low block lowblock hit guardbreak ko victory (+ special1/2 where the form has them). **There is no dedicated aerial-attack animation for any form.** The Butcher has an articulated cleaver rig with blood effects (`drips/tips/splat`), which stays untouched.

## 3. Baseline balance (AI vs AI, existing tools, not campaign sims)

* `balance_first_fight`: Stage II AI vs Leech normal. easy **13 %**, normal **66 %**, hard **100 %** win rate for the player side.
* `butcher_test`: Stage III AI vs Butcher normal. normal **32 %**, hard **62 %**.
* The whole existing headless suite passes (409 drain checks, campaign, hunt, lab, rounds, etc.).

## 4. Confirmed weaknesses

Combat
1. **Jump + attack pressed together always attacks on the ground.** `runFree` walks `['sp1','sp2','high','low','atk','jump']`, so the attack wins and the jump is eaten (it sits in the buffer and dies after 6 ticks). The player cannot make an intentional aerial attack.
2. **There is no air attack path at all.** `runAir` only moves and falls; `startMove` can only run from `runFree`; `runMove` has no gravity or landing logic, so an attack started in the air would hover.
3. `runMove` ends every move at `idle`; there is no cancel rule, no whiff-recovery distinction and no landing recovery after an aerial move.
4. The pushbox vault in `Match.separate` only recognises `state === 'air'`, so an airborne attack (state `move`) would not cross over an opponent.
5. Combo scaling and `COMBO_LIMIT = 3` do prevent infinite stun, but `invuln` after the limit is the only protection against re-entering a corner loop (kb 1.8x). Needs a regression test.

AI
6. **Direct reads of the live player state bypass the delayed observation**: `op.state === 'guardbreak' || op.state === 'hit' && dx < 110` (plan override), `idleNow` unused, and `reach(op.def, o.moveId)` reads the live definition (acceptable, it is static data).
7. One flat `plan` string with a random timer: no scoring, no commitment, no cooldowns, no notion of recovery punish, whiff punish, anti-air, jump evade (only vs low), guard pressure, feint, spacing or corner awareness.
8. No memory of the player: nothing is learned from repeated jumps, lows, blocks.
9. The AI cannot use `sp2`, aerial moves or stamina recovery on purpose. Butcher personality is only +0.12 aggression and a `pick` list.
10. `B.AI(match, side, level)` is used by the tools and the dev room (`.set`, `.rng`); that interface must be preserved.

Input
11. Controls screen exists (title and pause) but: a conflicting key is **silently stolen**; the previous action can be left with a default that collides again; **multi-key actions (sprint) collapse to one key**; the screen shows no conflict or capture feedback beyond `PRESS A KEY`; `pause` can be rebound but menu-back is hardcoded to Escape.
12. **Rebind state survives leaving the screen** (`tapMenu` pushes Escape into `menuQ`, `controlsKey` leaves the screen but `In.rebind` stays set), so the next keypress anywhere is captured. Escape cannot cancel when it is the key being captured on some browsers because the keydown handler consumes it.
13. `blur` clears `down` only: `edge`, `menuQ` and `rebind` survive, and nothing clears on screen transitions; a held key at a state change leaves a stale press edge.
14. Only a few UI strings use `Input.label`; the Controls screen row labels are the only place that shows all bindings. The `drawEnd`/tutorial/hunt prompts that do use labels are fine; the pause menu and the training hints are fine. (A grep for literal key letters found no hardcoded `[W]`-style prompts, so remapping coverage is mostly good already.)

Evolution and telemetry
15. Forms differ mostly by raw numbers (hp, damage, speed). Larger forms have bigger boxes (reach) and bigger pushboxes, but there is no stamina-cost or recovery tradeoff, and forms III-V share `stamina`, `staminaRegen`, `blockDrain`, `gravity`, `jumpCost` with Stage II: no endurance/metabolism/agility identity.
16. Adaptations exist for defense, evasion, offense and survival (+ hunt metabolism) with caps; `evade` is counted only when a move whiffs near a hurtbox, so it cannot be farmed by standing still, but `block` counts every blocked hit up to the cap of 8 per fight.
17. After a defeat the end screen shows telemetry numbers but no cause-based feedback.

Championship
18. Leech and Butcher are the only fights. The Leech fight tier (`leechFirst`: 54 hp) is deliberately soft; Butcher is difficulty `diff:3` in data but the AI ignores it (the global difficulty setting applies).

## 5. What must not change

Drainage Works files, hunting engine rules (Hunt uses `Fighter` with `floorAt`, `freeFacing`, `solidX`), save format (additive fields only), existing art and the Butcher rig, the ladder rules (unique opponents, no skipping), and `B.AI` / `B.Input` public method names.
