"""Reads an uncompressed tiled float TIFF whose empty tiles were left out, as the state's elevation server sends them. Empty tiles and cells without data come back as NaN."""
import struct
import numpy as np
def read(path):
    b=open(path,'rb').read(); assert b[:4]==b'II*\0',b[:4]; o=struct.unpack_from('<I',b,4)[0]; T={}
    for i in range(struct.unpack_from('<H',b,o)[0]):
        tag,kind,n,v=struct.unpack_from('<HHII',b,o+2+i*12); f={3:'H',4:'I'}.get(kind)
        if f: T[tag]=struct.unpack_from(f'<{n}{f}',b,o+10+i*12 if n*struct.calcsize(f)<=4 else v)
    w,h,tw,th=T[256][0],T[257][0],T[322][0],T[323][0]; assert T[259][0]==1 and T[258][0]==32,(T[259],T[258])
    out=np.full((h+th,w+tw),np.nan,np.float32); across=(w+tw-1)//tw
    for k,(at,n) in enumerate(zip(T[324],T[325])):
        if n: j,i=divmod(k,across); out[j*th:j*th+th,i*tw:i*tw+tw]=np.frombuffer(b,'<f4',tw*th,at).reshape(th,tw)
    out[out<-900]=np.nan; return out[:h,:w]
