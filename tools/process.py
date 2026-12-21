"""Turn the raw open data into compact game tiles.

Usage: python3 process.py RAW_DIR OUT_DIR

World coordinates used by the game (metres):
  x = RD_x - X0          (0 .. 17000, east)
  z = Y1 - RD_y          (0 .. 17000, south)
  y = height above NAP
Tiles are 1 km squares, i = column (x), j = row (z).
"""
import glob, gzip, io, json, math, os, struct, subprocess, sys
from collections import defaultdict

import numpy as np
import logging
logging.getLogger('tifffile').setLevel(logging.ERROR)
import tifffile
from PIL import Image, ImageDraw
from scipy import ndimage
from shapely import STRtree
from shapely.geometry import LineString, Polygon, MultiPolygon, box, shape, Point
from shapely.ops import unary_union

X0, Y0, X1, Y1 = 176000, 422000, 193000, 439000
W = X1 - X0
NT = W // 1000            # tiles per side
RES = 2.5                 # AHN resolution in metres
N = int(W / RES)          # AHN pixels per side
RAW, OUT = sys.argv[1], sys.argv[2]
os.makedirs(f'{OUT}/tiles', exist_ok=True)


def log(*a):
    print(*a, flush=True)


def wx(x):
    return x - X0


def wz(y):
    return Y1 - y


def save_gz(path, data):
    # gzip, then base64 so that plain static hosts serve it as text
    import base64
    with open(path, 'w') as f:
        f.write(base64.b64encode(gzip.compress(data, 9)).decode())


# ---------------------------------------------------------------- AHN mosaic
def mosaic(cov):
    a = np.full((N, N), np.nan, np.float32)
    for x in range(X0, X1, 2000):
        for y in range(Y0, Y1, 2000):
            t = tifffile.imread(f'{RAW}/ahn/{cov}_{x}_{y}.tif').astype(np.float32)
            t[t > 1e30] = np.nan
            t[t < -100] = np.nan
            r0 = int(round((Y1 - (y + 2000)) / RES))
            c0 = int(round((x - X0) / RES))
            sr = max(0, -r0)
            t = t[sr:, :]
            r0 += sr
            h, w = min(t.shape[0], N - r0), min(t.shape[1], N - c0)
            a[r0:r0 + h, c0:c0 + w] = t[:h, :w]
    return a


def fill_nan(a):
    """Fill holes by a mean pyramid: coarse averages of valid pixels flow back down."""
    levels = [a]
    cur = a
    while cur.shape[0] > 8:
        h, w = cur.shape
        h2, w2 = (h + 1) // 2, (w + 1) // 2
        p = np.full((h2 * 2, w2 * 2), np.nan, np.float32)
        p[:h, :w] = cur
        blocks = p.reshape(h2, 2, w2, 2)
        cnt = np.sum(~np.isnan(blocks), axis=(1, 3))
        s = np.nansum(blocks, axis=(1, 3))
        nxt = np.where(cnt > 0, s / np.maximum(cnt, 1), np.nan).astype(np.float32)
        levels.append(nxt)
        cur = nxt
    filled = levels[-1]
    filled = np.where(np.isnan(filled), np.nanmean(filled), filled)
    for lv in reversed(levels[:-1]):
        up = np.repeat(np.repeat(filled, 2, 0), 2, 1)[:lv.shape[0], :lv.shape[1]]
        up = ndimage.uniform_filter(up, 3)
        filled = np.where(np.isnan(lv), up, lv)
    return filled


def rasterize(polys, scale=1 / RES, size=N):
    """Rasterize shapely polygons in world coords into a bool mask."""
    img = Image.new('L', (size, size), 0)
    d = ImageDraw.Draw(img)
    for p in polys:
        for g in (p.geoms if hasattr(p, 'geoms') else [p]):
            if g.is_empty or g.geom_type != 'Polygon':
                continue
            d.polygon([(x * scale, z * scale) for x, z in g.exterior.coords], fill=1)
            for h in g.interiors:
                d.polygon([(x * scale, z * scale) for x, z in h.coords], fill=0)
    return np.array(img, bool)


def to_world(geom):
    from shapely.ops import transform
    return transform(lambda x, y, z=None: (np.asarray(x) - X0, Y1 - np.asarray(y)), geom)


def load_feats(name):
    return json.load(open(f'{RAW}/top10/{name}.json'))['features']


