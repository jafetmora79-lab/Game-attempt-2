# Champion hitbox proposals (draft, nothing applied)

Made 2026-12-09 by `tools/blender_rig/propose_boxes.py` from the art in the V191 copy.
Rule used: far edge = furthest art pixel in the box's height band + 6 px; boxes are only shortened.
Damage, timing, active frames and costs are untouched. Box `x` is the distance forward from the feet anchor.

## Tier A: plain melee, art covers the box well, no effect layers. Proposed
| creature | move | box now (x,w) | proposed (x,w) |
|---|---|---|---|
| bastion | low | 58,110 | 58,48 |
| bastion | special2 | 40,130 | 40,65 |
| myceliarch | attack | 40,74 | 40,55 |
| sovereign | attack | 30,64 | 30,41 |
| sovereign | low | 20,110 | 20,46 |

## Tier B: the move has an effect layer (trail, finisher, second active window). Check by eye before touching
vesper attack (-12 px), vesper high (-10), butcher special1 (-24), ravager special1 (-36), sovereign high (-16), sovereign special1 (-86).
The visible slash or burst may extend past the sprite, so the audit's measure is not enough.

## Tier C: the art covers under 25% of the box, so the height looks wrong, not just the width. Needs a look, no automatic change
butcher high and low, spitter attack, bastion attack, ravager high, low and special2, myceliarch high.

## Left alone: projectiles and area effects (the box is not the sprite)
spitter high and special1, vesper special2, bastion special1, myceliarch special1 and special2, sovereign special2.

## Full measurements
| creature | move | box now (x,w) | far edge | art reach | proposed w | shortened by | note |
|---|---|---|---|---|---|---|---|
| butcher | attack | 44,80 | 124 | 117 | unchanged | - | already fits the art |
| butcher | high | 46,78 | 124 | 53 | 13 | 65 px | art covers only 3% of the box: height also looks misplaced, check by eye |
| butcher | low | 40,94 | 134 | 81 | 47 | 47 px | art covers only 8% of the box: height also looks misplaced, check by eye |
| butcher | special1 | 18,114 | 132 | 102 | 90 | 24 px | art covers only 15% of the box: height also looks misplaced, check by eye |
| spitter | attack | 51,51 | 102 | 77 | 32 | 19 px | art covers only 22% of the box: height also looks misplaced, check by eye |
| spitter | high | 46,300 | 346 | 76 | unchanged | - | area/projectile: not a sprite box, left alone |
| spitter | special1 | 46,300 | 346 | 76 | unchanged | - | area/projectile: not a sprite box, left alone |
| vesper | attack | 50,70 | 120 | 102 | 58 | 12 px |  |
| vesper | high | 50,70 | 120 | 104 | 60 | 10 px |  |
| vesper | special1 | 24,78 | 102 | 94 | unchanged | - | already fits the art |
| vesper | special2 | 0,1 | 1 | 35 | unchanged | - | area/projectile: not a sprite box, left alone |
| bastion | attack | 70,92 | 162 | 97 | 33 | 59 px | art covers only 20% of the box: height also looks misplaced, check by eye |
| bastion | high | 58,64 | 122 | 110 | 58 | 6 px |  |
| bastion | low | 58,110 | 168 | 100 | 48 | 62 px |  |
| bastion | special1 | 20,190 | 210 | 91 | unchanged | - | area/projectile: not a sprite box, left alone |
| bastion | special2 | 40,130 | 170 | 99 | 65 | 65 px |  |
| ravager | attack | 50,76 | 126 | 128 | unchanged | - | already fits the art |
| ravager | high | 46,80 | 126 | 90 | 50 | 30 px | art covers only 1% of the box: height also looks misplaced, check by eye |
| ravager | low | 44,84 | 128 | 104 | 66 | 18 px | art covers only 19% of the box: height also looks misplaced, check by eye |
| ravager | special1 | 44,84 | 128 | 86 | 48 | 36 px |  |
| ravager | special2 | 30,90 | 120 | 99 | 75 | 15 px | art covers only 15% of the box: height also looks misplaced, check by eye |
| myceliarch | attack | 40,74 | 114 | 89 | 55 | 19 px |  |
| myceliarch | high | 44,86 | 130 | 99 | 61 | 25 px | art covers only 14% of the box: height also looks misplaced, check by eye |
| myceliarch | low | 40,84 | 124 | 121 | unchanged | - | already fits the art |
| myceliarch | special1 | 10,170 | 180 | 67 | unchanged | - | area/projectile: not a sprite box, left alone |
| myceliarch | special2 | 54,30 | 84 | 74 | unchanged | - | area/projectile: not a sprite box, left alone |
| sovereign | attack | 30,64 | 94 | 65 | 41 | 23 px |  |
| sovereign | high | 30,64 | 94 | 72 | 48 | 16 px |  |
| sovereign | low | 20,110 | 130 | 60 | 46 | 64 px |  |
| sovereign | special1 | 10,150 | 160 | 68 | 64 | 86 px |  |
| sovereign | special2 | 44,300 | 344 | 53 | unchanged | - | area/projectile: not a sprite box, left alone |
