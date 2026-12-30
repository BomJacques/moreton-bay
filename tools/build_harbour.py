"""Scarborough Boat Harbour from OpenStreetMap (ODbL): the shoreline, pontoons, buildings, roads and car parks where the map has them. Runs after build_terrain.py, build_channel.py and build_redcliffe.py, whose ground it is set into.
Writes public/data/harbour.json (what to build), harbour.bin (ground every 2 m), harbour-ground.jpg (what the ground looks like from above) and evens the 25 m grid out to match.
Measured (as mapped): shoreline, piers, buildings' outlines, slipways, lamps on streets, entrance lights, number of berths. Estimated: depths, heights, slopes, each finger berth and who lies in it."""
import json,sys,math,random; sys.path.insert(0,'tools')
import numpy as np,cv2
from area import to_en
J=json.load(open('data/raw/scarborough/osm.json',encoding='utf8'))['elements']; R=random.Random(4020)
def xz(g): E,N=to_en(np.array([p['lon'] for p in g]),np.array([p['lat'] for p in g])); return np.stack([E-524000,6991200-N],1)
way={e['id']:(xz(e['geometry']),e.get('tags',{})) for e in J if e['type']=='way'}; node=[(xz([e])[0],e.get('tags',{})) for e in J if e['type']=='node']
X0,Z0,X1,Z1,C=-13860,-1300,-12980,-520,2.0; NX,NZ=int((X1-X0)/C)+1,int((Z1-Z0)/C)+1
QUAY,BASIN,CHANNEL=2.3,-2.9,-3.0                   # metres from mean sea level. Channel: about 1.8 m of water at low tide, the user's memory. Basin: about 2 m at mean low springs on average (Coastal Cruising Club, 2014). Quay: estimated
WAY=np.array([[-13600,-928],[-13694,-928],[-13810,-941],[-13878,-1014],[-13851,-1540]],float)         # the middle of the marked way, between the mapped beacons
def off(line,x,z):
    best=np.full(np.shape(x),1e9)
    for a,b in zip(line[:-1],line[1:]): v=b-a; t=np.clip(((x-a[0])*v[0]+(z-a[1])*v[1])/max(v@v,1e-9),0,1); best=np.minimum(best,np.hypot(x-a[0]-v[0]*t,z-a[1]-v[1]*t))
    return best
