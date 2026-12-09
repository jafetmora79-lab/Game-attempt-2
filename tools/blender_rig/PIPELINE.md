# Champion animation pipeline (Blender continuous-mesh rig)

Done: Specimen 007 (idle, bite, hit; not in the game yet), THE LEECH (all 15 moves settled).
THE SPITTER done: new idle, walk, retreat, block, crouch, lowblock; the rest keeps the old art.
THE BUTCHER done: new idle, walk, attack, hit; the rest keeps the old art.
THE VESPER done: new idle, walk, retreat, crouch, attack, high, hit, guardbreak, victory, intro; dive, glide,
jump, block, lowblock and ko keep the old art.
THE BASTION done: new idle, walk, retreat, crouch, dashprep, jump, landing, attack, low, special2, block,
lowblock, hit, heavyhit; high, special1, intro, victory, ko and guardbreak keep the old art (counter is unused).
THE RAVAGER done: new idle, walk, retreat, crouch, dashprep, landing, exhaustion, hit, heavyhit, lowblock; run,
jump, block, guardbreak, intro, victory, ko, attack, high, low, special1 and special2 keep the old art (counter
is unused).
ROTMAW (myceliarch) done: new idle, walk, retreat, special2, guardbreak, victory; block, hit, jump, crouch,
lowblock, ko, attack, high, low and special1 keep the old art. dashprep, landing, heavyhit, regen, intro,
snare and mutation were left as they are: `combat.js` never plays them.
THE SOVEREIGN done: new idle, walk, retreat, crouch, jump, block, lowblock, hit, guardbreak, victory, ko; attack,
high, low, special1 and special2 keep the old art. run, dashprep, landing, heavyhit, phase, intro, impale, leap,
phantom and counter were left as they are: `combat.js` never plays them.
MAIN CHARACTER (2026-12-09): Devourer stage3-stage5 and Specimen 007 (stage 6, rebuilt on the current in-game idle art) done, 7 strips each. Juggernaut jug3-jug6 done the same way (7 strips each, shared spiderpose.py). Level 2 (`stage2`) and the Nightmare forms III-VI (`nm3`..`nm6`) done: new idle, walk, attack,
high, low, hit, block (7 strips each). Everything else (crouch, jump, lowblock, guardbreak, ko, victory, special1/2) keeps the old
art. nm4-nm6 share `spiderpose.py` (cfg per form: strike/high/sweep legs, reach, lunge, horn, roll). Strips are in the V191 copy,
uncommitted. Still to do: Level 1, Level 3-5 base and the Juggernaut / Devourer branches; hitboxes of these forms not reviewed.
All champions are done. Still pending: the in-game hitbox review of every champion (owner, 2026-12-08).
Hitboxes are reviewed in game **after all champions are done** (owner, 2026-12-08).

## Where things are
* Latest game: `origin/claude/dreamy-planck-0g6qyb` (V191). The repo folder itself holds an older build,
  so take art, data and timing from that branch.
* V191 copy with the Leech's new strips: `C:\Users\Themo\Documents\btk-leech-v191`, local branch
  `art/leech-blender` (uncommitted). Export later champions there too.
* Shared code: `build_rig.py`, `rigmath.py`, `animate.py`, `report.py`, `review.py`, `run_all.sh`.
  Per champion: `anatomy_<id>.py` and `poses_<id>.py`. `anatomy_leech.py` / `poses_leech.py` are the template.
* Render: `bash tools/blender_rig/run_all.sh <poses|all> <id>` (Blender 5.2, headless).

## Steps per champion
1. Texture = frame 0 of the **current in-game idle strip** (save it as `assets/source/<id>_idle_game.png`).
   `*_idle_approved.png` can be older art from before a recolour.
2. Read anims, frame counts, ticks, moves (active frames, boxes, lift, vx), speed, `nativeFacing` and
   `noCrouch` from the V191 data files. Look at every current strip once.
3. Say up front which moves the rig cannot match (see below); those keep the old art.
4. Rig EVERY visible limb, including small dark far-side ones. Neutral render must differ by 0 pixels.
5. Animate, then check, show the owner, export the approved strips only.

## Owner's rules
* Where the rig cannot get close to the existing art, keep the existing art.
* No stretching or squashing of body segments. Never regenerate art. Never change damage, ticks,
  active windows, costs or frame counts.

## Learned on the Leech
* The rig rotates and shifts rigid-ish pieces, so poses that flatten to the floor (KO, low block, low
  sweep) or curl into a new shape (reared victory, guard break) did not match. Gentle bends worked well.
* Do not lower the body so far that a part goes under the floor; check `below floor`.
* Large leg tucks pinch the knees. Keep foot offsets modest.
* Walk: a planted foot moves back by speed x ticks per frame, otherwise it slides.
* Not rig-related but seen in tests: `combat_overhaul_test.js` "Butcher is harder than the Leech" already
  failed on V191 before any art change.

## Anatomy options added for the Spitter
* `JAW_POLY` + `JAW_HINGE_X` + a `jaw` core bone: cuts the lower jaw from the head so a painted closed
  mouth can open (positive angle). Welded only behind the hinge.
* `BODY_POLYS`: forces armour that sits over a limb root to stay on the body.
* `FLAT_FEET`: IK solves to the ankle and the paw only translates, so paws stay level and do not dip
  under the floor.
* For `review.py` check/compare set `BTK_CURRENT=../btk-leech-v191` to use the V191 art.

## Learned on the Spitter
* A cut jaw opens with no mouth interior, so wide-mouth moves (bite, hit, guard break) looked weaker than
  the painted art and kept it. Painted glow (sacs) is also out of the rig's reach.

