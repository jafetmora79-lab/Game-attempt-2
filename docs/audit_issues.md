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

## 2026-12-12 round (fixed in V263, not yet published)
- Champions too easy; the Bastion could be launched.
- Lab materials could be hoarded early.
- Doors did not visibly close again for the Brood Mother and Warden fights.
- Sector 3 too soft and too generous with rare samples.
- Launched enemies could be juggled without end.
- Analyzer requirements hidden behind BUY; Pit and Explore lists ran off the screen.
- Cinematic text could not be skipped; the ending did not return to the title or show a win star.
- Sovereign laser had a leftover beam outline; Devourer IV to VI legs lifted off the floor while walking; the final form also stood on one leg (three short legs lengthened).

Waiting for art (prompts in work/prompts): Rotmaw arena background, Devourer defeat animation.
- Final Devourer form did not match the tone of the earlier forms (repainted with Stage IV and V colours).
- Juggernaut and Nightmare forms repainted to the same tone.

## Bug and balance pass, 2026-12-13 (on V287)

Checked, no fault: 419 sprite sheets (size and frame numbers), 457 picture paths, all 24 lineage/champion matchups drawn in the browser, every evolution of the three lineages reachable (`tools/pacing_sim.js`, plus the progression tests). The 404s for `arena/*/bodies.png` are expected: that layer is optional.

3. **Exploring takes far longer than fighting.** `node tools/pacing_sim.js` (assumes 2.5 min per expedition run, not measured): about 90-100 min exploring against about 27 min of championship matches per lineage. Owner chose instead: from Stage IV, championship wins and rematches pay tissue (data/lab.js `spoils`), local V288. Model from Stage IV: forage 48-54 min or about 9 rematch wins (8 min). Not published.
4. **Uneven champion difficulty** (scripted player-bot skill Normal, not game difficulty, best of 3): Vesper 97%, Spitter 100%, Butcher 17%, Bastion 13%, Myceliarch 20%. A real player will not match the bot, so judge by playing.
5. Issue 1 (Stage III HIGH hitbox): the proposed box (y -78, h 28) takes the bot's Butcher win rate from 38% to 100%. Not applied.

## Combat clarity pass (V289, branch feature/leech-clarity), findings for the follow-up
Fixed here: the Leech's lunge now says BLOCK while announced and STRIKE while it recovers; a one-time lesson in the first fight. No combat numbers changed.

6. **The Leech's bite and lash are hard to react to**: the bite can connect about 4 ticks (0.07 s) after it starts, and the lash hits low, so standing block (hold back) does not stop it. The lesson only says to hold back.
7. **Leech punish window is generous**: after a blocked lunge 2-4 hits still land half a second late, against a still opponent. Good for a first fight; recheck if champions share it.
8. **Lineage identity (follow-up)**: Juggernaut, Nightmare and Devourer share one input set and timing shape; differences are mostly numbers and specials. Candidates: Juggernaut armor on heavies, Nightmare movement and cancels, Devourer bio and drain. Needs design and playtesting.
9. **Difficulty curve (follow-up)**: scripted player-bot skill Normal (not game difficulty), best of 3: Spitter 100%, Vesper 97%, Butcher 17%, Bastion 13%, Ravager 20%, Myceliarch 20%, Sovereign 30%, first Leech about 30-50%. These are bot numbers, not human win rates; collect real playtests before tuning.

## Lineage identity pass (V291, branch feature/lineage-identity)
Done: one-line advantage/limitation before round 1; SOAKED / RETALIATION (Juggernaut), KEEP ATTACKING / FOLLOW-UP (Nightmare), FED +HP (Devourer). Two combat changes: a connected Predatory Dash cancels into attack or low; Carapace shell closes on the press (was 0.12 s after).

10. **Juggernaut soak is rare in scripted play** (0 in 3 fights): Spitter's swings take 26 ticks and the shell lasts about 18, so an instant press is too early. Needs a human to judge the timing.
11. **Ravenous Bite heals 5 of 80 HP** for 40 bio: visible now, but weak as a survival identity. Consider raising it in a balance pass.
12. **Juggernaut Stage V has no Carapace Guard** (Seismic Slam and Bone Breaker), so it shows no line and no soak cue.
13. **Ability card truncates names** ("Carapace gu...", "Predatory da...").

## Readability review (V293)
Done: GUARD NOW cue for the Juggernaut until it has soaked 3 times on a save; eaten health flashes green on the bar with the feed sound; the special-warning guard now only drops the attack already under way (it could drop a later attack against a normal swing, and a mashed attack could still beat it). No timing or heal change: an instant-reaction press already soaks the Spitter's bite and spit up close.
14. **Heal stays small**: about 15-18 HP healed against 31-36 taken per scripted Spitter fight. Tune only after human play.

**V300 audit note**: Confirmed by geometry that Stage III (`stage3`) HIGH box (y -105..-83) sits above standing hurtboxes of Leech/Spitter/Butcher (tops -74/-82/-76); trial fix (y -78,h 28) lifts Devourer vs Butcher bot win 18/53% -> 73/80%. Not applied (balance decision pending; `data/forms.js` is generated by `tools/build_forms.py`). Controlled comparison: `tools/champion_compare.js` (bot skill, not difficulty).
