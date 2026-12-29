"""Read a window of the 30 m seabed grid and sample it. Only the tiles needed are decoded."""
import numpy as np, tifffile, os
from area import *
SRC='data/raw/seabed/gbr_d_2020_30m.tif'; CACHE='data/work/window.npz'
def window():
    if os.path.exists(CACHE):
        z=np.load(CACHE); return z['a'],z['lon0'],z['lat0'],z['s']
    with tifffile.TiffFile(SRC) as t:
        p=t.pages[0]; s=p.tags['ModelPixelScaleTag'].value; tp=p.tags['ModelTiepointTag'].value
        lo,la=to_ll(np.array([E0,E1,E0,E1]),np.array([N0,N0,N1,N1])); th,tw=p.tilelength,p.tilewidth
        c0,c1=int((lo.min()-tp[3])/s[0])//tw,int((lo.max()-tp[3])/s[0])//tw
        r0,r1=int((tp[4]-la.max())/s[1])//th,int((tp[4]-la.min())/s[1])//th
        W=-(-p.imagewidth//tw); a=np.full(((r1-r0+1)*th,(c1-c0+1)*tw),np.nan,np.float32)
        for r in range(r0,r1+1):
            for c in range(c0,c1+1):
                i=r*W+c; t.filehandle.seek(p.dataoffsets[i]); d,_,_=p.decode(t.filehandle.read(p.databytecounts[i]),i)
                d=np.squeeze(d); a[(r-r0)*th:(r-r0)*th+d.shape[0],(c-c0)*tw:(c-c0)*tw+d.shape[1]]=d
        nod=p.nodata; a[(a==nod)|(np.abs(a)>9000)]=np.nan
        lon0,lat0=tp[3]+(c0*tw+.5)*s[0],tp[4]-(r0*th+.5)*s[1]      # pixel centres
        print('source',p.shape,p.dtype,'tile',tw,th,'pixel deg',s[:2],'nodata',nod,'meta',str(p.description)[:200])
    os.makedirs('data/work',exist_ok=True); np.savez(CACHE,a=a,lon0=lon0,lat0=lat0,s=np.array(s[:2]))
    return a,lon0,lat0,np.array(s[:2])
def sampler():
    a,lon0,lat0,s=window()
    def f(E,N):
        """Catmull-Rom sampling, metres above mean sea level."""
        lo,la=to_ll(E,N); x=(lo-lon0)/s[0]; y=(lat0-la)/s[1]; i=np.floor(x).astype(int); j=np.floor(y).astype(int); u=x-i; v=y-j
        w=lambda t:(.5*(-t+2*t*t-t**3),.5*(2-5*t*t+3*t**3),.5*(t+4*t*t-3*t**3),.5*(-t*t+t**3))
        wx,wy=w(u),w(v); o=0
        for m in range(4):
            for n in range(4):
                o=o+wy[m]*wx[n]*a[np.clip(j+m-1,0,a.shape[0]-1),np.clip(i+n-1,0,a.shape[1]-1)]
        return o
    return f
