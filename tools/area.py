"""The project area and map projection (MGA zone 56 on the GRS80 ellipsoid), numpy only."""
import numpy as np
SIZE=51200.0; E0=498400.0; N0=6965600.0            # south-west corner, metres
E1,N1=E0+SIZE,N0+SIZE
OE,ON=E0+SIZE/2,N0+SIZE/2                          # world origin (x east, z south, y up)
_a,_f,_k,_l0=6378137.0,1/298.257222101,0.9996,np.radians(153.0)
_n=_f/(2-_f); _A=_a/(1+_n)*(1+_n**2/4+_n**4/64); _e=np.sqrt(_f*(2-_f))
_al=(_n/2-2*_n**2/3+5*_n**3/16, 13*_n**2/48-3*_n**3/5, 61*_n**3/240)
_be=(_n/2-2*_n**2/3+37*_n**3/96, _n**2/48+_n**3/15, 17*_n**3/480)
_de=(2*_n-2*_n**2/3-2*_n**3, 7*_n**2/3-8*_n**3/5, 56*_n**3/15)
def to_en(lon,lat):
    p,l=np.radians(lat),np.radians(lon)-_l0
    t=np.sinh(np.arctanh(np.sin(p))-_e*np.arctanh(_e*np.sin(p)))
    x,y=np.arctan2(t,np.cos(l)),np.arctanh(np.sin(l)/np.sqrt(1+t*t))
    N=x+sum(a*np.sin(2*j*x)*np.cosh(2*j*y) for j,a in enumerate(_al,1))
    E=y+sum(a*np.cos(2*j*x)*np.sinh(2*j*y) for j,a in enumerate(_al,1))
    return 500000+_k*_A*E, 1e7+_k*_A*N
def to_ll(E,N):
    x=(np.asarray(N,float)-1e7)/(_k*_A); y=(np.asarray(E,float)-500000)/(_k*_A)
    X=x-sum(b*np.sin(2*j*x)*np.cosh(2*j*y) for j,b in enumerate(_be,1))
    Y=y-sum(b*np.cos(2*j*x)*np.sinh(2*j*y) for j,b in enumerate(_be,1))
    c=np.arcsin(np.sin(X)/np.cosh(Y))
    return np.degrees(_l0+np.arctan2(np.sinh(Y),np.cos(X))), np.degrees(c+sum(d*np.sin(2*j*c) for j,d in enumerate(_de,1)))