# ---- Land and water
W=np.concatenate([way[655519361][0],way[655519360][0],way[60784323][0]]); cut=len(way[655519361][0])+len(way[655519360][0]); KEEP=next(i for i in range(cut,len(W)) if W[i,1]>-440); land=np.concatenate([W[:KEEP],[[-13500,-300],[-12300,-300]]])
S=4; big=np.zeros((int((Z1-Z0+400)/C*2),int((X1-X0+400)/C*2)),np.uint8); toB=lambda p:np.round((np.asarray(p)-[X0-200,Z0-200])*1.0*16).astype(np.int32)     # 1 m cells
cv2.fillPoly(big:=np.zeros((int(Z1-Z0+400),int(X1-X0+400)),np.uint8),[toB(land)],1,shift=4)
D=cv2.distanceTransform(big,cv2.DIST_L2,5)-cv2.distanceTransform(1-big,cv2.DIST_L2,5)            # metres inland, negative out on the water
def dist(x,z): return cv2.remap(D.astype(np.float32),np.float32([[x-X0+200]]),np.float32([[z-Z0+200]]),cv2.INTER_LINEAR)[0,0]
zz,xx=np.mgrid[0:NZ,0:NX]; gx,gz=xx*C+X0,zz*C+Z0; d=cv2.remap(D.astype(np.float32),(gx-X0+200).astype(np.float32),(gz-Z0+200).astype(np.float32),cv2.INTER_LINEAR)
p='public/data/heights.bin'; keep='data/work/heights-before-harbour.bin'          # written by build_redcliffe.py
import os
import build_redcliffe as town
H=np.fromfile(keep,'<u2').reshape(2049,2049)/100-100; H=H.astype(np.float32)
# The 30 m survey puts 3 to 5 m of water right against the rock wall, which is the blur of so coarse a grid. The user, who sailed from here, knows it as very shallow, drying further east.
# So the seabed rises to the wall: how much water at its foot, and how fast it deepens, are estimated to fit that. Never deeper than the survey, only shallower.
coast=way[655519361][0]; WALL=coast[coast[:,0]<-12990]
def shoal(x,z): return -(np.interp(x,[-13700,-13330,-13050],[1.45,0.6,0.35])+0.0062*np.maximum(off(WALL,x,z)-4,0))
jj,ii=np.mgrid[int((-2300+25600)/25):int((-500+25600)/25),int((-14400+25600)/25):int((-12700+25600)/25)]; cx,cz=ii*25-25600.,jj*25-25600.
part=H[jj,ii]; sea=part<0.3; part=np.where(sea,np.maximum(part,shoal(cx,cz)),part)
o=off(WAY,cx,cz); part=np.where(sea&(o<110),np.maximum(part,CHANNEL-np.clip((-1540-cz)/250,0,1)*.9),part); part=np.where(o<30,np.minimum(part,CHANNEL),part); H[jj,ii]=part
old=cv2.remap(H,((gx+25600)/25).astype(np.float32),((gz+25600)/25).astype(np.float32),cv2.INTER_CUBIC)
# The peninsula's own finer ground gets the same shoal and channel, and the harbour is set into that.
T=np.load('data/work/redcliffe-grid.npy'); tj,ti=np.mgrid[0:600,900:1500]; tx,tz=ti*town.C+town.X0,tj*town.C+town.Z0; q=T[tj,ti]; ease=np.clip(np.minimum.reduce([tx-tx.min(),tx.max()-tx,tz.max()-tz])/90,0,1); s_=q<0.05; v=np.where(s_&(tz<-500),np.maximum(q,shoal(tx,tz)),q); o=off(WAY,tx,tz); v=np.where(s_&(o<110),np.maximum(v,CHANNEL-np.clip((-1540-tz)/250,0,1)*.9),v); v=np.where((o<30),np.minimum(v,CHANNEL),v); T[tj,ti]=(q+(v-q)*ease).astype(np.float32)
old=cv2.remap(T,((gx-town.X0)/town.C).astype(np.float32),((gz-town.Z0)/town.C).astype(np.float32),cv2.INTER_LINEAR)
basin=np.zeros((NZ,NX),np.uint8); poly=np.concatenate([way[655519361][0][-60:],way[655519360][0]]); 
B=np.array([[-13725,-955],[-13345,-1100],[-13310,-1100],[-13095,-1045],[-13090,-1000],[-13200,-890],[-13290,-790],[-13460,-690],[-13530,-740],[-13640,-920]]); cv2.fillPoly(basin,[np.round((B-[X0,Z0])/C*16).astype(np.int32)],1,shift=4)
chan=np.clip(1-(off(WAY,gx,gz)-17)/10,0,1)       # the dredged way in, 34 m across its floor
inside=cv2.GaussianBlur(basin.astype(np.float32),(0,0),6)
floor=np.where(d<0,np.minimum(np.maximum(old,shoal(gx,gz)),-0.3),old); floor=floor+(CHANNEL-floor)*chan; floor=floor+(np.minimum(floor,BASIN)-floor)*inside
steep=0.62; bank=0.35+steep*d; top=np.maximum(np.minimum(old,6),QUAY); h=np.where(d>0,np.minimum(top,np.maximum(bank,0.35)),np.maximum(floor,bank))
sand=lambda x,z:(x>-13330)&(z<-1140+(x+13330)*.2)|(x<-13690)&(z>-820)
beach=sand(gx,gz); h=np.where(beach&(d<=0),np.maximum(old.clip(-9,-.7),0.35+0.05*d),h); h=np.where(beach&(d>0),np.minimum(top,0.35+0.09*d),h); h=cv2.GaussianBlur(h.astype(np.float32),(0,0),0.7)
def uphill(q,x,z):
    if q==186153438: return np.array([.97,.26])
    g=np.array([dist(x+3,z)-dist(x-3,z),dist(x,z+3)-dist(x,z-3)]); return g/(np.hypot(*g)+1e-6)
