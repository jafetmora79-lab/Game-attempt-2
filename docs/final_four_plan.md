# Final four championship opponents (fights 5-8): working plan

Branch `feature/championship-animation`. Nothing here is published. Status is updated as work is actually done and inspected.

## Source art (immutable references), saved in `assets/source/final4/`
| Opponent | File | Canvas | Notes |
|---|---|---|---|
| The Bastion | `bastion_art.png` | 512x512 RGBA, transparent | armored arthropod, large horn on the left, faces LEFT; ~4px source pixel blocks |
| The Ravager | `ravager_art.png` | 512x512 RGBA | quadruped predator, faces LEFT, tail detached at top right; ~6px blocks |
| The Myceliarch | `myceliarch_art.webp` | 512x512 RGBA | mushroom cap, flower arm, fungal clusters; ~4px blocks |
| The Sovereign | `sovereign_art.png` | 512x512 RGBA | upright, 6 tentacles; ~2px blocks (finest) |

All four fill the canvas edge to edge, so they need padding before rigging. Existing fighters are about 120-190 px wide in their cells; each will be scaled down with box filtering to the same scale as its siblings, then palette-reduced. All face LEFT in the art, so `nativeFacing: -1` (Butcher/Vesper/Leech/Spitter face right).

## Ladder (proposed, needs confirmation)
Current ladder: Leech (stage II), Spitter (III), Butcher (III), Vesper (IV), then two locked placeholders `experiment` (stage V) and `champion` (stage VI) plus two `BTK.LAB.future` hooks. The new fights replace those four slots:

| Fight | Opponent | Min stage | Arena id | Gates evolution |
|---|---|---|---|---|
| 05 | The Bastion | V | `foundry` | V -> VI (replaces `experiment`) |
| 06 | The Ravager | V | `brokencage` | no |
| 07 | The Myceliarch | VI | `labzero` | no |
| 08 | The Sovereign (final) | VI | `ascension` | no; triggers the final victory |

## Build stages
1. Source art saved, architecture inspected (done)
2. Registry: `data/<id>.js` creature definitions (stats, 15+ move slots), `BTK.LAB.champ` entries, AI profiles, lineage matchup table
3. Non-attack animation sheets per creature (rig-based, local only, no paid tools): idle, walk, backward, dash prep, jump, landing, light/heavy damage, guard break, intro, victory, death (+ run, exhaustion, regeneration idle, phase transition where specified)
4. Attack/special/block slots wired but empty (placeholder sheets reuse idle so the engine runs), with the move specs from the brief recorded in each data file
5. Arenas (needs the four background images)
6. Intro presentations, audio, final victory sequence
7. Dev preview page extension (finished vs pending animations), targeted tests, report

## Honest scope note
This is a very large build (four new creatures, about 15 sheets each, four animated arenas, AI, audio, presentation). It will be delivered creature by creature, each committed and previewed, not in one pass. The Sovereign (six tentacles) and Myceliarch (many separate fungal parts) are the hardest to rig; the Bastion and Ravager are the simplest.
