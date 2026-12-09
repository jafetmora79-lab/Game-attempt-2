# Devourer victory v2 (Level 2, Stage III, Stage IV): previews for approval

Not integrated into the game. Strips in `btk-leech-v191` are back to the pre-redo art for these three forms.

Code: `tools/blender_rig/victory_devourer.py` (poses), `tools/blender_rig/qa_victory.py` (geometry QA).
Backups of the previous blend files, frames and GIFs: `docs/blender_rig_<form>/backup_victory_v1/`.

Root cause of the old folding: one shared pose pushed every free leg the same way (+x, -20 px up), so mirrored limbs rotated inward
and the IK knee folded into the torso. The painted legs are also already fully extended, so any "rise" made planted claws slide.
Now every limb gets its own outward offset (sign from its side of the body), clamped to a safe box, and the body only
lowers and then straightens back to the painted height.

Timing: 30 frames x 83 ms = 2.5 s: anticipation 0-4, expansion 5-13, signature 14-21, hold 22-25, recovery 26-29.
Needs game data change on integration: victory frames 8/12 -> 30 (ticks 5), plus an optional 16-frame `vidle` result-screen loop (engine support needed).
