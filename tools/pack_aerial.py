"""Pack the 1 km aerial tiles (768 px) into 2 x 2 km files (1536 px), for hosts with a file limit.

Usage: python3 pack_aerial.py RAW_DIR OUT_DIR
Writes OUT_DIR/tiles/q_BI_BJ.jpg with tile (2*BI + a, 2*BJ + b) in quadrant (a, b), north up.
"""
import os, sys
from PIL import Image

X0, Y1, NT = 176000, 439000, 17
RAW, OUT = sys.argv[1], sys.argv[2]
for bi in range((NT + 1) // 2):
    for bj in range((NT + 1) // 2):
        q = Image.new('RGB', (1536, 1536), (40, 40, 40))
        for a in (0, 1):
            for b in (0, 1):
                i, j = 2 * bi + a, 2 * bj + b
                if i >= NT or j >= NT:
                    continue
                rx, ry = X0 + i * 1000, Y1 - (j + 1) * 1000
                im = Image.open(f'{RAW}/aerial/{rx}_{ry}.jpg').convert('RGB').resize((768, 768), Image.LANCZOS)
                q.paste(im, (a * 768, b * 768))
        q.save(f'{OUT}/tiles/q_{bi}_{bj}.jpg', quality=70, optimize=True, progressive=True)
print('quads written')
