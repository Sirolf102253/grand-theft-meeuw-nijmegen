"""Rich and poor neighbourhoods, from open data: CBS 'Kerncijfers wijken en buurten'.

Writes data/welvaart.json: per buurt in the game (meta.json areas, by municipality and name) the average WOZ
value of homes, income per inhabitant, share of low-income households, share of owner-occupied and housing
association homes, cars per household, and a welfare score from 0 (poorest) to 1 (richest) within the game area.

  python3 tools/welvaart.py            (needs internet; reads data/meta.json)

Sources (CC BY 4.0, CBS):
  85984NED  Kerncijfers wijken en buurten 2024: WOZ value, owner-occupied, housing associations, cars
  85618NED  Kerncijfers wijken en buurten 2023: income per inhabitant, low-income households (income year 2021)
"""
import json, math, os, sys, urllib.parse, urllib.request

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
API = 'https://opendata.cbs.nl/ODataApi/odata/'
GEMEENTEN = {'Overbetuwe': '1734', 'Wijchen': '0296', 'Beuningen': '0209', 'Nijmegen': '0268', 'Lingewaard': '1705',
             'Berg en Dal': '1945', 'Heumen': '0252', 'Arnhem': '0202', 'Oss': '0828', 'Neder-Betuwe': '1740'}
# per table: our name -> the start of the CBS field key (the number after it differs per year)
TABLES = {
    '85984NED': {'woz': 'GemiddeldeWOZWaardeVanWoningen', 'koop': 'Koopwoningen', 'corp': 'InBezitWoningcorporatie',
                 'auto': 'PersonenautoSParticulierenPerHh', 'inw': 'AantalInwoners'},
    '85618NED': {'ink': 'GemiddeldInkomenPerInwoner', 'laag': 'HuishoudensMetEenLaagInkomen', 'woz23': 'GemiddeldeWOZWaardeVanWoningen'},
}


def get(url):
    with urllib.request.urlopen(url, timeout=60) as r:
        return json.load(r)


def table(tid, fields):
    keys = [p['Key'] for p in get(API + tid + '/DataProperties')['value'] if p.get('Key')]
    pick = {name: next(k for k in keys if k.startswith(pre + '_')) for name, pre in fields.items()}
    names = {}
    for code in GEMEENTEN.values():
        q = urllib.parse.urlencode({'$filter': f"substringof('BU{code}',Key)", '$select': 'Key,Title'})
        for r in get(API + tid + '/WijkenEnBuurten?' + q)['value']:
            names[r['Key'].strip()] = r['Title'].strip()
    rows = {}
    for gem, code in GEMEENTEN.items():
        q = urllib.parse.urlencode({'$filter': f"substringof('BU{code}',WijkenEnBuurten)", '$select': ','.join(['WijkenEnBuurten', *pick.values()])})
        for r in get(API + tid + '/TypedDataSet?' + q)['value']:
            key = r['WijkenEnBuurten'].strip()
            rows[(gem, names.get(key, key))] = {name: r[k] for name, k in pick.items()}
    return rows


def netherlands(tid, fields):
    keys = [p['Key'] for p in get(API + tid + '/DataProperties')['value'] if p.get('Key')]
    pick = {name: next(k for k in keys if k.startswith(pre + '_')) for name, pre in fields.items()}
    q = urllib.parse.urlencode({'$filter': "WijkenEnBuurten eq 'NL00      '", '$select': ','.join(pick.values())})
    r = get(API + tid + '/TypedDataSet?' + q)['value'][0]
    return {name: r[k] for name, k in pick.items()}


def score(v, nl):
    """0 poorest .. 0.5 like the Netherlands as a whole .. 1 richest: how far WOZ value, income and low incomes
    lie from the Dutch average, on a log scale"""
    parts = []
    if 'woz' in v: parts.append(math.log(v['woz'] / nl['woz']))
    if 'ink' in v: parts.append(1.4 * math.log(v['ink'] / nl['ink']))
    if 'laag' in v: parts.append(-0.25 * math.log((v['laag'] + 1) / (nl['laag'] + 1)))
    return round(min(1, max(0, 0.5 + 1.1 * sum(parts) / len(parts))), 3) if parts else None


def main():
    meta = json.load(open(os.path.join(ROOT, 'data', 'meta.json')))
    data = {}
    for tid, fields in TABLES.items():
        for key, row in table(tid, fields).items():
            data.setdefault(key, {}).update({k: v for k, v in row.items() if v is not None})
    out, missing = {}, []
    for a in meta['areas']:
        key = (a['g'], a['n'])
        d = data.get(key)
        if not d:
            missing.append(f"{a['g']}|{a['n']}")
            continue
        woz = d.get('woz', d.get('woz23'))
        out[f"{a['g']}|{a['n']}"] = {k: v for k, v in {
            'woz': woz and round(woz * 1000), 'ink': d.get('ink') and round(d['ink'] * 1000), 'laag': d.get('laag'),
            'koop': d.get('koop'), 'corp': d.get('corp'), 'auto': d.get('auto'), 'inw': d.get('inw')}.items() if v is not None}
    # the score, for buurten where at least 50 people live
    nl = {**netherlands('85984NED', {'woz': 'GemiddeldeWOZWaardeVanWoningen'}), **netherlands('85618NED', {'ink': 'GemiddeldInkomenPerInwoner', 'laag': 'HuishoudensMetEenLaagInkomen'})}
    nl = {'woz': nl['woz'] * 1000, 'ink': nl['ink'] * 1000, 'laag': nl['laag']}
    for k, v in out.items():
        if v.get('inw', 0) >= 50 and score(v, nl) is not None:
            v['s'] = score(v, nl)
    doc = {'bron': 'CBS, Kerncijfers wijken en buurten 2024 (WOZ, woningen, auto\u2019s) en 2023 (inkomen 2021), CC BY 4.0',
           'nederland': {k: round(x) if k != 'laag' else x for k, x in nl.items()}, 'buurten': dict(sorted(out.items()))}
    with open(os.path.join(ROOT, 'data', 'welvaart.json'), 'w') as f:
        json.dump(doc, f, ensure_ascii=False, separators=(',', ':'))
    scored = sorted(((v['s'], k) for k, v in out.items() if 's' in v), reverse=True)
    print(f"{len(out)} van {len(meta['areas'])} buurten gekoppeld, {len(scored)} met een score; niet gevonden: {missing}", file=sys.stderr)
    for s, k in scored[:6] + scored[-6:]:
        print(f'  {s:.2f}  {k}  WOZ {out[k].get("woz")}  inkomen {out[k].get("ink")}  laag {out[k].get("laag")}%', file=sys.stderr)


if __name__ == '__main__':
    main()
