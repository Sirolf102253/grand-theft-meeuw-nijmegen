"""Pedestrian areas (squares, shopping streets) from the BGT, via the PDOK OGC API.

Writes web/data/squares.json (kept out of the site) and web/data/squares.txt: a list of [paving, outer ring, hole rings...] in game
coordinates (x = RD x - 176000, z = 439000 - RD y), so the game can lay real paving
on them instead of the blurry aerial photo. paving is 1 for brick pavers (open
verharding) and 0 for slabs or asphalt (gesloten verharding).
"""
import json, sys, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pyproj import Transformer

OUT = sys.argv[1] if len(sys.argv) > 1 else 'web/data/squares.json'
to_rd = Transformer.from_crs(4326, 28992, always_xy=True)
W, S, E, N = 5.6916, 51.7863, 5.9398, 51.9381
STEP = 0.02
ONLY = sys.argv[2] if len(sys.argv) > 2 else None    # e.g. 'voetpad': fetch only that function and add it to OUT
API = 'https://api.pdok.nl/lv/bgt/ogc/v1/collections/wegdeel/items?f=json&limit=200&functie='
# pedestrian areas everywhere; footpaths (Grote Markt, Plein 1944 are 'voetpad') only in the old centres
JOBS = [('voetgangersgebied', (W, S, E, N)),
        ('voetpad', (5.850, 51.836, 5.880, 51.853)),     # Nijmegen centre
        ('voetpad', (5.826, 51.910, 5.846, 51.922)),     # Elst
        ('voetpad', (5.716, 51.802, 5.736, 51.812))]     # Wijchen

def get(url):
    for k in range(2):
        try:
            with urllib.request.urlopen(url, timeout=90) as r:
                return json.load(r)
        except Exception as e:
            err = e; time.sleep(2)
    raise err

def fetch_box(job, depth=0):
    fn, b = job
    """All features in a box; a box the server chokes on is split in four."""
    url = f'{API}{fn}&bbox={b[0]:.5f},{b[1]:.5f},{b[2]:.5f},{b[3]:.5f}'
    feats = []
    try:
        while url:
            d = get(url)
            feats += d['features']
            url = next((l['href'] for l in d['links'] if l['rel'] == 'next'), None)
        return feats
    except Exception as e:
        if depth >= 4:
            print('SKIPPED', b, e, file=sys.stderr); return feats
        mx, my = (b[0] + b[2]) / 2, (b[1] + b[3]) / 2
        out = []
        for q in [(b[0], b[1], mx, my), (mx, b[1], b[2], my), (b[0], my, mx, b[3]), (mx, my, b[2], b[3])]:
            out += fetch_box((fn, q), depth + 1)
        return out

boxes = []
for fn, (w, s_, e, n) in JOBS:
    if ONLY and fn != ONLY: continue
    st = 0.004 if fn == 'voetpad' else STEP
    lon = w
    while lon < e:
        lat = s_
        while lat < n:
            if min(e, lon + st) - lon > 1e-6 and min(n, lat + st) - lat > 1e-6: boxes.append((fn, (lon, lat, min(e, lon + st), min(n, lat + st))))
            lat += st
        lon += st

seen, out, done = set(), [], 0
if ONLY:
    try: out = [q for q in json.load(open(OUT)) if q[0] < 2]
    except Exception: out = []
with ThreadPoolExecutor(6) as ex:
    for feats in ex.map(fetch_box, boxes):
        done += 1
        for f in feats:
            p = f['properties']
            if p['eind_registratie'] or p['relatieve_hoogteligging'] != 0 or p['status'] != 'bestaand': continue
            if p['lokaal_id'] in seen: continue
            seen.add(p['lokaal_id'])
            g = f['geometry']
            polys = [g['coordinates']] if g['type'] == 'Polygon' else g['coordinates'] if g['type'] == 'MultiPolygon' else []
            for poly in polys:
                rings = []
                for ring in poly:
                    pts = []
                    for lo, la in ring:
                        x, y = to_rd.transform(lo, la)
                        q = [round(x - 176000, 1), round(439000 - y, 1)]
                        if not pts or abs(q[0] - pts[-1][0]) + abs(q[1] - pts[-1][1]) > 0.3: pts.append(q)
                    if len(pts) >= 4: rings.append(pts)
                if rings and all(0 <= x <= 17000 and 0 <= z <= 17000 for x, z in rings[0]):
                    out.append([1 if p['fysiek_voorkomen'] == 'open verharding' else 0] + rings)
        print(f'{done}/{len(boxes)} {len(out)}', file=sys.stderr, flush=True)
json.dump(out, open(OUT, 'w'), separators=(',', ':'))
print(len(out), 'areas')

# the compact form the game loads (data/squares.txt): rings simplified to 0.3 m,
# flattened to decimetres, gzipped and base64 encoded like the other data files
import base64, gzip, os
def dp(pts, tol):
    if len(pts) < 3: return pts
    (ax, az), (bx, bz) = pts[0], pts[-1]
    L = ((bx - ax) ** 2 + (bz - az) ** 2) ** .5
    best, bi = -1, 0
    for i in range(1, len(pts) - 1):
        x, z = pts[i]
        dd = abs((bx - ax) * (az - z) - (ax - x) * (bz - az)) / L if L > 1e-6 else ((x - ax) ** 2 + (z - az) ** 2) ** .5
        if dd > best: best, bi = dd, i
    return dp(pts[:bi + 1], tol)[:-1] + dp(pts[bi:], tol) if best > tol else [pts[0], pts[-1]]
small = []
for q in out:
    rings = [r for r in (dp(r, 0.3) for r in q[1:]) if len(r) >= 4]
    if rings and len(rings[0]) >= 4:
        small.append([q[0]] + [[int(round(v * 10)) for p in r for v in p] for r in rings])
txt = os.path.join(os.path.dirname(OUT), 'squares.txt')
open(txt, 'wb').write(base64.b64encode(gzip.compress(json.dumps(small, separators=(',', ':')).encode(), 9)))
print(txt, os.path.getsize(txt))