log('loading AHN')
dtm_raw = mosaic('dtm_05m')
dsm = mosaic('dsm_05m')
log('dtm nan fraction', np.isnan(dtm_raw).mean())

# ---------------------------------------------------------------- water
log('water')
water = []
for f in load_feats('waterdeel_vlak'):
    g = to_world(shape(f['geometry']))
    if not g.is_valid:
        g = g.buffer(0)
    if g.is_empty:
        continue
    water.append((g, f['properties'].get('naamnl') or '', f['properties'].get('typewater') or ''))
water_mask = rasterize([w[0] for w in water])


def sample_window(a, x, z, r=1):
    c, rr = int(x / RES), int(z / RES)
    win = a[max(0, rr - r):rr + r + 1, max(0, c - r):c + r + 1]
    return win


# Water level per polygon piece per tile, from the lowest valid ground along its edge.
def water_level(g):
    ring = g.buffer(4).difference(g.buffer(-1)) if g.area > 50 else g.buffer(4)
    minx, minz, maxx, maxz = ring.bounds
    c0, c1 = max(0, int(minx / RES)), min(N, int(maxx / RES) + 1)
    r0, r1 = max(0, int(minz / RES)), min(N, int(maxz / RES) + 1)
    if c1 <= c0 or r1 <= r0:
        return None
    sub = dtm_raw[r0:r1, c0:c1]
    img = Image.new('L', (c1 - c0, r1 - r0), 0)
    d = ImageDraw.Draw(img)
    for gg in (ring.geoms if hasattr(ring, 'geoms') else [ring]):
        if gg.geom_type != 'Polygon':
            continue
        d.polygon([((x / RES) - c0, (z / RES) - r0) for x, z in gg.exterior.coords], fill=1)
    m = np.array(img, bool)
    v = sub[m]
    v = v[~np.isnan(v)]
    if v.size < 3:
        return None
    return float(np.percentile(v, 8))


# ---------------------------------------------------------------- terrain fill
log('fill terrain')
dtm = fill_nan(dtm_raw)

