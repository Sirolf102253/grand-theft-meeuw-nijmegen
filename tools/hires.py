"""Sharp aerial photos: about 0.5 m per pixel in the centre of Nijmegen, 0.65 m elsewhere.

Usage: python3 hires.py RAW_DIR OUT_DIR
Writes OUT_DIR/tiles/h_I_J.jpg and OUT_DIR/hires.json (the list of tiles that have one).
"""
import json, os, sys, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
from PIL import Image

X0, Y1 = 176000, 439000
CENTRE = {(i, j) for i in range(10, 14) for j in range(8, 12)}   # Benedenstad, Valkhof, Waalkade, station, Lent
TILES = [(i, j) for i in range(17) for j in range(17)]            # the whole area: 2048 px in the centre, 1536 px elsewhere
RAW, OUT = sys.argv[1], sys.argv[2]
os.makedirs(f'{RAW}/hires', exist_ok=True)
os.makedirs(f'{OUT}/tiles', exist_ok=True)


def one(ij):
    i, j = ij
    x, y = X0 + i * 1000, Y1 - (j + 1) * 1000
    raw = f'{RAW}/hires/{x}_{y}.jpg'
    if not os.path.exists(raw) or os.path.getsize(raw) < 1000:
        url = ('https://service.pdok.nl/hwh/luchtfotorgb/wms/v1_0?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap'
               f'&LAYERS=Actueel_orthoHR&STYLES=&CRS=EPSG:28992&BBOX={x},{y},{x+1000},{y+1000}'
               '&WIDTH=2048&HEIGHT=2048&FORMAT=image/jpeg')
        for k in range(5):
            try:
                data = urllib.request.urlopen(url, timeout=120).read()
                open(raw, 'wb').write(data)
                break
            except Exception as e:  # noqa
                print('retry', ij, e, flush=True)
                time.sleep(3 + 3 * k)
    im = Image.open(raw).convert('RGB')
    if (i, j) not in CENTRE:
        im = im.resize((1536, 1536), Image.LANCZOS)
    im.save(f'{OUT}/tiles/h_{i}_{j}.jpg', quality=68 if (i, j) in CENTRE else 64, optimize=True, progressive=True)
    return f'{i}_{j}'


with ThreadPoolExecutor(4) as ex:
    done = list(ex.map(one, TILES))
json.dump(sorted(done), open(f'{OUT}/hires.json', 'w'))
print('hires tiles', len(done))
