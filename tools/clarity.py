"""Median Secchi depth, turbidity and chlorophyll at each monitoring site in the area (EHMP, surface samples)."""
import sys, json, statistics as st; sys.path.insert(0,'tools')
from collections import defaultdict
from xlsx import rows
from area import *
r_names={}; D=defaultdict(lambda:defaultdict(list)); P={}; dates=[]
def num(s):
    try: return float(s)
    except (TypeError,ValueError): return None
for r in list(rows('data/raw/water/ehmp-estuarine-marine.xlsx',3))[3:]:
    la,lo=num(r.get('D')),num(r.get('E'))
    if la is None or lo is None: continue
    E,N=to_en(lo,la)
    if not(E0<E<E1 and N0<N<N1): continue
    r_names[r['B']]=r.get('C',''); P[r['B']]=(lo,la,float(E-OE),float(ON-N)); dates.append(num(r.get('F')) or 0)
    if num(r.get('J')): D[r['B']]['secchi'].append(num(r['J']))
    if (num(r.get('H')) or 0)<=1:
        for c,k in(('X','ntu'),('I','chl')):
            v=num(r.get(c)); 
            if v is not None and v>=0: D[r['B']][k].append(v)
out=[]
for k in sorted(P,key=lambda k:P[k][0]):
    d=D[k]; m=lambda q:round(st.median(d[q]),2) if d[q] else None
    out.append(dict(site=k,lon=P[k][0],lat=P[k][1],x=round(P[k][2]),z=round(P[k][3]),secchi=m('secchi'),n=len(d['secchi']),ntu=m('ntu'),chl=m('chl'))); print(r_names[k][:60],*out[-1].values())
json.dump(out,open('public/data/clarity.json','w'))
import datetime; e=datetime.date(1899,12,30); u=[x for x in dates if x>30000]; print(e+datetime.timedelta(min(u)),e+datetime.timedelta(max(u)))
