"""Shipping marks from OpenStreetMap (ODbL, contributors) into public/data/marks.json. Nothing is invented here: what the map leaves out stays out, and the page fills in only looks."""
import json,sys,collections; sys.path.insert(0,'tools')
import numpy as np
from area import to_en,E0,N1,E1,N0
D=json.load(open('data/raw/marks/osm-seamarks.json',encoding='utf8'))['elements']; out=[]
KIND={'beacon_lateral':'lateral','buoy_lateral':'lateral','beacon_cardinal':'cardinal','buoy_cardinal':'cardinal','buoy_isolated_danger':'danger','beacon_special_purpose':'special','buoy_special_purpose':'special','light_minor':'light','light_major':'light','pile':'pile'}
for e in D:
    t=e['tags']; k=t['seamark:type']; lon=e.get('lon') or e.get('center',{}).get('lon'); lat=e.get('lat') or e.get('center',{}).get('lat')
    if k not in KIND: continue
    g=lambda a: t.get(f'seamark:{k}:{a}'); L=lambda a: t.get('seamark:light:'+a) or t.get('seamark:light:1:'+a); E,N=to_en(np.array([lon]),np.array([lat])); E,N=float(E[0]),float(N[0])
    if not(E0<E<E1 and N0<N<N1): continue
    colour=g('colour') or {'port':'red','starboard':'green'}.get(g('category')) or ('yellow' if KIND[k]=='special' else 'white'); m=dict(x=round(E-524000,1),z=round(6991200-N,1),kind=KIND[k],float=k.startswith('buoy'),colour=colour)
    for a,b in(('category',g('category')),('shape',g('shape')),('top',t.get('seamark:topmark:shape')),('name',t.get('seamark:name') or t.get('name'))):
        if b: m[a]=b
    if L('character'): m['light']={a:b for a,b in(('character',L('character')),('colour',L('colour')),('group',L('group')),('period',L('period')),('height',L('height'))) if b}
    out.append(m)
json.dump(dict(credit='Marks: OpenStreetMap contributors, ODbL',marks=out),open('public/data/marks.json','w'),separators=(',',':'))
r=np.fromfile('public/data/heights.bin','<u2').reshape(2049,2049)/100-100; h=[r[int((m['z']+25600)/25),int((m['x']+25600)/25)] for m in out]
print(len(out),collections.Counter((m['kind'],m['float']) for m in out)); print('standing on dry land:',sum(x>1 for x in h),'on',collections.Counter(m['kind'] for m,x in zip(out,h) if x>1))
