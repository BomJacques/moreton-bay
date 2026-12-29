"""Seabed of the whole of Moreton Bay for the current model: 200 m cells, land included. Writes data/work/bay200.f32 and .json. Row 0 is north."""
import sys,json; sys.path.insert(0,'tools')
import numpy as np, tifffile
from area import to_ll,E0,N1
S=200; X0=E0-3200; NX=350; TOP=N1+9600; NY=680            # cells line up with the project grid
SRC='data/raw/seabed/gbr_d_2020_30m.tif'
sub=6; e=X0+(np.arange(NX*sub)+.5)*S/sub; n=TOP-(np.arange(NY*sub)+.5)*S/sub
with tifffile.TiffFile(SRC) as t:
    p=t.pages[0]; s=p.tags['ModelPixelScaleTag'].value; tp=p.tags['ModelTiepointTag'].value; th,tw=p.tilelength,p.tilewidth
    lo,la=to_ll(np.array([e[0],e[-1],e[0],e[-1]]),np.array([n[0],n[0],n[-1],n[-1]])); c0,c1=int((lo.min()-tp[3])/s[0])//tw,int((lo.max()-tp[3])/s[0])//tw; r0,r1=int((tp[4]-la.max())/s[1])//th,int((tp[4]-la.min())/s[1])//th
    W=-(-p.imagewidth//tw); a=np.zeros(((r1-r0+1)*th,(c1-c0+1)*tw),np.float32)
    for r in range(r0,r1+1):
        for c in range(c0,c1+1):
            i=r*W+c; t.filehandle.seek(p.dataoffsets[i]); d,_,_=p.decode(t.filehandle.read(p.databytecounts[i]),i); d=np.squeeze(d); a[(r-r0)*th:(r-r0)*th+d.shape[0],(c-c0)*tw:(c-c0)*tw+d.shape[1]]=d
a[np.abs(a)>9000]=20; z=np.zeros((NY,NX),np.float32)
for j in range(NY):
    E,N=np.meshgrid(e,n[j*sub:j*sub+sub]); lo,la=to_ll(E,N); x=((lo-tp[3])/s[0]-c0*tw).astype(int); y=((tp[4]-la)/s[1]-r0*th).astype(int)
    z[j]=np.clip(a[y,x],-400,8).reshape(sub,NX,sub).mean((0,2))
z.astype('<f4').tofile('data/work/bay200.f32'); json.dump(dict(nx=NX,ny=NY,s=S,e0=X0,n1=TOP),open('data/work/bay200.json','w')); print(z.shape,'water',(z<0).mean(),'deepest',z.min()); print('south edge lat',to_ll(np.array([X0]),np.array([n[-1]]))[1],'east lon',to_ll(np.array([e[-1]]),np.array([n[0]]))[0])
import cv2; cv2.imwrite('data/work/bay200.png',np.clip(-z*8,0,255).astype(np.uint8))
