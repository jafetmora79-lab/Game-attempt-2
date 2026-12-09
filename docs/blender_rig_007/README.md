# Specimen 007: Blender skinned-mesh prototype

Experiment only. Nothing in the game runtime or `assets/sprites/` changes.

## Rebuild
From the repo root (Git Bash; needs Blender 5.2 and system Python with Pillow + numpy):

    bash tools/blender_rig/run_all.sh          # rig, test poses, animations, previews, QA
    bash tools/blender_rig/run_all.sh poses    # deformation test only

Set `BLENDER` if Blender is installed elsewhere.

## Files
| File | Contents |
|---|---|
| `specimen007.blend` | skinned mesh, 65-bone armature (one is a control bone), packed source PNG, actions `Idle`, `BasicAttack`, `HitReaction`, `Test_ExtremePoses` |
| `frames/<anim>/NN.png`, `sheets/<anim>.png` | transparent 263x169 frames and horizontal strips, anchor (131, 150), faces left |
| `*.gif`, `preview_contact.png` | animation previews |
| `preview_mesh_topology.png`, `preview_bones.png`, `bone_hierarchy.txt`, `preview_segmentation_rigid.png` | rig previews |
| `preview_extreme_poses.png`, `qa_poses.json`, `qa_anims.json` | deformation checks |

`frames/` are the Blender renders after `report.py`'s clean-up (fills enclosed 1-2 px holes, removes
1-2 px specks; counts are in the QA files). Rendering from the `.blend` by hand skips that step.

## How it works
* Mesh: two triangles per opaque pixel, so the outline is exactly the sprite's alpha.
* Structures that only touch in the painting are not welded; a hidden 1-2 px lip of the rear one
  sits behind the front one.
* Weights are computed: geodesic segmentation that stops at dark outlines, blends at attachments,
  and each bone-coloured patch (plates, horns, claws, teeth) bound rigidly to one bone.
* Claws use two-bone IK so tips stay planted. Tentacle extension slides child bones; no bone scales.
* `BasicAttack` is a bite. The control bone `ctrl_bite` drives two shape keys: local X closes the
  painted-open mouth (`JawsShut`), local Y draws the second front leg behind the face
  (`FrontLegBehind`). Idle and HitReaction leave it at zero. Both front legs ride with the head
  during the bite so their arms stay visible.
* `anatomy_007.py` holds the hand-placed joint positions. A new monster needs its own copy, plus its
  own poses in `animate.py` (the loaders currently import the 007 file by name).

## Known limits
* Closing the mouth squeezes the painted throat; there is no new art for a shut mouth.
* Nearest-neighbour rotation gives slightly ragged outlines on moving parts.
* Not wired into the game: cell and anchor differ from the current 263x145 / (131, 126), and
  hitboxes have not been measured.
