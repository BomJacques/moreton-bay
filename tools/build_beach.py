"""Gives the bay side of Moreton Island a beach that shoals gently. Runs after build_channel.py.
Close to the island the 25 m survey cells drop from dry sand to 2 or 3 m of water in one step, so she could come within 8 m of the sand before touching (noticed by the user). Fine sand settles to a slope that eases off offshore: depth = 0.1 x distance^(2/3), metres (Dean's rule for beaches, for fine sand, from memory). The shore is held to that for 60 m, then handed back to the survey by 110 m, so the channel beside the wrecks keeps its depth. Estimated, not measured."""
import numpy as np, cv2
n=2049; p='public/data/heights.bin'; h=(np.fromfile(p,'<u2').reshape(n,n)/100-100).astype(np.float32); C0=1300; K=5; part=h[:,C0:]
big=cv2.resize(part,None,fx=K,fy=K,interpolation=cv2.INTER_LINEAR); count,lab,stat,_=cv2.connectedComponentsWithStats((big>0).astype(np.uint8)); land=np.isin(lab,[i for i in range(1,count) if stat[i,4]>40000])       # the island itself, not drying banks
d=cv2.distanceTransform((~land).astype(np.uint8),cv2.DIST_L2,5)*25/K; d=cv2.resize(d,(part.shape[1],n),interpolation=cv2.INTER_AREA)
t=np.clip((d-60)/50,0,1); t=t*t*(3-2*t); least=-0.1*np.maximum(d,0)**(2/3); new=np.where((part<0)&(d<110),np.maximum(part,least*(1-t)+part*t),part); x=np.arange(C0,n)[None,:].repeat(n,0)
west=np.zeros_like(part,bool)                                                                                                      # only the side that faces the bay
for r in range(n):
    c=np.flatnonzero(land[min(r*K+2,big.shape[0]-1),::K]); west[r,:c[0]+2 if len(c) else 0]=True
new=np.where(west,new,part); print('cells raised',int((new>part+.01).sum()),'by at most',float((new-part).max()),'m'); h[:,C0:]=new; np.round((h+100)*100).astype('<u2').tofile(p)