# water pieces per tile with levels; lower the terrain under water
tile_water = defaultdict(list)
level_grid = np.zeros((N, N), np.float32)
lvl_img = Image.new('I', (N, N), 0)
lvl_draw = ImageDraw.Draw(lvl_img)
levels = [0.0]
for g, name, typ in water:
    bx0, bz0, bx1, bz1 = g.bounds
    for i in range(max(0, int(bx0 // 1000)), min(NT, int(bx1 // 1000) + 1)):
        for j in range(max(0, int(bz0 // 1000)), min(NT, int(bz1 // 1000) + 1)):
            tb = box(i * 1000, j * 1000, (i + 1) * 1000, (j + 1) * 1000)
            if not g.intersects(tb):
                continue
            piece = g.intersection(tb)
            if piece.is_empty or piece.area < 20:
                continue
            lvl = water_level(piece)
            if lvl is None:
                lvl = float(np.nanpercentile(sample_window(dtm, *piece.representative_point().coords[0], 8), 10))
            for pg in (piece.geoms if hasattr(piece, 'geoms') else [piece]):
                if pg.geom_type == 'Polygon' and pg.area > 4:
                    tile_water[(i, j)].append((pg.simplify(0.4), lvl))
            levels.append(lvl)
            for pg in (piece.geoms if hasattr(piece, 'geoms') else [piece]):
                if pg.geom_type != 'Polygon':
                    continue
                lvl_draw.polygon([(x / RES, z / RES) for x, z in pg.exterior.coords], fill=len(levels) - 1)
                for h in pg.interiors:
                    lvl_draw.polygon([(x / RES, z / RES) for x, z in h.coords], fill=0)
level_grid = np.array(levels, np.float32)[np.array(lvl_img, np.int32)]
log('water pieces', len(levels) - 1)
wm = level_grid > 0
depth = np.minimum(ndimage.distance_transform_edt(wm) * RES * 0.25, 4.0)
dtm = np.where(wm, np.minimum(dtm, level_grid - 0.4 - depth), dtm)

# ---------------------------------------------------------------- buildings
log('buildings')
seen = set()
bparts = []
for fn in glob.glob(f'{RAW}/bag/*.json'):
    for f in json.load(open(fn))['features']:
        if f['id'] in seen or not f.get('geometry'):
            continue
        seen.add(f['id'])
        p = f['properties']
        if p.get('b3_h_70p') is None:
            continue
        g = to_world(shape(f['geometry']))
        if not g.is_valid:
            g = g.buffer(0)
        if g.is_empty or g.area < 6:
            continue
        if g.geom_type == 'MultiPolygon':
            g = max(g.geoms, key=lambda q: q.area)
        bparts.append((g, p))
log('building parts', len(bparts))
btree = STRtree([b[0] for b in bparts])
bmask = rasterize([b[0].buffer(1.2) for b in bparts])


def gable_info(idx, g, p):
    """Return (corners ordered with gable ends on edges 0-1 and 2-3) or None."""
    if p.get('b3_dak_type') != 'slanted' or g.area > 450:
        return None
    rect = g.minimum_rotated_rectangle
    if rect.geom_type != 'Polygon' or g.area / rect.area < 0.86:
        return None
    c = list(rect.exterior.coords)[:4]
    e = [LineString([c[k], c[(k + 1) % 4]]) for k in range(4)]
    lens = [s.length for s in e]
    if min(lens) < 3:
        return None
    # shared walls become gable ends (ridge perpendicular to them)
    shared = [0.0] * 4
    for k in range(4):
        probe = e[k].buffer(0.7, cap_style=2)
        for o in btree.query(probe):
            if o == idx:
                continue
            shared[k] += bparts[o][0].intersection(probe).area
    pair_a = shared[0] + shared[2]   # edges 0 and 2 are opposite
    pair_b = shared[1] + shared[3]
    if max(pair_a, pair_b) > 2.0:
        gable_on_02 = pair_a > pair_b
    else:  # detached: ridge along the long axis -> gable ends on the short edges
        gable_on_02 = lens[0] < lens[1]
    if gable_on_02:
        return [c[0], c[1], c[2], c[3]]
    return [c[1], c[2], c[3], c[0]]


tile_buildings = defaultdict(list)
for idx, (g, p) in enumerate(bparts):
    cx, cz = g.centroid.coords[0]
    i, j = int(cx // 1000), int(cz // 1000)
    if not (0 <= i < NT and 0 <= j < NT):
        continue
    ground = p.get('b3_h_maaiveld')
    if ground is None:
        ground = float(dtm[min(N - 1, int(cz / RES)), min(N - 1, int(cx / RES))])
    h70 = p['b3_h_70p']
    hmax = p.get('b3_h_max') or h70
    if h70 - ground < 1.5:
        h70 = ground + 2.5
    flags = 0
    rings = None
    ridge = h70
    eave = h70
    gi = gable_info(idx, g, p)
    if gi is not None:
        ridge = min(hmax, h70 + 4.5)
        eave = h70 - 1.3 * (ridge - h70)
        eave = max(eave, ground + 2.6)
        if ridge - eave < 1.0:
            gi = None
            eave = ridge = h70
    if gi is not None:
        flags |= 1
        rings = [gi]
    else:
        gs = g.simplify(0.3)
        if gs.is_empty or gs.geom_type != 'Polygon':
            gs = g
        rings = [list(gs.exterior.coords)[:-1]] + [list(h.coords)[:-1] for h in gs.interiors if Polygon(h).area > 12]
    if p.get('b3_kas_warenhuis'):
        flags |= 2
    tile_buildings[(i, j)].append((flags, ground, eave, ridge, rings))
log('buildings in tiles', sum(len(v) for v in tile_buildings.values()))

# ---------------------------------------------------------------- roads & rails
log('roads')
names = ['']
name_idx = {'': 0}


def nid(n):
    n = n or ''
    if n not in name_idx:
        name_idx[n] = len(names)
        names.append(n)
    return name_idx[n]


def road_kind(p):
    t = p.get('typeweg') or ''
    use = p.get('hoofdverkeersgebruik') or ''
    if 'start' in t:
        return 6
    if t == 'autosnelweg':
        return 0
    if t in ('hoofdweg', 'regionale weg'):
        return 1
    if 'fiets' in use:
        return 4
    if 'voetgangers' in use:
        return 5
    if t in ('lokale weg', 'straat'):
        return 2
    return 3


def road_width(p, kind):
    lanes = p.get('aantalrijstroken')
    if lanes:
        try:
            return min(16, int(lanes) * 3.3 + 1)
        except ValueError:
            pass
    b = p.get('verhardingsbreedteklasse') or ''
    if kind == 6:
        return 40
    if b.startswith('<'):
        return 1.8
    if b.startswith('2'):
        return 3.6 if kind in (4, 5) else 4.5
    if b.startswith('4'):
        return 6.0
    if b.startswith('>'):
        return {0: 11.0, 1: 9.0}.get(kind, 8.0)
    return 4.0


def densify(coords, step=8.0):
    out = [coords[0]]
    for a, b in zip(coords, coords[1:]):
        d = math.dist(a, b)
        n = max(1, int(d / step))
        for k in range(1, n + 1):
            t = k / n
            out.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
    return out


def bilinear(a, x, z):
    fx, fz = x / RES - 0.5, z / RES - 0.5
    c, r = int(math.floor(fx)), int(math.floor(fz))
    c = min(max(c, 0), N - 2)
    r = min(max(r, 0), N - 2)
    tx, tz = min(max(fx - c, 0), 1), min(max(fz - r, 0), 1)
    return float(a[r, c] * (1 - tx) * (1 - tz) + a[r, c + 1] * tx * (1 - tz) +
                 a[r + 1, c] * (1 - tx) * tz + a[r + 1, c + 1] * tx * tz)


def deck_heights(pts):
    hs = []
    for x, z in pts:
        w = sample_window(dsm, x, z, 1)
        w = w[~np.isnan(w)]
        g = bilinear(dtm, x, z)
        hs.append(max(g, float(np.percentile(w, 30))) if w.size else g)
    hs = np.array(hs)
    if len(hs) >= 5:
        hs = ndimage.median_filter(hs, 5, mode='nearest')
        hs = ndimage.uniform_filter1d(hs, 3, mode='nearest')
    return hs.tolist()


tile_roads = defaultdict(list)
bridge_lines = []
named_bridges = []
for f in load_feats('wegdeel_hartlijn'):
    p = f['properties']
    if 'veer' in (p.get('typeweg') or ''):
        continue  # tunnels and underpasses stay: the AHN ground model follows their cut
    kind = road_kind(p)
    g = to_world(shape(f['geometry']))
    pts = densify(list(g.coords))
    bridge = 'brug' in (p.get('fysiekvoorkomen') or '')
    hs = deck_heights(pts) if bridge else [bilinear(dtm, x, z) for x, z in pts]
    if bridge:
        bridge_lines.append(g)
        if p.get('brugnaam'):
            named_bridges.append({'n': p['brugnaam'], 'w': road_width(p, kind),
                                  'p': [[round(x, 1), round(h, 2), round(z, 1)] for (x, z), h in zip(pts, hs)]})
    mid = g.interpolate(0.5, normalized=True)
    i, j = int(mid.x // 1000), int(mid.y // 1000)
    if not (0 <= i < NT and 0 <= j < NT):
        continue
    nm = p.get('naam') or p.get('brugnaam') or ''
    if not nm and p.get('awegnummer'):
        nm = 'A' + str(p['awegnummer']).lstrip('A0')
    elif not nm and p.get('nwegnummer'):
        nm = 'N' + str(p['nwegnummer']).lstrip('N0')
    tile_roads[(i, j)].append((kind, road_width(p, kind), 1 if bridge else 0, nid(nm), pts, hs))

for f in load_feats('spoorbaandeel_lijn'):
    p = f['properties']
    g = to_world(shape(f['geometry']))
    pts = densify(list(g.coords))
    bridge = 'brug' in (p.get('fysiekvoorkomen') or '')
    hs = deck_heights(pts) if bridge else [bilinear(dtm, x, z) + 0.6 for x, z in pts]
    if bridge:
        bridge_lines.append(g)
    mid = g.interpolate(0.5, normalized=True)
    i, j = int(mid.x // 1000), int(mid.y // 1000)
    if 0 <= i < NT and 0 <= j < NT:
        w = 9.0 if p.get('aantalsporen') == 'dubbel' else (13 if p.get('aantalsporen') == 'meervoudig' else 5.0)
        tile_roads[(i, j)].append((7, w, 1 if bridge else 0, 0, pts, hs))
log('roads in tiles', sum(len(v) for v in tile_roads.values()))

# ---------------------------------------------------------------- trees from DSM - DTM
log('trees')
ndsm = dsm - dtm
excl = bmask | water_mask
lines_excl = [g.buffer(8) for g in bridge_lines]
for f in load_feats('spoorbaandeel_lijn'):
    lines_excl.append(to_world(shape(f['geometry'])).buffer(5))
for f in load_feats('inrichtingselement_lijn'):
    if f['properties'].get('typeinrichtingselement') in ('hoogspanningsleiding', 'geluidswering'):
        lines_excl.append(to_world(shape(f['geometry'])).buffer(6))
excl |= rasterize(lines_excl)
veg = np.where(~excl & (ndsm > 3.0) & (ndsm < 45), ndsm, 0).astype(np.float32)
veg = np.nan_to_num(veg)
sm = ndimage.uniform_filter(veg, 2)
mx = ndimage.maximum_filter(sm, size=5)
peaks = (sm == mx) & (veg > 4.0)
# crown size from how much vegetation surrounds the peak
cover = ndimage.uniform_filter((veg > 2.5).astype(np.float32), 5)
rr, cc = np.nonzero(peaks)
log('tree peaks', len(rr))
tile_trees = defaultdict(list)
rng = np.random.default_rng(7)
for r, c in zip(rr, cc):
    x = (c + 0.5) * RES + rng.uniform(-1, 1)
    z = (r + 0.5) * RES + rng.uniform(-1, 1)
    h = float(veg[r, c])
    rad = 1.8 + 4.5 * float(cover[r, c]) * min(1, h / 15)
    i, j = int(x // 1000), int(z // 1000)
    if 0 <= i < NT and 0 <= j < NT:
        tile_trees[(i, j)].append((x, z, float(dtm[r, c]), h, rad))

# ---------------------------------------------------------------- terrain grid (10 m cells)
log('terrain grid')
B = 4  # 4 x 2.5 m = 10 m
T = N // B
terrain10 = dtm[:T * B, :T * B].reshape(T, B, T, B).mean(axis=(1, 3))
wl = level_grid[:T * B, :T * B].reshape(T, B, T, B)
wfrac = (wl > 0).mean(axis=(1, 3))
wl10 = np.where(wfrac >= 0.5, wl.max(axis=(1, 3)), 0)
hdm = np.round(terrain10 * 10).astype(np.int16)
wdm = np.round(wl10 * 10).astype(np.int16)


def delta(a):
    d = a.astype(np.int32).copy()
    d[:, 1:] = a[:, 1:].astype(np.int32) - a[:, :-1].astype(np.int32)
    return d.astype(np.int16)


hdr = struct.pack('<4sIIf', b'NIJT', T, T, 10.0)
save_gz(f'{OUT}/terrain.txt', hdr + delta(hdm).tobytes() + delta(wdm).tobytes())
log('terrain range', terrain10.min(), terrain10.max())

# ---------------------------------------------------------------- aerial
log('aerial')
ov = Image.new('RGB', (2048, 2048))
for i in range(NT):
    for j in range(NT):
        rx, ry = X0 + i * 1000, Y1 - (j + 1) * 1000
        im = Image.open(f'{RAW}/aerial/{rx}_{ry}.jpg').convert('RGB')
        s = 2048 / NT
        x0, y0 = round(i * s), round(j * s)
        x1, y1 = round((i + 1) * s), round((j + 1) * s)
        ov.paste(im.resize((x1 - x0, y1 - y0), Image.LANCZOS), (x0, y0))
ov.save(f'{OUT}/overview.jpg', quality=78, optimize=True, progressive=True)
# 1 km tiles packed per 2 x 2 km (see pack_aerial.py)
import subprocess
subprocess.run([sys.executable, os.path.join(os.path.dirname(__file__), 'pack_aerial.py'), RAW, OUT], check=True)
ov.resize((512, 512), Image.LANCZOS).save(f'{OUT}/overview_small.jpg', quality=75)

# ---------------------------------------------------------------- tile binaries
log('tiles')


def q(v):
    return max(-32768, min(32767, int(round(v * 10))))


stats = []
for i in range(NT):
    for j in range(NT):
        ox, oz = i * 1000, j * 1000
        b = io.BytesIO()
        bl = tile_buildings[(i, j)]
        b.write(struct.pack('<I', len(bl)))
        for flags, ground, eave, ridge, rings in bl:
            b.write(struct.pack('<BBhhh', flags, len(rings), q(ground), q(eave), q(ridge)))
            for ring in rings:
                b.write(struct.pack('<H', len(ring)))
                b.write(np.array([(q(x - ox), q(z - oz)) for x, z in ring], np.int16).tobytes())
        tl = tile_trees[(i, j)]
        b.write(struct.pack('<I', len(tl)))
        if tl:
            a = np.array(tl, np.float32)
            b.write(np.round((a[:, 0] - ox) * 10).astype(np.uint16).tobytes())
            b.write(np.round((a[:, 1] - oz) * 10).astype(np.uint16).tobytes())
            b.write(np.round(a[:, 2] * 10).astype(np.int16).tobytes())
            b.write(np.clip(np.round(a[:, 3] * 4), 0, 255).astype(np.uint8).tobytes())
            b.write(np.clip(np.round(a[:, 4] * 20), 0, 255).astype(np.uint8).tobytes())
        rl = tile_roads[(i, j)]
        b.write(struct.pack('<I', len(rl)))
        for kind, width, flags, name, pts, hs in rl:
            b.write(struct.pack('<BBBxIH', kind, min(255, int(width * 4)), flags, name, len(pts)))
            b.write(np.array([(q(x - ox), q(z - oz), q(h)) for (x, z), h in zip(pts, hs)], np.int16).tobytes())
        wlst = tile_water[(i, j)]
        b.write(struct.pack('<I', len(wlst)))
        for pg, lvl in wlst:
            rings = [list(pg.exterior.coords)[:-1]] + [list(h.coords)[:-1] for h in pg.interiors]
            rings = [r for r in rings if len(r) >= 3]
            b.write(struct.pack('<hH', q(lvl), len(rings)))
            for ring in rings:
                b.write(struct.pack('<H', len(ring)))
                b.write(np.array([(q(x - ox), q(z - oz)) for x, z in ring], np.int16).tobytes())
        save_gz(f'{OUT}/tiles/t_{i}_{j}.txt', b.getvalue())
        stats.append((len(bl), len(tl), len(rl), len(wlst)))
# bundle 2 x 2 tiles per file so the site has fewer files
os.makedirs(f'{OUT}/blocks', exist_ok=True)
for bi in range((NT + 1) // 2):
    for bj in range((NT + 1) // 2):
        blk = {}
        for i in (2 * bi, 2 * bi + 1):
            for j in (2 * bj, 2 * bj + 1):
                fn = f'{OUT}/tiles/t_{i}_{j}.txt'
                if os.path.exists(fn):
                    blk[f'{i}_{j}'] = open(fn).read()
                    os.remove(fn)
        json.dump(blk, open(f'{OUT}/blocks/b_{bi}_{bj}.json', 'w'), separators=(',', ':'))
st = np.array(stats)
log('tile totals (buildings, trees, roads, water)', st.sum(0), 'max', st.max(0))

# ---------------------------------------------------------------- meta
log('meta')


def simple_rings(g, tol):
    g = g.simplify(tol)
    out = []
    for pg in (g.geoms if hasattr(g, 'geoms') else [g]):
        if pg.geom_type == 'Polygon' and not pg.is_empty:
            out.append([[round(x), round(z)] for x, z in pg.exterior.coords[:-1]])
    return out


areas = []
for f in load_feats('buurten'):
    p = f['properties']
    g = to_world(shape(f['geometry']))
    areas.append({'n': p.get('buurtnaam'), 'g': p.get('gemeentenaam'), 'r': simple_rings(g, 8)})
places = []
for fn in ('plaats_vlak', 'plaats_multivlak'):
    for f in load_feats(fn):
        p = f['properties']
        g = to_world(shape(f['geometry']))
        c = g.representative_point()
        places.append({'n': p.get('naamnl'), 't': p.get('typegebied'), 'x': round(c.x), 'z': round(c.y),
                       'a': round(g.area / 1e6, 3), 'pop': p.get('aantalinwoners')})
pois = []
for f in load_feats('inrichtingselement_punt'):
    p = f['properties']
    t = p.get('typeinrichtingselement')
    if t in ('hoogspanningsmast', 'treinstation', 'windmolentje', 'zendmast', 'uitzichtpunt', 'gedenkteken, monument'):
        g = to_world(shape(f['geometry']))
        pts = [g] if g.geom_type == 'Point' else list(getattr(g, 'geoms', []))
        for pt in pts:
            if 0 <= pt.x < W and 0 <= pt.y < W:
                pois.append({'t': t, 'n': p.get('naam'), 'x': round(pt.x, 1), 'z': round(pt.y, 1),
                             'y': round(bilinear(dtm, pt.x, pt.y), 1), 'h': p.get('hoogte')})
lines = []
for f in load_feats('inrichtingselement_lijn'):
    if f['properties'].get('typeinrichtingselement') == 'hoogspanningsleiding':
        g = to_world(shape(f['geometry']))
        for ls in (g.geoms if hasattr(g, 'geoms') else [g]):
            lines.append([[round(x, 1), round(z, 1)] for x, z in ls.coords])
# shops and venues from OSM, moved onto the nearest facade
shops = []
if os.path.exists(f'{RAW}/osm_shops.json'):
    from pyproj import Transformer
    tr = Transformer.from_crs(4326, 28992, always_xy=True)
    btree_list = [b[0] for b in bparts]
    for e in json.load(open(f'{RAW}/osm_shops.json'))['elements']:
        t = e['tags']
        lat, lon = (e['lat'], e['lon']) if 'lat' in e else (e['center']['lat'], e['center']['lon'])
        X, Y = tr.transform(lon, lat)
        x, z = X - X0, Y1 - Y
        if not (0 < x < W and 0 < z < W):
            continue
        pt = Point(x, z)
        idx = btree.nearest(pt)
        if idx is None:
            continue
        bg = btree_list[idx]
        if bg.distance(pt) > 25:
            continue
        ring = list(bg.exterior.coords)
        best = None
        for (ax, az), (bx, bz) in zip(ring, ring[1:]):
            seg = LineString([(ax, az), (bx, bz)])
            if seg.length < 2.5:
                continue
            d = seg.distance(pt)
            if best is None or d < best[0]:
                best = (d, seg, ax, az, bx, bz)
        if not best:
            continue
        d, seg, ax, az, bx, bz = best
        q = seg.interpolate(seg.project(pt))
        nx, nz = -(bz - az) / seg.length, (bx - ax) / seg.length
        probe = Point(q.x + nx * 0.5, q.y + nz * 0.5)
        if bg.contains(probe):
            nx, nz = -nx, -nz
        cat = t.get('shop') or t.get('amenity')
        shops.append([round(q.x, 2), round(q.y, 2), round(nx, 3), round(nz, 3), round(min(seg.length, 9), 1),
                      round(bparts[idx][1].get('b3_h_maaiveld') or 0, 1), cat, t['name'][:40]])
    log('shops', len(shops))
# fronts the nearest-facade rule gets wrong: x, z, nx, nz, width (game metres)
SHOP_FIX = {
    'Camelot': [11888.59, 10126.19, -0.235, 0.972, 6.4],    # the serre on the Grote Markt, not the alley behind
}
for sh in shops:
    if sh[7] in SHOP_FIX: sh[:5] = SHOP_FIX[sh[7]]
# names the game keeps from before (OpenStreetMap has the new one)
SHOP_RENAME = {'Café de Burgemeester': ['Café de Fiets', 'pub']}    # Grotestraat 8
for sh in shops:
    if sh[7] in SHOP_RENAME: sh[7], sh[6] = SHOP_RENAME[sh[7]]
# venues that are not in OpenStreetMap
SHOP_ADD = [
    [12281.37, 10259.37, 0.349, -0.937, 5.4, 33.7, 'pub', 'The Black Fox'],   # Kelfkensbos, by the hard menu
    [13393.15, 11242.70, 0.872, 0.490, 5.5, 52.6, 'bakery', 'De Rooie Pannen'],
    [13445.30, 11214.75, -0.285, 0.958, 7.0, 52.8, 'outdoor', 'Bosbrandje & Co'],
    [13403.55, 11298.05, 0.498, -0.867, 5.4, 52.2, 'variety_store', 'Esdoorn & Zo'],
]
shops += [a for a in SHOP_ADD if a[7] not in {sh[7] for sh in shops}]
json.dump(shops, open(f'{OUT}/shops.json', 'w'), separators=(',', ':'), ensure_ascii=False)

meta = {'origin': [X0, Y1], 'size': W, 'tiles': NT, 'tileSize': 1000, 'names': names,
        'areas': areas, 'bridges': named_bridges, 'places': places, 'pois': pois, 'powerlines': lines}
json.dump(meta, open(f'{OUT}/meta.json', 'w'), separators=(',', ':'), ensure_ascii=False)
subprocess.run(['node', os.path.join(os.path.dirname(__file__), 'connect_bridges.mjs'), OUT], check=True)
log('done')
