"""Tree heights over Moreton Island (Meta and WRI, about 1 m, metres) by range requests: only the rows and columns in the project area.
Writes data/raw/trees/island_N.npy and its place in web-mercator metres. Data: CC BY 4.0."""
import sys,io,json,zlib,concurrent.futures as cf; sys.path.insert(0,'tools')
import numpy as np, tifffile
from remote_zip import H, rng
R=6378137.0; mx=lambda lon:R*np.radians(lon); my=lambda lat:R*np.log(np.tan(np.pi/4+np.radians(lat)/2))
W,E,S,N=153.335,153.505,-27.435,-26.99
for k,t in enumerate(('311211232','311213010')):
    u=f'https://dataforgood-fb-data.s3.amazonaws.com/forests/v1/alsgedi_global_v6_float/chm/{t}.tif'
    f=tifffile.TiffFile(io.BufferedReader(H(u),1<<18)); p=f.pages[0]; s=p.tags['ModelPixelScaleTag'].value[0]; tp=p.tags['ModelTiepointTag'].value; rps=p.rowsperstrip
    r0=max(int((tp[4]-my(N))/s),0); r1=min(int((tp[4]-my(S))/s),p.imagelength-1); c0,c1=int((mx(W)-tp[3])/s),int((mx(E)-tp[3])/s)
    a,b=r0//rps,r1//rps; off,cnt=p.dataoffsets,p.databytecounts; total=sum(cnt[a:b+1]); print(t,'rows',r0,r1,'strips',b-a+1,'of',rps,'rows,',round(total/1e6,1),'MB',flush=True)
    groups=[]; g=[a]
    for i in range(a+1,b+1):
        if off[i]!=off[i-1]+cnt[i-1] or off[i]+cnt[i]-off[g[0]]>6e6: groups.append(g); g=[]
        g.append(i)
    groups.append(g); out=np.zeros(((b-a+1)*rps,c1-c0),np.uint8)
    def job(g):
        d=rng(u,off[g[0]],off[g[-1]]+cnt[g[-1]]-1)
        for i in g:
            o=off[i]-off[g[0]]; q=np.frombuffer(zlib.decompress(d[o:o+cnt[i]]),np.uint8).reshape(-1,p.imagewidth); q=np.cumsum(q,1,dtype=np.uint8) if p.predictor==2 else q
            out[(i-a)*rps:(i-a)*rps+len(q)]=q[:,c0:c1]
    with cf.ThreadPoolExecutor(8) as ex: list(ex.map(job,groups))
    np.save(f'data/raw/trees/island_{k}.npy',out); json.dump(dict(x0=tp[3]+c0*s,y0=tp[4]-a*rps*s,s=s),open(f'data/raw/trees/island_{k}.json','w'))
    v=out[out<255]; print('  size',out.shape,'nodata',(out==255).mean().round(4),'share over 2 m',(v>2).mean().round(3),'heights over 2 m 50/90/99%',np.percentile(v[v>2],[50,90,99]))