for q in (186153438,186153439,2102453394,11234827915):      # ramps run down into the water
    e=next(e for e in J if e['id']==q); x,z=xz([e])[0]; x-=16*(q==186153438); g=uphill(q,x,z); a=(gx-x)*g[0]+(gz-z)*g[1]; b=np.abs((gx-x)*-g[1]+(gz-z)*g[0]); wide={186153438:16,2102453394:13}.get(q,5); m=np.clip((wide+1.5-b)/2,0,1)*(np.abs(a)<22); h=h+(np.clip(0.2+a*0.13,-2.4,QUAY)-h)*m*(a>-19)
edge=np.minimum.reduce([gx-X0,X1-gx,gz-Z0,Z1-gz]); w=np.clip(edge/50,0,1); w=w*w*(3-2*w); h=old+(h-old)*w
np.round((h+100)*100).astype('<u2').tofile('public/data/harbour.bin')
# The coarse grid the graphics card reads: each point takes the mean of its neighbourhood.
G=H.copy(); soft=cv2.blur(h,(9,9))
for j in range(math.ceil((Z0+25600)/25),math.floor((Z1+25600)/25)+1):
    for i in range(math.ceil((X0+25600)/25),math.floor((X1+25600)/25)+1): G[j,i]=soft[int(round((j*25-25600-Z0)/C)),int(round((i*25-25600-X0)/C))]
np.round((G+100)*100).astype('<u2').tofile(p); town.pack(T)
# ---- Pontoons and berths. Occupied water is kept on a half-metre grid so that nothing overlaps.
O=2; occ=np.zeros((int((Z1-Z0)*O),int((X1-X0)*O)),np.uint8); toO=lambda p:np.round((np.asarray(p)-[X0,Z0])*O*16).astype(np.int32)
piers=[]; areas=[]; fingers=[]; boats=[]; piles=[]; berths={}
def draw(line,wide,v): cv2.polylines(occ,[toO(line)],False,v,max(int(wide*O),1),shift=4)
MARINA={'main':(177706416,235),'club':(200248922,118),'north':(200248933,74)}
who=lambda x,z:next((n for n,(i,_) in MARINA.items() if cv2.pointPolygonTest(way[i][0].astype(np.float32).reshape(-1,1,2),(float(x),float(z)),False)>=0),None)
for i,(g,t) in way.items():
    if t.get('man_made')!='pier' or not(X0<g[:,0].mean()<X1 and Z0<g[:,1].mean()<Z1): continue
    fl=t.get('floating')=='yes'
    if t.get('area')=='yes': areas.append(dict(poly=g.round(1).tolist(),float=fl)); cv2.fillPoly(occ,[toO(g)],1,shift=4)
    else: wide=2.4 if fl else 1.8; piers.append(dict(line=g.round(1).tolist(),w=wide,float=fl,id=i)); draw(g,wide+.6,1)
def rect(x,z,ux,uz,a0,a1,b): v=np.array([ux,uz]); n=np.array([-uz,ux]); c=np.array([x,z]); return np.array([c+v*a0-n*b,c+v*a1-n*b,c+v*a1+n*b,c+v*a0+n*b])
def free(q):
    a=(np.asarray(q)-[X0,Z0])*O; lo=np.floor(a.min(0)).astype(int); hi=np.ceil(a.max(0)).astype(int)+1; m=np.zeros((hi[1]-lo[1],hi[0]-lo[0]),np.uint8); cv2.fillConvexPoly(m,np.round((a-lo)*16).astype(np.int32),1,shift=4)
    return not occ[lo[1]:hi[1],lo[0]:hi[0]][m>0].any() and max(dist(*c) for c in q)<-3
