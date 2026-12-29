"""Mainland tree cover and height, about 27 m, from the coarser copy of the same map. Only the rows of the project area. CC BY 4.0."""
import sys,io,struct,concurrent.futures as cf; sys.path.insert(0,'tools')
import numpy as np, tifffile
from PIL import Image
from remote_zip import H, rng
Image.MAX_IMAGE_PIXELS=None
r0,r1=int((26.96-20)/.00025),int((27.44-20)/.00025); c0,c1=int(2.97/.00025),int(3.52/.00025)
def tiny(strips,w):                                                       # wraps raw LZW rows in a small TIFF that Pillow can open
    n=len(strips); L=len; tags=[(256,4,1,w),(257,4,1,n),(258,3,1,16),(259,3,1,5),(262,3,1,1),(273,4,n,None),(277,3,1,1),(278,4,1,1),(279,4,n,None)]
    base=8+2+12*L(tags)+4; oo,co=base,base+4*n; at=co+4*n; offs=[]
    for s in strips: offs.append(at); at+=L(s)
    b=struct.pack('<2sHI',b'II',42,8)+struct.pack('<H',L(tags))
    for t,ty,c,v in tags: b+=struct.pack('<HHII',t,ty,c,oo if t==273 else co if t==279 else v)
    return b+struct.pack('<I',0)+struct.pack(f'<{n}I',*offs)+struct.pack(f'<{n}I',*map(L,strips))+b''.join(strips)
def go(k):
    u=f'https://dataforgood-fb-data.s3.amazonaws.com/forests/v1/alsgedi_global_v6_float_epsg4326_v3_10deg/meta_chm_lat=-20.0_lon=150.0_{k}.tif'
    p=tifffile.TiffFile(io.BufferedReader(H(u),1<<20)).pages[0]; o,c=p.dataoffsets,p.databytecounts
    def block(a):
        b=min(a+120,r1); lo=min(o[a:b]); hi=max(o[i]+c[i] for i in range(a,b)); assert hi-lo<3e7; d=rng(u,lo,hi-1)
        return np.array(Image.open(io.BytesIO(tiny([d[o[i]-lo:o[i]-lo+c[i]] for i in range(a,b)],p.imagewidth))))[:,c0:c1]
    with cf.ThreadPoolExecutor(6) as ex: a=np.vstack(list(ex.map(block,range(r0,r1,120)))).astype(np.uint16)
    np.save(f'data/raw/trees/mainland_{k}.npy',a); v=a[a<65535]; print(k,a.shape,'MB',round(sum(c[r0:r1])/1e6,1),np.percentile(v,[50,90,99,100]))
with cf.ThreadPoolExecutor(2) as ex: list(ex.map(go,('p95','cover')))
