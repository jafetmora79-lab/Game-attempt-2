# Production manifest (nothing here is generated; waiting for visual approval)

Costs are estimates from the spend actually seen in phase 3 (about 195 credits for six monsters' skeleton animation, roughly 30-35 per creature for an animation set once a base sprite exists; base art about 60-90). Not quotes. **Authorised spend now: 0.**

Existing animations that can be reused through the engine: idle, walk, hit, death, knockback tint and rare tint (src/enemy.js); the fighter template (idle, walk, attack, block, hit, special, death) from the arena fighters. Native sprite height for fighters follows the stage sheets (cells 114x82 to 263x145); hunting enemies are 36-72 px tall.

## Essential
| Asset | Base sprites | Animations needed | Reuse | Native size | Est. credits |
|---|---|---|---|---|---|
| The Butcher (Stage III fight) | 1 fighter sheet + portrait 32x32 | idle, walk, 2 attacks, block, hit, death, tell | fighter template, hit/block timing | about 200x130 cell | 90 + 60 |
| Sister Vesper (Stage IV) | 1 sheet + portrait | idle, walk, 2 attacks, block, hit, death, special | same | about 205x120 | 90 + 60 |
| The Experiment (Stage V) | 1 sheet + portrait | idle, walk, 3 attacks, block, hit, death | same | about 240x140 | 100 + 65 |
| The Champion (Stage VI) | 1 sheet + portrait | idle, walk, 3 attacks, block, hit, death, intro | same | about 265x145 | 110 + 70 |
| Stage VI player form idle sheet | missing: assets/sprites/stage6 | idle (8), walk, attack set | stage5 timings | 263x145 | needed before the final chamber can be measured |
| Containment chamber tank2 (Stage IV-V) | 1 painted tank frame, interior at least 150x130 | reuse liquid, bubble and glow code | all shared tank effects | about 190x180 | 40 |
| Containment chamber tank3 (Stage VI) | 1 painted tank frame, interior at least 190x150 | reuse | all | about 230x200 | 50 |
| Spitter (Drainage Works) | 1 sprite | idle, walk, tell, spit, hit, death, spawn; projectile and acid pool | patrol/chase, hit, death | 40-48 px | 60 + 40 |
| Drainage Works set | atlas, 4 parallax layers (far, mid, rear, fg) | water surface strip 3 frames | engine, entrances, steam | atlas 512x465 style | 80-120 (concept images first) |

## Needed only when its sector opens
| Asset | Notes | Native size | Est. credits |
|---|---|---|---|
| Burrower (Cold Storage) | idle, dig in, dig out, mound, attack, hit, death | 44-52 px | 60 + 45 |
| Cold Storage set | frozen racks, long sightlines, far/mid/rear/fg | atlas as S01 | 80-120 |
| Broodmother (Infestation) | stationary spawner: idle, birth, swell, enrage, death | 72-96 px | 90 + 60 |
| Mimic (Infestation) | disguise, reveal, lunge, hit, death | 40-48 px | 60 + 45 |
| Infestation set | organic walls, nest hub, far/mid/rear/fg | atlas as S01 | 80-120 |

## Optional polish
- Door open frame set, vent three states, nest three states, ladder caps, foreground silhouettes (see PHASE_3_5_REPORT.md).
- Unique per-adaptation icons (16x16), material icons with hover frame, panel corner ornaments.
- Lab level 2/3 prop overlays (extra monitors and lamps) and a Stage VI portrait.
- Sector preview thumbnails for the hunt tab.

## Order of production (proposed)
1. Stage VI player idle sheet and tank2 art, because Stage IV forms already exist and are the first thing that needs a bigger chamber.
2. The Butcher: it unlocks the Stage III to IV step, the first real campaign block after the Leech.
3. Vesper, Experiment, Champion in ladder order.
4. Drainage Works with the Spitter, then Cold Storage, then Infestation.