def fill(q): cv2.fillPoly(occ,[toO(q)],1,shift=4)
KIND=lambda L,n: (R.choices(['trawler','cruiser','yacht'],[2,3,3])[0] if L>14 else R.choices(['yacht','cruiser','cat'],[6,4,.6])[0] if L>10.5 else R.choices(['yacht','sports','cruiser'],[4,5,1])[0] if L>8 else 'sports')
BIG={47421299:16,47421300:14.5,47421302:13,47421304:12,47421305:11.5,47421291:12.5,47421320:12.5,47421322:13.5,47421324:14,200248923:14,200248924:12,200248925:11}
order=sorted([p for p in piers if p['float'] and p['id'] in BIG],key=lambda p:-BIG[p['id']])
for p0 in order:
    L0=BIG[p0['id']]; g=np.array(p0['line']); keepers=[0]
    for i in range(1,len(g)-1):      # points along a straight run are dropped
        a,b=g[keepers[-1]],g[i+1]; n=np.hypot(*(b-a)); off=abs((b-a)[0]*(g[i]-a)[1]-(b-a)[1]*(g[i]-a)[0])/max(n,1e-6)
        if off>1.2: keepers.append(i)
    g=g[keepers+[len(g)-1]]
    for a,b in zip(g[:-1],g[1:]):
        n=np.hypot(*(b-a)); 
        if n<16: continue
        u=(b-a)/n
        for side in(1,-1):
            v=np.array([-u[1],u[0]])*side; s=2.0
            while s<n-3:
                done=False
                for L in(L0,L0*.85,L0*.72):
                    wide=1.35+L*.245; pair=2*wide+1.1          # two boats share the water between two fingers
                    if s+pair>n+1.5: continue
                    c=a+u*(s+pair/2); m=who(*c)
                    if m is None or berths.get(m,0)>=MARINA[m][1]: continue
                    q=rect(*c,*v,2.4,L+1.8,pair/2-.6); far=rect(*c,*v,L+2.4,L+8,pair/2-.6)
                    if not(free(q) and free(far)): continue
                    fill(q); f=a+u*s; fingers.append([*f.round(1).tolist(),round(math.atan2(v[1],v[0]),4),round(L*.86,1)]); piles.append((f+v*(L*.86+1.5)).round(1).tolist())
                    for kk in(-1,1):
                        berths[m]=berths.get(m,0)+1
                        if R.random()<.12: continue
                        l=L*R.uniform(.78,1.0); e=c+u*kk*(wide/2+.35)+v*(1.9+l/2); hd=math.atan2(v[1],v[0])+(0 if R.random()<.3 else math.pi); boats.append([*e.round(1).tolist(),round(hd,3),round(l,1),KIND(l,m)])
                    s+=pair; done=True; break
                if not done: s+=1.5
            # the last finger closes the row
# Trawlers lie along the southern wharf, coast guard and work boats at theirs.
for x,z,hd,l,kd in((-13432,-727,-.50,17,'trawler'),(-13409,-740,-.50,15.5,'trawler'),(-13384,-752.5,-.50,18,'trawler'),(-13352,-769,-.50,16,'trawler'),(-13331,-780,2.64,14.5,'trawler'),(-13309,-790.5,-.50,16.5,'trawler'),(-13577,-899,2.75,11,'guard'),(-13588,-913,2.75,9,'guard'),(-13566,-845,1.18,12,'cruiser')): boats.append([x,z,hd,l,kd])
# No boat may touch another, a finger or a pontoon: too wide a cat becomes a yacht, and the rest shrink until they fit.
WIDE={'yacht':.318,'cruiser':.338,'sports':.333,'cat':.57,'trawler':.3125,'guard':.34}
def outline(x,z,hd,l,w): c,s=math.cos(hd),math.sin(hd); return np.array([[x+c*a*l/2-s*q*w/2,z+s*a*l/2+c*q*w/2] for a,q in((-1,-1),(1,-1),(1,1),(-1,1))])
def touch(p,q):
    for r in(p,q):
        for i in range(4):
            e=r[(i+1)%4]-r[i]; n=np.array([-e[1],e[0]])/np.hypot(*e); a,b=p@n,q@n
            if a.max()<b.min()-.2 or b.max()<a.min()-.2: return False
    return True
FR=[outline(x+math.cos(t0)*l/2,z+math.sin(t0)*l/2,t0,l,.95) for x,z,t0,l in fingers]; laid=[]; kept=[]
for b in sorted(boats,key=lambda b:b[4] not in('trawler','guard')):
    while True:
        r=outline(*b[:4],b[3]*WIDE[b[4]]); bad=any(np.hypot(*(f.mean(0)-b[:2]))<25 and touch(r,f) for f in FR) or any(np.hypot(*(q.mean(0)-b[:2]))<25 and touch(r,q) for q in laid)
        if not bad: laid.append(r); kept.append(b); break
        if b[4]=='cat': b[4]='yacht'
        elif b[3]>5: b[3]=round(b[3]*.95,1)
        else: break
