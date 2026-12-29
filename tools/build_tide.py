"""Tide as a sum of sun and moon parts, fitted to the official Brisbane Bar predictions. Writes src/sim/tideparts.json.
Test: fitted to 2025 only, then compared with the official 2026 prediction and with the levels recorded in 2025. The shipped fit uses both years."""
import numpy as np, json, re
P=dict(SA=.0410686,SSA=.0821373,MM=.5443747,MSF=1.0158958,MF=1.0980331,Q12=12.8542862,Q1=13.3986609,RHO1=13.4715145,O1=13.9430356,M1=14.4966939,PI1=14.9178647,P1=14.9589314,S1=15.,K1=15.0410686,PSI1=15.0821353,PHI1=15.1232059,J1=15.5854433,OO1=16.1391017,N22=27.8953548,MU2=27.9682084,N2=28.4397295,NU2=28.5125831,M2=28.9841042,LDA2=29.4556253,L2=29.5284789,T2=29.9589333,S2=30.,R2=30.0410667,K2=30.0821373,SM22=31.0158958,MO3=42.9271398,M3=43.4761563,MK3=44.0251729,SK3=45.0410686,MN4=57.4238337,M4=57.9682084,SN4=58.4397295,MS4=58.9841042,MK4=59.0662415,S4=60.,MN6=86.4079380,M6=86.9523127,MS6=87.9682084,SM6=88.9841042,M8=115.9364166)
# Which slow 18.6-year change each part follows (powers of M2, O1, K1, K2, plus the long ones).
G={'M2':(1,0,0,0),'O1':(0,1,0,0),'K1':(0,0,1,0),'K2':(0,0,0,1)}
NODE={k:(1,0,0,0) for k in('N22','MU2','N2','NU2','M2','LDA2','L2','MS4','SN4','SM6')}|{k:(0,1,0,0) for k in('Q12','Q1','RHO1','O1')}|{'K1':(0,0,1,0),'K2':(0,0,0,1),'SK3':(0,0,1,0),'J1':(0,0,1,0),'MO3':(1,1,0,0),'MK3':(1,0,1,0),'M3':(1.5,0,0,0),'MN4':(2,0,0,0),'M4':(2,0,0,0),'MK4':(1,0,0,1),'MS6':(2,0,0,0),'MN6':(3,0,0,0),'M6':(3,0,0,0),'M8':(4,0,0,0)}
def nodal(t):                                                  # t: hours since 1 January 2026, Queensland time
    N=np.radians(125.04452-1934.136261*((t-10)/24+9496.5)/36525); c,s=np.cos(N),np.sin(N); r=np.radians
    return np.array([1-.037*c,1.009+.187*c,1.006+.115*c,1.024+.286*c]),np.array([r(-2.1)*s,r(10.8)*s,r(-8.9)*s,r(-17.7)*s])
names=list(P); W=np.radians([P[k] for k in names]); E=np.array([NODE.get(k,(0,0,0,0)) for k in names])
def basis(t):
    f,u=nodal(t); F=np.exp(E@np.log(f)); V=E@u; a=W[:,None]*t+V; return np.vstack([np.ones_like(t),F*np.cos(a),F*np.sin(a)]).T
def read(y,k):
    T,H=[],[]
    for l in open(f'data/raw/tide/brisbane-bar-{k}-{y}.csv',encoding='latin1'):
        m=re.match(r'\s*(\d+)/(\d+)/(\d{4})\s*,?\s*(\d+):(\d\d)\s*,\s*\d+\s*,\s*(-?[\d.]+)',l)
        if m: d,mo,yy,h,mi=map(int,m.groups()[:5]); T.append((np.datetime64(f'{yy}-{mo:02}-{d:02}T{h:02}:{mi:02}')-np.datetime64('2026-01-01T00:00'))/np.timedelta64(1,'m')/60); H.append(float(m[6]))
    return np.array(T),np.array(H)
def fit(t,h): return np.linalg.lstsq(basis(t),h,rcond=None)[0]
def turns(t,h):                                                 # high and low waters: time and height
    i=np.nonzero((h[1:-1]>h[:-2])&(h[1:-1]>=h[2:])|(h[1:-1]<h[:-2])&(h[1:-1]<=h[2:]))[0]+1; a,b,c=h[i-1],h[i],h[i+1]; d=.5*(a-c)/(a-2*b+c); return t[i]+d*(t[1]-t[0]),b-.25*(a-c)*d,b>(a+c)/2
def score(n,t,h,p):
    e=p-h; ta,ha,ka=turns(t,h); tb,hb,kb=turns(t,p); j=np.abs(tb[None]-ta[:,None]).argmin(1); dt=(tb[j]-ta)*60; ok=(ka==kb[j])&(np.abs(dt)<90)
    print(f'{n}: rms {e.std()*100:.1f} cm, bias {e.mean()*100:.1f} cm, worst {np.abs(e).max()*100:.0f} cm; turns: time rms {dt[ok].std():.1f} min, height rms {(hb[j]-ha)[ok].std()*100:.1f} cm, matched {ok.mean():.3f}')
t5,h5=read(2025,'predicted'); t6,h6=read(2026,'predicted'); r5,m5=read(2025,'recorded'); print(len(t5),len(t6),len(r5))
x=fit(t5[::3],h5[::3]); score('2026 official prediction, from a fit to 2025 only',t6,h6,basis(t6)@x)
x=fit(np.r_[t5[::3],t6[::3]],np.r_[h5[::3],h6[::3]]); score('2025 official prediction',t5,h5,basis(t5)@x); o=np.argsort(r5); r5,m5=r5[o],m5[o]; q=np.arange(r5[0],r5[-1],1/6); m5=np.interp(q,r5,np.convolve(np.pad(m5,3,'edge'),np.ones(7)/7,'valid')); r5=q      # half-hour smoothing: the gauge shakes
score('2025 recorded level (has weather in it)',r5,m5,basis(r5)@x)
g=np.interp(r5,t5,h5); score('  the official prediction against the same record',r5,m5,g)
n=len(names); amp=np.hypot(x[1:n+1],x[n+1:]); ph=np.arctan2(x[n+1:],x[1:n+1])
json.dump(dict(mean=round(float(x[0]),4),parts=[[k,round(float(np.degrees(w)),7),round(float(a),4),round(float(p),4),*map(float,e)] for k,w,a,p,e in zip(names,W,amp,ph,E) if a>.0015]),open('src/sim/tideparts.json','w'))
print('mean',x[0].round(3),[(k,round(float(a),3)) for k,a in sorted(zip(names,amp),key=lambda q:-q[1])[:10]])
