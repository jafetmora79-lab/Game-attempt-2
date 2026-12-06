# ChatGPT prompt v2: wall corners, ends and doorways (flat oblique camera)

Use this AFTER the first sheet. Attach TWO images: `assets/source/chatgpt/wallkit_v1.png` (the sheet it already made: rows 1 and 2, the faces and slabs, are the camera and style to copy) and `docs/expedition/art/qa_roomB_L.png` (how the pieces are used in the game).
Ask for ONE sheet. If a piece is wrong, ask it to redo only that cell at the same size.

---

Create ONE pixel-art sheet of wall CORNER, END and DOORWAY pieces that match the attached wall kit exactly. In the attached sheet, rows 1 and 2 (the straight south-facing faces and the flat top slabs) are correct: copy their camera, palette, light, outline weight, rivets and panel proportions pixel for pixel. The pieces I need are the ones that sheet got wrong: its corners and ends were drawn as chamfered 3D blocks from a different camera.

CAMERA (do not deviate)
- Flat oblique top-down, like a SNES action RPG. Nothing is drawn in perspective, nothing is chamfered, bevelled, rounded or isometric. All edges are strictly horizontal or vertical.
- A wall is a flat TOP SLAB (seen from above) plus, only on its SOUTH side, a vertical FACE exactly one cell tall, directly below the slab. East, west and north sides of a wall have NO visible face: the slab simply ends in the outline there.
- Light from the top-left. Same palette as the attached faces/slabs (warm grey-brown metal, near-black outline #0b0809, small amber rivets). No pink or violet tint in the greys.

SHEET FORMAT
- 1024 x 1024 px, 8 columns x 8 rows, cells exactly 128 x 128 px (art pixels are 4 x 4 px: 32 x 32 art pixels per cell). Flat #FF00FF magenta wherever there is no wall. No labels, no grid lines, no anti-aliasing, no gradients, no shadows on the background.
- Each piece fills its cell edge to edge on the sides where it must join a neighbour, so pieces butt together with no gap and no doubled outline.
- OUTLINE: 3 art pixels wide, drawn ONLY where the wall meets open floor/void (magenta side), never between two wall cells and never on a side that joins another piece. Pieces that join must have identical edge pixels on the shared side.

Describe each piece by which of its four sides is OPEN FLOOR (outlined) and which continues as wall (no outline, flush with the cell edge). The cell is the wall's top slab; if its south side is open floor, the bottom 28% of the cell is the vertical face (cap lip, panel with rivets, dark skirting), with the outline under the skirting.

ROW 1 - Slab pieces, one open side: floor on NORTH, floor on EAST, floor on WEST (south side continues, no face). Then the FACE-bearing slab with floor on SOUTH (same as the attached row 1 face but including its slab above it, full cell). Four more: slab with floor on north AND west, north AND east, (both are convex outer corners, no face), and the same two pieces mirrored so that the south side shows the face (floor on south AND west, floor on south AND east: the face runs to the outline on that side and its end is closed by a vertical outline).
ROW 2 - Concave (inner) corners where floor wraps a wall corner diagonally: floor only at the north-west corner point (a notch cut into an otherwise solid slab), north-east notch, south-west notch (the notch cuts into the face, which stops cleanly at the notch), south-east notch. Then 4 plain slabs with a single 1-cell wide floor notch on each side (N, E, S, W) as dead-end stubs.
ROW 3 - Vertical walls (floor on one side, the other side wall): floor on the west, floor on the east, floor on both west and east (a 1-cell wide free-standing wall column running vertically). Then a free-standing single-cell PILLAR (floor on all four sides, with its own face on the south side). Then 4 more: horizontal free-standing wall segment ends: left end of a floating horizontal wall (floor on N, W, S; face on south), right end, and the middle piece (floor N and S, face on S), and a T-junction (floor on N-W, N-E and S, face visible along the south opening).
ROW 4 - Face end caps: face left end (the face stops at a thick structural post on its left, post has its own cap lip, rivets and a darker edge), face right end, then 2 doorway jambs (left jamb and right jamb of a 1-cell opening in a south-facing wall, each a full-height post that is flush with the slab above) and the doorway LINTEL (the wall segment above an opening, with the face and its panel continuing above a dark floor opening, where the opening is shown as magenta). Then 2 more: a door frame inside a vertical wall (floor on W and E, a gap crossing) viewed top-down: left and right halves.
ROWS 5-6 - Full-cell TOP-DOWN junction slabs (flat slab only, no face, outline only toward floor): the 15 combinations of which sides continue as wall, written as a four-letter mask in the order N,E,S,W where 1 = wall continues, 0 = open floor with an outline: 0001, 0010, 0100, 1000, 0011, 0110, 1100, 1001, 0101, 1010, 0111, 1110, 1101, 1011, 1111 (this last one is just a plain slab). Place them left to right, row 5 then row 6 (1111 last). Leave the 16th cell empty.
ROW 7 - Wall-top service pieces on a slab: slab with a recessed hatch, slab with a vent, slab with a cable conduit crossing it east-west, slab with a conduit crossing north-south, slab with a conduit elbow (south-east), slab with a conduit elbow (south-west), slab with a conduit end plate, slab with a warning stripe along its north edge.
ROW 8 - Fixtures front-on (as on the attached sheet row 8, but each with a mounting plate AND bolts): bigger sizes now, each about 60-70% of the cell height: reactor control cabinet, double ventilation grille, wide monitor panel with a cyan screen, wall tank with a gauge, emergency light with a red lens, a pipe-free junction box with 4 cables, a cracked panel showing wires, a locked door with a small window.

HARD RULES
- Every piece must tile with the attached straight face and slab on the sides marked as continuing: compare edge pixels columns/rows with the attached cells and make them identical (same panel seams, same cap lip height, same outline weight, same palette).
- No perspective, no chamfers, no isometric block look, no diagonal edges, no drop shadows, no glow, no extra decoration, no text.
- Do not use any golden pipes anywhere.
- Output the full 1024 x 1024 sheet as a PNG with the #FF00FF background.

---

## How I will use it

Pieces are picked by the four-neighbour mask of each wall tile and placed in place of the procedural drawing. The junction slabs (rows 5-6) fix the outline at every joint, the notch pieces fix concave corners, and the end caps, jambs and lintel replace the current procedural posts and doorways. The current system already pairs a face tile with the straight kit faces and slabs, so only the pieces above are new.