boats=kept
ashore=[[-13598+R.uniform(-.6,.6)+i*6.2,-717+i*1.9+j*0,1.2+R.uniform(-.06,.06),R.uniform(8.5,12.5),R.choice(['yacht','yacht','cruiser'])] for i in range(8) for j in range(1) if i not in(2,)]+[[-13562+i*4.6,-742+i*-1.6,1.25,R.uniform(8,10.5),'yacht'] for i in range(4)]
for p0 in piers:
    g=np.array(p0['line'])
    for a,b in zip(g[:-1],g[1:]):
        n=np.hypot(*(b-a)); u=(b-a)/n
        for s in np.arange(4,n-1,17): q=a+u*s+np.array([-u[1],u[0]])*(p0['w']/2+.25); piles.append(q.round(1).tolist())
piles=[q for q in piles if dist(*q)<-1]
print('berths made',berths,'published',{k:v[1] for k,v in MARINA.items()},'boats',len(boats),'fingers',len(fingers),'piles',len(piles))
# ---- Buildings. What each is comes from its name on the map or its place in the state's 2024 plan; height by storeys (estimated where the map has none).
KNOWN={1591719667:('shed',9),1591719668:('shed',9),47421326:('club',8.5),47421350:('club',8),200248900:('pub',8),200248915:('shop',5),236019907:('shop',5),200248896:('shop',6),200248910:('shop',7),200248916:('shop',6.5),1181223575:('guard',6.5)}
builds=[]; 
for i,(g,t) in way.items():
    if not t.get('building') : continue
    m=g.mean(0)
    if not(X0+40<m[0]<X1-10 and Z0+40<m[1]<Z1-40): continue
    a=abs(cv2.contourArea(g.astype(np.float32))); kind,hh=KNOWN.get(i,('shelter',3.0) if t.get('amenity')=='shelter' else ('small',3.2) if a<60 else ('shop',4.2)); g=g[:-1] if np.allclose(g[0],g[-1]) else g
    if cv2.contourArea(g.astype(np.float32),True)<0: g=g[::-1]
    builds.append(dict(poly=g.round(2).tolist(),h=hh,kind=kind,ground=round(float(h[int((m[1]-Z0)/C),int((m[0]-X0)/C)]),2)))
# ---- The ground from above, half a metre to a dot
P=2; im=np.zeros((int((Z1-Z0)*P),int((X1-X0)*P),3),np.float32); toP=lambda g:np.round((np.asarray(g)-[X0,Z0])*P*16).astype(np.int32); rng=np.random.default_rng(7)
GRASS,TAR,CONC,DIRT,SAND,ROCK,PATH=[np.array(c,np.float32) for c in((.085,.10,.04),(.075,.075,.078),(.34,.33,.31),(.22,.19,.145),(.52,.46,.36),(.15,.135,.115),(.27,.255,.235))]
im[:]=GRASS
def area(g,c): cv2.fillPoly(im,[toP(g)],[float(v) for v in c],cv2.LINE_AA,shift=4)
def line(g,c,w): cv2.polylines(im,[toP(g)],False,[float(v) for v in c],max(int(round(w*P)),1),cv2.LINE_AA,shift=4)
dl=cv2.resize(D[200:200+int(Z1-Z0),200:200+int(X1-X0)].astype(np.float32),(im.shape[1],im.shape[0]),interpolation=cv2.INTER_LINEAR); py,px=np.mgrid[0:im.shape[0],0:im.shape[1]]; wx,wz=px/P+X0,py/P+Z0
arm=(wz<-1090+(wx+13340)*.25)&(wx<-13130)|(wx<-13335)&(wz<-960+(wx+13725)*-.37)|(wx<-13540)&(wz>-920)&(wz<-690); im[arm]=DIRT
for i,(g,t) in way.items():
    if t.get('leisure') in('park','garden','pitch') or t.get('landuse')=='grass': area(g,GRASS)
