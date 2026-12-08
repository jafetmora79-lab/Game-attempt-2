# Combat depth, genetic specialization and game feel: completion report

Branch `claude/dreamy-planck-0g6qyb`, live as build v184. Details per feature: `docs/COMBAT_OVERHAUL.md`.

## Implemented
* **A combos:** bounded bio cancel (20 bio, one per combo, only on a connected hit, explicit cancel table) extends the 3-hit limit to 6; damage scaling and the 18-tick protection extended; 2-slot input buffer; combo counter, damage total, BIO CANCEL and COMBO FINISH callouts. (Codex work, verified here.)
* **B perfect block:** 5-tick window on a fresh block press, 18-tick rearm, +4 stamina, 11-tick attacker stagger, own sound and callouts; no refresh by holding or tapping.
* **C genetics:** all six adaptations have a level 2 combat property: ARMOR brace, AGILITY precision cancel, METABOLISM toxin (earlier), VITALITY rise (+8 protected ticks), STRENGTH stagger (+3 hitstun on an opening high), ENDURANCE chain (-25% stamina on cancelled moves). METABOLISM also gives bio from landed hits and growth (loot removed). Derived from existing adaptation levels, no new save fields. Menu tips, hover text, evolution reveal line, two terminal mails.
* **D launcher:** Stage IV and V, opening HIGH, one per combo, follow-up is the existing aerial (window about 20-33 ticks), landing protection, max air time 70, kill switch.
* **E feel:** hitstop, callouts, particles and sounds were already in; checked, not changed.
* **Balance:** Butcher strikes +20% damage, armored overhead windup (frames 4-7, x0.75, no flinch).
* **Drone/DNA plan (added later):** drone modules (EXPLORE tab), expedition hauls advance matching adaptations.

## Configurable values
`K.POLISH` (bio cancel, perfect block), `K.LAUNCH` (launcher) in `src/combat.js`; `LAB.combat`, `LAB.haul`, `LAB.stageCombat` in `data/lab.js`; `X.modules` in `data/expedition.js`; Butcher moves in `data/butcher.js`. `K.POLISH.enabled`, `K.LAUNCH.enabled` and `LAB.combat.enabled` switch the mechanics off.

## Tests
Focused: `combat_polish`, `genetic_combat`, `genetic_combat2`, `launcher`, `drone_modules`, `haul_progress`. Regression: sim, accept, rounds, lab, campaign, championship, butcher, narrative, ui_smoke, reach, hunt, expedition, expedition_boss, layout_check, drain_check all pass.
Known failures, not from this work: `combat_overhaul_test` "Butcher harder than the Leech" (stale thresholds: the Leech itself is now 24% normal / 97% hard under the proxy AI) and three intro checks in `expedition_ui_test` (fail on the baseline too).

## Proxy-AI metrics (Stage III player AI vs Butcher, seed 9; not human skill)
| | before | after |
|---|---|---|
| normal win | 60-65% | 35-37% |
| hard win | 92-99% | 94% |
| Butcher damage dealt per fight | about 25 | about 75 |
Stage II vs Leech (unchanged): easy 2%, normal 24%, hard 97%. No stuck states in any simulated fight.

## Browser smoke test (headless Chromium, v184 code)
* Dev room, Stage IV player AI vs Butcher, full match to the end: finished normally; frame time median 16.7 ms, p99 16.8 ms, one 150 ms spike at load; hitstop never stuck (longest run about 0.5 s); 2 launches landed.
* Perfect block with real key presses: 2 perfect blocks, "PERFECT BLOCK" and "COUNTER WINDOW" readable, attacker staggered, health bars and fighters not covered.
* Launcher with real keys: opponent rises about 66 px, aerial connects, opponent lands and returns to idle; combo counter and damage shown at left.
* Real game flow: intro cinematic runs; story fight starts with its intro; best-of-3 ends; BACK TO THE LAB returns to the lab. No page errors.
* Dev-room-only startup errors (`reading 'shakeT'` / `'phase'` before a match exists) appear in the first seconds of `dev.html`; the real game has none. Not fixed (pre-existing, dev room only).

## Limitations and human playtesting needed
Nothing was played by a human. Needed: Butcher fight at Stage III (is the armored overhead fair?), launcher follow-up timing, perfect-block window comfort, drone module and haul pacing, enemy AI does not use perfect block/launcher (section 4 of the brief is open), Butcher on hard still about 94% for the expert proxy.
