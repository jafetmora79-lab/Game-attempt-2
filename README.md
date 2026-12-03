# BRED TO KILL - Phase 1 combat prototype

*Champions aren't born. They're bred.* One fight: **Specimen 007** (you) vs **The Leech**, in **The Pit**. Plain HTML5 canvas, no dependencies, no runtime AI calls.

## Launch
Serve the folder over HTTP (browsers block image loading from `file://` for some setups) and open it:

```powershell
cd Game-attempt-2
python -m http.server 8770
# game:      http://127.0.0.1:8770/index.html
# dev room:  http://127.0.0.1:8770/dev.html      (not linked from the game)
```
Headless rules test: `node tools/sim_test.js`

## Controls (rebindable under CONTROLS)
A/D move - W jump - S crouch - J regular - K high - L low - Space block - U special 1 - I special 2 - Esc pause. Menus: W/S/A/D or arrows, Enter/Space, R for a rematch.

**Counterplay**: standing block stops high and regular attacks; crouch-block stops low and regular attacks. High attacks pass over a crouching fighter, low attacks are jumped. Blocking drains stamina and never regenerates it,
a blocked hit costs more, and at zero you suffer a guard break. Combos lose damage and stun on each hit, and the third hit ends the combo with brief invulnerability. Attacks cost stamina and cannot be cancelled.
Bioenergy builds only by fighting (dealing, taking and blocking hits).

| | Specimen 007 | The Leech |
|---|---|---|
| Identity | balanced, jaw and tendril reach | fast, short range, low attacks, drain |
| J / K / L | claw-jaw strike / raised tendril strike / sweeping tendril | quick bite / leaping bite / hooked-leg sweep |
| U | Ravenous Bite (40 bio): committed bite, heals on hit | Parasitic Lunge (35 bio): fast lunge, drains health |
| I | Tendril Lash (30 bio): long reach, punishes spacing | - |

## Architecture
`data/creatures.js` is the only creature-specific code: stats, hurtboxes, animation manifest (sheet, frame count, ticks, loop, anchor, facing) and moves (frame sequence, per-frame ticks, active window,
hitbox, level, damage, stun, knockback, hit-stop, per-frame movement and lift, costs). Add a creature by adding sheets and an entry; the engine is unchanged. `src/combat.js` (60 Hz fixed step, no drawing),
`src/ai.js` (reaction-delayed, observation-only), `src/input.js`, `src/audio.js` (synth), `src/render.js`, `src/main.js` (screens), `src/dev.js` (testing room).
Visual contact is tied to damage: a hit can only land on the move's active frames, using that move's box.

## Art pipeline
`tools/extract_leech.py` (grid recovery plus flood-fill from the border, no global dark-colour deletion) - `tools/pl_gen.py` + `pl_batch.sh` (Pixel Lab with ledger) - `tools/build_sprites.py`
(hard alpha, speck cleanup, feet anchoring, pixel-row squash for crouch/block/stagger) - `tools/build_ui.py` (fonts, frames, icons, portraits) - `tools/arena/` (the layered Pit; `assets/arena/the_pit/the_pit.ase`).
Engine-side: contact shadows, hit flash, hit-stop, shake, blood particles, lamp flicker. Nearest-neighbour only; positions are rounded to whole pixels.
Credits: see `docs/PIXELLAB_LEDGER.md` (29 of 100 used).

## Known issues / remaining art
- Pixel Lab barely changes the body for Leech hit and block, and Specimen 007 block and hit are subtle; the engine adds the recoil, flash and pixel-row squash. Real hit and block poses would need another 4-6 jobs (~12 credits).
- Leech has no second special and no real jump or crouch art (row-drop squash and walk frames). Specimen 007 special 1 reuses the regular-attack sheet; the Lash reuses the high-attack sheet plus a streak.
- The Leech lunge sheet uses frames 0-3 and the last frame; frames 4-7 had a glitched mouth and were left out.
- Specimen 007 sprites are lifted 30% in brightness at load so thin tendrils read against the dark arena.
- Victory uses the idle loop; there is no victory art. Audio is synthesised placeholders.
- Balance is a first pass: AI vs AI on normal favours the Leech; against a human it plays easier. Needs hands-on tuning.