yard=[[-13650,-812],[-13640,-835],[-13566,-862],[-13548,-790],[-13522,-745],[-13520,-690],[-13600,-685]]; area(yard,CONC*.85); area([[-13470,-698],[-13290,-790],[-13240,-840],[-13205,-805],[-13300,-745],[-13440,-672]],CONC*.8); area([[-13232,-862],[-13203,-896],[-13140,-850],[-13150,-820],[-13200,-790]],TAR*1.2)
for i,(g,t) in way.items():
    if t.get('amenity')=='parking' : area(g,TAR*1.25 if t.get('surface')!='unpaved' else DIRT)
RW=dict(secondary=9.5,tertiary=9,residential=7.5,unclassified=7,service=5.5)
for wmore,c in((1.0,CONC*.9),(0,TAR)):
    for i,(g,t) in way.items():
        if t.get('highway') in RW and t.get('service')!='slipway': line(g,c,RW[t['highway']]+wmore)
for i,(g,t) in way.items():
    if t.get('highway') in('secondary','tertiary','unclassified'):
        s=np.concatenate([[0],np.cumsum(np.hypot(*np.diff(g,axis=0).T))]); 
        for q in np.arange(0,s[-1]-3,9): line(np.stack([np.interp([q,q+3],s,g[:,0]),np.interp([q,q+3],s,g[:,1])],1),(.55,.55,.53),.3)
    if t.get('highway') in('footway','cycleway','path') and t.get('man_made')!='pier': line(g,PATH,2)
# Marked bays along the sides of each car park, and cars in some of them.
cars=[]
for i,(g,t) in way.items():
    if t.get('amenity')!='parking' or t.get('parking')=='underground': continue
    c=g.mean(0)
    if not(X0+60<c[0]<X1-60 and Z0+60<c[1]<Z1-60): continue
    sgn=np.sign(cv2.contourArea(g.astype(np.float32),True)) or 1
    for a,b in zip(g[:-1],g[1:]):
        n=np.hypot(*(b-a)); u=(b-a)/max(n,1e-6); v=np.array([-u[1],u[0]]); 
        if n<9: continue
        if cv2.pointPolygonTest(g.astype(np.float32).reshape(-1,1,2),tuple(float(q) for q in (a+b)/2+v*2),False)<0: v=-v
        for s in np.arange(1.5,n-2,2.7):
            q=a+u*s; 
            if cv2.pointPolygonTest(g.astype(np.float32).reshape(-1,1,2),tuple(float(k) for k in q+u*1.35+v*4),False)<0: continue
            line([q+v*.2,q+v*5],(.5,.5,.48),.4)
            if R.random()<.33 and dist(*(q+v*3))>7 and not any(math.hypot(q[0]-o[0],q[1]-o[1])<2.6 for o in cars[-160:]): cars.append([*(q+u*1.35+v*2.7).round(1).tolist(),round(math.atan2(v[1],v[0]),2)])
