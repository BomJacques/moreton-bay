"""Deepens the channel between the Tangalooma Wrecks and the beach to the user's figure: about 45 ft (13.7 m) at its deepest.
Local knowledge, not a survey. The 30 m survey grid gives 8 to 9 m beside the wrecks, because it smooths out so narrow a channel. Runs after build_terrain.py."""
import numpy as np
n=2049; p='public/data/heights.bin'; h=np.fromfile(p,'<u2').reshape(n,n)/100-100
R0,R1,C0,C1=838,890,1524,1536; W=13.7; ramp=lambda a,b,x:np.clip((x-a)/(b-a),0,1)**2*(3-2*np.clip((x-a)/(b-a),0,1))
rows=np.arange(R0,R1); d=-h[R0:R1,C0:C1]; top=d.max(1); side=ramp(1523.6,1525,np.arange(C0,C1))
if top[10:30].max()<12:                                       # not done yet
    s=np.convolve(np.pad(top,3,'edge'),np.ones(7)/7,'valid'); s=np.maximum(s,top); along=ramp(842,853,rows)*(1-ramp(872,889,rows))
    f=1+along*(np.maximum((W-3)/np.maximum(s-3,1),1)-1); e=np.where(d>3,3+(d-3)*(1+(f[:,None]-1)*side),d); h[R0:R1,C0:C1]=-e
    np.round((h+100)*100).astype('<u2').tofile(p)
d=-h[R0:R1,C0:C1]; print('deepest beside the wrecks (rows 845-862)',d[7:25].max().round(2),'whole reach',d.max().round(2)); print('steepest step in 25 m',np.abs(np.diff(d[:,:6],axis=1)).max().round(1))
