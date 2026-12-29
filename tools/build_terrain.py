"""Heights on a 25 m grid of corners (2049 x 2049), north row first, uint16: metres = v/100 - 100, above mean sea level."""
import sys, json, os; sys.path.insert(0,'tools')
import numpy as np
from area import *; from seabed import sampler
n=2049; g=np.linspace(0,SIZE,n); X,Y=np.meshgrid(E0+g,N1-g); f=sampler()
Z=np.vstack([f(X[i:i+256],Y[i:i+256]) for i in range(0,n,256)])
q=np.round((Z+100)*100); assert q.min()>=0 and q.max()<65536
os.makedirs('public/data',exist_ok=True); q.astype('<u2').tofile('public/data/heights.bin')
json.dump(dict(size=SIZE,n=n,e0=E0,n0=N0,originE=OE,originN=ON,min=float(Z.min()),max=float(Z.max())),open('public/data/terrain.json','w'))
print('heights',Z.min(),Z.max(),'worst rounding',np.abs(q/100-100-Z).max())
