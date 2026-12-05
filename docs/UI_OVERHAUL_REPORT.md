# UI/UX overhaul report (build v35)

Live: https://jafetmora79-lab.github.io/Game-attempt-2/  (dev room: /dev.html)

**PixelLab credits spent: 0.** Everything was built from code, the existing art atlases and generated bitmap fonts. Engine, gameplay rules and save format are unchanged (lab_test covers old saves). No new libraries, no new monsters or hunting environments.

## Font
PixelOperator8 (regular, bold-stroked) and PixelOperator-Bold, both by Jayvee D. Enaguas (Grand Chaos), **CC0 / public domain** (`fonts/LICENSE.txt`). `tools/build_ui.py` bakes them into nearest-neighbour atlases (`assets/ui/font_small.png`, `font_big.png`) with ink-trimmed glyphs and 1 px spacing, so text is always drawn at integer scale on the 480x270 canvas. Checked at real display size in the browser pane (about 1.56x) and at 1x native.

## Reusable components (src/ui.js)
Palette `U.C` (rusted steel, charcoal, burgundy, copper, ivory, amber); 9-slice panel and panel box with opening animation; tab; button (normal / primary / disabled with reason tooltip); menu button; inset well; section heading; progress bar (animated fill); requirement row (met/missing with icons and have/need); wrapped text; key caps and key-hint rows; icon set (materials, stats, adaptations, money, stage, check, lock) with greyed variants; toast notifications; confirm dialog; tooltips. All hit rectangles are generated from the same call that draws the control, so hitboxes match the drawing.

## Interface audit
| Screen | Status |
|---|---|
| Main menu / pause | Restyled (steel menu buttons, key hints). Title art itself unchanged. |
| Global resource HUD | Done: money, stage, health, five named materials with icons, tooltips. |
| Lab station indicators / objective | Done: hover labels, first-visit tips, objective tracker with arrow. |
| Chamber (status, feed, evolve) | Done: real animated tank in the panel, stats bars, growth preview, side-by-side evolution with met/missing requirements. |
| Genetic analyzer | Done: locked / progressing / available / installed cards. |
| Medical | Done: before/after health, free vs paid, disabled reason. |
| Lab upgrades | Done: current vs next level, cost rows, disabled reason. Lab-level visuals in the room are the existing reactions; extra per-level props are a limitation. |
| Terminal: market, contracts, hunt, championship | Done: icons, buy/sell, confirm dialogs, explained disabled states, sector card, locked content reasons. |
| Hunt HUD | Done: compact corner clusters, play area clear, objective and extraction guidance, contract line. |
| Extraction / hunt results | Done: two-column report, research bars, contract result. |
| Fight HUD / ability indicators | Done: slots with key caps and explicit unavailable reasons. |
| Victory / defeat | Done: stats, counting prize, research and stage progress. |
| Evolution card | Done (v33 layout fix). |
| Controls / settings | Restyled key rows. |
| Tutorials / first-run path | Objective system covers Feeding Grounds, defeat prey, collect, extract, feed, Stage II, first championship. |

## Screenshots
`docs/screenshots/ui_overhaul/` holds the v33-v35 captures (hunt pause menu, lab hub with objective, chamber status, market in the empty/insufficient state, analyzer with locked and progressing entries, medical with the disabled state, lab upgrade with missing resources). Earlier phase 3.5 panels (`docs/screenshots/phase35/lab_medical_panel.png`, `lab_terminal_panel.png`, `lab_chamber_evolve.png`) are the "before". States covered: normal, locked, insufficient resources, disabled. **Not captured as files:** completed/installed states, the confirm dialog, extraction and fight result screens (checked visually in the browser during development, covered by `tools/ui_smoke.js` for crashes only).

## Bugs found in this final pass (fixed)
- Hunt HUD "Carrying" label overlapped the zone name (v33).
- Evolution card text box collided with the menu button (v33).
- Lab upgrade card text clipped and objective box overflow (v34/v35).
- Pause/controls screens looked blank earlier only because my test ran before asset loading finished; they render correctly.

## Known limitations
- Adaptation icons are generic 10x10 glyphs, not unique art per adaptation.
- Title screen art and options screen were restyled only through the new font and buttons.
- Lab level upgrades do not add new props to the room.
- Panel-open animation clips content for its first ~10 frames by design.
- Not tested on a real touch device.

## Performance
UI is drawn with fillRect and cached atlas blits at 480x270; no per-frame allocations beyond small arrays for hit lists. Dev FPS read about 59-60 in the browser pane.

## Asset request list (no credits spent)
1. Unique icons for each of the six adaptations (16x16, installed/available/locked).
2. Material icons at 16x16 with a hover-glow frame.
3. Sector preview art for S01 (and thumbnails for locked sectors).
4. Championship opponent portraits at a consistent size.
5. Lab level 2/3 prop overlays (extra monitors, lamps).
6. Panel corner ornaments for the 9-slice.
