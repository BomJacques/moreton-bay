"""The Redcliffe peninsula as it is: ground from the 2023 laser survey, houses, streets, lamps, jetties and bridges from maps. Runs after build_channel.py and before build_harbour.py.
Measured: land heights (Queensland Government lidar, 2023, 2 m samples). As mapped: OpenStreetMap streets, lamps, jetties, parks, some buildings; Microsoft outlines traced by computer for the other houses.
Modelled: depths close to shore (satellite, 2022-23). Estimated: most building heights, canal depths, lamps where the map has none along a street. Invented: roofs, colours, windows, yards.
Writes public/data/redcliffe.dat (gzip: ground and what stands on it), redcliffe.json (jetties, bridges, larger buildings), redcliffe-ground.jpg, and data/work/redcliffe-grid.npy for build_harbour.py."""
import json,gzip,sys,os,math,struct; sys.path.insert(0,'tools')
import numpy as np,cv2
from area import to_en,to_ll
from tiff import read
rng=np.random.default_rng(4020); R=6378137.0
X0,Z0,C,NX,NZ=-17200.,-2000.,3.0,1768,3201; X1,Z1=X0+(NX-1)*C,Z0+(NZ-1)*C
def pack(G):
    """ground as steps from the point to its left, in steps of 2 cm, high and low bytes apart, then the things"""
    n=np.load('data/work/redcliffe-things.npz'); hb,lb,tb,rb,bar=[n[k] for k in('hb','lb','tb','rb','bar')]
    q=np.round((G+100)*50).astype(np.int32); d=np.diff(q,axis=1,prepend=0)&0xffff; body=struct.pack('<4I',len(hb),len(lb),len(tb),len(rb))+hb.tobytes()+lb.tobytes()+tb.tobytes()+rb.tobytes(); body+=b'\0'*(-len(body)%4)
    open('public/data/redcliffe.dat','wb').write(gzip.compress((d&255).astype(np.uint8).tobytes()+(d>>8).astype(np.uint8).tobytes()+bar.tobytes()+body,9,mtime=0))
