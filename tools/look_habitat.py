# Lists what each downloaded habitat map holds, and what it says at places the user named. Usage: python -I tools/look_habitat.py data/raw/habitat
import json, sys, glob, os, collections
places = {'Kooringal': (153.41, -27.35), 'Deception Bay': (153.07, -27.17), 'Scarborough Point': (153.125, -27.19), 'Tangalooma': (153.36, -27.17), 'Flinders Reef': (153.485, -26.978)}
def rings(g): return [g['coordinates']] if g['type'] == 'Polygon' else g['coordinates'] if g['type'] == 'MultiPolygon' else []
for f in sorted(glob.glob(os.path.join(sys.argv[1], '*.json'))):
    try: d = json.load(open(f, encoding='utf8'))
    except Exception as e: print(f, 'NOT JSON', open(f, 'rb').read(200)); continue
    fs = d['features']; print('\n==', os.path.basename(f), len(fs), 'features', collections.Counter((x['geometry'] or {}).get('type') for x in fs))
    if not fs: continue
    print('  first:', {k: v for k, v in fs[0]['properties'].items() if v is not None})
    for k in fs[0]['properties']:
        c = collections.Counter(str(x['properties'].get(k)) for x in fs)
        if 1 < len(c) < 30: print('  ', k, c.most_common(14))
    P = [p for x in fs if x['geometry'] for poly in rings(x['geometry']) for p in poly[0]]
    if P: print('   bounds', [round(m(p[i] for p in P), 3) for m in (min, max) for i in (0, 1)])
    for n, (x, y) in places.items():
        c = collections.Counter()
        for q in fs:
            for poly in rings(q['geometry'] or {'type': ''}):
                if any(abs(p[0] - x) < .03 and abs(p[1] - y) < .03 for p in poly[0]): c[str(q['properties'].get('SM_HAB_CLS') or q['properties'].get('sm_hab_cls') or q['properties'].get('NATIONAL_HABITAT_CLASS') or list(q['properties'].values())[1])[:50]] += 1
        if c: print('   within 3 km of', n, dict(c))
