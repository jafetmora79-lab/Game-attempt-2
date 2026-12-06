"""Stage II (ADAPTATION) rig config: joints measured on the approved idle frame (assets/sprites/stage2/idle.png frame 0, 155x98 cell, feet anchor (90,79), natively faces LEFT)."""
from PIL import Image
import os
ROOT = os.path.join(os.path.dirname(__file__), '..', '..')
CW, CH, ANCHOR = 155, 98, (90, 79)
BASE_SRC = os.path.join(ROOT, 'assets', 'source', 'stage2_idle_approved.png')
if not os.path.exists(BASE_SRC): Image.open(os.path.join(ROOT, 'assets', 'sprites', 'stage2', 'idle.png')).convert('RGBA').save(BASE_SRC)
BASE = Image.open(BASE_SRC).convert('RGBA').crop((0, 0, CW, CH))
BODY = (92, 49, 12.5, 11.5)
CHAINS = {  # shoulder -> knee -> foot (rest pose); UL/UR are the raised front claws, LL/ML/LR carry the body, MR is a short stub leg
  'UL': [(80, 44), (68, 38), (58, 59)], 'UR': [(104, 45), (114, 38), (123, 59)],
  'LL': [(84, 57), (71, 56), (68, 77)], 'LR': [(101, 57), (111, 56), (114, 77)],
  'ML': [(87, 60), (86, 68), (89, 77)], 'MR': [(95, 58), (97, 67)],
  'TD': [(96, 38), (95, 32), (94, 25)]}                                  # the thin tendril on top (secondary motion)
RIGID = ('HORN',)
