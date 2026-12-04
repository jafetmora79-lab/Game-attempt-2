# Phase 3.5 report: Hunting, world design and laboratory (build v23)

Live: https://jafetmora79-lab.github.io/Game-attempt-2/  (dev room: /dev.html)

**PixelLab credits spent in this phase: 0.** Balance unchanged (about 1,554). The main character and combat animations were not touched. Saves are unchanged and load as before (lab_test covers the old-save path).

## What changed

### Feeding Grounds (data/feeding_level.js, src/hunt.js)
Five connected sections, about 2,900 px long, ~3-5 min per expedition:
- A Entry containment (0-420, safe): lab door set in a wall, extraction terminal (X0), nothing spawns.
- B Feeding chamber (420-900): Crawlers, one Skitter from a vent; low decks p1/p2; crate and waste container to smash.
- C Maintenance corridors (900-1500): catwalk row c1-c4, mezzanine m1 reachable only by ladder L1, ladder L2 floor to c4; Shellbacks, Skitters, one rare Crawler.
- D Breached containment (1500-1920): wall gap, broken tank, nests N1/N2, tank T1 that shatters; extraction X1.
- E Deep containment (1920-2880, gate opens after encounter 3): Skitter/Shellback mixes, rare variants, better drops (x1.5), ladder L3, extraction X2.
Walls, pillars, doors, ladders and decks are all world coordinates (scroll 1.00); only the painted strips parallax (far .15, mid .35, rear .65, fg 1.10). tools/reach_test.js proves every deck is reachable by a Stage I jump (36 px) or a ladder.

### Entrances, interactions, loop
- Enemies never appear in empty space. Door: slides up (38 ticks), then walks out. Vent: grate rattles (48 ticks), drops onto what is below. Nest: swells and bursts. Tank: glows, cracks, shatters. Tested.
- Breakables (crates, waste container, broken tank) take bites and drop material. Rare variants (gold tint, x1.5 HP, faster, extra drops, banner) appear in later encounters.
- HUD shows carried value; pickups have per-kind sounds, bursts and banners; extraction ends on a summary screen (items, value, organisms, containers, rare, time, condition, ready adaptation). Economy unchanged.

### Movement / combat
Acceleration, deceleration, reversal and stop slide; Shift sprint with stamina; air control; ladders (jump to grab, crouch at the top, jump off sideways); camera dead zone, look-ahead and vertical tracking from the last grounded y. `Fighter.slide` crash with a plain target fixed.

### Laboratory
Dashed hover rectangles removed. Each station reacts: analyzer (DNA strands, blinking lights), medical (heartbeat trace, cross pulse, green recovery trace on healing), chamber (glass rim glow, pulsing side tubes, bubbles, feed/evolve surge), upgrades (piston, gear, lamp), terminal (CRT bloom, scanlines, cursor). Station name label on hover. Steam puffs from pipes. All drawn as small pixel marks, no full-screen animation.

### Sector data
data/sectors.js registers S01 (open) and stubs S02-S04. A sector is one module with the same fields as the S01 level (zones, walls, platforms, ladders, entrances, breakables, props, waves, samples, extract, sector meta). No second engine.

## Testing
Automated (node, all pass): sim_test, accept_test, lab_test, reach_test, hunt_test (ladders, door warning timing, vent landing, tank, crate, rare, accel/slide, repeat bites). Manually verified on the live build by driving the browser: all five hunt sections rendered, lab hover labels and reactions, healing trace, extraction summary. **Not verified:** play on a real phone/touch and full-length human playthrough timing (3-5 min is a design estimate); sound mix of new sfx by ear.

## Known issues
- Lab station ECG/helix positions were placed from the painted background by eye; they sit on the screens but are not pixel-tuned.
- Wall panels reuse the existing atlas, so segment styles differ by tint rather than new art.
- A browser may cache old scripts for up to ~10 minutes after a release (mitigated by ?v=23).
- Lab panels (Phase 3 art) were not restyled beyond reactions; no overlaps were found in the screens checked.

## Performance
Wall segments are pre-rendered once to cached canvases; lab marks are a few hundred fillRects per frame; dev FPS counter read ~59 FPS. No new dependencies; no new image assets were loaded.

## Missing environmental artwork (not generated; needs approval)
1. Wall/door set with a true open-door frame animation (current doors are the existing props sliding up).
2. Breached-tank wall panel with exposed pipes (D) and a deep-containment panel that differs structurally, not by tint.
3. Vent grate in 3 states (closed, rattling, open) at the 36 px width.
4. Nest mass in 3 states (idle, swelling, burst) for walls and floor.
5. Ladder rail art with distinct top and bottom caps; a mezzanine railing.
6. Foreground silhouettes (hanging cables, grates) for fg 1.10.
7. Lab: dedicated monitor sprites (DNA scan, ECG) and a steam-vent sprite, so the overlay marks can be replaced by painted frames.

## Reference images needed for the next sector (S02 Drainage Works)
Concept shots of: flooded channel with walkable pipes, a drainage grate wall, a sewer door, waterfall/outflow, murky water surface strip, a valve wheel prop, and a far/mid/rear backdrop for a tunnel. Palette reference to separate it from S01 greens.

## Future creatures: shared behaviours and animation sets
Reusable behaviours already in src/enemy.js: patrol, chase, tele, leap, hop, defend, air/drop, knockback, rare tint. Each creature needs minimum frames: idle (4), walk (6), tele (4), attack (6), hit (3), death (6), spawn (6). Estimated PixelLab cost uses the skeleton-animation pass actually spent (about 195 credits for six monsters, roughly 30-35 per creature for the animation set once the base sprite exists), plus base art.

| Creature | New behaviour | Extra animations | Est. credits (base + anims) |
|---|---|---|---|
| Spitter | ranged projectile, keeps distance | spit tele, spit, acid pool | ~60 + 40 |
| Burrower | hides underground, surfaces under player | dig in, dig out, burrowed mound | ~60 + 45 |
| Broodmother | stationary spawner, spawns Crawlers | birth, swell, enrage | ~90 + 60 |
| Mimic | looks like a prop until near | disguise, reveal, lunge | ~60 + 45 |
| Alpha | elite of existing type, combos | roar, combo x2, stagger | ~80 + 60 |

These are estimates, not quotes.
