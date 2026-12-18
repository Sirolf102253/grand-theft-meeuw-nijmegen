"""Street furniture and extra landmark shapes from OpenStreetMap (© OpenStreetMap contributors, ODbL).

Usage: python3 details.py RAW_DIR OUT_DIR
Reads RAW_DIR/osm2/props.json and RAW_DIR/osm2/landmarks.json (see fetch.py: osm2) and writes
OUT_DIR/props.json   [[type, x, z, extra], ...] in world metres
OUT_DIR/landmarks.json  named outlines for the hand-made landmarks
"""
import json, sys
from pyproj import Transformer

X0, Y1, W = 176000, 439000, 17000
RAW, OUT = sys.argv[1], sys.argv[2]
tr = Transformer.from_crs(4326, 28992, always_xy=True)


def world(lat, lon):
    x, y = tr.transform(lon, lat)
    return round(x - X0, 2), round(Y1 - y, 2)


TYPES = {'bench': 0, 'waste_basket': 1, 'traffic_signals': 2, 'bus_stop': 3, 'bicycle_parking': 4,
         'post_box': 5, 'artwork': 6, 'memorial': 7, 'monument': 7, 'fountain': 8}
props = []
for e in json.load(open(f'{RAW}/osm2/props.json'))['elements']:
    t = e.get('tags', {})
    kind = t.get('highway') or t.get('amenity') or t.get('tourism') or t.get('historic')
    if kind not in TYPES:
        continue
    lat, lon = (e['lat'], e['lon']) if 'lat' in e else (e['center']['lat'], e['center']['lon'])
    x, z = world(lat, lon)
    if not (0 < x < W and 0 < z < W):
        continue
    extra = 0
    if kind == 'bus_stop':
        extra = 1 if t.get('shelter') == 'yes' else 0
    elif kind == 'bicycle_parking':
        try:
            extra = max(3, min(12, int(t.get('capacity', '6'))))
        except ValueError:
            extra = 6
    props.append([TYPES[kind], x, z, extra])
json.dump(props, open(f'{OUT}/props.json', 'w'), separators=(',', ':'))

lm = {'faculties': [], 'church': None, 'ovatonde': [], 'orient': None}
els = json.load(open(f'{RAW}/osm2/landmarks.json'))['elements']
orient_node = world(51.8251801, 5.7840453)
best = None
for e in els:
    t = e.get('tags', {})
    ring = [list(world(g['lat'], g['lon'])) for g in e.get('geometry', [])]
    name = t.get('name', '')
    if t.get('building') in ('university', 'school') and name:
        lm['faculties'].append({'n': name, 'levels': int(t.get('building:levels', '4')), 'r': ring})
    elif name == 'Grote kerk':
        lm['church'] = {'n': 'Grote Kerk Elst', 'r': ring}
    elif name == 'Keizer Augustusplein':
        lm['ovatonde'].append(ring)
    elif t.get('building') and ring:
        cx = sum(p[0] for p in ring) / len(ring); cz = sum(p[1] for p in ring) / len(ring)
        d = (cx - orient_node[0]) ** 2 + (cz - orient_node[1]) ** 2
        if best is None or d < best[0]:
            best = (d, ring)
if best:
    ring = best[1]
    park = world((51.8244154 + 51.8254905) / 2, (5.7835618 + 5.7848443) / 2)
    # the facade that faces the car park, and the building's height from the 3D BAG
    fac = None
    for (ax, az), (bx, bz) in zip(ring, ring[1:]):
        L = ((bx - ax) ** 2 + (bz - az) ** 2) ** 0.5
        if L < 8:
            continue
        mx, mz = (ax + bx) / 2, (az + bz) / 2
        d = ((mx - park[0]) ** 2 + (mz - park[1]) ** 2) ** 0.5
        if fac is None or d < fac[0]:
            fac = (d, [ax, az], [bx, bz])
    import glob
    cx = sum(p[0] for p in ring) / len(ring); cz = sum(p[1] for p in ring) / len(ring)
    top, ground = None, None
    for fn in glob.glob(f'{RAW}/bag/*.json'):
        for f in json.load(open(fn))['features']:
            pr = f['properties']
            if pr.get('b3_h_70p') is None or not f.get('geometry'):
                continue
            c = f['geometry']['coordinates'][0]
            gx = sum(p[0] for p in c) / len(c) - X0; gz = Y1 - sum(p[1] for p in c) / len(c)
            if (gx - cx) ** 2 + (gz - cz) ** 2 < 900:
                if top is None or pr['b3_h_70p'] > top:
                    top, ground = pr['b3_h_70p'], pr.get('b3_h_maaiveld')
    from shapely.geometry import Polygon
    rect = [[round(x, 2), round(z, 2)] for x, z in list(Polygon(ring).minimum_rotated_rectangle.exterior.coords)[:4]]
    lm['orient'] = {'n': 'Orient Plaza', 'r': ring, 'rect': rect, 'entrance': orient_node, 'park': park,
                    'facade': [fac[1], fac[2]] if fac else None, 'top': top, 'ground': ground}
# heights from the 3D BAG for the faculty buildings and the church
import glob as _g
from shapely.geometry import Polygon as _P, Point as _Pt
_parts = []
for fn in _g.glob(f'{RAW}/bag/*.json'):
    for f in json.load(open(fn))['features']:
        pr = f['properties']
        if pr.get('b3_h_70p') is None or not f.get('geometry'):
            continue
        c = f['geometry']['coordinates'][0]
        _parts.append((sum(p[0] for p in c) / len(c) - X0, Y1 - sum(p[1] for p in c) / len(c), pr['b3_h_70p'], pr.get('b3_h_maaiveld')))
def _heights(ring):
    poly = _P(ring).buffer(2)
    tops = [(t, g, x, z) for x, z, t, g in _parts if poly.contains(_Pt(x, z))]
    if not tops:
        return None, None, None
    t = max(tops)
    gs = [q[1] for q in tops if q[1] is not None]
    return t[0], (min(gs) if gs else None), [round(t[2], 1), round(t[3], 1)]
for f in lm['faculties']:
    f['top'], f['ground'], f['topxy'] = _heights(f['r'])
if lm['church']:
    c = lm['church']
    c['top'], c['ground'], _ = _heights(c['r'])
    c['rect'] = [[round(x, 2), round(z, 2)] for x, z in list(_P(c['r']).minimum_rotated_rectangle.exterior.coords)[:4]]
json.dump(lm, open(f'{OUT}/landmarks.json', 'w'), separators=(',', ':'))
print('props', len(props), 'faculties', len(lm['faculties']), 'ovatonde parts', len(lm['ovatonde']), 'orient', bool(lm['orient']))
