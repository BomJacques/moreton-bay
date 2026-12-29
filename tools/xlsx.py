"""Minimal reader for .xlsx sheets (standard library only)."""
import zipfile, re, xml.etree.ElementTree as ET
N={'m':'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
def rows(path, sheet):
    z=zipfile.ZipFile(path)
    ss=[''.join(t.text or '' for t in si.iter('{%s}t'%N['m'])) for si in ET.fromstring(z.read('xl/sharedStrings.xml')).findall('m:si',N)]
    for r in ET.fromstring(z.read(f'xl/worksheets/sheet{sheet}.xml')).iter('{%s}row'%N['m']):
        out={}
        for c in r.findall('m:c',N):
            v=c.find('m:v',N)
            if v is None: continue
            out[re.match('[A-Z]+',c.get('r'))[0]]=ss[int(v.text)] if c.get('t')=='s' else v.text
        yield out
