"""Ground surfaces from the BGT (PDOK OGC API): the exact outlines of carriageways, cycle paths,
pavements, verges, green and yards, so they line up with the BAG buildings.

In the Nijmegen centre (game rect CENTRE) every surface is taken; outside it the pedestrian
areas from data/squares.txt are kept. Writes web/data/surfaces.txt: gzipped, base64 JSON
[[class, ring, hole...], ...], rings flattened in decimetres of game coordinates
(x = RD x - 176000, z = 439000 - RD y).

Classes: 0 slabs, 1 pavers, 2 asphalt road, 3 brick road, 4 red asphalt cycle path,
5 red brick cycle path, 6 green, 7 yard, 8 sand or gravel.

    python3 tools/surfaces.py web/data
"""
import base64, gzip, json, os, sys, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pyproj import Transformer

DATA = sys.argv[1] if len(sys.argv) > 1 else 'web/data'
CENTRE = (10950, 9820, 12750, 10950)          # x0, z0, x1, z1 in game metres
to_rd = Transformer.from_crs(4326, 28992, always_xy=True)
to_ll = Transformer.from_crs(28992, 4326, always_xy=True)
API = 'https://api.pdok.nl/lv/bgt/ogc/v1/collections/{}/items?f=json&limit=200'
COLLECTIONS = ['wegdeel', 'ondersteunendwegdeel', 'begroeidterreindeel', 'onbegroeidterreindeel']
STEP = 0.004

def klass(coll, p):
    f, v = p.get('functie') or '', p.get('fysiek_voorkomen') or ''
    loose = v in ('onverhard', 'half verhard', 'zand')
    if coll == 'wegdeel':
        if f.startswith('spoorbaan') or f.startswith('baan voor'): return None
        if f == 'fietspad': return 4 if v == 'gesloten verharding' else 8 if loose else 5
        if f.startswith('voetpad') or f in ('voetgangersgebied', 'ruiterpad'): return 0 if v == 'gesloten verharding' else 8 if loose else 1
        return 2 if v == 'gesloten verharding' else 8 if loose else 3
    if coll == 'ondersteunendwegdeel':
        if v in ('groenvoorziening', 'gras- en kruidachtigen', 'grasland overig') or f == 'berm' and not v.endswith('verharding'): return 6
        return 0 if v == 'gesloten verharding' else 8 if loose else 1
    if coll == 'begroeidterreindeel': return 6
    if coll == 'onbegroeidterreindeel':
        if v == 'erf': return 7
        return 0 if v == 'gesloten verharding' else 1 if v == 'open verharding' else 8
    return None

def get(url):
    err = None
    for _ in range(2):
        try:
            with urllib.request.urlopen(url, timeout=90) as r: return json.load(r)
        except Exception as e: err = e; time.sleep(2)
    raise err

def fetch_box(job, depth=0):
    coll, b = job
    url = API.format(coll) + f'&bbox={b[0]:.5f},{b[1]:.5f},{b[2]:.5f},{b[3]:.5f}'
    feats = []
    try:
        while url:
            d = get(url); feats += d['features']
            url = next((l['href'] for l in d['links'] if l['rel'] == 'next'), None)
        return coll, feats
    except Exception as e:
        if depth >= 3: print('SKIPPED', coll, b, e, file=sys.stderr); return coll, feats
        mx, my = (b[0] + b[2]) / 2, (b[1] + b[3]) / 2
        for q in [(b[0], b[1], mx, my), (mx, b[1], b[2], my), (b[0], my, mx, b[3]), (mx, my, b[2], b[3])]:
            feats += fetch_box((coll, q), depth + 1)[1]
        return coll, feats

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

corners = [to_ll.transform(x + 176000, 439000 - z) for x in (CENTRE[0], CENTRE[2]) for z in (CENTRE[1], CENTRE[3])]
W, S = min(c[0] for c in corners), min(c[1] for c in corners)
E, N = max(c[0] for c in corners), max(c[1] for c in corners)
jobs = []
for coll in COLLECTIONS:
    lon = W
    while lon < E - 1e-9:
        lat = S
        while lat < N - 1e-9:
            jobs.append((coll, (lon, lat, min(E, lon + STEP), min(N, lat + STEP)))); lat += STEP
        lon += STEP

seen, out, done = set(), [], 0
with ThreadPoolExecutor(6) as ex:
    for coll, feats in ex.map(fetch_box, jobs):
        done += 1
        for f in feats:
            p = f['properties']
            if p.get('eind_registratie') or p.get('relatieve_hoogteligging') != 0 or p.get('status') not in (None, 'bestaand'): continue
            if p['lokaal_id'] in seen: continue
            seen.add(p['lokaal_id'])
            k = klass(coll, p)
            if k is None: continue
            g = f['geometry']
            polys = [g['coordinates']] if g['type'] == 'Polygon' else g['coordinates'] if g['type'] == 'MultiPolygon' else []
            for poly in polys:
                rings = []
                for ring in poly:
                    pts = []
                    for lo, la in ring:
                        x, y = to_rd.transform(lo, la)
                        q = [x - 176000, 439000 - y]
                        if not pts or abs(q[0] - pts[-1][0]) + abs(q[1] - pts[-1][1]) > 0.2: pts.append(q)
                    pts = dp(pts, 0.25)
                    if len(pts) >= 4: rings.append([int(round(v * 10)) for pt in pts for v in pt])
                if rings: out.append([k] + rings)
        print(f'{done}/{len(jobs)} {len(out)}', file=sys.stderr, flush=True)

# keep the pedestrian areas outside the centre
def inside(r):
    cx = sum(r[0::2]) / (len(r) / 2) / 10; cz = sum(r[1::2]) / (len(r) / 2) / 10
    return CENTRE[0] < cx < CENTRE[2] and CENTRE[1] < cz < CENTRE[3]
try:
    old = json.loads(gzip.decompress(base64.b64decode(open(os.path.join(DATA, 'squares.txt'), 'rb').read())))
    out += [q for q in old if not inside(q[1])]
except FileNotFoundError:
    pass
dst = os.path.join(DATA, 'surfaces.txt')
open(dst, 'wb').write(base64.b64encode(gzip.compress(json.dumps(out, separators=(',', ':')).encode(), 9)))
print(len(out), 'surfaces,', os.path.getsize(dst), 'bytes')
