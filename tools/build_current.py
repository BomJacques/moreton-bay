"""Turns the tidal model's answer into the map the page reads: public/data/current.dat, gzipped int16 (value x 8000), 256 x 256 cells of 200 m, north row first, 8 numbers each.
Height and flow are divided by the model's tide at Brisbane Bar, so any real tide can drive them. Land cells take their height from the nearest water."""
import json,gzip,numpy as np
from scipy.ndimage import distance_transform_edt as near
J=json.load(open('data/work/tide_1.json')); a=np.fromfile('data/work/tide_1.f32','<f4').reshape(J['ny'],J['nx'],8); bed=np.fromfile('data/work/bay200.f32','<f4').reshape(J['ny'],J['nx'])
import sys; sys.path.insert(0,'tools'); from area import to_en,E0,N1
e,n=to_en(np.array([153.167]),np.array([-27.367])); j=int((J['n1']-n[0])/200); i=int((e[0]-J['e0'])/200); B=a[j-1:j+2,i-1:i+2][bed[j-1:j+2,i-1:i+2]<-3].mean(0); bar=B[0]-1j*B[1]; print('Bar',abs(bar))
z=np.stack([(a[...,k]-1j*a[...,k+1])/bar for k in(0,2,4)],2); mean=a[...,6:8]/abs(bar)**2; wet=(bed<-1.2)&(np.abs(z[...,0])>.3)
idx=near(~wet,return_indices=True)[1]; z[...,0]=z[...,0][idx[0],idx[1]]; r0=int(round((J['n1']-N1)/200)); c0=int(round((E0-J['e0'])/200)); print('offset',r0,c0)
o=np.stack([z[...,0].real,z[...,0].imag,z[...,1].real,z[...,1].imag,z[...,2].real,z[...,2].imag,mean[...,0],mean[...,1]],2)[r0:r0+256,c0:c0+256]; print('largest',np.abs(o).max((0,1)).round(2))
b=np.clip(np.round(o*8000),-32000,32000).astype('<i2').tobytes(); open('public/data/current.dat','wb').write(gzip.compress(b,9)); print('MB',len(gzip.compress(b,9))/1e6)
import cv2; s=np.hypot(np.hypot(o[...,2],o[...,3]),np.hypot(o[...,4],o[...,5])); cv2.imwrite('data/work/current.png',cv2.applyColorMap(np.clip(s*160,0,255).astype(np.uint8),cv2.COLORMAP_TURBO).repeat(3,0).repeat(3,1))
