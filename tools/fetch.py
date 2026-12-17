"""Download the raw open data for the Nijmegen game.

All sources are Dutch open data via PDOK and 3D BAG, in RD New (EPSG:28992):
  - AHN DTM + DSM (height), 2.5 m resolution, 2 km chunks
  - 3D BAG LoD1.3 building parts (footprints + heights)
  - TOP10NL roads, rails, water, terrain, places
  - PDOK aerial photo (Actueel_orthoHR), 1 km tiles

Usage: python3 fetch.py RAW_DIR
"""
import json, os, sys, time, urllib.request, urllib.parse
from concurrent.futures import ThreadPoolExecutor

X0, Y0, X1, Y1 = 176000, 422000, 193000, 439000
RAW = sys.argv[1] if len(sys.argv) > 1 else 'raw'


def get(url, path, tries=5):
    if os.path.exists(path) and os.path.getsize(path) > 0:
        return path
    for i in range(tries):
        try:
            with urllib.request.urlopen(url, timeout=120) as r:
                data = r.read()
            with open(path + '.part', 'wb') as f:
                f.write(data)
            os.replace(path + '.part', path)
            return path
        except Exception as e:  # noqa
            print('retry', i, url[:120], e, flush=True)
            time.sleep(2 + 3 * i)
    raise RuntimeError('failed ' + url)


def ahn():
    os.makedirs(f'{RAW}/ahn', exist_ok=True)
    jobs = []
    for cov in ('dtm_05m', 'dsm_05m'):
        for x in range(X0, X1, 2000):
            for y in range(Y0, Y1, 2000):
                url = ('https://service.pdok.nl/rws/ahn/wcs/v1_0?SERVICE=WCS&VERSION=2.0.1&REQUEST=GetCoverage'
                       f'&COVERAGEID={cov}&FORMAT=image/tiff&SUBSET=x({x},{x+2000})&SUBSET=y({y},{y+2000})&SCALEFACTOR=0.2')
                jobs.append((url, f'{RAW}/ahn/{cov}_{x}_{y}.tif'))
    with ThreadPoolExecutor(6) as ex:
        list(ex.map(lambda j: get(*j), jobs))
    print('ahn done', flush=True)


def aerial():
    os.makedirs(f'{RAW}/aerial', exist_ok=True)
    jobs = []
    for x in range(X0, X1, 1000):
        for y in range(Y0, Y1, 1000):
            url = ('https://service.pdok.nl/hwh/luchtfotorgb/wms/v1_0?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap'
                   f'&LAYERS=Actueel_orthoHR&STYLES=&CRS=EPSG:28992&BBOX={x},{y},{x+1000},{y+1000}'
                   '&WIDTH=1024&HEIGHT=1024&FORMAT=image/jpeg')
            jobs.append((url, f'{RAW}/aerial/{x}_{y}.jpg'))
    with ThreadPoolExecutor(6) as ex:
        list(ex.map(lambda j: get(*j), jobs))
    print('aerial done', flush=True)


def bag():
    os.makedirs(f'{RAW}/bag', exist_ok=True)
    props = 'b3_h_70p,b3_h_max,b3_h_maaiveld,b3_dak_type,b3_kas_warenhuis,identificatie,geom'

    def chunk(xy):
        x, y = xy
        start, n = 0, 0
        while True:
            path = f'{RAW}/bag/{x}_{y}_{start}.json'
            url = ('https://data.3dbag.nl/api/BAG3D/wfs?service=WFS&version=2.0.0&request=GetFeature'
                   f'&typeNames=BAG3D:lod13&outputFormat=application/json&count=5000&startIndex={start}'
                   f'&bbox={x},{y},{x+1000},{y+1000},EPSG:28992&propertyName={props}&sortBy=fid')
            get(url, path)
            k = len(json.load(open(path))['features'])
            n += k
            if k < 5000:
                return n
            start += 5000
    cells = [(x, y) for x in range(X0, X1, 1000) for y in range(Y0, Y1, 1000)]
    with ThreadPoolExecutor(6) as ex:
        tot = sum(ex.map(chunk, cells))
    print('bag done', tot, flush=True)


def top10():
    os.makedirs(f'{RAW}/top10', exist_ok=True)
    crs = 'http://www.opengis.net/def/crs/EPSG/0/28992'
    colls = ['wegdeel_hartlijn', 'wegdeel_vlak', 'spoorbaandeel_lijn', 'waterdeel_vlak', 'waterdeel_lijn',
             'terrein_vlak', 'plaats_punt', 'geografisch_gebied_punt', 'functioneel_gebied_punt',
             'inrichtingselement_punt', 'inrichtingselement_lijn', 'gebouw_punt']

    def coll(c):
        feats = []
        url = (f'https://api.pdok.nl/brt/top10nl/ogc/v1/collections/{c}/items?f=json&limit=1000'
               f'&bbox={X0},{Y0},{X1},{Y1}&bbox-crs={urllib.parse.quote(crs)}&crs={urllib.parse.quote(crs)}')
        out = f'{RAW}/top10/{c}.json'
        if os.path.exists(out):
            return
        page = 0
        while url:
            p = get(url, f'{RAW}/top10/{c}_p{page}.json')
            d = json.load(open(p))
            feats += d['features']
            url = next((l['href'] for l in d['links'] if l['rel'] == 'next'), None)
            page += 1
        json.dump({'type': 'FeatureCollection', 'features': feats}, open(out, 'w'))
        for i in range(page):
            os.remove(f'{RAW}/top10/{c}_p{i}.json')
        print(c, len(feats), flush=True)
    with ThreadPoolExecutor(4) as ex:
        list(ex.map(coll, colls))


def osm():
    """Named shops and venues from OpenStreetMap (© OpenStreetMap contributors, ODbL)."""
    q = ('[out:json][timeout:120];(nwr["shop"]["name"](51.775,5.700,51.930,5.955);'
         'nwr["amenity"~"^(restaurant|cafe|bar|pub|fast_food|bank|pharmacy|ice_cream|cinema|theatre)$"]["name"]'
         '(51.775,5.700,51.930,5.955););out center tags;')
    for host in ('https://overpass-api.de/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
                 'https://overpass.private.coffee/api/interpreter'):
        try:
            data = urllib.request.urlopen(host, urllib.parse.urlencode({'data': q}).encode(), timeout=200).read()
            json.loads(data)
            open(f'{RAW}/osm_shops.json', 'wb').write(data)
            print('osm shops from', host, flush=True)
            return
        except Exception as e:  # noqa
            print('osm mirror failed', host, e, flush=True)


if __name__ == '__main__':
    what = sys.argv[2:] or ['top10', 'ahn', 'bag', 'aerial', 'osm']
    for w in what:
        globals()[w]()
