---
name: pixel-creature-animation
description: Animate an approved pixel-art creature (walk, attacks) with a local nearest-neighbour joint rig: constant limb lengths, two-bone IK for planted feet, no AI generation, no blur. Use for BRED TO KILL evolution-line animation work (tools/anim/).
---

# Pixel creature animation (local rig pipeline, $0)

Source of truth is the APPROVED sprite and `data/forms.js`. Never regenerate art; never change damage, ticks, active windows or costs.

## Pipeline (per creature)
1. **Inspect** the idle frame 0 enlarged with a coordinate grid (`PIL` crop, 14-16x, labelled axes). Note body, joints (shoulder -> knee -> foot), rigid parts (horns, plates), flexible parts (tendrils).
2. **Config** `tools/anim/<creature>.py`: base frame path (copy the approved idle to `assets/source/<creature>_idle_approved.png`), `BODY=(cx,cy,rx,ry)`, `CHAINS={name: [joint points]}`, `RIGID`.
3. **Rig** `tools/anim/rig2d.py` `Rig(base, body, chains, rigid)`: every ink pixel outside the body ellipse goes to the nearest bone SEGMENT (limbs are never cut in two); neighbouring parts share 2-3 px at joints. `render({})` must reproduce the base frame exactly (check `ImageChops.difference`).
4. **Poses** `tools/anim/<creature>_anims.py`: a pose is `body=(dx,dy,roll_deg)` + `tips={chain:(x,y)}` (two-bone IK; bend side comes from the rest pose; unreachable tips are clamped, so LENGTHS NEVER CHANGE) or `angs={chain:[abs angles]}` (FK, used for tendrils with delayed phase). Draw order = `order`, back to front, body last.
5. **Gameplay fit**: attacks keep the 8-frame `seq`/`ticks`/`active` from `data/forms.js`: frames before `active[0]` = anticipation (coil, brace, lean back), `active` frames = execution + contact (peak at the middle active frame), after = follow-through, recovery, return to stance. Walk: choose frames/ticks so `stride_px = speed * cycle_ticks` matches the foot excursion (planted feet then slide <10%). Stage II: 12 frames x 2 ticks, stride ~30 px at speed 1.25.
6. **Check** `python tools/audit_hitboxes.py` (box reach vs visible art), the review panel (`dev.html` -> "Animation review"), `tools/*_test.js` (run, combat_overhaul, accept, hunt, sim, jump).
7. **Export** `python tools/anim/<creature>_anims.py` writes `assets/sprites/<dir>/<anim>.png` (old painted sheets are kept in `assets/source/<creature>_<anim>_painted.png`), `assets/source/<creature>_rig_meta.json` (joints per frame for the overlay) and the rig layer PNGs in `assets/source/<creature>_rig/`.
8. **Hand polish**: open frame PNGs in LibreSprite (`C:\Program Files\LibreSprite\libresprite.exe`); batch works headless (`libresprite -b a.png --save-as a.aseprite`, `--sheet/--data` to pack). Multi-frame documents cannot be built in batch mode, so generation stays in Python; LibreSprite is for manual pixel fixes and format conversion.

