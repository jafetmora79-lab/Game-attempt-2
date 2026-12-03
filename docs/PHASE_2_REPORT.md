# Phase 2 - The Feeding Grounds: status report (environment delivered, creature art awaiting approval)

Live game: https://jafetmora79-lab.github.io/Game-attempt-2/  -  Developer room: https://jafetmora79-lab.github.io/Game-attempt-2/dev.html
(The hunt is reachable from the developer room: Mode -> *Feeding Grounds - hunt preview*. It is **not yet linked from the campaign**; that happens with steps G/H.)

## Where this stands against the implementation order
| Step | State |
|---|---|
| A. Import and clean references | Done. `assets/source/feeding_refs/` (5 sheets + index/contact sheets) -> `tools/build_feeding.py` |
| B. Modular terrain + 5-layer parallax | Done (see below) |
| C. Stage I traversal + camera | Done and tested (`tools/reach_test.js`) |
| D. Present three creature designs | **Below - waiting for your approval. No paid generation has happened.** |
| E-I. Enemies, combat, materials, waves/extraction/exchange, evolution link, contracts, HUD, polish | Not started on purpose (E needs the approved designs; F-I need E). |

The sixth image (complete Feeding Grounds concept) was not attached - only five sheets arrived. The environment was built from the five modular sheets.

## Art pipeline (no PixelLab credits)
The reference sheets are AI "pixel art" on a ~4 px grid with baked backgrounds. Nothing was globally keyed: `tools/build_feeding.py` finds the grid phase, resamples 1:1 to native pixels, splits sheets by connected components (dark interiors are kept because the mask is built from background connectivity, not colour), packs a 512x465 atlas (`assets/feeding/atlas.png`, rects in `data/feeding_atlas.js`) and builds seamless layer strips (ordered-dither crossfade across the seam, 96 px overlap).
* terrain 53 pieces, props 32, foreground 34, far 903x270, mid 903x270, rear 1100 (baked from props, green-graded), foreground 1500 (baked silhouettes).

## Layers (all factors configurable: `BTK.feedingLevel.parallax`, sliders in the dev room)
far 0.15 - mid 0.40 - rear 0.70 - world 1.00 - foreground 1.25. Integer-pixel offsets, nearest neighbour only. `docs/screenshots/fg_06_five_layers_isolated.png` shows each layer alone and combined.

## Level (data/feeding_level.js, handcrafted, 2880 px = 6 screens; first sector 1920 px = 4 screens)
Entry chamber (safe) -> hunting floor (platform steps 28/56) -> containment hall (84 px catwalk run, doors B1/B2, samples S1/S2) -> extraction (X1) -> gate (closed until the first hunt is done) -> deep containment (doors D1-D3, samples S3/S4, extraction X2). Collision is only `solids` + one-way `platforms`; railings, supports, pipes and props never collide. Drop through with crouch + jump.
Stage I jump = 39 px high and ~28 px long, so the level keeps every step <= 28 px with <= 6 px gaps. `tools/reach_test.js` proves by simulation that Stage I reaches all 15 platforms, that drop-through works, the camera clamps and does not bounce on jumps, and the gate stops the player.

## Camera (src/hunt.js HuntCamera)
Dead zone 24 px, look-ahead 40 px (eased), smoothing 0.14, max 7 px/tick, vertical range 0..-40 with a 14 px vertical dead zone. Integer output. All tunable live in the dev room.

## Developer room additions (dev.html)
hunt preview + form selector, per-layer toggles, parallax factor sliders, camera speed / dead zone / look-ahead, terrain collision overlay, camera box overlay, deep-gate toggle, instant extraction, restart, FPS (existing), asset inspector (whole atlas on five backgrounds). Enemy spawn / behaviour / drop / wave-difficulty / animation-comparison tools arrive with E-G.

## Screenshots (docs/screenshots)
`fg_01_entry_chamber`, `fg_02_hunting_floor`, `fg_03_containment_catwalks`, `fg_04_extraction_gate`, `fg_05_collision_overlay`, `fg_06_five_layers_isolated`.

## Tests
`node tools/sim_test.js` ALL PASSED - `node tools/accept_test.js` ALL PASSED - `node tools/reach_test.js` ALL PASSED (championship combat unchanged; combat.js only gained a floor lookup and free-facing option used by the hunt).

## PixelLab expenditure
Phase 2 so far: **0 credits**. Project total unchanged at 29 of 2,000 (Feeding Grounds cap 250). See `docs/PIXELLAB_LEDGER.md`. Account balance was not queried (nothing spent).

## STEP D - the three training creature designs (for approval)
All three share the 64x64 canvas family (Stage I is about 40 px wide), the established palette (flesh pink/red, bone cream, rust, amber, dark burgundy; green only from the environment), a 1 px dark outline and the same pixel density as Stage I. Side view facing right.

**1. Crawler** (64x40 used of 64x64). A slug-like lump of pink-grey flesh with a wet sheen, a blunt toothless mouth-slit at the front, two stalk-less milky eyes, and a row of short stubby cilia/legs underneath. Soft and low: it should read as "harmless meat". Behaviour: patrols slowly, flees when hurt/cornered, a weak snap when pinned. Animations: idle, crawl, attack, death (4+6+4+5 frames). Drop: common biomass ($5).

**2. Shellback** (64x48). A tortoise/beetle hybrid: a thick rust-and-bone ridged shell dome with amber growth rings, a small soft pink head and two stubby legs poking out. Defensive posture: head and legs pull in, shell seals, only a thin seam glows (attacks bounce off). Attack: head thrusts out and bites then withdraws, which is the opening. Animations: idle, move, attack, defend (retract), death (4+6+5+3+5). Drop: bone fragments ($20).

**3. Skitter** (64x48). A lean parasite built from a small burgundy body, one large eye cluster, and four long articulated insect legs with a hind pair that bends like a grasshopper. Telegraph = crouch with hind legs coiled and a visible shiver, leap = legs extended, trailing a short streak. Animations: idle, move, leap attack (crouch/launch/air/land), death (4+6+6+5). Drop: neural tissue ($30).

Estimated generation cost (to be verified against the real balance before any request): 3 characters (~4-5 credits each incl. 4-direction cleanup not needed, side view only) plus ~6-8 animation jobs each at ~1 credit per frame batch = roughly 55-75 credits, inside the 50-80 allowance.

### ChatGPT image prompts (concept art for you to review; I will not generate art myself)
Shared suffix for all three: *"Side view facing right, full body, single creature centred on a plain flat #FF00FF background, retro 16-bit pixel art on a clean pixel grid, 1px dark outline, limited palette (flesh pink and red, bone cream, rust orange, amber, dark burgundy shadows), dark body-horror laboratory creature, no text, no ground, no shadow."*
1. *"A small fleshy slug-like crawler specimen, low blunt body of wet pink-grey flesh, toothless slit mouth, two milky eyes, row of stubby cilia legs underneath, harmless looking meat. "* + shared suffix
2. *"A small armored beetle-tortoise creature, thick ridged rust-and-bone shell dome with amber growth rings, small soft pink head and two stubby legs, plus a second image of the same creature fully retracted inside its sealed shell with a thin glowing seam. "* + shared suffix
3. *"A fast agile parasite, small burgundy body with one large cluster of eyes and four long articulated insect legs, hind legs bent like a grasshopper; include a second pose crouched with hind legs coiled ready to leap. "* + shared suffix
