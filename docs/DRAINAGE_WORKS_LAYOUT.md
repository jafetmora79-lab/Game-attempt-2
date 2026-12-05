# Sector 02 - Drainage Works: architectural rebuild (geo 2)

Environment only: **no monsters, no waves, zero PixelLab credits**, not part of the campaign (`S02` stays `open:false`). The Phase 6A layout (single flat floor y=236) was rejected and
is recoverable in Git (commit `c50f803`). Workflow for every future sector: architectural layout -> playable graybox -> textured environment -> manual visual approval -> atmosphere and monsters.

Preview: `drain.html` (textured), `drain.html?gray=1` (graybox, no artwork), `?x=N` start position, `?stage=` form. Overviews and one gameplay frame per area: `docs/drain_screens/`.

## Geometry model (`data/drain_level.js`, `src/drain_geo.js`)
Everything is absolute world y (down). One module, `B.drainGeo`, answers every geometry question; collision, rendering, hazards, graybox and checker all call it, so they cannot disagree.
- **terrain**: ground profile (flat / ramp / bank). A jump in height between segments is a vertical face = a wall (`solidX` blocks walking into it).
- **basins**: surface y; water exists exactly where the terrain is below it. Standing lower than the surface = wading (damage). Falls end on the basin's surface.
- **platforms**: bridges (y196, arched piers), gantries (y176, column piers), stair flights (sloped decks). One-way decks; crouch+jump drops through.
- **rooms**: ceiling underside + wall material; **doors** on flat floor at room boundaries (bulkhead above, pillars, retracted door housing); **foundations**: concrete plinths that carry the machinery (rear plane, tinted); **pipes**: runs with an origin (bulkhead/edge) and a destination (spout or machine), drops tapped with a tee.
- **camBias**: over the basins the camera drops so the walkway sits high and the water below stays visible. **ladders** have an `exit` offset so they top out on the ledge.

## Areas
| area | x | ceiling | floor | notes |
|---|---|---|---|---|
| Entrance | 0-510 | 124 (low) | 236 | enclosed security corridor, one terminal, extraction airlock, ramp up into the canal |
| Canal | 510-1830 | -10 (tall) | landings 196, basin 292 | four arched openings to the deep hall, three bridges with two collapsed gaps (30/28 px), basin 790-1620, ladder L1 |
| Pumping station | 1830-2580 | 14 | 236 | machines on plinth pl1, one stair + one gantry (y176), ladder L3, two steam vents |
| Filtration | 2580-3420 | 34 | 236 / basin 292 | reservoir 2790-3202 under an upper gantry (stairs both ends), tanks and reactor on plinths, ladder L2 |
| Extraction | 3420-3800 | 112 (low) | 236 | compact security chamber, terminal, exit door, emergency lighting |

## Rendering (`src/drain.js`, `src/drain_gray.js`)
Static architecture is painted once into three world canvases (back architecture / terrain / decks) and sliced per frame; water, falls (solid teal bodies from the outlet mouth to the basin surface, behind walkways), steam, lights and the player are dynamic. `stretchV` = cap + 1:1 repeating body + base (never distorted). Walls are coursed masonry locked to one 64-px grid. No full-screen tint: light is local. Foreground silhouettes only in the top/bottom screen bands. Hazard tag bottom right.

## Water system (final corrections)
- **Three explicit positions per outfall**, resolved in one place (`S.fallGeom(lv, fall)`): outlet (the mouth read off the outlet sprite: 16 px elbow bore, 28 px culvert), basin surface (where it lands) and basin bottom (terrain under the outlet). The impact emitter and ripple origin are by definition `(outlet.x, surface)`; nothing in the water code uses a ground constant (the old `G = 236` is gone and the checker asserts it).
- **Root cause of the "splash halfway down"**: the supplied outlet sprites have water and foam painted into them. Those pixels are now erased at load (`MASK` in `src/drain.js`) and all water is procedural.
- **Draw order (canal)**: deep parallax -> back walls and outlets -> falling water (body) -> bridge/gantry supports -> basin water body -> impact effects (foam, splash, bubbles, ripples, mist) -> bridge and gantry decks -> specimen -> front water overlay -> HUD. A fall behind a bridge is one continuous animation; it is simply occluded. The mid parallax layer is still unavailable (see limitations).
- **Falling water**: darker translucent body with scrolling irregular edges, width variation, accelerating streaks of different widths/speeds, turbulence near the surface; the pipe rim hides the first rows so the stream leaves the inside of the mouth; the culvert shows a pool along its lower interior edge spilling over the lip.
- **Reservoir**: layered waves, local disturbance around each impact, foam flecks drifting away from it, bubbles, debris, reflections, darker with depth. Specimen: splash burst + ripples on entry, lower body hidden by the translucent front pass, damage only while the feet are below the surface (bridges and gantries are dry).
- **Debug overlay**: `drain.html?debug=1` draws outlet, end/surface, emitter, ripple origin and bottom for every fall. Off by default.
- **1/60 HP in earlier screenshots**: not a health-system bug. The capture helper teleported the specimen onto the basin floor many times and contamination drains it at 3 HP/0.5 s down to a floor of 1 HP by design (water never knocks out). Nothing else was changed; the hazard code only runs in this preview sector.

## Known limitations
- **Mid parallax layer art is missing.** The old `layer_mid.png` was improvised in Phase 6A and is no longer used; the deep layer shows only through the canal arches. Original supplied mid/hazard sheets are needed to add a real mid layer.
- Stair flights use the supplied `stairs` sprite at its native size; walking onto a flight from the floor always climbs it (drop back with crouch+jump or off the gantry end).
- Audio unchanged (no new sounds), not heard in this pass.

Checks: `node tools/drain_check.js` (388 geometry/attachment/reachability/hazard checks) plus the usual suites; the checker is not a substitute for looking at the screenshots.
