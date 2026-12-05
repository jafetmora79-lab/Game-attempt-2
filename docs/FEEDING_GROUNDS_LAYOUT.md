# Sector 01 - Feeding Grounds: architectural layout (v71 rebuild)

Zero PixelLab credits. Only existing atlas art (`assets/feeding/atlas.png`) is reused. Collision data (platforms, ladders, gate, bounds, entrances, waves, extraction points) is **unchanged**; only the composition and the `walls/props/rooms` data changed.

Coordinates are world pixels. Floor top `y=236`. `ceil` = underside of the ceiling slab. Walkable surfaces: floor, decks `c1-c4` (y=152), mezzanine `m1` (y=96), low platforms (y=208/180), deep decks.

## Side elevation (not to scale vertically)

```
x:   0        420            900              1500           1896 1920            2400          2880
     |ENTRY   |FEEDING HALL  |MAINTENANCE     |RESEARCH      ||DEEP RESEARCH ANNEX | COLD STORE/EXIT|
ceil ===68===== ==24 gallery== ====21 (tall)=== ====68======= ||=====68===========|=====68========|
     wall      wall to 115    wall to 21       wall to 68    ||wall 68            |wall 68
     (airlock) + open gallery (pipe-dense)     (breach 1650-1700 shows deep hall)  |
     |  XT-0   |  tanks       |  c1 c2 c3 c4 catwalk (y152) m1 (y96)               | d3 d4 (y152)     |
floor=========================================================================================== y=236
     door@20   security door  gantry opening   damaged door     BLAST GATE         annex door   XT-2
               @420           @900 (y86-152)   @1500            @1896              @2400
```

Structural rules used everywhere:
1. Every room has a continuous ceiling slab (dark mass with joists) and a back wall that meets it.
2. Hall rooms (Feeding, breach in Research) are double height: wall to y=115, open gallery above to a ceiling at y=24 with full-height columns, so the far halls read **through** the structure.
3. Room boundaries are full-height columns plus a doorway cut into the wall: dark opening, posts, hazard lintel, retracted door leaf. Doorways are floor-level (72 px clear) so what you see is where you can walk. The gantry opening at x=900 lets the catwalk pass between rooms.
4. Walls never collide (unchanged rule), so nothing visual blocks movement that did not before.

## Rooms

| Room | x | Purpose | Key fixtures (all attached) |
|---|---|---|---|
| Entry Containment | 0-420 | Security airlock and access | Lab airlock door (x20, `p2`) with hazard lintel; biohazard signs on wall; access terminal on floor (x262); exfil airlock `X0` (x156) with green guidance; hanging amber lamps on chains from ceiling; ceiling-hugging pipe run |
| Feeding Chamber | 420-900 | Containment tanks + feeding machinery, open hunting floor | Tanks on floor (x452 sample S1, x608); riser pipes ceiling -> tank caps; overhead crane rail on ceiling; feeding pens A1/A2 framed doors; fan mounted in wall; red emergency lamps on wall; service platforms `p1/p2` are machinery gantries |
| Maintenance Corridor | 900-1500 | Pipes, vents, catwalks | Dense pipe wall panels; ceiling and mid-height pipe runs with elbows/tees, risers ending in the catwalk deck; vent grilles and fan in wall; catwalk `c1-c4` with railings and wall brackets; mezzanine `m1` with sample tank S2; valve wheels on pipes; steam leaks at joints |
| Research Chamber | 1500-1920 | Biological research, damaged | Abandoned terminals; broken tank (breakable b4); damaged door with blood smear; breach in the wall (x1650-1700) with rubble deck `p5`; red emergency lamps; hanging cables; extraction bay `X1` (x1790) with guidance; blast gate x1896 |
| Deep Research Annex | 1920-2880 | Deeper, darker, more damage | Broken tank S3 (x1995), sample tank S4 on deck `d4`, doors D1-D3 framed, annex door at 2400, extraction `X2` (x2790) |

## Layers (back to front)

1. `far` painted hall: darkened and desaturated (distant, parallax 0.15)
2. `mid` painted tanks/catwalks: darkened (parallax 0.35)
3. ~~`rear` painted pipes~~: **removed**. It contained floating valves and pipes attached to nothing.
4. Gameplay plane (scroll 1.00, never parallaxed): ceiling slabs, walls, columns, doorways, pipes, props, pens, breakables, ladders, decks with supports and railings, floor, gate, samples, loot, enemies, player
5. `fg` sparse silhouettes (parallax 1.10), kept very light

## Validation

`node tools/layout_check.js` verifies the attachment rules from the data: floor items rest on the floor, deck items rest on a deck and inside its span, wall items sit inside a wall band, ceiling items start at the ceiling, risers end on a surface, fans sit in walls, every extraction/sample prop is reachable, and no solid wall is placed on the floor path of a doorway.

## Depth (v72-v73)
Walls cover the far/mid parallax wherever they are solid, so depth comes from openings, not decoration:
- **Halls** (Feeding Chamber, Research Chamber, Deep Research Annex): double height, wall to y=115, open gallery to a ceiling at y=24. The far and mid halls (large tanks, catwalks) scroll behind the columns.
- **Enclosed corridors** (Entry, Maintenance): observation windows cut into the wall (`windows` in the level data); the frame is fixed in the wall, only the view beyond scrolls.
- The breach in the Research wall (x1650-1700) is a third opening.
Doors, columns, decks and railings never parallax.
