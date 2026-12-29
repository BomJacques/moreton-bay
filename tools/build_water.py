"""How silty the water is, from satellite red light over water too deep to show its floor. 256 x 256, north row first.
Value v (0-1): silt reflectance = 0.0005 * 100**v. The picture is one clear day, so only its pattern is used:
src/sim/water.ts turns it into amounts of silt that match measured Secchi depths. Shallows and land are filled from the nearest open water: estimated there."""
import numpy as np, cv2
n=1024
c=cv2.imread('public/data/colour.jpg')[...,::-1].astype(np.float32)*.3/255; c=np.stack([cv2.resize(c[...,k],(n,n),interpolation=cv2.INTER_AREA) for k in range(3)],2)
h=np.fromfile('public/data/heights.bin','<u2').reshape(2049,2049)[:2048,:2048].astype(np.float32)/100-100
h=cv2.resize(h,(n,n),interpolation=cv2.INTER_AREA); top=cv2.dilate(h,np.ones((5,5)))
mud=cv2.resize(cv2.imread('public/data/habitat.png')[...,0],(n,n),interpolation=cv2.INTER_AREA)/255
ok=(top<np.where(mud>.5,-5,-11))&(c[...,0]<.06); print('open water used',ok.mean())
FLOOR=.0085                                   # glint and haze left in the picture: the clear ocean side reads .0095, where silt should give about .001
red=np.maximum(c[...,0]-FLOOR,.0005)
num=np.zeros((n,n),np.float32); den=num.copy(); m=ok.astype(np.float32); l=np.log(red)*m
for s in (6,14,35,90):                         # sharpest answer that has data wins
    a,b=cv2.GaussianBlur(l,(0,0),s),cv2.GaussianBlur(m,(0,0),s); w=np.clip(b*3,0,1)*(1-den); num+=np.where(b>1e-6,a/np.maximum(b,1e-6),0)*w; den+=w
v=np.clip((num/np.maximum(den,1e-6)-np.log(.0005))/np.log(100),0,1); v=cv2.resize(v,(256,256),interpolation=cv2.INTER_AREA)
cv2.imwrite('public/data/water.png',np.round(v*255).astype(np.uint8))
rho=lambda x,z:float(.0005*100**v[int((z+25600)/200),int((x+25600)/200)])
for q in((-20000,8600),(-15300,8500),(-13500,11600),(-13000,-3000),(-4000,2000),(2000,-3600),(9000,-5500),(11500,-7300),(20000,-5000)): print(q,'silt reflectance',round(rho(*q),4))
