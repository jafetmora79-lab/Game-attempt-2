# Audit issues (collected while the owner plays; fix them all together later)

Nothing here is fixed yet. Add new ones at the bottom with the next number.

## #1 Stage III HIGH attack hitbox is above the creature (whiffs on the Leech and everything standing)
- Found: 2026-12-11, owner testing Stage III (Devourer) vs the Leech.
- Cause: `data/forms.js`, stage3 `moves.high.box` = `{x:11, y:-105, w:81, h:22}` (105 to 83 px above the feet). Stage III's own top is -76, the Leech's is -74, so the box is entirely above both.
- Already flagged in `docs/HITBOX_AUDIT.md` ("stage3 | high | 0 % band art | box mostly empty"), never fixed. Stage IV (-78..-56) and Stage II (-72..-50) sit on the body.
- Proposed fix: move it to about y -78..-50 (h 28) so it hits a standing target but still passes over a crouching one. Changes combat (the move starts landing), so check win rates after.

## #2 Sovereign walk wobbles badly and the KO animation is worse
- Found: 2026-12-11, owner in the dev room. The dev room and the game load the same files, so the game shows the same thing.
- Files: `assets/sprites/sovereign/walk.png` (12 frames), `retreat.png`, `run.png`, `ko.png` (14 frames), all dated 2026-12-09; last changed by commit 861e480 (the Blender-rig pass for the champions). `tools/anim/sovereign.py` is the older local 2D rig that first produced them.
- Proposed fix: re-animate walk/retreat/run and KO (steadier planted feet, no whole-body wobble, a proper collapse). Not done.
- #2 status (2026-12-11): fixed locally, NOT published. New float strips (walk 12 frames, retreat = reversed, run) and a 12-frame final-defeat `ko` imported from the owner's sheets (`tools/anim/sov_strip_import.py`). `combat.js` now plays a `down` anim for a round-only loss when the creature defines one (the Sovereign's `down` sheet is still to come; until then he uses `ko`).
