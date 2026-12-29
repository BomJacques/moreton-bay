"""List a remote zip, or fetch one member, using HTTP range requests.
  python remote_zip.py URL            list
  python remote_zip.py URL MEMBER OUT fetch raw member bytes (parallel ranges) and unpack"""
import sys, io, zipfile, urllib.request, zlib, struct, concurrent.futures as cf, os
UA={'User-Agent':'python-urllib'}
def rng(u,a,b):
    for t in range(4):
        try:
            r=urllib.request.urlopen(urllib.request.Request(u,headers={**UA,'Range':f'bytes={a}-{b}'}),timeout=60)
            if r.status!=206: raise SystemExit(f'server ignored range request ({r.status})')
            d=r.read()
            if len(d)==b-a+1: return d
        except OSError as e:
            if t==3: raise
    raise SystemExit('short read')
class H(io.RawIOBase):
    def __init__(s,u):
        s.u=u; s.p=0
        r=urllib.request.urlopen(urllib.request.Request(u,headers={**UA,'Range':'bytes=0-0'}),timeout=30)
        s.n=int(r.headers['Content-Range'].split('/')[1])
    def seekable(s): return True
    def readable(s): return True
    def tell(s): return s.p
    def seek(s,o,w=0): s.p=o if w==0 else s.p+o if w==1 else s.n+o; return s.p
    def readinto(s,b):
        if s.p>=s.n: return 0
        e=min(s.n,s.p+len(b)); d=rng(s.u,s.p,e-1); b[:len(d)]=d; s.p+=len(d); return len(d)
if __name__=='__main__':
    u=sys.argv[1]; h=H(u); z=zipfile.ZipFile(io.BufferedReader(h,1<<18))
    if len(sys.argv)<4:
        print('zip bytes',h.n)
        for i in z.infolist(): print(i.file_size,i.compress_size,i.compress_type,i.filename)
    else:
        i=z.getinfo(sys.argv[2]); hd=rng(u,i.header_offset,i.header_offset+29)
        a=i.header_offset+30+sum(struct.unpack('<HH',hd[26:30])); n=i.compress_size; C=16<<20
        parts=[(a+o,min(a+n,a+o+C)-1) for o in range(0,n,C)]
        d=zlib.decompressobj(-15) if i.compress_type==8 else None; crc=0; tmp=sys.argv[3]+'.part'
        with cf.ThreadPoolExecutor(4) as ex, open(tmp,'wb') as f:
            for k in range(0,len(parts),8):
                for blk in ex.map(lambda p:rng(u,*p),parts[k:k+8]):
                    o=d.decompress(blk) if d else blk; crc=zlib.crc32(o,crc); f.write(o)
                print(f'{min(k+8,len(parts))}/{len(parts)} blocks',flush=True)
            if d: o=d.flush(); crc=zlib.crc32(o,crc); f.write(o)
        if crc!=i.CRC: raise SystemExit('checksum mismatch')
        os.replace(tmp,sys.argv[3]); print('ok',i.file_size,'bytes, checksum matches')
