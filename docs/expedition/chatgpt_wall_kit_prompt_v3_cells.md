# ChatGPT prompt v3: the 16 wall cells (full-cell, edge to edge)

The v2 sheet had the right camera and style, but its pieces were cut-out shapes (L-shapes, notches) that did not fill their cell. This prompt asks for something much simpler: every piece is a FULL square cell, and what changes is only where the outline and the floor are.
Attach `assets/source/chatgpt/wallkit_v1.png` (style and camera) and `assets/source/chatgpt/wallkit_v2.png` (row 5-6 slabs show the right outline weight). Ask for ONE sheet.

---

Create ONE pixel-art sheet of 16 wall cells for a top-down 2D game. Every piece is a FULL SQUARE CELL completely filled with wall (no cut-out shapes, no L-shapes, no notches, no magenta inside the cell). Pieces differ only in WHERE THE OUTLINE AND THE LIP ARE.

STYLE (copy the attached sheets exactly)
- Flat oblique top-down, SNES action RPG. All edges horizontal or vertical. No chamfer, no bevel, no isometric block look, no perspective, no drop shadow, no glow.
- Warm grey-brown metal slab, small amber rivets, near-black outline #0b0809, light from top-left. No pink or violet tint in the greys. No pipes, no text, no decoration beyond rivets and one panel seam.

SHEET FORMAT
- 1024 x 1024 px, 4 columns x 4 rows, each cell exactly 256 x 256 px (art pixel = 8 x 8 px, so 32 x 32 art pixels per cell). The wall fills each cell edge to edge. Flat #FF00FF magenta ONLY in the 2 px gutter between cells, nowhere inside a cell. No anti-aliasing, no gradients, no labels.

THE RULE FOR EACH CELL
A cell's four sides are N, E, S, W. A side is either WALL (the neighbouring cell is more wall: the slab continues straight across that edge with NO outline, NO lip and identical edge pixels in every piece) or FLOOR (the neighbouring cell is open floor: a 3 art-pixel near-black OUTLINE runs along that whole edge, flush with the cell border).
- Additionally, if the SOUTH side is FLOOR, the bottom 28% of the cell is the vertical FACE (light cap lip strip, recessed panel with two rivets and a seam, dark skirting) and the outline runs under the skirting. If the south side is WALL there is no face.
- Where two FLOOR sides meet at a corner the outline turns the corner cleanly (a single continuous outline, no gap, no doubled line). In the cell's one remaining corner where two WALL sides meet and the diagonal neighbour is floor, leave the slab plain (no outline dot).
- The slab texture inside is the same plain plate everywhere (identical to the attached plain slab), so any two pieces tile with no seam on a WALL side.

THE 16 CELLS (mask order N, E, S, W; 1 = FLOOR outlined side, 0 = WALL continues). Left to right, top to bottom:
1: 0000 plain slab, no outline anywhere
2: 1000 floor north
3: 0100 floor east
4: 0010 floor south (with face)
5: 0001 floor west
6: 1100 floor north and east
7: 0110 floor east and south (with face, outline closes up the east edge)
8: 0011 floor south and west (with face)
9: 1001 floor north and west
10: 1010 floor north and south (with face)
11: 0101 floor east and west
12: 1110 floor north, east, south (with face)
13: 0111 floor east, south, west (with face)
14: 1011 floor north, south, west (with face)
15: 1101 floor north, east, west
16: 1111 floor on all four sides, a free-standing pillar (with face)

HARD RULES
- Every cell is solid wall from edge to edge; the only thing that changes between cells is which edges carry the 3-pixel outline and whether the bottom 28% is a face.
- Edge columns/rows on every WALL side are pixel-identical across all 16 cells; edges on FLOOR sides carry the same outline in all cells.
- No magenta inside a cell. No pipes. No diagonal edges. Output the full 1024 x 1024 PNG.

---

## How I will use it

I cut the 4 x 4 grid at 256 px, scale 8:1 with nearest neighbour to 32 px per tile, and choose the cell for each wall tile from its four-neighbour mask. Outer ring tiles use the plain and face cells; corners come from the two-floor-side cells. Concave (inner) corners where only the diagonal is floor stay procedural for now (one outline dot is added in code).