## Anatomy options added for the Butcher
* `FK_LIMBS`: arms that swing from shoulder, elbow and wrist (pose key `arm`, degrees) instead of planted IK.
  Forearm and weapon past the wrist stay rigid. The jaw cut now takes body pixels only.
* `poses_butcher.py` `ground()`: raises a shoulder until the weapon tip is not below the floor.

## Learned on the Butcher
* A one-piece torso looked stiff to the owner. A `chest` bone over the hips, plus head, elbows and weapons
  moving later than the body (anticipation, overshoot), fixed it. Do this from the first pass.
* After bending the chest, check the weapon height on active frames against the move's box.
* Large arm swings (level strike, cleaver flung back) worked well. Folding both cleavers across the body
  (crouch, low block, jump gather, low sweep) and the leaping charge did not match, so they kept the old art.
* His painted claws sit 8-9 px below the game anchor, so `below floor +9px` is the neutral value.
* `data/butcher_fx.js` holds per-frame cleaver tips for the blood effect: after exporting, recompute the
  exported anims only (same rule as `tips()` in `tools/anim/butcher_import.py`). Do not run that importer;
  it rewrites every strip.

## Anatomy options added for the Vesper
* `PART_POLYS`: `[(limb, polygon)]` forces pixels onto a limb when the flood gives them to a neighbour.
* A limb can ride on another limb (the tail curl is parented to `wing.mid`); list it after its parent and
  have `chain_base` return `{parent: 1.0}` for it.

## Learned on the Vesper
* A wing with a membrane works as one rigid sail turning at its root; bending it at the wrist tears the
  leading edge. It cannot unfold, so jump, dive and glide kept the old art.
* Swing hooked blades mostly at the elbow; large shoulder angles break them up. A small ragged patch under
  the front blade root on wide swings was accepted by the owner.
* The owner asked for seamless, not stiff motion: body leads, head, limbs, wing and tail lag behind;
  anticipation, follow-through and settle; loops start on the painted pose.
* V191's old walk, retreat, block, hit and ko were painted larger than its idle.
* `vesper_test.js` "winnable for every Stage IV lineage" fails; it is a data-only balance sim (art cannot
  change it).

## Anatomy options added for the Bastion
* `RIGID_DISCS` may name a limb bone (`'leg_mn.upper'`, `'leg_mn.blade'`): keeps leg armour and paws rigid.
* `CUT_FROM_BODY`: limbs that only pass behind the body are not welded to it, so a moving head does not
  drag them.
* `poses_bastion.py` `ground()`: draws a planted foot in until it stays on the floor.

## Learned on the Bastion
* Short armoured legs allow only small steps and a shallow sink; keep body drop within about 7 px and make
  the armour and paws rigid.
* Pitching the body up more than about 2 degrees lifts the front far foot off the floor.

## Anatomy options added for the Ravager
* A planted leg named in a pose's `arm` swings freely (FK) for that frame only (`rigmath.py`).
* `RIGID_SHANKS`: long thin legs keep thigh and shank shape between the joints.
* `NO_UNDERLAP`: parts that get no hidden overlap strip (the tail's showed as a dark line).
* `KEEP_PAINTED_HOLES`: the clean-up leaves 1-2 px gaps of the original open (needed for a 0 pixel neutral).
* `SPECK_MAX`: largest loose crumb the clean-up drops.
* A `TENTACLES` tail whose name starts with `ten` is not weight-smoothed; force its bone-coloured spikes onto
  it with `PART_POLYS`.

## Learned on the Ravager
* Long thin clawed legs turn ragged in big swings and deep poses: claw rake and low swipe kept the old art.
  Keep body drop within about 8 px.
* A painted full-stretch leap (bite) cannot be matched without stretching, so it kept the old art.
* A 12-frame walk where diagonal pairs step together made the near legs cross; near pair against far pair
  did not.

## Anatomy options added for Rotmaw
* `body_depth(x, y)`: draw order inside the body (cap over flower over front foot), so a core bone can pass in
  front of another without cutting it into a limb.

## Learned on Rotmaw
* Stubby feet: the rigid paw discs must cover the whole paw, or a spur drops below the floor.
* A head on a short neck only turns a little (neck 5, head 8, body pitch 4 degrees) before the area under it
  smears.
* A heavy cap that flips back or closes over the mouth (hit, block) read much stronger painted.
* Check which anims `src/combat.js` really plays before animating; some strips are never shown.

## Anatomy options added for the Sovereign
* `CUT_FROM_BODY` arms plus `PART_POLYS` that may name `'body'` (hands a slab of torso back) and carve the arms.
* A tentacle may ride on another tentacle's bone (`ten_rt` on `ten_r.03`).
* `poses_sovereign.py`: `ground()` curls tentacle tips that would hang under the floor, `float_clear()` lifts a
  body whose hanging claws dip, `keyed()` gives each channel its own lag, `flow()` is a root-to-tip wave.

## Learned on the Sovereign
* He FLOATS: no steps. Walk = lean in and glide with the legs trailing, retreat = lean back, jump = lift and
  float. Legs hang as FK (`arm` entry for `leg_l` / `leg_r`) and the whole body lifts off the floor; planted IK
  legs are only for crouch, block, low block, guard break and KO. The first version stepped and was rejected.
* Arms cut from the body leave gaps and can detach the tentacle roots behind them: shoulder under about 10
  degrees, move the elbow instead.
* Bend knees 2-4 px in the anatomy so the IK picks a side.
* Run `review.py compare` with `MONSTER=<id>` set (poses files import rigmath).

## Keeping usage low
* One session per champion; this file replaces the old conversation.
* `review.py <id> check` (text) before looking at pictures; then ONE `sheet` of the anims that changed.
* One approval round for the rig poses and one for the whole move set, not one per move group
  (only if the owner agrees).
