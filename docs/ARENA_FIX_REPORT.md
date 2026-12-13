# Arena blackout bug (V261, fixed in V262)

## Report
On the web build, during the Championship Fight 03 (the Butcher, THE SLAUGHTERHOUSE) the whole picture disappeared at an unpredictable moment. Sound and the fight logic kept running (the player could still lose), but no background or fighters could be seen.

## Root cause (code bug, not a browser/web issue)
`data/arenas.js` describes each living arena. The `slaughter` arena has a `drips` list (a blood drip at world x=150 and its mirror at x=1049) but, unlike `corrosion` and `hollow`, no `fluid` colour. `Arena.draw` (`src/arena.js`, drips block) read `const c = d.fluid` and called `rgba(c, ...)`, which indexes `c[0]`. With `c` undefined that throws `TypeError: Cannot read properties of undefined (reading '0')`.

Why it looked like a blackout and why it was intermittent:
- The throw only happens while a drip is falling or splashing **and** that spot is inside the camera (fighters near the left or right wall), so it hit "at any point".
- `Arena.draw` does `ctx.save()` + `ctx.translate(-camX)` at the start and `ctx.restore()` at the end. The throw skipped the restore, so the canvas state stayed corrupted. Every later frame drew from the wrong state / aborted the arena draw, and the fighters were drawn on top of nothing useful.
- Simulation, input and audio run in `tick()` and are independent of `draw()`, so the fight carried on invisibly. `requestAnimationFrame` is re-armed before `tick()/draw()`, so the loop never stopped; each frame just failed.

`labzero` (Laboratory Zero) had the identical latent bug (drips, no fluid). It is not used by a championship fight yet, so nobody had seen it.

## Fix
1. `data/arenas.js`: `fluid` colour added to `slaughter` ([150,20,20], blood) and `labzero` ([120,220,170]).
2. `src/arena.js`: the drip draw falls back to `[150,20,20]` if an arena has no `fluid`.
3. `src/arena.js`: `A.draw` is now a wrapper around `drawArena` that `save()`s, catches any exception, restores the canvas state, and logs the error once (`console.error('Arena draw failed ...')`). A future bug in one arena effect can no longer blank the whole picture.
4. `src/main.js` `launchFight`: `B.Arena.use(...).then(go)` now has `.catch(go)`, like the intro path already had. A missing arena image previously meant the fight never started (silent hang).
5. Version bumped to 262 (`BTK.VERSION`, and every `?v=` in `index.html`, `dev.html`, `butcher_review.html`) so cached scripts are replaced.

## Full sweep (all 7 arenas)
New test `tools/arena_test.js` (add to the release routine, prints `ALL PASSED`). For every arena in `B.ARENAS` it checks:
- data: id matches, `world.png` exists, tanks/steam/drips are lists, a `fluid` colour exists whenever there are drips or tanks, `bodies.png` exists when there are tanks;
- behaviour: 20,000 frames of `draw` + `stepOnce` with the camera at several positions and `hit/slam/ko` events fired throughout, with no error and balanced `save`/`restore`;
- containment: a deliberately throwing effect is reported once and leaves the canvas balanced.

Results: corrosion, hollow, ascension, slaughter, foundry, cage, labzero all clean after the fix. Against the pre-fix code the sweep reproduced the bug: slaughter 1845 and labzero 3658 exceptions per 30,000 frames and unbalanced save/restore (30459/28607 and 30790/27125); the other five arenas were already clean. Also re-run and passing: `butcher_test`, `lab_test`, `campaign_test`, `ui_smoke`.

Asset check: every arena `world.png` is 1200x270; corrosion and hollow have `bodies.png` (hollow also `chains.png`); `tools/pub.sh` already copies `assets/arena/*/world.png`, `bodies.png`, `chains.png`, `tanks.json`.

## Limits of the verification
The sweep uses a stub canvas and stub images in Node. It proves no exception and balanced canvas state, not how the arena looks. The fight was not played in a real browser here. Worth one manual play of Fight 03 (stay near the left wall) after publishing.

## Lesson for the next arena
A new entry in `data/arenas.js` that has `drips` or `tanks` needs a `fluid` colour; `node tools/arena_test.js` now fails if it does not.
