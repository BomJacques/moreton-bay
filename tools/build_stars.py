# Packs the Yale Bright Star Catalogue (data/raw/stars/bsc5.dat.gz) into public/data/stars.dat: right ascension, declination (2000, moved on to 2027 by each star's own motion), magnitude, warmth (B-V). Four whole numbers of 16 bits each.
import gzip, math, struct
n = lambda s, d=None: float(s) if s.strip() else d
out, plain = [], 0
for l in gzip.open('data/raw/stars/bsc5.dat.gz', 'rt', encoding='latin-1'):
    l = l.rstrip('\n').ljust(197)
    if not l[75:77].strip(): continue                      # 14 entries are novae and other things that are not stars
    ra = (n(l[75:77]) + n(l[77:79]) / 60 + n(l[79:83]) / 3600) * 15; dec = (n(l[84:86]) + n(l[86:88]) / 60 + n(l[88:90]) / 3600) * (-1 if l[83] == '-' else 1)
    mag, bv = n(l[102:107]), n(l[109:114]); plain += bv is None
    ra += n(l[148:154], 0) * 27 / 3600 / max(math.cos(math.radians(dec)), .01); dec += n(l[154:160], 0) * 27 / 3600
    out.append((mag, round(ra % 360 / 360 * 65536) % 65536, round(dec / 90 * 32767), round(mag * 100), round((0.5 if bv is None else bv) * 100)))
out.sort(); open('public/data/stars.dat', 'wb').write(b''.join(struct.pack('<Hhhh', *s[1:]) for s in out))
print(len(out), 'stars, magnitude', out[0][0], 'to', out[-1][0], '; no colour given for', plain, '; brighter than 6:', sum(s[0] < 6 for s in out))
