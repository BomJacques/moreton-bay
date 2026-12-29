"""Tree height, cover and kind for growing trees from. Writes public/data/trees.dat, gzipped:
 whole area, 25 m, 2048 x 2048, three planes of uint8: height of the tree tops (1/8 m), share of ground covered (1/255), kind (0 none, else KINDS + 1)
 Moreton Island, 6.25 m, from column X0: uint8 height of the tree tops (1/8 m), 0 where less than half the cell is under trees.
Heights and cover: Meta and WRI canopy map (modelled from satellite pictures). Kinds: Queensland regional ecosystems (mapped). Single trees are grown from these in the browser, so their exact places are invented."""
import sys,json,gzip; sys.path.insert(0,'tools')
import numpy as np, cv2
from area import *
R=6378137.0; M=2048; F=8192; X0=5760; FW=F-X0                                # the fine part starts 36 km from the west edge
KINDS=['eucalypt','paperbark','sheoak','banksia','mangrove','pine','broadleaf']
def kind(re):
    if re=='non-remnant': return 6                                        # gardens, parks and streets
    if re=='plantation': return 5
    return {'12.2.7':1,'12.3.5':1,'12.3.4':1,'12.3.6':1,'12.3.20':2,'12.1.1':2,'12.2.14':2,'12.1.3':4,'12.2.9':3,'12.2.12':3,'12.2.13':3,'12.2.10':3,'12.2.15':1,'12.2.16':2,'12.2.1':6,'12.2.2':6,'12.2.3':6,'12.3.1':6}.get(re.rstrip('abcdefghijk'),0)
km=np.zeros((M,M),np.uint8)
for f in json.load(open('data/raw/trees/re_remnant.json'))['features']:
    g=f['geometry']
    if not g: continue
    for p in([g['coordinates']] if g['type']=='Polygon' else g['coordinates']):
        rs=[]
        for q in p:
            a=np.array(q); e,n=to_en(a[:,0],a[:,1]); rs.append(np.round(np.stack([(e-E0)/SIZE*M-.5,(N1-n)/SIZE*M-.5],1)*16).astype(np.int32))
        cv2.fillPoly(km,rs,kind(f['properties']['re1'])+1,shift=4)
hm=np.fromfile('public/data/heights.bin','<u2').reshape(2049,2049)/100-100; g=hm[:M,:M]
fine=np.zeros((F,FW),np.float32); cover=np.zeros((F,FW),np.float32); s=SIZE/F
for k in(0,1):
    a=np.load(f'data/raw/trees/island_{k}.npy').astype(np.float32); m=json.load(open(f'data/raw/trees/island_{k}.json'))
    c=cv2.blur((a>=2).astype(np.float32),(5,5)); t=cv2.dilate(cv2.GaussianBlur(a,(0,0),.8),np.ones((5,5))); H=a.shape[0]
    for z0 in range(0,F,512):
        x,z=np.meshgrid((np.arange(FW)+X0+.5)*s,(np.arange(z0,z0+512)+.5)*s); lo,la=to_ll(E0+x,N1-z)
        i=(R*np.radians(lo)-m['x0'])/m['s']-.5; j=(m['y0']-R*np.log(np.tan(np.pi/4+np.radians(la)/2)))/m['s']-.5; u=max(int(j.min())-2,0); v=min(int(j.max())+3,H)
        if v<=u: continue
        for src,dst in((c,cover),(t,fine)): dst[z0:z0+512]=np.maximum(dst[z0:z0+512],cv2.remap(src[u:v],i.astype(np.float32),(j-u).astype(np.float32),cv2.INTER_LINEAR,borderValue=0))
fine[(cover<.5)|(fine<2)]=0
P,C=[np.load(f'data/raw/trees/mainland_{k}.npy').astype(np.float32) for k in('p95','cover')]; P[P>6e4]=0; C[C>6e4]=0
gx,gz=np.meshgrid((np.arange(M)+.5)*25,(np.arange(M)+.5)*25); lo,la=to_ll(E0+gx,N1-gz)
at=lambda A:cv2.remap(A,((lo-152.97)/.00025-.5).astype(np.float32),((-26.96-la)/.00025-.5).astype(np.float32),cv2.INTER_LINEAR)
h,c=at(P/100),at(C/1000); q=fine.reshape(M,4,FW//4,4); on=(q>0).mean((1,3)); h[:,X0//4:]=q.sum((1,3))/np.maximum((q>0).sum((1,3)),1); c[:,X0//4:]=on
kd=np.where(km>0,km,1); kd[(g<6)&(kd==1)&(h<9)&(gx>36000)]=3                      # low growth just behind the island's beaches
dry=(g>.3)|((kd==5)&(g>-.6)); bad=~dry|(h<2)|(c<.05); h[bad]=0; c[bad]=0; fine[np.repeat(np.repeat(~dry[:,X0//4:],4,0),4,1)]=0
out=b''.join(np.clip(np.round(v),0,255).astype(np.uint8).tobytes() for v in(h*8,c*255,np.where(h>0,kd,0),fine*8)); z=gzip.compress(out,9); open('public/data/trees.dat','wb').write(z)
isl=(g>1)&(gx>36000); print('MB',len(z)/1e6,'island cover',c[isl].mean().round(3),'(raw map 0.73)')
for i,n in enumerate(KINDS): 
    v=h[(kd==i+1)&(h>0)&(gx>36000)]; print(f'{n:10s} island km2 {len(v)*625/1e6:6.1f}  height 10/50/90/99%',np.percentile(v,[10,50,90,99]).round(1) if len(v) else '')
cv2.imwrite('data/work/trees.png',np.stack([kd*30*(h>0),(c*255),np.clip(h*8,0,255)],2).astype(np.uint8)[::2,::2])
