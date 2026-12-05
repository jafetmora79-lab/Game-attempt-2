# Sector 02 - Drainage Works: environment layout (Phase 6A, v76)

Environment only: **no monsters, no waves, no entrances, zero PixelLab credits**. Not part of the campaign (`S02` is `open:false`; the level loads only with the `preview` flag from `drain.html` or the dev room). Data: `data/drain_level.js`. Renderer, hazards, effects: `src/drain.js`. Art: `assets/drain/` (built from the supplied sheets by `tools/build_drain.py`, 104 sprites + three parallax strips). Checks: `node tools/drain_check.js`.

Coordinates are world pixels, floor top `y=236`, level width 3800, scroll 1.00 for everything on the gameplay plane.

## Side elevation

```
x:   0          520                          1720                       2520                      3320        3800
     |ENTRANCE  |WASTEWATER CANAL            |PUMPING STATION           |FILTRATION CHAMBER       |EXTRACTION |
ceil 44 slab    30 vault (4 arched bays)     24 slab, beams             30 slab                   56 slab, sealed
wall full,2 op. low retaining wall (y150+),  full wall, 2 arched views  full wall, 3 views         full wall, no openings
                arches show the painted hall                                                      floodgate | EXIT door
     X0 airlock  W1 | island | W2 | W3       steps->gantry g1->g2       f1..f6 walkways, m3       terminal, beacon, X1
     start 140   bridges k1-k8, m1 catwalk   open floor 1780-2110       W4 channel 2690-3150
floor ============================================================================================ y=236
```

## Areas

| # | Area | x | What is there |
|---|---|---|---|
| 1 | Drainage Entrance | 0-520 | Lab airlock/extraction `X0` with green guidance, security terminal, crates and barrel, hazard signs, arched view of the canal, outfall pipe (small waterfall) feeding a puddle, hanging cables, strip lamps. Safe zone. |
| 2 | Wastewater Canal | 520-1720 | Open arcade: vaulted ceiling, columns every 300 px, low retaining wall with outfalls (`outlet_fall`, `outlet_big`, `drain_arch`) and animated waterfalls. Contaminated water spans **W1 760-990, W2 1160-1410, W3 1490-1650**. Stone bridges on arched piers (`k1-k8`) with **broken, jumpable gaps (26-30 px)**; dry island 990-1160 with an optional maintenance catwalk `m1` (ladder `L1`) holding a valve and gauge. Hanging amber lamps. |
| 3 | Pumping Station | 1720-2520 | Intake and discharge pipe runs on the ceiling, risers into a pump and a boiler, generator and console, wall gauges and valves, a wall fan and vent, two arched hall views. Steps `p1,p2` -> gantry `g1` (y152) -> high walkway `g2` (y124) over the machines, ladder `L2`. **Open combat floor 1780-2110** (clear of props). Steam vents V1 1990, V2 2085. |
| 4 | Filtration Chamber | 2520-3320 | Broken twin tank (leaking), reactor, basin windows with animated surface, multi-elevation walkways `f1..f6` (y208 up to y124 and down), a **broken section** between `f4` and `f5`, optional mezzanine `m3` (ladders `L3`+`L4`) with a console. Contaminated channel **W4 2690-3150** under the walkways, outfall into it, vents V3 2640 and V4 3195, wall fan, riser. |
| 5 | Emergency Extraction | 3320-3800 | Floodgate raised into its housing at the entry, red emergency lamps with flicker, two rotating beacons, terminal (blinking cursor), signs, clear EXIT airlock `X1` (x3640) with chevrons and an EXIT sign. Safe zone. |

## Layers (back to front) and parallax

1. `layer_deep` (0.15): painted flooded arcade, crossfaded so it tiles (450 px period).
2. `layer_mid` (0.40): dark silhouettes of arches, pillars, a far catwalk, pipes and a boiler, built from the atlas on a 480 px period (always seamless).
3. Gameplay plane (1.00): ceilings and back walls (cached canvases, openings cut through so the far layers show), pipes, risers, columns, doorways, fans, props, ladders, decks with supports, floor, water, falls, vents, lights, the player, in-front water surface, steam, mist.
4. `layer_fg` (1.15 sideways, 0.25 vertical, alpha .85): sparse hanging pipes and rubble silhouettes along the top and bottom edges only.

Seams: `python tools/build_drain.py` prints the join difference of each strip (deep 2.6, mid 1.2, fg 0.0 against ordinary column-to-column steps of 3.6 / 2.2 / 0.2).

## Procedural effects

Water surface and flow streaks, outfall streaks with splash rings, ripples when walking, drips landing in water or on the floor, steam (idle wisps, warning, dense burst, cooling), spinning wall fans, emergency flicker and sweeping beacons, lamp glow, console glow, drifting mist banks, the usual dust motes. Foreground and far layers are painted; everything else is drawn at runtime.

## Hazards (data: `hazards`; engine: `Hunt.prototype.stepHazards` in `src/drain.js`)

- **Contaminated water**: wading on the floor inside a span costs 3 hp every 30 ticks. Warning: green tint pulse, green frame, blinking `CONTAMINATED WATER`, floating `CONTAMINATED`, striped warning posts at both ends, a splash sound on entry. Standing on any deck is safe. Walking out of the worst span costs less than 45% hp (tested).
- **Steam vents**: 320-tick cycle: 160 idle (faint wisp), 60 warning (amber grate, short puffs, hiss and three beeps, orange screen edge when near), 50 burst (dense column, 66 px tall, 15 px half-width, 6 damage, knock-back, then the normal invulnerable window), 50 cooling. Decks higher than the column (gantry `g1`) are safe.
- **Hazards never knock out** (hp floor 1) and there is no pit: every fall ends on a floor that is walkable back out, with ladders `L1-L4` and dry bridges as alternatives.
- Dry crossing of every water span exists (verified through simulated jumps): W1 over k1-k3, W2 over k4-k6, W3 over k7-k8, W4 over f1-f6.

## Phase 6B encounter slots (reserved, nothing spawns)

`AQ1` aquatic parasite in W2 1160-1410 (bridge k5 above, dry island west), `AQ2` in W4 2690-3150, `AP1` armored patroller on the open pump floor 1780-2110 (steps and gantry as escape routes), `AP2` on the dry floor 2520-2690. Listed in `encounters`; `waves`, `entrances` and `breakables` are empty.

## How to play it

- `drain.html` (standalone preview, `?stage=N` form, `?x=N` start, `?scale=N`): enemy-free exploration, saves are never written, extraction ends the preview (press R to restart).
- `dev.html`: choose sector `S02` in the hunt panel, then `restart hunt`. Far/mid sliders and layer toggles work; `instant extraction` teleports to the exit.
- Campaign: Feeding Grounds only. `sectorLevel('S02')` returns null without the preview flag.
