# Phase 3 report: the Laboratory

Live game: https://jafetmora79-lab.github.io/Game-attempt-2/  -  Developer room: https://jafetmora79-lab.github.io/Game-attempt-2/dev.html

## Loop
Laboratory -> Hunt (terminal) -> Harvest -> Extract (returns to the lab) -> Sell or Feed -> Evolve -> Championship (terminal) -> back to the lab. NEW GAME and CONTINUE both open the laboratory.

## What exists (files)
* `data/lab.js` - every price, requirement and bonus (lab levels, growth per material, evolution requirements, adaptations, medical, championship list).
* `src/lab.js` - rules (no drawing). `src/labui.js` - the laboratory screen. `src/save.js` - adds `lab {level, growth, hp, adapt, prog, seenEvo}`, `contract`, `claim`; older saves load with defaults.
* Hunts and fights use `B.Lab.bred(def)` (a copy of the form with adaptation bonuses; shared form data is never mutated). Armor is applied in `combat.js` and `hunt.js`.

## Stations (click the equipment, Esc closes, `=` opens the menu)
* **Containment chamber**: the real creature (every stage fits the 150x150 tank, native pixels, no scaling), bubbles, green glow, flicker. Tabs: STATUS (health, strength, armor, agility, growth, adaptations), FEED (feeds materials; growth, floating feedback, bubbles, sound), EVOLVE (current/next form, requirements, button).
* **Genetic analyzer**: six adaptations, two levels each, unlock progress bars, buy with money and materials.
* **Medical station**: free basic recovery (restores health to 60%, always available), paid complete recovery. Health persists between hunts and fights.
* **Laboratory upgrades (generator)**: levels 1-3 (data driven). Level gates the highest form (III / V / VI) and the adaptation level (1 / 2).
* **Computer terminal**: MARKET (sell/buy), CONTRACTS (accept, claim), HUNT (enter the Feeding Grounds), CHAMPIONSHIP (the Leech open from Stage II, three locked entries).

## Rules worth knowing
* Growth per unit fed: biomass 1, muscle 3, bone 2, neural 4, rare 8. Evolution I->II needs growth 7 + 2 bone (exactly the introductory hunt yield). II->III needs 1 championship win, III->IV 2, IV->V 3, V->VI 4 (the Leech can be rematched for $60), plus growth, catalysts and laboratory level.
* Adaptations are unlocked by telemetry from hunts and championship fights only (not the dev room, not training), each counter capped per session (blocks 8, regular hits 15, evasions 6, specials 6, damage survived 60, hunts 1) so repeating meaningless actions cannot unlock them quickly. Unlock, then buy.
* Buying materials costs 2.2x the sell price. Contracts: one active at a time, completing one puts it in the claim list, claim at the terminal.
* Evolution sequence: ~4.3 s in the chamber (existing 13-frame transformation sheets), skippable once that transition has been seen.
* Defeat: no prize and health drops to 30% (basic recovery always fixes it). Temporary injuries are not implemented (the combat system has none).

## Art
Drawn in code into one cached background (no new image files, no PixelLab). Equipment animates independently (analyzer helix and vials, medical heartbeat and drip, generator needle, flame and steam, terminal screen, lamps with occasional flicker). PixelLab credits spent in Phase 3: **0** (balance 1,866 of 2,000).

## Tests
`node tools/lab_test.js` (rules: feeding, evolution gating, lab levels, adaptations, caps, medical, market, contracts, saves, old-save compatibility), plus the existing `sim_test`, `accept_test`, `reach_test`, `hunt_test` (all pass).

## Known issues / next
* The outstanding 007 attack animation and hitbox synchronisation (see `docs/rig007`) is left for the final polish phase.
* Station panels cover part of the room by design; keyboard shortcuts for stations are not implemented (mouse only).
* Locked championship entries are placeholders; no new opponents.
* The laboratory has no per-level art; level is shown by lamps on the generator.
