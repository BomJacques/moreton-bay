"""Sentinel-2 low-tide composite (DEA Tidal Composites, Geoscience Australia, CC BY 4.0), 12.5 m."""
import urllib.request, concurrent.futures as cf, os, sys, time
from area import *
Y=sys.argv[1] if len(sys.argv)>1 else '2024-01-01'; st=sys.argv[2] if len(sys.argv)>2 else 'low_true'
D=f'data/raw/colour/{st}'; os.makedirs(D,exist_ok=True); K=8; S=SIZE/K
def get(ij):
    i,j=ij; p=f'{D}/{j}_{i}.png'
    if os.path.exists(p): return 0
    b=(E0+i*S,N1-(j+1)*S,E0+(i+1)*S,N1-j*S)
    u=('https://ows.dea.ga.gov.au/?service=WMS&version=1.3.0&request=GetMap&layers=ga_s2_tidal_composites_cyear_3'
       f'&styles={st}&crs=EPSG:32756&bbox={",".join(map(str,b))}&width=512&height=512&format=image/png&time={Y}')
    for t in range(3):
        try:
            d=urllib.request.urlopen(u,timeout=40).read()
            if d[:4]==b'\x89PNG': open(p,'wb').write(d); return len(d)
            err=d[:200]
        except OSError as e: err=e
        time.sleep(1+t)
    return f'{ij} failed: {err}'
with cf.ThreadPoolExecutor(4) as ex: r=list(ex.map(get,[(i,j) for j in range(K) for i in range(K)]))
print('bytes',sum(x for x in r if isinstance(x,int)),'failures',[x for x in r if not isinstance(x,int)][:3])