walls=(np.abs(dl)<4.5)&(dl<4.5)&~sand(wx,wz); im[walls]=ROCK; sandy=sand(wx,wz)&(dl<14); im[sandy]=SAND
for q in(186153438,186153439,2102453394,11234827915): x,z=xz([next(e for e in J if e['id']==q)])[0]; r=17 if q in(186153438,) else 13 if q==2102453394 else 5; cv2.circle(im,tuple(int(v) for v in toP([[x,z]])[0]),int(r*P*16),[float(v) for v in CONC*.8],-1,cv2.LINE_AA,shift=4) if r==5 else area(rect(x,z,*uphill(q,x,z),-18,20,r),CONC*.75)
def cloud(s): return cv2.resize(rng.standard_normal((im.shape[0]//s+2,im.shape[1]//s+2)).astype(np.float32),(im.shape[1],im.shape[0]),interpolation=cv2.INTER_CUBIC)
tone=1+.10*cloud(40)+.07*cloud(8)+.05*cloud(2); im*=np.clip(tone,.6,1.5)[...,None]; im=cv2.GaussianBlur(im,(0,0),.5)
srgb=np.where(im<.0031308,im*12.92,1.055*np.maximum(im,1e-6)**(1/2.4)-.055); cv2.imwrite('public/data/harbour-ground.jpg',np.clip(srgb[...,::-1]*255,0,255).astype(np.uint8),[cv2.IMWRITE_JPEG_QUALITY,84])
# ---- Rock on the walls, every metre and a quarter along the shore
rocks=[]; L=W[:KEEP]; s=np.concatenate([[0],np.cumsum(np.hypot(*np.diff(L,axis=0).T))])
for q in np.arange(0,s[-1],1.25):
    x,z=np.interp(q,s,L[:,0]),np.interp(q,s,L[:,1])
    if not(X0+45<x<X1-45 and Z0+45<z<Z1-45) or sand(x,z): continue
    if any(math.hypot(x-c[0],z-c[1])<c[2] for c in((-13094,-1019,20),(-13607,-872,17),(-13248,-818,6),(-13205,-846,7),(-13563,-777,7))): continue
    g=np.array([dist(x+3,z)-dist(x-3,z),dist(x,z+3)-dist(x,z-3)]); g=g/(np.hypot(*g)+1e-6)
    for a in(2.2,.4,-1.5,-3.4,-5.2): 
        r=R.uniform(.55,1.05); e=np.array([x,z])+g*(a+R.uniform(-.6,.6))+np.array([-g[1],g[0]])*R.uniform(-.5,.5); v=e-[X0,Z0]; rocks.append([round(float(e[0]),1),round(float(h[int(v[1]/C+.5),int(v[0]/C+.5)]+R.uniform(-.25,.2)),1),round(float(e[1]),1),round(r,2)])
lamps=[p.round(1).tolist() for p,t in node if t.get('highway')=='street_lamp' and X0<p[0]<X1 and Z0<p[1]<Z1]
out=dict(credit='Harbour: OpenStreetMap contributors, ODbL',box=[X0,Z0,X1,Z1,NX,NZ],piers=[{k:v for k,v in p.items() if k!='id'} for p in piers],areas=areas,fingers=fingers,boats=boats,ashore=[[*[round(v,2) for v in b[:4]],b[4],round(float(h[int((b[1]-Z0)/C),int((b[0]-X0)/C)]),2)] for b in ashore],piles=piles,buildings=builds,cars=cars,rocks=rocks,lamps=lamps,tower=[-13617,-826],fuel=[-13565,-836])
json.dump(out,open('public/data/harbour.json','w'),separators=(',',':')); print('rocks',len(rocks),'cars',len(cars),'lamps',len(lamps),'buildings',len(builds),os.path.getsize('public/data/harbour.json')//1000,'KB',os.path.getsize('public/data/harbour-ground.jpg')//1000,'KB')
# a look at it
v=np.clip(srgb[...,::-1]*255,0,255).astype(np.uint8).copy(); hb=cv2.resize(h,(v.shape[1],v.shape[0])); v[hb<0]=(150,120,60); v[hb<-2.5]=(130,90,30)
for p0 in piers: cv2.polylines(v,[toP(p0['line'])],False,(235,235,235),4,cv2.LINE_AA,shift=4)
for a in areas: cv2.fillPoly(v,[toP(a['poly'])],(200,220,235),shift=4)
for f in fingers: cv2.line(v,*[tuple(int(k) for k in q) for q in toP([[f[0],f[1]],[f[0]+math.cos(f[2])*f[3],f[1]+math.sin(f[2])*f[3]]])],(230,230,230),2,shift=4)
CL=dict(yacht=(255,255,255),cruiser=(200,255,255),sports=(120,200,255),trawler=(60,60,220),cat=(255,200,120),guard=(0,220,255))
for x,z,hd,l,kd in boats: cv2.fillPoly(v,[toP(rect(x,z,math.cos(hd),math.sin(hd),-l/2,l/2,l*.15))],CL[kd],cv2.LINE_AA,shift=4)
for b in builds: cv2.fillPoly(v,[toP(b['poly'])],(90,90,200),shift=4)
for c in cars: cv2.circle(v,tuple(int(k) for k in toP([c[:2]])[0]),24,(0,0,0),-1,shift=4)
if len(sys.argv)>1: cv2.imwrite(sys.argv[1],v)
