"""Laboratory stage 2 (upgraded laboratory, Large and Grand tanks): two PixelLab panels generated from the user's concept (assets/reference/lab_stage2_concept.webp)
are joined along a minimum-difference seam (image quilting) into assets/lab/lab_bg2.png (480x270). Nearest-neighbour only, no resampling of the panels.
 python tools/build_lab_stage2.py"""
import numpy as np
from PIL import Image
E_ = 'assets/source/pixellab/env/'
A = np.array(Image.open(E_ + 'labstage2_A.png').convert('RGB')).astype(int); B = np.array(Image.open(E_ + 'labstage2_B.png').convert('RGB')).astype(int)
H, X0 = A.shape[0], 208                              # panel B starts at x 208, panel A ends at 272
ov = 272 - X0; cost = ((A[:, X0:272] - B[:, :ov]) ** 2).sum(2).astype(float)
dp = cost.copy(); back = np.zeros((H, ov), int)
for y in range(1, H):
    for x in range(ov):
        lo, hi = max(0, x - 1), min(ov, x + 2); k = lo + int(np.argmin(dp[y - 1, lo:hi])); dp[y, x] = cost[y, x] + dp[y - 1, k]; back[y, x] = k
x = int(np.argmin(dp[-1])); path = [0] * H
for y in range(H - 1, -1, -1): path[y] = x; x = back[y, x]
out = np.zeros((270, 480, 3), np.uint8)
for y in range(H):
    cut = X0 + path[y]; out[y, :cut] = A[y, :cut]; out[y, cut:] = B[y, cut - X0:][:480 - cut] if cut - X0 >= 0 else 0
out[H:] = out[H - 1]                                   # 268 -> 270 rows: repeat the last floor row
Image.fromarray(out).save('assets/lab/lab_bg2.png'); print('seam x', min(path) + X0, max(path) + X0)