if __name__=='__main__':
    def world(p): p=np.asarray(p,float); E,N=to_en(p[:,0],p[:,1]); return np.stack([E-524000,6991200-N],1)
    # ---- Ground
    zz,xx=np.mgrid[0:NZ,0:NX]; gx,gz=xx*C+X0,zz*C+Z0; lo,la=to_ll(gx+524000,6991200-gz); mx=np.radians(lo)*R; my=np.log(np.tan(np.pi/4+np.radians(la)/2))*R; top=-3157872+3*4401
    px,py=((mx-17037448)/2.25-.5).astype(np.float32),((top-my)/2.25-.5).astype(np.float32)
    def warp(D,fill=0): ok=np.isfinite(D); return cv2.remap(np.where(ok,D,fill).astype(np.float32),px,py,cv2.INTER_LINEAR),cv2.remap(ok.astype(np.float32),px,py,cv2.INTER_LINEAR)
    land,have=warp(np.vstack([read(f'data/raw/redcliffe/lidar/strip{k}.tif') for k in(2,1,0)])); have=have>.999
    near,_=warp(np.vstack([cv2.imread(f'data/raw/redcliffe/dem/strip{k}.tif',cv2.IMREAD_UNCHANGED) for k in(2,1,0)]))
    keep='data/work/heights-before-redcliffe.bin'
    if not os.path.exists(keep): open(keep,'wb').write(open('data/work/heights-before-harbour.bin','rb').read())
    H=(np.fromfile(keep,'<u2').reshape(2049,2049)/100-100).astype(np.float32)
    old=cv2.remap(H,((gx+25600)/25).astype(np.float32),((gz+25600)/25).astype(np.float32),cv2.INTER_CUBIC)
    E=json.load(open('data/raw/redcliffe/osm/redcliffe-osm.json',encoding='utf8'))['elements']
    ways=[(e['id'],world([[p['lon'],p['lat']] for p in e['geometry']]),e.get('tags',{})) for e in E if e['type']=='way' and e.get('geometry')]
    rings=[(e['id'],world([[p['lon'],p['lat']] for p in m['geometry']]),e.get('tags',{}),m.get('role')) for e in E if e['type']=='relation' for m in e.get('members',[]) if m.get('geometry')]
    nodes=[(world([[e['lon'],e['lat']]])[0],e.get('tags',{})) for e in E if e['type']=='node']
    def mask(polys,s=1/C,shape=(NZ,NX)):
        m=np.zeros(shape,np.uint8)
        for g in polys: cv2.fillPoly(m,[np.round((g-[X0,Z0])*s*16).astype(np.int32)],1,shift=4)
        return m
    closed=lambda g:len(g)>3 and np.hypot(*(g[0]-g[-1]))<1
    # Satellite depths hold in the shallows only: from 1.5 m down to 3 m, and from 160 to 340 m out, the bay's own survey takes over. Under the jetty and round the breakwater they have a hole, which is closed from its sides.
    out=cv2.distanceTransform((~have).astype(np.uint8),cv2.DIST_L2,5)*C; ease=lambda t:np.clip(t,0,1)**2*(3-2*np.clip(t,0,1)); seen=np.minimum(cv2.medianBlur(near,5),-.35)
    hole=(cv2.distanceTransform(1-mask([g for i,g,t in ways if t.get('man_made') in('pier','breakwater') and closed(g)]),cv2.DIST_L2,5)*C<42)&~have; keepit=(~hole).astype(np.float32); fill=np.zeros_like(seen); done=np.zeros_like(seen)
    for sg in(2,5,12,30): n_=cv2.GaussianBlur(keepit,(0,0),sg); f_=cv2.GaussianBlur(seen*keepit,(0,0),sg)/np.maximum(n_,1e-6); u_=np.where((done==0)&(n_>.05),1.,0.); fill+=f_*u_; done=np.maximum(done,u_)
    seen=np.where(hole&(done>0),fill,seen); deep=cv2.GaussianBlur(seen,(0,0),4); w=np.maximum(ease((out-160)/180),ease((-1.5-deep)/1.5)); far=np.minimum(old,np.minimum(-.35,-.35-(out-20)*.008)); sea=cv2.GaussianBlur((seen*(1-w)+far*w).astype(np.float32),(0,0),2.2)
    edge=cv2.GaussianBlur(np.where(have,land,sea).astype(np.float32),(0,0),1.6); k=np.exp(-out/7); G=np.where(have,land,sea*(1-k)+np.minimum(edge,.1)*k).astype(np.float32)
    water=mask([g for _,g,t in ways if t.get('natural')=='water' and closed(g)]+[g for _,g,t,r in rings if t.get('natural')=='water' and r=='outer'])
    # The laser stops at the water, so the flat top of a canal is given a bed. 2.6 m is estimated.
    flat=(np.abs(G-cv2.blur(G,(5,5)))<.05)&(G<.35)&have; canal=cv2.morphologyEx(cv2.morphologyEx(flat.astype(np.uint8),cv2.MORPH_OPEN,np.ones((3,3))),cv2.MORPH_CLOSE,np.ones((5,5))); cn,cl,cs,_=cv2.connectedComponentsWithStats(canal); n_=np.bincount(cl.ravel()); m_=np.bincount(cl.ravel(),G.ravel())/n_; v_=np.bincount(cl.ravel(),G.ravel().astype(float)**2)/n_-m_**2; canal=np.isin(cl,np.nonzero((n_>300)&(v_<.075**2))[0]).astype(np.uint8)*(cl>0).astype(np.uint8); bank=cv2.distanceTransform(canal,cv2.DIST_L2,5)*C; G=np.where(canal>0,np.minimum(G,-.3-np.minimum(bank*.28,np.where(gx<-16200,.9,2.3))),G)
    # Low ground that the sea cannot reach stays dry: the tide here is one level everywhere.
    n,lab=cv2.connectedComponents((G<1.45).astype(np.uint8),connectivity=4); big=np.unique(np.concatenate([lab[0],lab[-1],lab[:,-1],lab[:,0]])); reach=np.isin(lab,big[big>0]); G=np.where(~reach,np.maximum(G,1.5),G)
    rim=np.minimum.reduce([gx-X0,X1-gx,gz-Z0,Z1-gz]); wr=np.clip(rim/200,0,1); wr=wr*wr*(3-2*wr)
    soft=cv2.blur(G,(9,9)); K=H.copy()
    for j in range(math.ceil((Z0+25600)/25),math.floor((Z1+25600)/25)+1):
        b=int(round((j*25-25600-Z0)/C)); i=np.arange(math.ceil((X0+25600)/25),math.floor((X1+25600)/25)+1); a=np.round((i*25-25600-X0)/C).astype(int); K[j,i]=H[j,i]+(soft[b,a]-H[j,i])*wr[b,a]
    np.round((K+100)*100).astype('<u2').tofile('data/work/heights-before-harbour.bin')
    base=cv2.remap(K,((gx+25600)/25).astype(np.float32),((gz+25600)/25).astype(np.float32),cv2.INTER_CUBIC); G=(base+(G-base)*wr).astype(np.float32); np.save('data/work/redcliffe-grid.npy',G)
    at=lambda x,z:G[np.clip(np.round((np.asarray(z)-Z0)/C).astype(int),0,NZ-1),np.clip(np.round((np.asarray(x)-X0)/C).astype(int),0,NX-1)]
    inbox=lambda c,m=0:X0+m<c[0]<X1-m and Z0+m<c[1]<Z1-m
    harbour=lambda c:-13860<c[0]<-12980 and -1300<c[1]<-520        # build_harbour.py makes what stands there
    # ---- Buildings
    fast='data/work/redcliffe-outlines.json'
    if not os.path.exists(fast):
        MS=[]
        for l in gzip.open('data/raw/redcliffe/houses/part-00063.csv.gz','rt',encoding='utf8'):
            i=l.find('[[['); q=l[i+3:l.index(']',i)].split(',') if i>0 else [0,0]
            if 153.05<float(q[0])<153.126 and -27.28<float(q[1])<-27.17: d=json.loads(l); MS.append([d['geometry']['coordinates'][0],d['properties'].get('height',-1)])
        json.dump(MS,open(fast,'w'))
    MS=[(world(g),h) for g,h in json.load(open(fast))]
    osm=[(i,g,t) for i,g,t in ways if t.get('building') and closed(g)]+[(i,g,t) for i,g,t,r in rings if t.get('building') and r=='outer' and closed(g)]
    S=1.0; taken=np.zeros((int((Z1-Z0)*S)+1,int((X1-X0)*S)+1),np.uint8); tall=np.zeros(taken.shape,np.float32); toS=lambda g:np.round((g-[X0,Z0])*S*16).astype(np.int32)
    for g,h in MS: cv2.fillPoly(tall,[toS(g)],float(max(h,0)),shift=4)
    def under(M,g,f):
        a=(g-[X0,Z0])*S; lo_=np.maximum(np.floor(a.min(0)).astype(int),0); hi=np.ceil(a.max(0)).astype(int)+1; sub=M[lo_[1]:hi[1],lo_[0]:hi[0]]
        if not sub.size: return 0
        m=np.zeros(sub.shape,np.uint8); cv2.fillPoly(m,[np.round((a-lo_)*16).astype(np.int32)],1,shift=4); v=sub[m>0]; return f(v) if v.size else 0
    FLOORS=dict(apartments=3,hotel=4,hospital=4,commercial=2,retail=1,office=2,school=2,dormitory=2,church=2,hangar=2); all_=[]
    for i,g,t in osm:
        c=g.mean(0)
        if not inbox(c,30) or harbour(c): continue
        k=t['building']; ms=under(tall,g,lambda v:float(np.percentile(v,80))); h=float(t['height']) if t.get('height','').replace('.','').isdigit() else int(t['building:levels'])*3.1+1 if t.get('building:levels','').isdigit() else ms if ms>2 else FLOORS.get(k,0)*3.1+.8 if k in FLOORS else 0
        cv2.fillPoly(taken,[toS(g)],1,shift=4); all_.append((g,h,k,'building:levels' in t or 'height' in t))
    no=len(all_)
    for g,h in MS:
        if inbox(g.mean(0),30) and not harbour(g.mean(0)) and under(taken,g,lambda v:float(v.mean()))<.25: all_.append((g,h,'yes',False))
    boxes=[]; blocks=[]; ROOF=0
    def rects(g):
        """An outline as one to four turned rectangles that overlap, so that each can have a roof of its own."""
        (cx,cz),(l,w_),a=cv2.minAreaRect(g.astype(np.float32)); area=abs(cv2.contourArea(g.astype(np.float32)))
        if area/max(l*w_,1e-6)>.84: return [(cx,cz,l,w_,math.radians(a))],1.
        r=math.radians(a); c,s=math.cos(r),math.sin(r); q=np.stack([(g[:,0]-cx)*c+(g[:,1]-cz)*s,-(g[:,0]-cx)*s+(g[:,1]-cz)*c],1); lo_=q.min(0)-.5; m=np.zeros((int(np.ptp(q[:,1])+2),int(np.ptp(q[:,0])+2)),np.uint8); cv2.fillPoly(m,[np.round((q-lo_-.5)*16).astype(np.int32)],1,shift=4); full=m.copy(); left=m.copy(); out_=[]; tot=m.sum()
        for _ in range(4):
            best=0; b=None; H_=np.zeros(m.shape[1]+1,int)
            for y in range(m.shape[0]):         # the largest rectangle in the outline, counting only ground not yet covered
                H_[:-1]=np.where(full[y],H_[:-1]+1,0); st=[]
                for x in range(m.shape[1]+1):
                    s0=x
                    while st and st[-1][1]>=H_[x]:
                        s0,hh=st.pop(); ar=(x-s0)*hh
                        if ar>best and min(x-s0,hh)>=3:
                            new=int(left[y-hh+1:y+1,s0:x].sum()) if out_ else ar
                            if new>best: best=new; b=(s0,y-hh+1,x,y+1)
                    st.append((s0,H_[x]))
            if b is None or best<max(9,tot*.07): break
            left[b[1]:b[3],b[0]:b[2]]=0; u=((b[0]+b[2])/2+lo_[0],(b[1]+b[3])/2+lo_[1]); out_.append((cx+u[0]*c-u[1]*s,cz+u[0]*s+u[1]*c,b[2]-b[0],b[3]-b[1],r))
        return out_,1-left.sum()/max(tot,1)
    OPEN={'roof','carport'}; seedof=lambda c:int((c[0]*7.13+c[1]*3.77)*10)&255
    for g,h,k,sure in all_:
        f=g[:-1] if closed(g) else g; area=abs(cv2.contourArea(f.astype(np.float32))); c=f.mean(0)
        if area<9: continue
        y=at(f[:,0],f[:,1]); g0,g1=float(y.min()),float(y.max())
        if g1<.4: continue
        if h<=2: h=2.9 if area<45 or k in('shed','garage','carport') else 4.8
        large=k in('apartments','hotel','hospital','retail','commercial','office','school','hangar','dormitory','grandstand','industrial','warehouse','supermarket') or area>430 or h>8.6 or k=='water_tower'
        if large:
            s=np.round(cv2.approxPolyDP(f.astype(np.float32),.35,True)[:,0].astype(float),1)
            if len(s)<3: continue
            kind='roof' if k in OPEN else 'flats' if k in('apartments','hotel','dormitory') or h>8.6 and area<1500 and k not in('hospital','school','office') else 'tank' if k=='water_tower' else 'shed' if h<7.5 and area>900 or k in('hangar','industrial','warehouse') else 'shop'
            blocks.append(dict(p=s.tolist(),h=round(max(h,3.4),1),g=round(g0,1),t=round(g1,1),k=kind,s=seedof(c),e=0 if sure else 1)); continue
        parts,_=rects(f); parts=parts or [(*cv2.minAreaRect(f.astype(np.float32))[0],*cv2.minAreaRect(f.astype(np.float32))[1],math.radians(cv2.minAreaRect(f.astype(np.float32))[2]))]
        wall=2.4 if area<45 else 2.9 if h<5.4 else 5.7; ms=max(parts,key=lambda r:r[2]*r[3])
        for x,z,l,w_,a in parts:
            if l<w_: l,w_,a=w_,l,a+math.pi/2
            boxes.append((x,z,l,w_,a%(2*math.pi),g0,wall+(g1-g0),seedof(c),1 if k in OPEN else 2 if area<45 else 0))
    # The hospital chimney, mapped at 76 m, and the water tower are landmarks from the bay.
    print('from OSM',no,'with Microsoft',len(all_),'house parts',len(boxes),'larger',len(blocks))
    # ---- Lamps: as mapped, and at an estimated 45 m along streets where the map has none.
    L=[(p,{'high_pressure_sodium':1,'led':2,'fluorescent':2,'mercury':2}.get(t.get('lamp_type'),0)) for p,t in nodes if t.get('highway')=='street_lamp' and inbox((p[0],min(p[1],Z1-31)),30)]; P=np.array([p for p,_ in L]); made=[]
    RW=dict(trunk=13,primary=12,secondary=10.5,tertiary=9.5,residential=7.5,unclassified=7.5,living_street=6,service=4.5,trunk_link=6,primary_link=6,secondary_link=6,tertiary_link=6,pedestrian=5)
    def along(g,step,first=0):
        s=np.concatenate([[0],np.cumsum(np.hypot(*np.diff(g,axis=0).T))]); q=np.arange(first,s[-1],step); i=np.clip(np.searchsorted(s,q,'right')-1,0,len(g)-2); d=(g[i+1]-g[i])/np.maximum(s[i+1]-s[i],1e-6)[:,None]; return g[i]+d*(q-s[i])[:,None],d
    from collections import defaultdict
    cell=defaultdict(list)
    for p in P: cell[int(p[0]//50),int(p[1]//50)].append(p)
    close=lambda q,r:any(np.hypot(*(o-q))<r for a in(-1,0,1) for b in(-1,0,1) for o in cell[int(q[0]//50)+a,int(q[1]//50)+b])
    for i,g,t in ways:
        if t.get('highway') in('residential','secondary','tertiary','trunk','unclassified') and not t.get('bridge'):
            q,d=along(g,9,20)
            for a,b in zip(q,d):
                e=a+np.array([-b[1],b[0]])*(RW[t['highway']]/2+1.2)
                if inbox(e,30) and not harbour(e) and not close(a,43): cell[int(a[0]//50),int(a[1]//50)].append(a); made.append(e)
    lamps=[(p[0],p[1],k) for p,k in L if not harbour(p)]+[(p[0],p[1],8) for p in made]
    # ---- What the ground looks like from above, 1.5 m to a dot. Colours are reflectances.
    Q=1/1.5; W_,H_=int((X1-X0)*Q),int((Z1-Z0)*Q); toP=lambda g:np.round((np.asarray(g)-[X0,Z0])*Q*16).astype(np.int32); big_=lambda a,i=cv2.INTER_LINEAR:cv2.resize(a.astype(np.float32),(W_,H_),interpolation=i)
    sat=cv2.imread('public/data/colour.jpg')[...,::-1].astype(np.float32)/255*.3; u,v=np.meshgrid(((np.arange(W_)+.5)/Q+X0+25600)/51200*4096-.5,((np.arange(H_)+.5)/Q+Z0+25600)/51200*4096-.5); im=cv2.remap(sat,u.astype(np.float32),v.astype(np.float32),cv2.INTER_CUBIC).clip(.012,.4)
    GRASS,LAWN,TAR,CONC,SAND,RED,ROCK,PATH,COURT=[np.array(c,np.float32) for c in((.082,.10,.038),(.10,.115,.05),(.082,.082,.085),(.33,.32,.30),(.50,.43,.32),(.235,.085,.042),(.10,.085,.07),(.30,.285,.26),(.05,.10,.12))]
    def area(g,c): cv2.fillPoly(im,[toP(g)],[float(q) for q in c],cv2.LINE_AA,shift=4)
    def line(g,c,w): cv2.polylines(im,[toP(g)],False,[float(q) for q in c],max(int(round(w*Q)),1),cv2.LINE_AA,shift=4)
    town=np.zeros((H_,W_),np.uint8)
    for g,*_ in all_: cv2.fillPoly(town,[toP(g)],1,shift=4)
    clutter=lambda s:cv2.resize(rng.standard_normal((H_//s+2,W_//s+2)).astype(np.float32),(W_,H_),interpolation=cv2.INTER_CUBIC)
    yard=np.clip(1-cv2.distanceTransform(1-town,cv2.DIST_L2,5)/Q/38,0,1); yard=np.minimum(yard*2.2,1)[...,None]; mixy=np.clip(clutter(6)*.55+.35,0,1)[...,None]; im=im*(1-yard)+yard*(LAWN*mixy+(LAWN*.55+np.array([.12,.105,.085],np.float32)*.6)*(1-mixy))
    hg=big_(G); slope=np.hypot(big_(cv2.Sobel(G,cv2.CV_32F,1,0,ksize=3)/8/C),big_(cv2.Sobel(G,cv2.CV_32F,0,1,ksize=3)/8/C)); wet=(G<.3).astype(np.uint8); wn,wl,ws,_=cv2.connectedComponentsWithStats(wet); openw=np.isin(wl,np.nonzero(ws[:,4]>200000)[0][1:]) if wn>1 else wet>0; openw=cv2.morphologyEx((openw&(cv2.dilate(canal,np.ones((9,9)))==0)).astype(np.uint8),cv2.MORPH_OPEN,np.ones((9,9)))>0; shore=big_(cv2.distanceTransform((~openw).astype(np.uint8),cv2.DIST_L2,5)*C)
    for i,g,t in ways:
        if not closed(g): continue
        if t.get('leisure') in('park','garden','common','dog_park','nature_reserve') or t.get('landuse') in('grass','recreation_ground','village_green'): area(g,GRASS)
    for i,g,t in ways:
        if closed(g) and t.get('leisure') in('pitch','golf_course'): area(g,COURT if t.get('surface') in('concrete','acrylic','tartan') or t.get('sport') in('tennis','basketball','netball') else GRASS*1.12)
    ramp=lambda x,a,b:np.clip((x-a)/(b-a),0,1)
    beach=(1-ramp(slope,.16,.26))*(1-ramp(hg,1.9,2.5))*(1-ramp(shore,45,65))*(gx[0,0]<0); beach=beach*big_(cv2.blur((~(canal>0)).astype(np.float32),(3,3))); im=im*(1-beach[...,None])+SAND*(1+.05*clutter(3))[...,None]*beach[...,None]
    cliff=ramp(slope,.42,.7)*ramp(hg,1.6,2.8)*(1-ramp(shore,110,150))*(1-ramp(hg,17,19)); bush=np.clip(clutter(4)*.7+.38,0,1); face=RED*(1+.18*clutter(2))[...,None]; im=im*(1-cliff[...,None])+(face*(1-bush[...,None])+np.array([.045,.06,.022],np.float32)*bush[...,None])*cliff[...,None]
    stone=ramp(slope,.2,.34)*(1-ramp(hg,2.4,3.1))*(1-ramp(shore,16,26)); im=im*(1-stone[...,None])+ROCK*(1+.35*clutter(1))[...,None]*stone[...,None]
    for i,g,t in ways:
        if closed(g) and t.get('amenity')=='parking' and t.get('parking') not in('underground','multi-storey'): area(g,TAR*1.2)
        if closed(g) and t.get('man_made')=='beach': area(g,SAND)
        if closed(g) and t.get('leisure')=='swimming_pool': area(g,(.06,.22,.28))
    order=['service','living_street','residential','unclassified','tertiary_link','secondary_link','primary_link','trunk_link','tertiary','secondary','primary','trunk']
    roads=sorted([(g,t) for i,g,t in ways if t.get('highway') in order and not t.get('bridge') and not t.get('tunnel')],key=lambda r:order.index(r[1]['highway']))
    wide=lambda t:(int(t['lanes'])*3.3+1.2 if t.get('lanes','').isdigit() and t['highway']!='residential' else RW[t['highway']])
    for g,t in roads:
        if t['highway']!='service': line(g,CONC*.8,wide(t)+1.6)
    for i,g,t in ways:
        if t.get('highway') in('footway','cycleway','path','steps') and t.get('man_made')!='pier' and not t.get('bridge'): line(g,PATH,2.2 if t['highway']=='cycleway' else 1.6)
    for g,t in roads: line(g,TAR*(1.1 if t['highway']=='service' else 1),wide(t))
    for g,t in roads:
        if t['highway'] in('secondary','tertiary','primary','trunk'):
            q,d=along(g,9)
            for a,b in zip(q,d): line([a,a+b*3],(.3,.3,.29),.4)
    pond=big_(((water>0)&(G>.6)&~have|(water>0)&(canal==0)&(G>=.3)).astype(np.float32)); im=im*(1-pond[...,None])+np.array([.022,.032,.028],np.float32)*pond[...,None]
    im*=np.clip(1+.09*clutter(30)+.06*clutter(7)+.04*clutter(2),.65,1.4)[...,None]
    srgb=np.where(im<.0031308,im*12.92,1.055*np.maximum(im,1e-6)**(1/2.4)-.055); pic=np.clip(srgb[...,::-1]*255,0,255).astype(np.uint8); cv2.imwrite('public/data/redcliffe-ground.jpg',pic,[cv2.IMWRITE_JPEG_QUALITY,80])
    # ---- Where nothing may grow, 3 m cells: buildings, streets, sand, cliffs, jetties. Mapped single trees; those within 170 m of the open shore are drawn as Norfolk pines (estimated from the user's photos).
    full=np.zeros((H_,W_),np.uint8); full[(cv2.dilate(town,np.ones((3,3)))>0)|(beach>.4)|(stone>.4)|(cliff>.75)]=1
    for g,t in roads: cv2.polylines(full,[toP(g)],False,1,int(round((wide(t)+2)*Q)),shift=4)
    bar=cv2.resize(full,(NX,NZ),interpolation=cv2.INTER_NEAREST); trees=[]; pines=[]
    SH=cv2.distanceTransform((~openw).astype(np.uint8),cv2.DIST_L2,5)*C; how=lambda p:SH[int((p[1]-Z0)/C),int((p[0]-X0)/C)]
    for p,t in nodes:
        if t.get('natural')=='tree' and inbox(p,40) and not harbour(p) and at(*p)>1.2: (pines if how(p)<170 else trees).append(p)
    print('mapped trees: near the shore',len(pines),'inland',len(trees))
    # The front: a row of pines behind the beach in the foreshore parks, about 17 m apart. Their places are invented, but for the mapped ones.
    front=mask([g for i,g,t in ways if closed(g) and t.get('leisure') in('park','garden')]); ring=((SH>22)&(SH<70)&(front>0)&(bar==0)&(G>2)&(gx>-16300)).astype(np.uint8); cand=np.argwhere(ring); rng.shuffle(cand); spot=defaultdict(list)
    for p in pines: spot[int(p[0]//17),int(p[1]//17)].append(p)
    rowof=lambda p:any(np.hypot(*(o-p))<17 for a in(-1,0,1) for b in(-1,0,1) for o in spot[int(p[0]//17)+a,int(p[1]//17)+b]); grown=0
    for j,i in cand:
        p=np.array([i*C+X0,j*C+Z0])
        if abs(SH[j,i]-34)>8+4*math.sin(p[1]/90) or harbour(p) or rowof(p) or math.sin(p[1]/140+p[0]/230)<-.45: continue
        spot[int(p[0]//17),int(p[1]//17)].append(p); pines.append(p); grown+=1
    print('pines placed',grown)
    # ---- Rock along sea walls, groynes and the breakwater, and the reef flats that dry.
    sl=np.hypot(cv2.Sobel(G,cv2.CV_32F,1,0,ksize=3)/8/C,cv2.Sobel(G,cv2.CV_32F,0,1,ksize=3)/8/C); steep=(sl>.24)&(G>-.7)&(G<2.6)&(SH<24)&(canal==0); rocks=[]
    # Rock walls are rock all over: the breakwater and groynes whole, and sea walls up to their crest. A stone every 1.25 m, each larger than its place, so that no ground shows between them.
    whole=mask([g for i,g,t in ways if t.get('man_made') in('breakwater','groyne') and closed(g)])>0; thin=np.zeros((NZ,NX),np.uint8)
    for i,g,t in ways:
        if t.get('man_made') in('breakwater','groyne') and not closed(g): cv2.polylines(thin,[np.round((g-[X0,Z0])/C*16).astype(np.int32)],False,1,3,shift=4)
    near_=cv2.dilate(((sl>.3)&(G>.4)&(G<2.2)&(SH<16)&(canal==0)).astype(np.uint8),np.ones((3,3)))>0; wall=whole|(thin>0)&(G>-1.8)|steep&(sl>.3)|near_&(sl>.16)&(G>-.7)&(G<4)&(SH<26)&(canal==0); print('wall cells',int(wall.sum()))
    for j,i in zip(*np.nonzero(wall)):
        c=np.array([i*C+X0,j*C+Z0])
        if not inbox(c,60) or harbour(c): continue
        for a in(-1.2,0,1.2):
            for b in(-.75,.75):
                q=c+[a+rng.uniform(-.45,.45),b+rng.uniform(-.55,.55)]; big=rng.random()**2; rocks.append((*q,float(at(*q))-.1+rng.uniform(-.12,.22),.72+big*(.65 if whole[j,i] else .45)))
    jj,ii=np.nonzero(steep&~wall)
    reef=mask([g for i,g,t in ways if t.get('natural')=='reef'])>0; rj,ri=np.nonzero(have&(G<.5)&(G>-1.4)&(sl>.05)&(SH<1)&(gx>-16500)|reef&(G>-2.2)&(G<.4))
    for j,i,few in [(a,b,3) for a,b in zip(jj,ii)]+[(a,b,1) for a,b in zip(rj,ri)]:
        p=np.array([i*C+X0,j*C+Z0]); 
        if not inbox(p,60) or harbour(p): continue
        for _ in range(few):
            if few==1 and rng.random()>.3: continue
            q=p+rng.uniform(-1.5,1.5,2); r=rng.uniform(.45,1.0) if few==3 else rng.uniform(.3,.8); rocks.append((*q,float(at(*q)),r))
    print('rocks',len(rocks))
    # ---- Jetties, pontoons in the canals, and bridges
    piers=[]
    for i,g,t in ways:
        if t.get('man_made')=='pier' and not harbour(g.mean(0)) and inbox(g.mean(0),20):
            a=t.get('area')=='yes' or closed(g); piers.append(dict(l=np.round(g[:-1] if closed(g) else g,1).tolist(),a=int(a),f=int(t.get('floating')=='yes' or 'floating' not in t and at(*g.mean(0))<0 and canal[int((g.mean(0)[1]-Z0)/C),int((g.mean(0)[0]-X0)/C)]>0),w=1.8,n=t.get('name','')))
    # Redcliffe jetty is on the map as its paths, fences and shelter, not as a jetty: deck, hub, round shelter and the two arms are put together from those. Widths are read off the fences.
    ring=lambda x,z,r,n,a0=0:[[round(x+r*math.cos(a0+k*2*math.pi/n),1),round(z+r*math.sin(a0+k*2*math.pi/n),1)] for k in range(n)]
    JET=[([[-12608,2721.5],[-12510,2707.3],[-12488,2704.2],[-12423,2695.2],[-12401,2692.5]],5.5),([[-12397,2696],[-12378,2707],[-12358,2721.5]],4.5),([[-12396,2688],[-12382,2670],[-12369,2652.5]],4.5)]
    for l,w_ in JET: piers.append(dict(l=l,a=0,f=0,w=w_,n='Redcliffe Jetty'))
    for l in(ring(-12498.1,2704.6,11.5,8,.39),[[-12422.5,2693.3],[-12410,2678.9],[-12396.6,2677.4],[-12385.9,2686.1],[-12385.9,2695.4],[-12393.1,2705],[-12406.5,2706.7],[-12421.9,2697.4]]): piers.append(dict(l=l,a=1,f=0,w=0,n='Redcliffe Jetty'))
    bridges=[dict(l=np.round(g,1).tolist(),w=round(float(t.get('width') or (wide(t)+1.5 if t['highway'] in RW else 3)),1),b=int('Highway' in t.get('name','') or t.get('name')=='Moreton Bay Cycleway' and len(g)==4),n=t.get('name','')) for i,g,t in ways if t.get('bridge') and t.get('highway') and np.hypot(*np.diff(g,axis=0).T).sum()>60 and g[:,0].min()>-18000 and at(*g.mean(0))<1.4]
    towers=[dict(x=round(float(g[:,0].mean()),1),z=round(float(g[:,1].mean()),1),h=float(t['height']),r=round(float(np.hypot(*(g-g.mean(0)).T).mean()),1),k='chimney' if t.get('man_made')=='chimney' else 'water') for i,g,t in ways if t.get('height') and t.get('man_made') in('chimney','tower')]
    blocks=[b for b in blocks if b['k']!='tank']
    json.dump(dict(credit='Redcliffe: OpenStreetMap contributors, ODbL; Microsoft building footprints, CDLA Permissive 2.0; heights (c) State of Queensland, CC BY-NC',box=[X0,Z0,X1,Z1,NX,NZ],piers=piers,bridges=bridges,towers=towers,blocks=blocks),open('public/data/redcliffe.json','w'),separators=(',',':'))
    u16=lambda a,o,s:np.clip(np.round((np.asarray(a,float)-o)*s),0,65535).astype('<u2')
    B=np.array(boxes); hb=np.stack([u16(B[:,0],X0,10),u16(B[:,1],Z0,6.5),u16(B[:,2],0,100),u16(B[:,3],0,100),u16(B[:,4],0,10000),u16(B[:,5],-100,100),u16(B[:,6],0,100),(B[:,7]+256*B[:,8]).astype('<u2')],1)
    lp=np.array(lamps); lb=np.stack([u16(lp[:,0],X0-1000,8),u16(lp[:,1],Z0,5),lp[:,2].astype('<u2')],1); tr=np.array([(p[0],p[1],0) for p in trees]+[(p[0],p[1],1) for p in pines]); tb=np.stack([u16(tr[:,0],X0,10),u16(tr[:,1],Z0,6.5),tr[:,2].astype('<u2')],1); rk=np.array(rocks); rb=np.stack([u16(rk[:,0],X0,10),u16(rk[:,1],Z0,6.5),u16(rk[:,2],-100,100),u16(rk[:,3],0,1000)],1)
    np.savez('data/work/redcliffe-things.npz',hb=hb,lb=lb,tb=tb,rb=rb,bar=bar)
    pack(G); print('lamps',len(L),'mapped',len(made),'estimated; piers',len(piers),'bridges',len(bridges),'towers',towers); print({f:round(os.path.getsize('public/data/'+f)/1e6,2) for f in('redcliffe.dat','redcliffe.json','redcliffe-ground.jpg')})
    if len(sys.argv)>1: cv2.imwrite(sys.argv[1]+'/g1.jpg',cv2.resize(pic,None,fx=.25,fy=.25,interpolation=cv2.INTER_AREA)); a,b=int((-12900-X0)*Q),int((2350-Z0)*Q); cv2.imwrite(sys.argv[1]+'/g2.jpg',pic[b:b+800,a:a+640].repeat(2,0).repeat(2,1))
