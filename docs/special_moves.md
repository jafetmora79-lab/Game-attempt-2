# Special moves: how they are made (recipe the owner approved, December 2026)

Done: the whole Devourer line (6 specials) the whole Juggernaut line (7) and the whole Nightmare line (7). Next: the champions, one at a time.

Learned on the Juggernaut: don't ask ChatGPT to swing ONE limb of a heavy creature (it stretched it into a new body part); say
"every limb keeps the same shape and length, only change the pose" and let the whole body be the weapon. A form that rears far above
its idle gets a taller cell for its special strips (`lift` in the importer, `cell`/`anchor` on that anim, `tall` in DEFS).

## Rules the owner set
- Enhance, don't rework: same buttons, damage, cost, timing and reach. All the new work is presentation (`src/specialfx.js`).
- Monsters fight like monsters, not like people.
- The final form's moves are ULTIMATES and must be the flashiest thing in the game.
- Show a GIF recorded from the game before anything is published.
- The owner generates the art in ChatGPT (a new ChatGPT chat per sheet, so forms don't blend). We write the prompt and make the reference image.

## Reference image
Idle frame 0 of the form, cropped to its ink, 8x nearest-neighbour, on solid magenta with a 40 px margin.

## What ChatGPT does well, and badly
- Well: 12 body frames of a bite/rear-up (4 columns x 3 rows), separate effects, a wide face close-up.
- Badly: asking it to grow, braid or replace body parts of a detailed creature. It redraws the creature.
  So for an ultimate, DON'T ask for creature animation. Reuse rearing frames from a body sheet that already worked and put all the flash into an effects sheet.

## Body sheet prompt (tiers below the ultimate)
Attach the reference image. Fill in the move name and the 12 beats from the creature's own anatomy.

```text
Pixel art sprite sheet of the creature in the attached image. Keep exactly the same creature,
colours, brightness, dark outline, pixel size and proportions. Solid magenta (#FF00FF)
background, no text, no grid lines, no shadows. A grid of 4 columns x 3 rows, equal cells,
nothing crossing into another cell. Creature faces LEFT, same body size and ground line in
every cell. 12 frames of one attack, RAVENOUS BITE, in order:
1: standing exactly like the reference.
2-4: it rears up, tendrils spread wide behind it, all three eyes flare.
5-6: the body under the eyes tears open into a giant maw, inner tendrils reaching out.
7-8: it leaps forward, maw stretched wide, tendrils trailing.
9-10: the maw slams shut, tendrils wrapping the bite.
11-12: it swallows and settles back to the reference pose.
```
Frames are always: 1 stand, 2-6 wind-up, 7-10 strike, 11-12 recover (the importer relies on this).
A move that stays in place adds "and it stays in place". A move with a long reach uses 3 columns of WIDE cells.
The first special of a lineage also asks for an extra row of 3-4 separate effects "with no creature"; later forms reuse them.

## Ultimate effects prompt (verbatim, produced the Tendril Storm art)
Attach the final form's reference image.

```text
Pixel art EFFECTS sheet for the ultimate attack of the creature in the attached image. Use
its exact colours (dark crimson flesh, pale bone, glowing orange-white eyes), the same dark
outline and pixel style. Solid magenta (#FF00FF) background, no text, no grid lines, no
shadows. Big, violent, dramatic shapes. 3 rows, nothing touching another picture.

Row 1, three separate effects:
- one huge tentacle with bone hooks, fully stretched, striking to the LEFT
- one huge hooked tentacle arcing down from above toward the LEFT
- a burst of many tentacles fanning outward from one point

Row 2, three separate effects:
- a giant crossed X slash, white-hot centre with crimson edges
- an explosion of blood and bone shards
- a jagged crimson shockwave

Row 3, ONE wide picture across the whole width: an extreme close-up of this creature's face,
glaring eyes blazing and jaws snarling, framed like a fighting-game super-move cut-in.
```
For another creature, keep the structure and swap: the colours in brackets, the three row-1 strikes (its own weapon:
straight strike to the LEFT, strike from above, eruption from one point) and the row-2 colours. Row 3 stays word for word.

## The ultimate sequence (src/specialfx.js)
Blackout with only the eyes burning, face cut-in with speed lines, white flash, zoom on the rear-up with an aura behind it
and the move's name, a volley of eight strikes (one real hit), cross-slash finisher with flash, shake and slow motion.
Each DEFS entry is keyed `<sprite folder>|<move name>`; `eyes` are measured on the idle frame; `title` renames the banner only.
Note: the owner may find long ultimates drag if repeated (about 2-3 s each). Open idea: skip the cut-in on repeat uses.
Open idea: a "reduce flashes" setting.

## Importing a sheet
Save it as `assets/source/special_<move>_<form>.webp`, add a job to `tools/anim/special_import.py`, run
`python tools/anim/special_import.py <job>` from the repo root. It colour-matches to the idle, keeps the feet on the ground line
and keeps cell, anchor and step count, so `data/forms.js` is untouched. Reach numbers come from the old sheet (backed up as
`assets/source/<form>_<anim>_before.png`). Forms have `bright: 1.3`, applied at load, also to the cast strips.

## Checks before saying it works
- Same hp, bio, stamina and positions after a special with `BTK.SpecialFX` on and off.
- `tools/*_test.js`: same failures as before the change (adaptive 7, combat_overhaul 1, drone_modules 1, expedition_ui 3,
  lineage 2, spitter 2, vesper 2).
- Wait for the images to load before recording a GIF.
