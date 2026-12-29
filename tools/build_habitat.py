"""Sea floor types on a 25 m grid (2048 x 2048), north row first: red = seagrass cover, green = reef or rock, blue = mud.
Seagrass: 2015 map for where, 2011 map for how thick. Reef, rock and mud: state broad habitat map, with finer reef maps on top."""
import sys, json; sys.path.insert(0,'tools')
import numpy as np, cv2
from area import *
R='data/raw/habitat/'; M=4096
def load(n): return json.load(open(R+n+'.json',encoding='utf8'))['features']
def polys(g): return [] if not g else [g['coordinates']] if g['type']=='Polygon' else g['coordinates'] if g['type']=='MultiPolygon' else []
def paint(img,f,v):
    for p in polys(f['geometry']):
        rs=[]
        for r in p:
            a=np.array(r)[:,:2]; E,N=to_en(a[:,0],a[:,1]); rs.append(np.round(np.stack([(E-E0)/SIZE*M-.5,(N1-N)/SIZE*M-.5],1)*16).astype(np.int32))
        cv2.fillPoly(img,rs,v,lineType=cv2.LINE_8,shift=4)
new=lambda: np.zeros((M,M),np.float32)
cover={'1-25%':.13,'25-50%':.37,'50-75%':.62,'75-100%':.87,'sand':0.0}
a11=np.full((M,M),-1,np.float32); a15=a11.copy()
for f in load('MoretonBay_seagrass_2011'):
    if f['properties']['SEAGRASS'] in cover: paint(a11,f,cover[f['properties']['SEAGRASS']])
for f in load('MoretonBay_seagrass_2015'): paint(a15,f,1.0 if f['properties']['Benthos']=='Seagrass' else 0.0)
thick=np.where(a11>0,a11,.37)                              # where 2015 found seagrass but 2011 gives no cover: the commonest class
grass=np.where(a15>0,thick,np.where(a15==0,0,np.maximum(a11,0)))
reef,mud=new(),new()
kinds={'Offshore reef':('r',.7),'Inshore reef':('r',.7),'Rocky shores':('r',.8),'Rocky headland':('r',1),'Bioturbated mud':('m',1),'Riverine/estuarine':('m',.9),'Mangrove/intertidal habitat':('m',.6)}
for f in load('MoretonBay_broadscale'):
    k=kinds.get(f['properties']['HABITAT_TY'])
    if k: paint(reef if k[0]=='r' else mud,f,k[1])
fl={'Sand':0,'to small':.6}
# Flinders Reef had a finer map of its own, left out because no licence for it was found.
for f in load('MoretonBay_coral_2004'): paint(reef,f,.8)
for f in load('MoretonBay_benthic_inventory_2016'): paint(reef,f,1.0 if 'Matrix' in f['properties']['BenthicCla'] else .6)
mud=cv2.GaussianBlur(mud,(0,0),8)                          # the state map is drawn at bay scale: its mud edge is not sharp
out=np.stack([cv2.resize(x,(2048,2048),interpolation=cv2.INTER_AREA) for x in(mud,reef,grass)],2)
cv2.imwrite('public/data/habitat.png',np.round(out*255).clip(0,255).astype(np.uint8))
h=np.fromfile('public/data/heights.bin','<u2').reshape(2049,2049)[:2048,:2048]/100-100
g=out[...,2]; print('seagrass area km2',(g>.02).sum()*625/1e6,'cover-weighted',g.sum()*625/1e6,'| reef',(out[...,1]>.02).sum()*625/1e6,'| mud',out[...,0].sum()*625/1e6)
w=(g>.05); print('seagrass depth below MSL, 5/50/95%:',np.percentile(-h[w],[5,50,95]).round(1))
for n,lo,la in(('Kooringal',153.41,-27.35),('Deception Bay',153.07,-27.17),('Scarborough Point',153.117,-27.188),('Tangalooma',153.365,-27.17),('Mid-bay',153.262,-27.2)):
    E,N=to_en(lo,la); i,j=int((E-E0)/25),int((N1-N)/25); q=out[j-60:j+60,i-60:i+60]; print(f'{n:18s} share of 3 km square: seagrass {(q[...,2]>.05).mean():.0%} reef {(q[...,1]>.05).mean():.0%} mud {q[...,0].mean():.0%}')
