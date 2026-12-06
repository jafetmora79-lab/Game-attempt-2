# Campaign narrative, tutorial and combat presentation - delivery notes

Branch `feature/campaign-presentation` (cut from `feature/championship-arenas`). Not merged. 0 PixelLab credits. Nothing published.

## What was reconciled with the existing game (not rebuilt)
The repository already had a cinematic sequencer, a terminal message system, a flag-driven tutorial, an opponent introduction screen, ability HUD, health-bar ghost segment, pop-up text, hit-stop/shake/particles, a results screen with coach advice, the three-lineage divergence screen (permanent choice, confirmation text) and the evolution sequence. These were extended, not replaced.

## Completed
| Phase | Commit | Content |
|---|---|---|
| C | `4850e7b` | Presentation rooms for The Spitter and Sister Vesper from the two supplied backgrounds (prepared locally to 480x270, no credits). Creature = real animated idle, 1x integer scale, facing the panel. Round, name, description, combat intelligence, signature abilities (real move names) and star ratings are drawn by the game, never baked in. Ratings are data (`ratings` on each `B.LAB.champ` entry). |
| D | `af4ea19` | True combo tracking (`Match.cmb`, `comboHit`): only hits that land during the defender's hit-stun count; blocks, whiffs and hits after recovery never do. Combo counters (left = player, right = opponent), milestones, floating damage numbers (= real damage after armor/combo scaling; gray for chip, green for healing), one prioritised callout slot (COUNTER HIT, PUNISH, GUARD BREAK, AIR COMBO, SPECIAL READY), low-health portrait pulse. All visual: nothing feeds back into the simulation. |
| A | `f89eb23` | New opening (research terminated, Voss, discovery, championship invitation, title; 35 s, skippable). Campaign story messages (Mara after the debut and Spitter, Voss's data request after lineage choice, containment warning after the Butcher, Voss vs the player after Vesper) and four optional research logs that only appear once their sector is open. |
| B | `d60569a` | Tutorial gains the medical-station step (opening the panel completes it; nothing is bought) and Mara's first-fight briefing; saves from before these steps reconcile automatically. The Leech now has the same presentation room. |
| E | `e76e642` | Results screen: best combo, counter hits, specials used, personal record marker (`bestCombo` saved, default 0). Ladder shows eight positions; unreachable fights read OPPONENT DATA CLASSIFIED; defeated fights collapse to compact rows. |
| F | `5042d6d` | Campaign ending (`B.Cine.defs.ending`): one cinematic for all lineages (the chamber shows the real final form; closing line and summary vary by lineage). It fires once, only after a legitimate victory over the final opponent, which is not built, so it cannot trigger today. |
| G | `5042d6d` | Developer room: "Story and presentation previews" (opening, ending, Leech/Butcher/Spitter/Vesper pre-match, combo and damage numbers, callouts, ladder). Previews never write the save. New test `tools/feedback_test.js`; narrative test updated. |

## Known limitations / honest notes
- **Combo length**: the existing stun-lock protection caps a chain at about 3-4 hits, so the SAVAGE (8) milestone is effectively unreachable. Milestones are DOUBLE HIT (2), TRIPLE HIT (3), VICIOUS (4), BRUTAL (6), SAVAGE (8); rules were not changed.
- **Eight fights**: only six exist. Positions 5 and 6 are data hooks (`B.LAB.future`) shown as classified; never playable.
- **Creature size** in the presentation room is 1x (192x128 Spitter) to avoid non-integer scaling; text takes the left 230 px.
- **Not done / left as already implemented**: the 10-step tutorial is the existing flag machine plus two steps (no scripted combat-training encounter; no freeze of gameplay). Evolution, divergence and lab-upgrade presentations were already present and were not redone. Defeat screen keeps its existing coach advice. A PERFECT GUARD callout was not added (there is no timed-block mechanic). Match start/end presentation is the existing count-in and victory/defeat flow.
- Combat training: optional practice room (`src/practice.js`, COMBAT TRAINING button in The Pit tab, leave from the pause menu): passive Leech dummy that throws an attack every few seconds; checklist built from the form's real moves, each step completed by a real hit/block/punish/combo/special; keys shown from the current bindings; rewardless (only `trained` is saved). Feeding and medical reactions in the lab (pulses, bubbles, sounds) already existed.
- New sounds (locally synthesised, no assets): combo steps (2/3/4+), counter hit, special ready, new record. Heavy vs light hits already differ in the existing hit-stop/shake values.

## Needs manual QA
Opening cinematic pacing and text; combo counter placement with the ability HUD at small window sizes; callout readability during fast exchanges; tutorial medical step on a fresh campaign and on an old save; ladder panel at each progression state; the three presentation rooms.

## Playtest follow-up (v97 candidate)
- **Agility**: the player's jump now clears every opponent (apex ~90-100 px, ~45 ticks in the air, a longer forward arc). Computer opponents keep their old arc so their tuning is unchanged. `tools/jump_test.js` checks every playable form against every opponent.
- **Fight run**: double-tap a direction (within 14 ticks) and keep it held to run (1.9x speed, forwards or backwards). Costs stamina each tick, ends on release or when stamina is nearly spent. Uses the player's own bound direction keys. Computer opponents never run. `tools/run_test.js`.
- **Music**: fight themes are now dark metal-flavoured chiptune (distorted guitar chugs, double kick, crashes, a slow minor solo) with their own track per opponent (Leech, Butcher, Spitter, Vesper). The result screen plays a slow minor victory theme or a dirge on defeat, and the win sting is a low chord instead of a bright arpeggio. Fixed a DC offset in the guitar distortion curve (odd-length curve).
- **KO and guard break**: a finishing blow now throws the body back in the upright recoil pose, bounces once and only then slumps into the knock-out frames, so it no longer flattens in place. Guard break adds a stumble hop. No new art, no credits spent.

## Adaptive evolution (no manual lineage choice)
- **Removed**: the divergence / "choose its nature" screens, compatibility percentages and any lineage preview. Future forms appear only when the evolution happens.
- **Attributes** (genetic analyzer, three levels each, immediate benefit): VITALITY (max health), STRENGTH (strike damage), ARMOR, AGILITY (speed), ENDURANCE (stamina pool and refill; this reuses the old `tendril` id so saves keep their levels, and it replaces the old special-damage bonus, which now rides on STRENGTH), METABOLISM (loot and growth). Prices rise per level (`data/lab.js`); the old combat-telemetry unlock is no longer a gate. Level 3 needs lab level 3.
- **Evolution needs** (`evolve[stage].invest`): points bought during the CURRENT stage (1, 2, 3, 3, 4 for stages I to V), on top of the existing growth, catalyst, championship win and lab level. Points are not charged again by the evolution; hoarded materials do not count.
- **Lineage**: resolved at the Stage III procedure from purchased levels / level cap only (`BTK.GENE.weights`, `Ln.scores`, `Ln.resolve`). Ties within 0.015 go to Devourer, then Juggernaut, then Nightmare; balanced or no investment gives Devourer. Telemetry, growth, health and money are never read. Permanent once the mutation starts.
- **Reveal**: the existing mutation sequence, ending in "NEW BIOLOGICAL LINEAGE DISCOVERED" plus the lineage, ability and traits.
- **Narrative**: new tutorial step `invested`, messages `geneInvest` and `geneStable`, and an "irreversible" confirmation before the Stage III procedure.
- **Migration**: levels already bought are kept; they count once toward the stage the save is in. An uncommitted Stage II save is resolved by the new rule. Established lineages are never recalculated. Limitation: old saves cannot tell in which stage past upgrades were bought.
- Tests: `tools/adaptive_test.js`.
