# ChatGPT prompt: Remote Expedition wall tileset (modular, with real corners)

Paste the prompt below into ChatGPT (image generation). Attach `docs/expedition/art/qa_roomB_L.png` (current walls, for palette and mood) and `assets/source/pixellab/exped/mockup_style.png` as style references.
Ask for ONE image per request (one sheet), then ask for a second pass for the pieces it got wrong. Do not let it resize or "improve" the grid.

---

Create ONE pixel-art tileset sheet of modular industrial wall pieces for a top-down 2D game (oblique "three-quarter" camera, like a retro SNES/GBA action RPG). The walls belong to a dark research facility with warm grey-brown metal floors, near-black outlines, small amber rivets, golden-brown pipes and a little rust. Match the attached reference for palette and mood.

SHEET FORMAT (very important)
- Canvas 1024 x 1024 px, a strict grid of 8 columns x 8 rows, each cell exactly 128 x 128 px. Every tile is drawn inside its cell, filling the cell edge to edge where the tile must connect to a neighbour.
- Solid flat background colour #FF00FF (magenta) everywhere that is not wall. No gradients, no shadows on the background, no text, no labels, no grid lines, no borders between cells.
- True pixel art: hard pixel edges, NO anti-aliasing, NO blur, NO smooth gradients, NO dithering noise. Pixel size is 4 x 4 screen pixels (the art is 32 x 32 "art pixels" per cell, upscaled x4). Limited palette (about 20 colours total).
- Lighting from the top-left. All pieces share the same light, outline weight and palette.

CAMERA AND CONSTRUCTION (all pieces must obey this)
- The wall is a solid block seen from slightly above. We see (a) its flat TOP surface (the "top slab") and (b) its SOUTH-FACING vertical FACE, which is exactly 1 tile tall (one cell).
- A face cell: the top 22% of the cell is the lighter top "cap lip" (a flat strip seen from above), the middle is a recessed metal panel with a seam every half cell and 4 small amber rivets, the bottom 10% is a darker skirting / base plate. The face has NO outline on its left and right edges inside a straight run, so cells tile seamlessly side by side.
- A top-slab cell: flat grey-brown metal plate with a thin panel seam along its edges and a few rivets. Tiles seamlessly in all four directions.
- OUTLINE: one continuous near-black (#0b0809) outline, 3 art-pixels wide, drawn ONLY where wall meets open floor or void, never between two wall cells. It must run unbroken through corners and joints. Outline sits on the floor-facing edge of the face's bottom, and on the outer edge of top slabs that border the floor.
- Never draw floor in a wall cell, except where specified (outer corner pieces show the floor side as magenta, not floor).

PIECES (row by row, left to right, one piece per cell, 8 cells per row)
Row 1 - FACES (south-facing wall face, straight, seamlessly tileable horizontally): 4 different variants (plain, with a vent grille, with a hazard stripe band at the base, with a damaged/scorched panel). All four must have identical left and right edge columns so any can sit next to any other. Cells 5-8: the same four but with a golden-brown pipe running horizontally through the panel at the same height (pipe 8 art-pixels thick, near-black outline, highlight on its upper side), the pipe entering and leaving at exactly the same height on the left and right edges.
Row 2 - TOP SLABS (flat top, seamlessly tileable in both directions): 4 plain variants, then 4 variants with a recessed service hatch in the middle.
Row 3 - OUTER CORNERS of the room opening (the wall mass turns a convex corner toward the floor), one cell each: north-west, north-east, south-west, south-east. Each must join the straight face / slab pieces with no gap and no doubled outline, and carry a vertical structural corner post. Cells 5-8: the same four corners with a pipe elbow following the corner.
Row 4 - INNER CORNERS (concave corner where two wall runs meet around floor), one cell each: north-west, north-east, south-west, south-east, then 4 variants of vertical side walls: left edge of a vertical wall (floor on its left), right edge (floor on its right), a vertical wall with a vertical golden pipe on the left edge, the same on the right edge. Top-slab surface only (a vertical wall's side is not visible from this camera).
Row 5 - ENDS AND DOORWAYS: face left end cap, face right end cap (each with a thick structural post), doorway frame left jamb, doorway frame right jamb, doorway lintel/header piece (spans above an opening, 1 cell), a wall T-junction top piece, a wall cross-junction top piece, a thick pillar (free-standing single-cell column).
Row 6 - PIPE FITTINGS on a transparent (magenta) background, golden-brown, same thickness and outline as the pipes above, each exactly one cell: straight horizontal, straight vertical, elbow (right-down), elbow (left-down), elbow (right-up), elbow (left-up), T-junction, end cap flange.
Row 7 - PIPE EXTRAS (one cell each, magenta background): horizontal coupling flange, vertical coupling flange, mounting bracket (horizontal), mounting bracket (vertical), wheel valve on a horizontal pipe, wheel valve on a vertical pipe, leaking pipe section with a green drip, damaged pipe with a broken end.
Row 8 - WALL-MOUNTED FIXTURES drawn FRONT-ON (as seen on a south-facing face), each with its own mounting plate and bolts, one cell each, magenta background, object roughly 40-60% of the cell height: electrical cabinet, wall lamp with bracket arm (amber glow), small cyan monitor, ventilation grille, junction box with a short conduit, cable bundle entering a hole, access hatch, a wall breach hole with exposed wires.

HARD RULES
- Every straight face and slab must tile without a visible seam: compare the rightmost pixel column with the leftmost, and the top row with the bottom row.
- All pieces use identical wall height, identical cap lip height, identical panel proportions, identical outline thickness and identical pipe diameter.
- No perspective changes between pieces. No piece may use a different camera angle.
- Do not add decoration that is not in the list. Do not add floors, characters, props or text.
- Output the full 1024 x 1024 sheet as a PNG with the magenta background.

---

## How I will use it
I cut the sheet on the 128 px grid, remove the magenta, scale 4:1 with nearest neighbour to 32 px per tile, and the renderer places the pieces by neighbour rules (replacing the procedural wall drawing in `src/expedition_world_art.js`). If a piece comes out wrong, ask ChatGPT to redo only that cell at the same size and send it back; do not regenerate the whole sheet.