## Rules that keep it looking right
- Nearest-neighbour only, one resample per part from the ORIGINAL artwork (no cumulative rotation), joints snapped to whole pixels, isolated stray pixels removed.
- Rigid structures (horns, armour plates) ride with their parent; only flexible parts (tendrils) lag with a phase offset.
- Do not add, duplicate or remove limbs. Never stretch a limb: reach comes from body lunge + straightening the chain.
- Sprites natively face LEFT (`nativeFacing: -1`): forward = -x; hitbox `x` is forward distance from the feet anchor.
- Known limit: with constant limb lengths the visible reach is shorter than the old stretched art. If a box reaches past the art, shrink the box (needs the owner's approval) rather than stretching limbs.

## Approved methodology (evolution line + championship opponents)
- **Joint-chain creatures** (spiders, quadrupeds, tentacled forms): `tools/anim/rig2d.py` + `common.py` (`Kit`: FK swing chains, `prof` intensity-curve attacks, `foot_target` gait). Examples: `stage2.py`..`stage6.py`.
- **Worm-like creatures** (the Leech): a body-length-preserving approach only. Peristaltic stretch/compress of body segments was tried and REJECTED by the owner (looks like stretching). Use `rig2d.py` with a body ellipse, IK leg spurs stepping in a front-to-back wave, and a rigid head chain that pitches about the neck; the body hunches, bobs and pounces as one piece. Example: `leech.py`.
- **Tentacle strikes**: arc a constant-length chain from a sliding root toward a target (`arc_angs`/`strike` in `stage6.py`), drawn in FRONT of the body via `pose['front']`; roots may slide with `pose['hips']`. Tentacles are short, so reach is limited by length: choose targets inside it, never stretch.
- **Source conversion for new concept art**: `tools/anim/make_final_form.py` (transparent background -> game density, BOX downscale, 48-colour median-cut, hard alpha). No AI.
- **Review**: dev room "Animation review" panel (stage selector; hitbox, joint and ground overlays; original / previous / improved).
- **Timing**: keep `seq`, `ticks`, `active` from the data; contact frame = the middle active frame. Walk cycle ticks chosen so stride = speed x cycle length.
- **Known limits**: art with a fixed open mouth cannot open/close a jaw without new art; tentacle length caps strike reach; rigid armour plates stay rigid (never rotated apart from their limb).

## Championship opponent coverage matrix (implemented opponents only)
| Opponent | Anatomy / identity | Existing states | Status |
|---|---|---|---|
| THE LEECH (also first-fight Leech, same art) | segmented grub, ringed mouth at right, leg spurs | idle, walk, crouch, jump, attack, high, low, special1 (Parasitic Lunge), block, lowblock, hit, guardbreak, ko, victory (+ new retreat) | v2 flagged for manual review by the owner (looks broken in places); mouth cannot open/close |
| THE SPITTER | hunched quadruped with chemical sacs, no jump | idle, walk, retreat, crouch, attack (bite), high (Acid Spit, projectile), special1 (Chemical Barrage, projectile), block, lowblock, hit, guardbreak, ko, victory | DONE v1 (leg IK gait, pitching head, hinged jaw; sacs cannot pulse) |
| THE BUTCHER | heavy biped with cleavers, can jump | idle, walk, crouch, jump, attack, high, low, special1 (Crushing Charge), block, lowblock, hit, guardbreak, ko, victory | TODO |
| SISTER VESPER | mantis-like winged blade fighter, flies/glides | idle, walk, retreat, crouch, attack (Blade Slash), high (Double Slash), special1 (Diving Strike), special2 (Wing Glide), block, lowblock, hit, guardbreak, ko, victory, intro | TODO |
Engine states that do not exist yet (light/heavy hit, stagger, landing recovery, movement start/stop, entrance for all but Vesper) are not produced: the state machine would need new states, which is outside "no new mechanics". Flagged for the owner.

## Crack repair (automatic, in `common.export`)
`fill_cracks` repaints hairline gaps (transparent pixel with ink on both sides within 3 px) from the neighbouring colours, and `drop_specks` deletes detached fragments under 36 px. Wider gaps are real negative space and are never touched. Anything still wrong after that gets hand-polished in LibreSprite.

## LibreSprite polish pass (the approved final step)
After exporting sheets run `python tools/anim/polish.py <sheet.png> ...` (list: `assets/sprites/<dir>/<anim>.png`). It drives LibreSprite in batch (`libresprite -b --script`, script `tools/anim/libre_repair.js`: `app.open`, `sprite.layer(0).cel(0).image.getPixel/putPixel`, `sprite.saveAs`) to repaint hairline cracks and delete stray specks, about 8 s per sheet. Batch scripts get no arguments, so polish.py prepends the file path. Set `RAW=1` when exporting to skip the Python-side repair and let LibreSprite do all of it.
